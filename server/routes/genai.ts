import { Router, Request, Response } from "express";
import crypto from "crypto";
import { z } from "zod";
import { and, asc, desc, eq, gte, ilike, inArray, or, sql } from "drizzle-orm";
import { db } from "../../src/db/index.js";
import {
  adminAuditLogs,
  genaiChats,
  genaiFeedback,
  genaiMessages,
  genaiUsageEvents,
  genaiUserPreferences,
  users,
  type GenAiChatRow,
  type GenAiFeedbackRow,
  type GenAiMessageRow,
  type GenAiUsageEventRow,
} from "../../src/db/schema.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import {
  CURRENT_GENAI_TOUR_VERSION,
  GenAiAdminRuntimeConfig,
  GenAiProfile,
  getAdminGenAiConfigView,
  getGenAiAdminRuntimeConfig,
  getPublicGenAiConfig,
  saveGenAiAdminRuntimeConfig,
} from "../services/genaiConfigService.js";
import {
  ConversationTurn,
  GenAiServiceError,
  generateChatCompletion,
  runServerHealthCheck,
} from "../services/genaiNvidiaService.js";
import {
  GenAiWebSource,
  performGenAiWebSearch,
} from "../services/genaiWebSearchService.js";

export const genaiRouter = Router();

// All Genç AI endpoints require an authenticated Genç Sosyal session
genaiRouter.use(requireAuth);

const ProfileEnum = z.enum(["fast", "advanced"]);

const FORBIDDEN_CLIENT_KEYS = new Set([
  "model",
  "model_id",
  "modelId",
  "base_url",
  "baseUrl",
  "url",
  "endpoint",
  "provider",
  "apiKey",
  "api_key",
  "token",
  "authorization",
  "system",
  "systemPrompt",
  "system_prompt",
]);

function hasForbiddenClientKeys(body: unknown): string | null {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  for (const key of Object.keys(body as Record<string, unknown>)) {
    if (FORBIDDEN_CLIENT_KEYS.has(key)) {
      return key;
    }
  }
  return null;
}

function parsePositiveInt(raw: string | string[] | undefined): number | null {
  const val = Array.isArray(raw) ? raw[0] : raw;
  if (!val || !/^\d{1,10}$/.test(val)) return null;
  const parsed = Number(val);
  if (!Number.isSafeInteger(parsed) || parsed <= 0 || parsed > 2147483647) return null;
  return parsed;
}

function buildAutoTitle(content: string): string {
  const cleaned = content
    .replace(/\s+/g, " ")
    .replace(/[#*_`>~]/g, "")
    .trim();
  if (!cleaned) return "Yeni Sohbet";
  return cleaned.length > 64 ? `${cleaned.slice(0, 61).trimEnd()}...` : cleaned;
}

function buildPreview(content: string): string {
  const cleaned = content.replace(/\s+/g, " ").trim();
  return cleaned.length > 180 ? `${cleaned.slice(0, 177).trimEnd()}...` : cleaned;
}

function sendError(res: Response, status: number, code: string, message: string, extra?: Record<string, unknown>) {
  return res.status(status).json({
    success: false,
    error: {
      code,
      message,
      ...(extra || {}),
    },
  });
}

// --- Concurrency & Rate Limit Enforcement (Atomic in-process guards + DB daily quota) ---
const activeRequestsByUser = new Map<number, number>();
const minuteWindowByUser = new Map<number, number[]>();

export function resetGenAiRateLimitersForTests(): void {
  activeRequestsByUser.clear();
  minuteWindowByUser.clear();
}

function getDailyResetAt(): Date {
  const now = new Date();
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0, 0)
  );
}

function getDailyStartAt(): Date {
  const now = new Date();
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0, 0)
  );
}

async function computeUserDailyUsage(
  userId: number,
  adminConfig: GenAiAdminRuntimeConfig
): Promise<{
  usedUnitsToday: number;
  requestsToday: number;
  dailyLimit: number;
  remainingUnits: number;
  resetAt: string;
}> {
  const startOfDay = getDailyStartAt();
  const rows: Array<{ profile: string; status: string }> = await db
    .select({
      profile: genaiUsageEvents.profile,
      status: genaiUsageEvents.status,
    })
    .from(genaiUsageEvents)
    .where(
      and(
        eq(genaiUsageEvents.userId, userId),
        gte(genaiUsageEvents.createdAt, startOfDay),
        inArray(genaiUsageEvents.status, ["completed", "cancelled"])
      )
    );

  let usedUnitsToday = 0;
  for (const row of rows) {
    const weight =
      row.profile === "advanced" ? adminConfig.advancedCostWeight : adminConfig.fastCostWeight;
    usedUnitsToday += weight;
  }

  return {
    usedUnitsToday,
    requestsToday: rows.length,
    dailyLimit: adminConfig.dailyLimit,
    remainingUnits: Math.max(0, adminConfig.dailyLimit - usedUnitsToday),
    resetAt: getDailyResetAt().toISOString(),
  };
}

async function acquireRequestQuota(
  userId: number,
  profile: GenAiProfile,
  adminConfig: GenAiAdminRuntimeConfig
): Promise<
  | { ok: true; release: () => void }
  | { ok: false; status: number; code: string; message: string; retryAfterSec?: number; resetAt?: string }
> {
  const currentActive = activeRequestsByUser.get(userId) || 0;
  if (currentActive >= adminConfig.maxConcurrentPerUser) {
    return {
      ok: false,
      status: 429,
      code: "CONCURRENT_LIMIT",
      message: "Devam eden bir yanıtın varken eşzamanlı yeni istek sınırına ulaştın. Lütfen mevcut yanıtın bitmesini bekle veya durdur.",
      retryAfterSec: 5,
    };
  }

  // Reserve concurrency slot immediately before async DB check to prevent race conditions
  activeRequestsByUser.set(userId, currentActive + 1);
  let released = false;
  const release = () => {
    if (released) return;
    released = true;
    const latest = activeRequestsByUser.get(userId) || 0;
    if (latest <= 1) activeRequestsByUser.delete(userId);
    else activeRequestsByUser.set(userId, latest - 1);
  };

  try {
    const now = Date.now();
    const oneMinuteAgo = now - 60_000;
    const timestamps = (minuteWindowByUser.get(userId) || []).filter((ts) => ts > oneMinuteAgo);
    if (timestamps.length >= adminConfig.perMinuteLimit) {
      const oldest = timestamps[0] || now;
      const retryAfterSec = Math.max(1, Math.ceil((oldest + 60_000 - now) / 1000));
      release();
      return {
        ok: false,
        status: 429,
        code: "USER_MINUTE_RATE_LIMIT",
        message: `Çok hızlı mesaj gönderiyorsun. ${retryAfterSec} saniye sonra tekrar deneyebilirsin.`,
        retryAfterSec,
      };
    }

    const daily = await computeUserDailyUsage(userId, adminConfig);
    const neededWeight =
      profile === "advanced" ? adminConfig.advancedCostWeight : adminConfig.fastCostWeight;

    if (daily.usedUnitsToday + neededWeight > daily.dailyLimit) {
      release();
      return {
        ok: false,
        status: 429,
        code: "USER_DAILY_LIMIT",
        message: "Günlük Genç AI kullanım limitine ulaştın. Limitin yenilendiğinde kaldığın yerden devam edebilirsin.",
        resetAt: daily.resetAt,
      };
    }

    timestamps.push(now);
    minuteWindowByUser.set(userId, timestamps);
    return { ok: true, release };
  } catch (err) {
    release();
    throw err;
  }
}

async function recordUsageEvent(params: {
  userId: number;
  chatId: number | null;
  profile: GenAiProfile;
  status: "completed" | "failed" | "cancelled" | "rate_limited";
  promptTokens?: number | null;
  completionTokens?: number | null;
  totalTokens?: number | null;
  latencyMs?: number | null;
  errorClass?: string | null;
}): Promise<void> {
  try {
    await db.insert(genaiUsageEvents).values({
      userId: params.userId,
      chatId: params.chatId,
      profile: params.profile,
      status: params.status,
      promptTokens: params.promptTokens ?? null,
      completionTokens: params.completionTokens ?? null,
      totalTokens: params.totalTokens ?? null,
      latencyMs: params.latencyMs ?? null,
      errorClass: params.errorClass ? params.errorClass.slice(0, 64) : null,
    });
  } catch {
    // Non-fatal analytics write
  }
}

async function getOrCreateUserPreferences(userId: number) {
  const existing = await db
    .select()
    .from(genaiUserPreferences)
    .where(eq(genaiUserPreferences.userId, userId))
    .limit(1);

  if (existing.length > 0) {
    return existing[0];
  }

  const [created] = await db
    .insert(genaiUserPreferences)
    .values({
      userId,
      onboardingStatus: "not_started",
      onboardingTourVersion: 0,
      hideTourForever: false,
      defaultProfile: null,
    })
    .returning();

  return created;
}

function serializeChat(chat: GenAiChatRow) {
  return {
    id: chat.id,
    title: chat.title,
    profile: chat.profile as GenAiProfile,
    isPinned: chat.isPinned,
    isArchived: chat.isArchived,
    lastMessagePreview: chat.lastMessagePreview || "",
    createdAt: chat.createdAt.toISOString(),
    updatedAt: chat.updatedAt.toISOString(),
    lastMessageAt: chat.lastMessageAt.toISOString(),
  };
}

function parseSourcesJson(raw: string | null | undefined): GenAiWebSource[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is GenAiWebSource =>
          Boolean(item) &&
          typeof item.title === "string" &&
          typeof item.url === "string"
      )
      .slice(0, 8);
  } catch {
    return [];
  }
}

function serializeMessagesWithVersions(
  rows: GenAiMessageRow[],
  feedbackByMessageId: Map<number, "like" | "dislike">
) {
  // Group assistant versions by versionGroupId so frontend can render version switcher cleanly
  const versionTotals = new Map<string, GenAiMessageRow[]>();
  for (const row of rows) {
    if (row.role === "assistant" && row.versionGroupId) {
      const list = versionTotals.get(row.versionGroupId) || [];
      list.push(row);
      versionTotals.set(row.versionGroupId, list);
    }
  }

  return rows.map((row) => {
    const groupRows = row.versionGroupId ? versionTotals.get(row.versionGroupId) || [row] : [row];
    return {
      id: row.id,
      chatId: row.chatId,
      role: row.role as "user" | "assistant",
      content: row.content,
      status: row.status as "pending" | "streaming" | "completed" | "failed" | "cancelled",
      profile: row.profile as GenAiProfile,
      parentMessageId: row.parentMessageId ?? null,
      versionGroupId: row.versionGroupId ?? null,
      versionIndex: row.versionIndex,
      totalVersions: groupRows.length,
      isActiveVersion: row.isActiveVersion,
      errorCode: row.errorCode ?? null,
      feedback: feedbackByMessageId.get(row.id) ?? null,
      sources: parseSourcesJson(row.sourcesJson),
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  });
}

// --- 1. CONFIG, ONBOARDING, USAGE ---

genaiRouter.get("/config", async (req: Request, res: Response) => {
  try {
    const userId = req.user!.userId;
    const [publicConfig, prefs] = await Promise.all([
      getPublicGenAiConfig(),
      getOrCreateUserPreferences(userId),
    ]);

    const userPreferredProfile =
      prefs.defaultProfile === "fast" || prefs.defaultProfile === "advanced"
        ? (prefs.defaultProfile as GenAiProfile)
        : null;

    const preferredProfileInfo = userPreferredProfile
      ? publicConfig.profiles.find((p) => p.id === userPreferredProfile && p.available)
      : null;

    return res.json({
      success: true,
      data: {
        ...publicConfig,
        effectiveDefaultProfile: preferredProfileInfo
          ? preferredProfileInfo.id
          : publicConfig.defaultProfile,
        userDefaultProfile: userPreferredProfile,
      },
    });
  } catch {
    return sendError(res, 500, "CONFIG_FETCH_FAILED", "Genç AI yapılandırması alınamadı.");
  }
});

genaiRouter.get("/onboarding", async (req: Request, res: Response) => {
  try {
    const userId = req.user!.userId;
    const prefs = await getOrCreateUserPreferences(userId);
    const shouldShowWelcome =
      !prefs.hideTourForever &&
      (prefs.onboardingStatus === "not_started" ||
        (prefs.onboardingStatus === "completed" &&
          prefs.onboardingTourVersion < CURRENT_GENAI_TOUR_VERSION));

    return res.json({
      success: true,
      data: {
        status: prefs.onboardingStatus as "not_started" | "skipped" | "completed",
        tourVersion: prefs.onboardingTourVersion,
        currentTourVersion: CURRENT_GENAI_TOUR_VERSION,
        hideTourForever: prefs.hideTourForever,
        defaultProfile:
          prefs.defaultProfile === "fast" || prefs.defaultProfile === "advanced"
            ? (prefs.defaultProfile as GenAiProfile)
            : null,
        shouldShowWelcome,
        updatedAt: prefs.updatedAt.toISOString(),
      },
    });
  } catch {
    return sendError(res, 500, "ONBOARDING_FETCH_FAILED", "Karşılama tercihleri alınamadı.");
  }
});

const PatchOnboardingSchema = z
  .object({
    status: z.enum(["not_started", "skipped", "completed"]).optional(),
    tourVersion: z.number().int().min(0).max(1000).optional(),
    hideTourForever: z.boolean().optional(),
    defaultProfile: z.enum(["fast", "advanced"]).nullable().optional(),
    restartTour: z.boolean().optional(),
  })
  .strict();

genaiRouter.patch("/onboarding", async (req: Request, res: Response) => {
  const forbiddenKey = hasForbiddenClientKeys(req.body);
  if (forbiddenKey) {
    return sendError(res, 400, "FORBIDDEN_PARAMETER", "Geçersiz istek parametresi gönderildi.");
  }

  const parsed = PatchOnboardingSchema.safeParse(req.body);
  if (!parsed.success) {
    return sendError(res, 400, "VALIDATION_ERROR", "Geçersiz tercih verisi.");
  }

  try {
    const userId = req.user!.userId;
    const current = await getOrCreateUserPreferences(userId);
    const input = parsed.data;

    const nextStatus = input.restartTour
      ? "not_started"
      : input.status ?? current.onboardingStatus;

    const nextTourVersion = input.restartTour
      ? 0
      : input.status === "completed"
      ? input.tourVersion ?? CURRENT_GENAI_TOUR_VERSION
      : input.tourVersion ?? current.onboardingTourVersion;

    const nextHideForever = input.restartTour
      ? false
      : typeof input.hideTourForever === "boolean"
      ? input.hideTourForever
      : current.hideTourForever;

    const nextDefaultProfile =
      input.defaultProfile !== undefined ? input.defaultProfile : current.defaultProfile;

    const [updated] = await db
      .update(genaiUserPreferences)
      .set({
        onboardingStatus: nextStatus,
        onboardingTourVersion: nextTourVersion,
        hideTourForever: nextHideForever,
        defaultProfile: nextDefaultProfile,
        updatedAt: new Date(),
      })
      .where(eq(genaiUserPreferences.userId, userId))
      .returning();

    const shouldShowWelcome =
      !updated.hideTourForever &&
      (updated.onboardingStatus === "not_started" ||
        (updated.onboardingStatus === "completed" &&
          updated.onboardingTourVersion < CURRENT_GENAI_TOUR_VERSION));

    return res.json({
      success: true,
      data: {
        status: updated.onboardingStatus,
        tourVersion: updated.onboardingTourVersion,
        currentTourVersion: CURRENT_GENAI_TOUR_VERSION,
        hideTourForever: updated.hideTourForever,
        defaultProfile: updated.defaultProfile,
        shouldShowWelcome,
        updatedAt: updated.updatedAt.toISOString(),
      },
    });
  } catch {
    return sendError(res, 500, "ONBOARDING_UPDATE_FAILED", "Tercihler güncellenemedi.");
  }
});

genaiRouter.get("/usage", async (req: Request, res: Response) => {
  try {
    const userId = req.user!.userId;
    const adminConfig = await getGenAiAdminRuntimeConfig();
    const daily = await computeUserDailyUsage(userId, adminConfig);
    const now = Date.now();
    const oneMinuteAgo = now - 60_000;
    const recentMinuteCount = (minuteWindowByUser.get(userId) || []).filter(
      (ts) => ts > oneMinuteAgo
    ).length;

    return res.json({
      success: true,
      data: {
        ...daily,
        perMinuteUsed: recentMinuteCount,
        perMinuteLimit: adminConfig.perMinuteLimit,
        profileWeights: {
          fast: adminConfig.fastCostWeight,
          advanced: adminConfig.advancedCostWeight,
        },
      },
    });
  } catch {
    return sendError(res, 500, "USAGE_FETCH_FAILED", "Kullanım bilgisi alınamadı.");
  }
});

// --- 2. CHATS CRUD ---

const CreateChatSchema = z
  .object({
    title: z.string().trim().min(1).max(160).optional(),
    profile: ProfileEnum.optional(),
  })
  .strict();

genaiRouter.post("/chats", async (req: Request, res: Response) => {
  const forbiddenKey = hasForbiddenClientKeys(req.body);
  if (forbiddenKey) {
    return sendError(res, 400, "FORBIDDEN_PARAMETER", "Geçersiz istek parametresi gönderildi.");
  }

  const parsed = CreateChatSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return sendError(res, 400, "VALIDATION_ERROR", "Sohbet bilgileri geçersiz.");
  }

  try {
    const userId = req.user!.userId;
    const [publicConfig, prefs] = await Promise.all([
      getPublicGenAiConfig(),
      getOrCreateUserPreferences(userId),
    ]);

    const profile: GenAiProfile =
      parsed.data.profile ||
      (prefs.defaultProfile === "fast" || prefs.defaultProfile === "advanced"
        ? (prefs.defaultProfile as GenAiProfile)
        : publicConfig.defaultProfile);

    const now = new Date();
    const [created] = await db
      .insert(genaiChats)
      .values({
        userId,
        title: parsed.data.title || "Yeni Sohbet",
        profile,
        isPinned: false,
        isArchived: false,
        lastMessagePreview: "",
        createdAt: now,
        updatedAt: now,
        lastMessageAt: now,
      })
      .returning();

    return res.status(201).json({
      success: true,
      data: serializeChat(created),
    });
  } catch {
    return sendError(res, 500, "CHAT_CREATE_FAILED", "Yeni sohbet oluşturulamadı.");
  }
});

genaiRouter.get("/chats", async (req: Request, res: Response) => {
  try {
    const userId = req.user!.userId;
    const archived = req.query.archived === "true";
    const search = typeof req.query.q === "string" ? req.query.q.trim().slice(0, 120) : "";
    const page = Math.max(1, Math.min(100, Number(req.query.page) || 1));
    const limit = Math.max(1, Math.min(50, Number(req.query.limit) || 25));
    const offset = (page - 1) * limit;

    const conditions = [eq(genaiChats.userId, userId), eq(genaiChats.isArchived, archived)];
    if (search) {
      const pattern = `%${search.replace(/[%_\\]/g, "\\$&")}%`;
      const searchClause = or(
        ilike(genaiChats.title, pattern),
        ilike(genaiChats.lastMessagePreview, pattern)
      );
      if (searchClause) conditions.push(searchClause);
    }

    const whereExpr = and(...conditions);

    const [rows, countRows] = await Promise.all([
      db
        .select()
        .from(genaiChats)
        .where(whereExpr)
        .orderBy(desc(genaiChats.isPinned), desc(genaiChats.lastMessageAt), desc(genaiChats.id))
        .limit(limit + 1)
        .offset(offset),
      db
        .select({ total: sql<number>`count(*)::int` })
        .from(genaiChats)
        .where(whereExpr),
    ]);

    const hasMore = rows.length > limit;
    const items: GenAiChatRow[] = hasMore ? rows.slice(0, limit) : rows;
    const total = Number(countRows[0]?.total || 0);

    return res.json({
      success: true,
      data: {
        items: items.map(serializeChat),
        pagination: {
          page,
          limit,
          total,
          hasMore,
        },
      },
    });
  } catch {
    return sendError(res, 500, "CHAT_LIST_FAILED", "Sohbet geçmişi alınamadı.");
  }
});

genaiRouter.delete("/chats", async (req: Request, res: Response) => {
  try {
    const userId = req.user!.userId;
    // Deletes only user's chats (cascade removes messages & feedback), strictly preserving genai_user_preferences!
    await db.delete(genaiChats).where(eq(genaiChats.userId, userId));
    return res.json({
      success: true,
      data: { deletedAll: true },
    });
  } catch {
    return sendError(res, 500, "CHATS_DELETE_ALL_FAILED", "Sohbetler silinemedi.");
  }
});

genaiRouter.get("/chats/:chatId", async (req: Request, res: Response) => {
  const chatId = parsePositiveInt(req.params.chatId);
  if (!chatId) {
    return sendError(res, 404, "CHAT_NOT_FOUND", "Sohbet bulunamadı.");
  }

  try {
    const userId = req.user!.userId;
    const chatRows: GenAiChatRow[] = await db
      .select()
      .from(genaiChats)
      .where(and(eq(genaiChats.id, chatId), eq(genaiChats.userId, userId)))
      .limit(1);

    if (chatRows.length === 0) {
      return sendError(res, 404, "CHAT_NOT_FOUND", "Sohbet bulunamadı.");
    }

    const messageRows: GenAiMessageRow[] = await db
      .select()
      .from(genaiMessages)
      .where(and(eq(genaiMessages.chatId, chatId), eq(genaiMessages.userId, userId)))
      .orderBy(asc(genaiMessages.createdAt), asc(genaiMessages.id));

    const messageIds = messageRows.map((m) => m.id);
    const feedbackMap = new Map<number, "like" | "dislike">();

    if (messageIds.length > 0) {
      const fbRows: GenAiFeedbackRow[] = await db
        .select()
        .from(genaiFeedback)
        .where(
          and(eq(genaiFeedback.userId, userId), inArray(genaiFeedback.messageId, messageIds))
        );
      for (const fb of fbRows) {
        if (fb.rating === "like" || fb.rating === "dislike") {
          feedbackMap.set(fb.messageId, fb.rating);
        }
      }
    }

    return res.json({
      success: true,
      data: {
        chat: serializeChat(chatRows[0]),
        messages: serializeMessagesWithVersions(messageRows, feedbackMap),
      },
    });
  } catch {
    return sendError(res, 500, "CHAT_FETCH_FAILED", "Sohbet detayları alınamadı.");
  }
});

const PatchChatSchema = z
  .object({
    title: z.string().trim().min(1, "Başlık boş olamaz.").max(160).optional(),
    profile: ProfileEnum.optional(),
    isPinned: z.boolean().optional(),
    isArchived: z.boolean().optional(),
  })
  .strict();

genaiRouter.patch("/chats/:chatId", async (req: Request, res: Response) => {
  const forbiddenKey = hasForbiddenClientKeys(req.body);
  if (forbiddenKey) {
    return sendError(res, 400, "FORBIDDEN_PARAMETER", "Geçersiz istek parametresi gönderildi.");
  }

  const chatId = parsePositiveInt(req.params.chatId);
  if (!chatId) {
    return sendError(res, 404, "CHAT_NOT_FOUND", "Sohbet bulunamadı.");
  }

  const parsed = PatchChatSchema.safeParse(req.body);
  if (!parsed.success) {
    return sendError(res, 400, "VALIDATION_ERROR", "Güncelleme alanları geçersiz.");
  }

  try {
    const userId = req.user!.userId;
    const existing: GenAiChatRow[] = await db
      .select()
      .from(genaiChats)
      .where(and(eq(genaiChats.id, chatId), eq(genaiChats.userId, userId)))
      .limit(1);

    if (existing.length === 0) {
      return sendError(res, 404, "CHAT_NOT_FOUND", "Sohbet bulunamadı.");
    }

    const patch = parsed.data;
    const [updated] = await db
      .update(genaiChats)
      .set({
        title: patch.title ?? existing[0].title,
        profile: patch.profile ?? existing[0].profile,
        isPinned: typeof patch.isPinned === "boolean" ? patch.isPinned : existing[0].isPinned,
        isArchived:
          typeof patch.isArchived === "boolean" ? patch.isArchived : existing[0].isArchived,
        updatedAt: new Date(),
      })
      .where(and(eq(genaiChats.id, chatId), eq(genaiChats.userId, userId)))
      .returning();

    return res.json({
      success: true,
      data: serializeChat(updated),
    });
  } catch {
    return sendError(res, 500, "CHAT_UPDATE_FAILED", "Sohbet güncellenemedi.");
  }
});

genaiRouter.delete("/chats/:chatId", async (req: Request, res: Response) => {
  const chatId = parsePositiveInt(req.params.chatId);
  if (!chatId) {
    return sendError(res, 404, "CHAT_NOT_FOUND", "Sohbet bulunamadı.");
  }

  try {
    const userId = req.user!.userId;
    const deleted: Array<{ id: number }> = await db
      .delete(genaiChats)
      .where(and(eq(genaiChats.id, chatId), eq(genaiChats.userId, userId)))
      .returning({ id: genaiChats.id });

    if (deleted.length === 0) {
      return sendError(res, 404, "CHAT_NOT_FOUND", "Sohbet bulunamadı.");
    }

    return res.json({
      success: true,
      data: { id: chatId, deleted: true },
    });
  } catch {
    return sendError(res, 500, "CHAT_DELETE_FAILED", "Sohbet silinemedi.");
  }
});

// --- 3. SEND MESSAGE (STREAMING SSE + JSON) & REGENERATE & VERSION SWITCH ---

function writeSseEvent(res: Response, event: string, data: unknown): void {
  if (res.writableEnded) return;
  res.write(`event: ${event}\n`);
  res.write(`data: ${JSON.stringify(data)}\n\n`);
}

function initSseHeaders(res: Response): void {
  res.status(200);
  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-store, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  if (typeof res.flushHeaders === "function") {
    res.flushHeaders();
  }
}

const ChatModeEnum = z.enum(["general", "web", "creative", "code", "study"]);
type GenAiChatMode = z.infer<typeof ChatModeEnum>;

const CHAT_MODE_INSTRUCTIONS: Record<GenAiChatMode, string> = {
  general: "",
  web:
    "Aktif Mod — Web Araştırma: Sağlanan canlı web arama sonuçlarını ve güncel kaynakları kullanarak doğrulanmış, tarihli ve kaynak odaklı Türkçe yanıtlar üret. Önemli bilgileri kaynak adıyla destekle.",
  creative:
    "Aktif Mod — Yaratıcı Yazar: Akıcı, özgün, güçlü anlatımlı ve ilham verici Türkçe içerikler üret. Sosyal medya gönderileri, hikâye kurguları, sloganlar ve metin düzenlemelerinde doğal bir üslup kullan; klişe ve robotik ifadelerden kaçın.",
  code:
    "Aktif Mod — Kod & Teknoloji: Temiz, modern, güvenli ve çalışır kod örnekleri ver. Hata ayıklarken kök nedeni açıkla, kod bloklarını ilgili dil etiketiyle (```ts, ```py vb.) biçimlendir ve en iyi mühendislik pratiklerini kısaca vurgula.",
  study:
    "Aktif Mod — Ders & Özet: Karmaşık konuları adım adım, maddeler ve somut örneklerle sadeleştir. Önemli kavramları öne çıkar, sınav ve ödev hazırlığı için akılda kalıcı kısa özetler sun.",
};

const SendMessageSchema = z
  .object({
    content: z.string().trim().min(1, "Boş mesaj gönderilemez."),
    profile: ProfileEnum.optional(),
    mode: ChatModeEnum.optional().default("general"),
    webSearch: z.boolean().optional(),
    stream: z.boolean().optional().default(true),
    editMessageId: z.number().int().positive().optional(),
  })
  .strict();

genaiRouter.post("/chats/:chatId/messages", async (req: Request, res: Response) => {
  const forbiddenKey = hasForbiddenClientKeys(req.body);
  if (forbiddenKey) {
    return sendError(
      res,
      400,
      "FORBIDDEN_PARAMETER",
      "İstekte izin verilmeyen bir parametre bulunuyor."
    );
  }

  const chatId = parsePositiveInt(req.params.chatId);
  if (!chatId) {
    return sendError(res, 404, "CHAT_NOT_FOUND", "Sohbet bulunamadı.");
  }

  const parsed = SendMessageSchema.safeParse(req.body);
  if (!parsed.success) {
    return sendError(
      res,
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message || "Mesaj içeriği geçersiz."
    );
  }

  const userId = req.user!.userId;
  const adminConfig = await getGenAiAdminRuntimeConfig();
  const { content, stream, editMessageId, mode, webSearch } = parsed.data;

  if (content.length > adminConfig.maxInputChars) {
    return sendError(
      res,
      400,
      "MESSAGE_TOO_LONG",
      `Mesajın en fazla ${adminConfig.maxInputChars} karakter olabilir.`
    );
  }

  // Ownership check
  const chatRows: GenAiChatRow[] = await db
    .select()
    .from(genaiChats)
    .where(and(eq(genaiChats.id, chatId), eq(genaiChats.userId, userId)))
    .limit(1);

  if (chatRows.length === 0) {
    return sendError(res, 404, "CHAT_NOT_FOUND", "Sohbet bulunamadı.");
  }

  const chat = chatRows[0];
  const profile: GenAiProfile =
    parsed.data.profile || (chat.profile === "advanced" ? "advanced" : "fast");

  // Acquire rate limit + concurrency quota
  const quota = await acquireRequestQuota(userId, profile, adminConfig);
  if (!quota.ok) {
    await recordUsageEvent({
      userId,
      chatId,
      profile,
      status: "rate_limited",
      errorClass: quota.code,
    });
    return sendError(res, quota.status, quota.code, quota.message, {
      retryAfterSec: quota.retryAfterSec,
      resetAt: quota.resetAt,
    });
  }

  const abortController = new AbortController();
  const onClientClose = () => {
    if (!res.writableEnded) {
      abortController.abort("client_disconnected");
    }
  };
  req.on("aborted", onClientClose);
  res.on("close", onClientClose);

  try {
    // Load existing messages in chat
    const existingMessages: GenAiMessageRow[] = await db
      .select()
      .from(genaiMessages)
      .where(and(eq(genaiMessages.chatId, chatId), eq(genaiMessages.userId, userId)))
      .orderBy(asc(genaiMessages.createdAt), asc(genaiMessages.id));

    let userMessageRow: GenAiMessageRow;
    let historyBase: GenAiMessageRow[] = existingMessages;

    if (editMessageId) {
      const targetIdx = existingMessages.findIndex(
        (m) => m.id === editMessageId && m.role === "user"
      );
      if (targetIdx === -1) {
        return sendError(res, 404, "MESSAGE_NOT_FOUND", "Düzenlenecek mesaj bulunamadı.");
      }

      // Remove subsequent messages after the edited user message so conversation branches cleanly
      const toDeleteIds = existingMessages.slice(targetIdx + 1).map((m) => m.id);
      if (toDeleteIds.length > 0) {
        await db
          .delete(genaiMessages)
          .where(and(eq(genaiMessages.chatId, chatId), inArray(genaiMessages.id, toDeleteIds)));
      }

      const [updatedUserMsg] = await db
        .update(genaiMessages)
        .set({
          content,
          profile,
          updatedAt: new Date(),
        })
        .where(and(eq(genaiMessages.id, editMessageId), eq(genaiMessages.userId, userId)))
        .returning();

      userMessageRow = updatedUserMsg;
      historyBase = [...existingMessages.slice(0, targetIdx), updatedUserMsg];
    } else {
      const [insertedUserMsg] = await db
        .insert(genaiMessages)
        .values({
          chatId,
          userId,
          role: "user",
          content,
          status: "completed",
          profile,
          versionIndex: 1,
          isActiveVersion: true,
        })
        .returning();

      userMessageRow = insertedUserMsg;
      historyBase = [...existingMessages, insertedUserMsg];
    }

    const versionGroupId = crypto.randomUUID();
    const [assistantRow] = await db
      .insert(genaiMessages)
      .values({
        chatId,
        userId,
        role: "assistant",
        content: "",
        status: "streaming",
        profile,
        parentMessageId: userMessageRow.id,
        versionGroupId,
        versionIndex: 1,
        isActiveVersion: true,
      })
      .returning();

    const shouldUpdateTitle =
      existingMessages.length === 0 && (chat.title === "Yeni Sohbet" || !chat.title.trim());
    const nextTitle = shouldUpdateTitle ? buildAutoTitle(content) : chat.title;

    await db
      .update(genaiChats)
      .set({
        title: nextTitle,
        profile,
        lastMessagePreview: buildPreview(content),
        lastMessageAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(genaiChats.id, chatId));

    const historyTurns: ConversationTurn[] = historyBase
      .filter((m) => m.isActiveVersion && m.status === "completed" && m.content.trim().length > 0)
      .map((m) => ({
        role: m.role === "assistant" ? "assistant" : "user",
        content: m.content,
      }));

    const webSearchResult = await performGenAiWebSearch({
      userMessage: content,
      history: historyTurns.slice(0, -1),
      webSearch,
      mode,
      signal: abortController.signal,
    });

    const combinedExtraSystemInstruction = [
      CHAT_MODE_INSTRUCTIONS[mode],
      webSearchResult.contextPromptBlock,
    ]
      .filter(Boolean)
      .join("\n\n");

    if (stream) {
      initSseHeaders(res);
      writeSseEvent(res, "meta", {
        chatId,
        title: nextTitle,
        profile,
        webSearchUsed: webSearchResult.used,
        sources: webSearchResult.sources,
        userMessage: {
          id: userMessageRow.id,
          chatId,
          role: "user",
          content: userMessageRow.content,
          status: "completed",
          profile,
          versionIndex: 1,
          totalVersions: 1,
          isActiveVersion: true,
          feedback: null,
          sources: [],
          createdAt: userMessageRow.createdAt.toISOString(),
          updatedAt: userMessageRow.updatedAt.toISOString(),
        },
        assistantMessageId: assistantRow.id,
        versionGroupId,
        versionIndex: 1,
      });
    }

    let accumulated = "";

    try {
      const result = await generateChatCompletion({
        profile,
        history: historyTurns,
        stream,
        signal: abortController.signal,
        extraSystemInstruction: combinedExtraSystemInstruction || undefined,
        onDelta: (delta) => {
          accumulated += delta;
          if (stream && !res.writableEnded) {
            writeSseEvent(res, "delta", {
              messageId: assistantRow.id,
              delta,
            });
          }
        },
      });

      const sourcesJsonValue =
        webSearchResult.sources.length > 0 ? JSON.stringify(webSearchResult.sources) : null;

      const [completedAssistant] = await db
        .update(genaiMessages)
        .set({
          content: result.content,
          status: "completed",
          providerRequestId: result.providerRequestId,
          errorCode: null,
          sourcesJson: sourcesJsonValue,
          updatedAt: new Date(),
        })
        .where(eq(genaiMessages.id, assistantRow.id))
        .returning();

      await db
        .update(genaiChats)
        .set({
          lastMessagePreview: buildPreview(result.content),
          lastMessageAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(genaiChats.id, chatId));

      await recordUsageEvent({
        userId,
        chatId,
        profile,
        status: "completed",
        promptTokens: result.usage.promptTokens,
        completionTokens: result.usage.completionTokens,
        totalTokens: result.usage.totalTokens,
        latencyMs: result.latencyMs,
      });

      const payloadMessage = {
        id: completedAssistant.id,
        chatId,
        role: "assistant" as const,
        content: completedAssistant.content,
        status: "completed" as const,
        profile,
        parentMessageId: userMessageRow.id,
        versionGroupId,
        versionIndex: 1,
        totalVersions: 1,
        isActiveVersion: true,
        errorCode: null,
        feedback: null,
        sources: webSearchResult.sources,
        createdAt: completedAssistant.createdAt.toISOString(),
        updatedAt: completedAssistant.updatedAt.toISOString(),
      };

      if (stream) {
        writeSseEvent(res, "done", {
          chatId,
          title: nextTitle,
          webSearchUsed: webSearchResult.used,
          sources: webSearchResult.sources,
          message: payloadMessage,
        });
        res.end();
        return;
      }

      return res.status(200).json({
        success: true,
        data: {
          chatId,
          title: nextTitle,
          webSearchUsed: webSearchResult.used,
          userMessage: {
            id: userMessageRow.id,
            chatId,
            role: "user",
            content: userMessageRow.content,
            status: "completed",
            profile,
            sources: [],
            createdAt: userMessageRow.createdAt.toISOString(),
          },
          assistantMessage: payloadMessage,
        },
      });
    } catch (genErr: unknown) {
      const aiErr =
        genErr instanceof GenAiServiceError
          ? genErr
          : new GenAiServiceError(
              "INTERNAL_ERROR",
              500,
              "Yanıt üretilirken beklenmeyen bir hata oluştu.",
              "internal_error"
            );

      const isCancelled = aiErr.code === "CLIENT_CANCELLED";
      const nextStatus = isCancelled ? "cancelled" : "failed";

      await db
        .update(genaiMessages)
        .set({
          content: accumulated,
          status: nextStatus,
          errorCode: aiErr.code,
          updatedAt: new Date(),
        })
        .where(eq(genaiMessages.id, assistantRow.id));

      await recordUsageEvent({
        userId,
        chatId,
        profile,
        status: isCancelled ? "cancelled" : "failed",
        errorClass: aiErr.errorClass,
      });

      if (stream) {
        if (!res.writableEnded) {
          writeSseEvent(res, isCancelled ? "cancelled" : "error", {
            messageId: assistantRow.id,
            code: aiErr.code,
            message: aiErr.userMessage,
            partialContent: accumulated,
          });
          res.end();
        }
        return;
      }

      return sendError(res, aiErr.statusCode, aiErr.code, aiErr.userMessage, {
        messageId: assistantRow.id,
      });
    }
  } finally {
    req.off("aborted", onClientClose);
    res.off("close", onClientClose);
    quota.release();
  }
});

const RegenerateSchema = z
  .object({
    profile: ProfileEnum.optional(),
    webSearch: z.boolean().optional(),
    stream: z.boolean().optional().default(true),
  })
  .strict();

genaiRouter.post(
  "/chats/:chatId/messages/:messageId/regenerate",
  async (req: Request, res: Response) => {
    const forbiddenKey = hasForbiddenClientKeys(req.body);
    if (forbiddenKey) {
      return sendError(
        res,
        400,
        "FORBIDDEN_PARAMETER",
        "İstekte izin verilmeyen bir parametre bulunuyor."
      );
    }

    const chatId = parsePositiveInt(req.params.chatId);
    const messageId = parsePositiveInt(req.params.messageId);
    if (!chatId || !messageId) {
      return sendError(res, 404, "MESSAGE_NOT_FOUND", "Mesaj bulunamadı.");
    }

    const parsed = RegenerateSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return sendError(res, 400, "VALIDATION_ERROR", "Geçersiz yeniden oluşturma isteği.");
    }

    const userId = req.user!.userId;
    const chatRows: GenAiChatRow[] = await db
      .select()
      .from(genaiChats)
      .where(and(eq(genaiChats.id, chatId), eq(genaiChats.userId, userId)))
      .limit(1);

    if (chatRows.length === 0) {
      return sendError(res, 404, "CHAT_NOT_FOUND", "Sohbet bulunamadı.");
    }

    const allMessages: GenAiMessageRow[] = await db
      .select()
      .from(genaiMessages)
      .where(and(eq(genaiMessages.chatId, chatId), eq(genaiMessages.userId, userId)))
      .orderBy(asc(genaiMessages.createdAt), asc(genaiMessages.id));

    const targetMessage = allMessages.find((m) => m.id === messageId);
    if (!targetMessage || targetMessage.role !== "assistant") {
      return sendError(res, 404, "MESSAGE_NOT_FOUND", "Yeniden oluşturulacak asistan mesajı bulunamadı.");
    }

    const profile: GenAiProfile =
      parsed.data.profile || (chatRows[0].profile === "advanced" ? "advanced" : "fast");
    const stream = parsed.data.stream;
    const adminConfig = await getGenAiAdminRuntimeConfig();

    const quota = await acquireRequestQuota(userId, profile, adminConfig);
    if (!quota.ok) {
      await recordUsageEvent({
        userId,
        chatId,
        profile,
        status: "rate_limited",
        errorClass: quota.code,
      });
      return sendError(res, quota.status, quota.code, quota.message, {
        retryAfterSec: quota.retryAfterSec,
        resetAt: quota.resetAt,
      });
    }

    const abortController = new AbortController();
    const onClientClose = () => {
      if (!res.writableEnded) abortController.abort("client_disconnected");
    };
    req.on("aborted", onClientClose);
    res.on("close", onClientClose);

    try {
      const versionGroupId = targetMessage.versionGroupId || crypto.randomUUID();
      if (!targetMessage.versionGroupId) {
        await db
          .update(genaiMessages)
          .set({ versionGroupId })
          .where(eq(genaiMessages.id, targetMessage.id));
      }

      const existingGroupVersions = allMessages.filter(
        (m) => m.versionGroupId === versionGroupId || m.id === targetMessage.id
      );
      const nextVersionIndex =
        existingGroupVersions.reduce((max, item) => Math.max(max, item.versionIndex), 0) + 1;

      // Deactivate previous versions in the group while preserving them in DB
      await db
        .update(genaiMessages)
        .set({ isActiveVersion: false, updatedAt: new Date() })
        .where(
          and(
            eq(genaiMessages.chatId, chatId),
            eq(genaiMessages.versionGroupId, versionGroupId)
          )
        );

      const [newVersionRow] = await db
        .insert(genaiMessages)
        .values({
          chatId,
          userId,
          role: "assistant",
          content: "",
          status: "streaming",
          profile,
          parentMessageId: targetMessage.parentMessageId ?? null,
          versionGroupId,
          versionIndex: nextVersionIndex,
          isActiveVersion: true,
        })
        .returning();

      // Build history strictly up to and including the parent user message
      const firstGroupIdx = allMessages.findIndex(
        (m) => m.versionGroupId === versionGroupId || m.id === targetMessage.id
      );
      const historyBeforeGroup = firstGroupIdx > 0 ? allMessages.slice(0, firstGroupIdx) : [];
      const historyTurns: ConversationTurn[] = historyBeforeGroup
        .filter((m) => m.isActiveVersion && m.status === "completed" && m.content.trim().length > 0)
        .map((m) => ({
          role: m.role === "assistant" ? "assistant" : "user",
          content: m.content,
        }));

      const lastUserTurn = [...historyTurns].reverse().find((t) => t.role === "user");
      const webSearchResult = lastUserTurn
        ? await performGenAiWebSearch({
            userMessage: lastUserTurn.content,
            history: historyTurns.slice(0, -1),
            webSearch: parsed.data.webSearch,
            signal: abortController.signal,
          })
        : {
            triggered: false,
            used: false,
            query: "",
            sources: [],
            contextPromptBlock: "",
          };

      if (stream) {
        initSseHeaders(res);
        writeSseEvent(res, "meta", {
          chatId,
          profile,
          webSearchUsed: webSearchResult.used,
          sources: webSearchResult.sources,
          assistantMessageId: newVersionRow.id,
          versionGroupId,
          versionIndex: nextVersionIndex,
          totalVersions: existingGroupVersions.length + 1,
        });
      }

      let accumulated = "";

      try {
        const result = await generateChatCompletion({
          profile,
          history: historyTurns,
          stream,
          signal: abortController.signal,
          extraSystemInstruction: webSearchResult.contextPromptBlock || undefined,
          onDelta: (delta) => {
            accumulated += delta;
            if (stream && !res.writableEnded) {
              writeSseEvent(res, "delta", {
                messageId: newVersionRow.id,
                delta,
              });
            }
          },
        });

        const sourcesJsonValue =
          webSearchResult.sources.length > 0 ? JSON.stringify(webSearchResult.sources) : null;

        const [completedRow] = await db
          .update(genaiMessages)
          .set({
            content: result.content,
            status: "completed",
            providerRequestId: result.providerRequestId,
            errorCode: null,
            sourcesJson: sourcesJsonValue,
            updatedAt: new Date(),
          })
          .where(eq(genaiMessages.id, newVersionRow.id))
          .returning();

        await db
          .update(genaiChats)
          .set({
            profile,
            lastMessagePreview: buildPreview(result.content),
            lastMessageAt: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(genaiChats.id, chatId));

        await recordUsageEvent({
          userId,
          chatId,
          profile,
          status: "completed",
          promptTokens: result.usage.promptTokens,
          completionTokens: result.usage.completionTokens,
          totalTokens: result.usage.totalTokens,
          latencyMs: result.latencyMs,
        });

        const serialized = {
          id: completedRow.id,
          chatId,
          role: "assistant" as const,
          content: completedRow.content,
          status: "completed" as const,
          profile,
          parentMessageId: completedRow.parentMessageId ?? null,
          versionGroupId,
          versionIndex: nextVersionIndex,
          totalVersions: existingGroupVersions.length + 1,
          isActiveVersion: true,
          errorCode: null,
          feedback: null,
          sources: webSearchResult.sources,
          createdAt: completedRow.createdAt.toISOString(),
          updatedAt: completedRow.updatedAt.toISOString(),
        };

        if (stream) {
          writeSseEvent(res, "done", {
            chatId,
            webSearchUsed: webSearchResult.used,
            sources: webSearchResult.sources,
            message: serialized,
          });
          res.end();
          return;
        }

        return res.json({ success: true, data: { message: serialized } });
      } catch (genErr: unknown) {
        const aiErr =
          genErr instanceof GenAiServiceError
            ? genErr
            : new GenAiServiceError(
                "INTERNAL_ERROR",
                500,
                "Yanıt yeniden oluşturulamadı.",
                "internal_error"
              );

        const isCancelled = aiErr.code === "CLIENT_CANCELLED";

        await db
          .update(genaiMessages)
          .set({
            content: accumulated,
            status: isCancelled ? "cancelled" : "failed",
            errorCode: aiErr.code,
            updatedAt: new Date(),
          })
          .where(eq(genaiMessages.id, newVersionRow.id));

        await recordUsageEvent({
          userId,
          chatId,
          profile,
          status: isCancelled ? "cancelled" : "failed",
          errorClass: aiErr.errorClass,
        });

        if (stream) {
          if (!res.writableEnded) {
            writeSseEvent(res, isCancelled ? "cancelled" : "error", {
              messageId: newVersionRow.id,
              code: aiErr.code,
              message: aiErr.userMessage,
              partialContent: accumulated,
            });
            res.end();
          }
          return;
        }

        return sendError(res, aiErr.statusCode, aiErr.code, aiErr.userMessage);
      }
    } finally {
      req.off("aborted", onClientClose);
      res.off("close", onClientClose);
      quota.release();
    }
  }
);

// Activate a specific regenerated version
genaiRouter.patch(
  "/chats/:chatId/messages/:messageId/activate-version",
  async (req: Request, res: Response) => {
    const chatId = parsePositiveInt(req.params.chatId);
    const messageId = parsePositiveInt(req.params.messageId);
    if (!chatId || !messageId) {
      return sendError(res, 404, "MESSAGE_NOT_FOUND", "Mesaj bulunamadı.");
    }

    try {
      const userId = req.user!.userId;
      const rows: GenAiMessageRow[] = await db
        .select()
        .from(genaiMessages)
        .where(
          and(
            eq(genaiMessages.id, messageId),
            eq(genaiMessages.chatId, chatId),
            eq(genaiMessages.userId, userId)
          )
        )
        .limit(1);

      if (rows.length === 0 || !rows[0].versionGroupId) {
        return sendError(res, 404, "MESSAGE_NOT_FOUND", "Sürüm bulunamadı.");
      }

      const groupId = rows[0].versionGroupId;
      await db
        .update(genaiMessages)
        .set({ isActiveVersion: false, updatedAt: new Date() })
        .where(and(eq(genaiMessages.chatId, chatId), eq(genaiMessages.versionGroupId, groupId)));

      await db
        .update(genaiMessages)
        .set({ isActiveVersion: true, updatedAt: new Date() })
        .where(eq(genaiMessages.id, messageId));

      return res.json({ success: true, data: { activeMessageId: messageId } });
    } catch {
      return sendError(res, 500, "VERSION_SWITCH_FAILED", "Yanıt sürümü değiştirilemedi.");
    }
  }
);

// --- 4. MESSAGE FEEDBACK ---

const FeedbackSchema = z
  .object({
    rating: z.enum(["like", "dislike"]).nullable(),
  })
  .strict();

genaiRouter.post("/messages/:messageId/feedback", async (req: Request, res: Response) => {
  const messageId = parsePositiveInt(req.params.messageId);
  if (!messageId) {
    return sendError(res, 404, "MESSAGE_NOT_FOUND", "Mesaj bulunamadı.");
  }

  const parsed = FeedbackSchema.safeParse(req.body);
  if (!parsed.success) {
    return sendError(res, 400, "VALIDATION_ERROR", "Geçersiz geri bildirim değeri.");
  }

  try {
    const userId = req.user!.userId;
    const msgRows: GenAiMessageRow[] = await db
      .select()
      .from(genaiMessages)
      .where(and(eq(genaiMessages.id, messageId), eq(genaiMessages.userId, userId)))
      .limit(1);

    if (msgRows.length === 0 || msgRows[0].role !== "assistant") {
      return sendError(res, 404, "MESSAGE_NOT_FOUND", "Mesaj bulunamadı.");
    }

    if (parsed.data.rating === null) {
      await db
        .delete(genaiFeedback)
        .where(and(eq(genaiFeedback.messageId, messageId), eq(genaiFeedback.userId, userId)));
      return res.json({ success: true, data: { messageId, rating: null } });
    }

    const existing = await db
      .select()
      .from(genaiFeedback)
      .where(and(eq(genaiFeedback.messageId, messageId), eq(genaiFeedback.userId, userId)))
      .limit(1);

    if (existing.length > 0) {
      await db
        .update(genaiFeedback)
        .set({ rating: parsed.data.rating })
        .where(eq(genaiFeedback.id, existing[0].id));
    } else {
      await db.insert(genaiFeedback).values({
        messageId,
        userId,
        rating: parsed.data.rating,
      });
    }

    return res.json({
      success: true,
      data: { messageId, rating: parsed.data.rating },
    });
  } catch {
    return sendError(res, 500, "FEEDBACK_FAILED", "Geri bildirim kaydedilemedi.");
  }
});

// --- 4.5 FAST INLINE ASSISTANT (NO CHAT HISTORY POLLUTION) ---

const AssistActionEnum = z.enum([
  "generate_post",
  "rewrite_post",
  "suggest_hashtags",
  "generate_bio",
  "story_caption",
]);

const AssistToneEnum = z.enum([
  "samimi",
  "mizahi",
  "profesyonel",
  "bilgilendirici",
  "duyuru",
]);

const AssistRewriteModeEnum = z.enum([
  "fix_grammar",
  "improve",
  "shorten",
  "expand",
  "make_funny",
]);

const AssistModelProfileEnum = z.enum([
  "huwen-1.1",
  "huwen-1.9",
  "fast",
  "advanced",
]);

const AssistRequestSchema = z
  .object({
    action: AssistActionEnum,
    prompt: z.string().trim().max(1500, "İstem en fazla 1500 karakter olabilir.").optional(),
    currentText: z.string().trim().max(4000, "Mevcut metin en fazla 4000 karakter olabilir.").optional(),
    tone: AssistToneEnum.optional().default("samimi"),
    rewriteMode: AssistRewriteModeEnum.optional(),
    modelProfile: AssistModelProfileEnum.optional().default("huwen-1.1"),
  })
  .strict();

type AssistAction = z.infer<typeof AssistActionEnum>;
type AssistTone = z.infer<typeof AssistToneEnum>;
type AssistRewriteMode = z.infer<typeof AssistRewriteModeEnum>;

const TONE_GUIDANCE: Record<AssistTone, string> = {
  samimi: "Samimi, sıcak, doğal ve gençlerin günlük konuşma diline yakın (abartısız) bir üslup kullan.",
  mizahi: "Esprili, zeki, güldüren ama saygılı ve doğal bir mizah dili kullan.",
  profesyonel: "Net, derli toplu, güven veren ve profesyonel bir üslup kullan.",
  bilgilendirici: "Açık, öğretici, somut ve kolay okunan bilgilendirici bir üslup kullan.",
  duyuru: "Dikkat çekici, net, aksiyon odaklı ve önemli bilgileri öne çıkaran bir duyuru üslubu kullan.",
};

const REWRITE_GUIDANCE: Record<AssistRewriteMode, string> = {
  fix_grammar: "Sadece yazım, noktalama ve anlatım bozukluklarını düzelt; anlamı ve üslubu koru.",
  improve: "Metni daha akıcı, doğal ve etkileyici hale getir; gereksiz tekrarları temizle.",
  shorten: "Ana fikri kaybetmeden metni belirgin şekilde kısalt ve vurucu hale getir.",
  expand: "Mevcut fikri bozmadan biraz daha zenginleştir, akıcı detay ve doğal bir kapanış ekle.",
  make_funny: "Ana fikri koruyarak metne akıllı, doğal ve samimi bir mizah dokunuşu kat.",
};

function buildAssistSystemInstruction(
  action: AssistAction,
  tone: AssistTone,
  rewriteMode?: AssistRewriteMode
): string {
  const baseRules = [
    "Sen Genç Sosyal platformunun satır içi hızlı yazım asistanısın.",
    "Çıktını SADECE geçerli bir JSON nesnesi olarak döndür: {\"text\": \"...\", \"hashtags\": [\"#etiket1\", \"#etiket2\"]}.",
    "JSON dışında hiçbir açıklama, markdown kod bloğu, ön söz veya robotik giriş cümlesi ('İşte metniniz:', 'Tabii ki:', 'Aşağıda bulabilirsiniz:') YAZMA.",
    "Metnin içine tırnak işareti sarması koyma; doğrudan yayınlanmaya hazır temiz Türkçe metin ver.",
    "Genç Sosyal topluluk kurallarına uy; hakaret, nefret söylemi, spam veya zararlı içerik üretme.",
    `Üslup: ${TONE_GUIDANCE[tone]}`,
  ];

  if (action === "generate_post") {
    baseRules.push(
      "Görev: Verilen fikir veya konudan Genç Sosyal akışında paylaşılmaya hazır, doğal ve etkileşim alan bir gönderi metni yaz (en fazla 900 karakter). Metin gövdesinin sonuna etiket yığma; en uygun 3-5 Türkçe etiketi sadece 'hashtags' dizisine yaz."
    );
  } else if (action === "rewrite_post") {
    baseRules.push(
      `Görev: Kullanıcının mevcut gönderi metnini yeniden düzenle (en fazla 1400 karakter). ${
        rewriteMode ? REWRITE_GUIDANCE[rewriteMode] : REWRITE_GUIDANCE.improve
      } Metinle uyumlu 2-4 Türkçe etiketi 'hashtags' dizisine yaz.`
    );
  } else if (action === "suggest_hashtags") {
    baseRules.push(
      "Görev: Verilen metin veya konu için Genç Sosyal'de keşfedilebilirliği artıracak 5-8 adet özgün, alakalı Türkçe hashtag öner. 'hashtags' dizisini '#etiket' biçiminde boşluksuz doldur, 'text' alanını boş string (\"\") bırak."
    );
  } else if (action === "generate_bio") {
    baseRules.push(
      "Görev: Kullanıcının ilgi alanları veya kısa tarifine göre etkileyici, samimi ve özgün bir Genç Sosyal profil biyografisi yaz. Kesinlikle EN FAZLA 155 karakter olsun. 'hashtags' dizisini boş ([]) bırak."
    );
  } else if (action === "story_caption") {
    baseRules.push(
      "Görev: Hikâye (Story) görselinin üzerine veya altına konacak 1-2 satırlık, çok vurucu ve doğal bir söz/başlık yaz. Kesinlikle EN FAZLA 130 karakter olsun. İstersen 1-2 kısa etiketi 'hashtags' dizisine ekleyebilirsin."
    );
  }

  return baseRules.join("\n");
}

function stripRoboticPreamble(raw: string): string {
  let cleaned = raw.trim();
  // Remove leading/trailing markdown code fences if any leaked into text
  cleaned = cleaned.replace(/^```(?:json|text|markdown)?\s*/i, "").replace(/\s*```$/i, "").trim();
  // Remove common robotic Turkish intros
  cleaned = cleaned
    .replace(
      /^(?:işte\s+(?:gönderi\s+metniniz|önerilen\s+metin|düzenlenmiş\s+metin|biyografiniz|hik[aâ]ye\s+başlığınız|metniniz|yanıtınız)\s*[:：-]\s*|tabii(?:\s+ki)?[,!.]?\s*işte[^:\n]*[:：]\s*|elbette[,!.]?\s*işte[^:\n]*[:：]\s*)/i,
      ""
    )
    .trim();
  // Strip wrapping quotes if the entire text is quoted
  if (
    (cleaned.startsWith('"') && cleaned.endsWith('"')) ||
    (cleaned.startsWith("“") && cleaned.endsWith("”"))
  ) {
    cleaned = cleaned.slice(1, -1).trim();
  }
  return cleaned;
}

function normalizeHashtagList(rawTags: unknown): string[] {
  const items: string[] = [];
  if (Array.isArray(rawTags)) {
    for (const item of rawTags) {
      if (typeof item === "string") items.push(item);
    }
  } else if (typeof rawTags === "string") {
    items.push(...rawTags.split(/[\s,;]+/));
  }

  const seen = new Set<string>();
  const normalized: string[] = [];

  for (const candidate of items) {
    const body = candidate
      .trim()
      .replace(/^#+/, "")
      .replace(/[^a-zA-Z0-9ğüşıöçĞÜŞİÖÇ_]/g, "");
    if (!body || body.length < 2 || body.length > 36) continue;
    const key = body.toLocaleLowerCase("tr-TR");
    if (seen.has(key)) continue;
    seen.add(key);
    normalized.push(`#${body}`);
    if (normalized.length >= 8) break;
  }

  return normalized;
}

function parseAssistOutput(
  rawContent: string,
  action: AssistAction
): { text: string; hashtags: string[] } {
  const trimmed = rawContent.trim();
  const unfenced = trimmed
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  let parsedObj: Record<string, unknown> | null = null;
  try {
    const candidate = JSON.parse(unfenced);
    if (candidate && typeof candidate === "object" && !Array.isArray(candidate)) {
      parsedObj = candidate as Record<string, unknown>;
    }
  } catch {
    // Try extracting the first JSON object block if extra text surrounds it
    const firstBrace = unfenced.indexOf("{");
    const lastBrace = unfenced.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      try {
        const slice = unfenced.slice(firstBrace, lastBrace + 1);
        const candidate = JSON.parse(slice);
        if (candidate && typeof candidate === "object" && !Array.isArray(candidate)) {
          parsedObj = candidate as Record<string, unknown>;
        }
      } catch {
        parsedObj = null;
      }
    }
  }

  let text = "";
  let hashtags: string[] = [];

  if (parsedObj) {
    text = typeof parsedObj.text === "string" ? stripRoboticPreamble(parsedObj.text) : "";
    hashtags = normalizeHashtagList(parsedObj.hashtags);
  } else {
    const cleanedPlain = stripRoboticPreamble(unfenced);
    const extractedTags = cleanedPlain.match(/#[a-zA-Z0-9ğüşıöçĞÜŞİÖÇ_]{2,36}/g) || [];
    hashtags = normalizeHashtagList(extractedTags);
    text = action === "suggest_hashtags" ? "" : cleanedPlain;
  }

  if (action === "suggest_hashtags") {
    if (hashtags.length === 0 && text) {
      hashtags = normalizeHashtagList(text.match(/#[a-zA-Z0-9ğüşıöçĞÜŞİÖÇ_]{2,36}/g) || text.split(/[\s,\n]+/));
    }
    text = "";
  } else if (action === "generate_bio") {
    hashtags = [];
    if (text.length > 160) {
      text = text.slice(0, 157).trimEnd() + "...";
    }
  } else if (action === "story_caption") {
    if (text.length > 180) {
      text = text.slice(0, 177).trimEnd() + "...";
    }
  } else if (text.length > 1900) {
    text = text.slice(0, 1900).trimEnd();
  }

  return { text, hashtags };
}

genaiRouter.post("/assist", async (req: Request, res: Response) => {
  const forbiddenKey = hasForbiddenClientKeys(req.body);
  if (forbiddenKey) {
    return sendError(
      res,
      400,
      "FORBIDDEN_PARAMETER",
      "İstekte izin verilmeyen bir parametre bulunuyor."
    );
  }

  const parsed = AssistRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    return sendError(
      res,
      400,
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message || "Asistan isteği geçersiz."
    );
  }

  const { action, prompt, currentText, tone, rewriteMode, modelProfile } = parsed.data;
  const cleanPrompt = prompt?.trim() || "";
  const cleanCurrentText = currentText?.trim() || "";

  if ((action === "rewrite_post" || action === "suggest_hashtags") && !cleanCurrentText && !cleanPrompt) {
    return sendError(
      res,
      400,
      "VALIDATION_ERROR",
      "Düzenlemek veya etiket önermek için önce bir metin yazmalısın."
    );
  }

  if (
    (action === "generate_post" || action === "generate_bio" || action === "story_caption") &&
    !cleanPrompt &&
    !cleanCurrentText
  ) {
    return sendError(
      res,
      400,
      "VALIDATION_ERROR",
      "Lütfen ne hakkında yazmak istediğini kısaca belirt."
    );
  }

  const userId = req.user!.userId;
  const adminConfig = await getGenAiAdminRuntimeConfig();

  const internalProfile: GenAiProfile =
    modelProfile === "huwen-1.9" || modelProfile === "advanced" ? "advanced" : "fast";
  const publicModelProfile = internalProfile === "advanced" ? "huwen-1.9" : "huwen-1.1";

  const quota = await acquireRequestQuota(userId, internalProfile, adminConfig);
  if (!quota.ok) {
    await recordUsageEvent({
      userId,
      chatId: null,
      profile: internalProfile,
      status: "rate_limited",
      errorClass: quota.code,
    });
    return sendError(res, quota.status, quota.code, quota.message, {
      retryAfterSec: quota.retryAfterSec,
      resetAt: quota.resetAt,
    });
  }

  const abortController = new AbortController();
  const onClientClose = () => {
    if (!res.writableEnded) {
      abortController.abort("client_disconnected");
    }
  };
  req.on("aborted", onClientClose);
  res.on("close", onClientClose);

  try {
    const userPromptParts: string[] = [];
    if (action === "generate_post") {
      userPromptParts.push(`Konu / Fikir: ${cleanPrompt || cleanCurrentText}`);
      if (cleanPrompt && cleanCurrentText) {
        userPromptParts.push(`Mevcut taslak notu: ${cleanCurrentText}`);
      }
    } else if (action === "rewrite_post") {
      userPromptParts.push(`Mevcut gönderi metni:\n${cleanCurrentText || cleanPrompt}`);
      if (cleanPrompt && cleanCurrentText) {
        userPromptParts.push(`Ek istek: ${cleanPrompt}`);
      }
    } else if (action === "suggest_hashtags") {
      userPromptParts.push(`İçerik:\n${cleanCurrentText || cleanPrompt}`);
    } else if (action === "generate_bio") {
      if (cleanPrompt) userPromptParts.push(`İlgi alanları / kendini tanıtım notu: ${cleanPrompt}`);
      if (cleanCurrentText) userPromptParts.push(`Mevcut biyografi: ${cleanCurrentText}`);
    } else if (action === "story_caption") {
      if (cleanPrompt) userPromptParts.push(`Hikâye konusu / atmosferi: ${cleanPrompt}`);
      if (cleanCurrentText) userPromptParts.push(`Mevcut hikâye metni: ${cleanCurrentText}`);
    }

    const result = await generateChatCompletion({
      profile: internalProfile,
      history: [{ role: "user", content: userPromptParts.join("\n\n") }],
      stream: false,
      signal: abortController.signal,
      extraSystemInstruction: buildAssistSystemInstruction(action, tone, rewriteMode),
      maxTokensOverride: action === "generate_bio" || action === "story_caption" ? 320 : 700,
      temperatureOverride: tone === "mizahi" ? 0.8 : internalProfile === "advanced" ? 0.7 : 0.6,
    });

    const parsedOutput = parseAssistOutput(result.content, action);
    if (!parsedOutput.text && parsedOutput.hashtags.length === 0) {
      throw new GenAiServiceError(
        "PROVIDER_EMPTY_RESPONSE",
        502,
        "Öneri oluşturulamadı. Lütfen tekrar dene.",
        "empty_assist_response"
      );
    }

    await recordUsageEvent({
      userId,
      chatId: null,
      profile: internalProfile,
      status: "completed",
      promptTokens: result.usage.promptTokens,
      completionTokens: result.usage.completionTokens,
      totalTokens: result.usage.totalTokens,
      latencyMs: result.latencyMs,
    });

    const updatedUsage = await computeUserDailyUsage(userId, adminConfig).catch(() => null);
    const remainingDailyLimit = updatedUsage
      ? Math.max(0, updatedUsage.remainingUnits)
      : undefined;

    return res.json({
      success: true,
      data: {
        text: parsedOutput.text,
        hashtags: parsedOutput.hashtags,
        remainingDailyLimit,
        modelProfile: publicModelProfile,
      },
    });
  } catch (err: unknown) {
    const isServiceErr = err instanceof GenAiServiceError;
    const statusCode = isServiceErr ? err.statusCode : 502;
    const code = isServiceErr ? err.code : "ASSIST_FAILED";
    const message = isServiceErr
      ? err.userMessage
      : "Genç AI şu anda öneri üretemedi. Lütfen tekrar dene.";

    await recordUsageEvent({
      userId,
      chatId: null,
      profile: internalProfile,
      status: code === "CLIENT_CANCELLED" ? "cancelled" : "failed",
      errorClass: isServiceErr ? err.errorClass : "unknown_error",
    });

    if (!res.writableEnded) {
      return sendError(res, statusCode, code, message);
    }
    return;
  } finally {
    req.off("aborted", onClientClose);
    res.off("close", onClientClose);
    quota.release();
  }
});

// --- 5. ADMIN CONTROLS, STATS & SERVER HEALTH CHECK ---

genaiRouter.get("/admin/config", requireRole("ADMIN"), async (_req: Request, res: Response) => {
  try {
    const view = await getAdminGenAiConfigView();
    return res.json({ success: true, data: view });
  } catch {
    return sendError(res, 500, "ADMIN_CONFIG_FAILED", "Yönetici yapılandırması alınamadı.");
  }
});

const AdminPatchConfigSchema = z
  .object({
    status: z.enum(["enabled", "maintenance", "disabled"]).optional(),
    fastEnabled: z.boolean().optional(),
    advancedEnabled: z.boolean().optional(),
    defaultProfile: ProfileEnum.optional(),
    dailyLimit: z.number().int().min(1).max(5000).optional(),
    perMinuteLimit: z.number().int().min(1).max(120).optional(),
    fastCostWeight: z.number().int().min(1).max(10).optional(),
    advancedCostWeight: z.number().int().min(1).max(10).optional(),
    maxInputChars: z.number().int().min(200).max(20000).optional(),
    maxOutputTokens: z.number().int().min(128).max(8192).optional(),
    requestTimeoutMs: z.number().int().min(5000).max(120000).optional(),
    maxConcurrentPerUser: z.number().int().min(1).max(10).optional(),
    maintenanceMessage: z.string().trim().max(400).optional(),
    customErrorMessage: z.string().trim().max(400).optional(),
  })
  .strict();

genaiRouter.patch("/admin/config", requireRole("ADMIN"), async (req: Request, res: Response) => {
  const forbiddenKey = hasForbiddenClientKeys(req.body);
  if (forbiddenKey) {
    return sendError(res, 400, "FORBIDDEN_PARAMETER", "Sunucu gizli alanları bu uç noktadan değiştirilemez.");
  }

  const parsed = AdminPatchConfigSchema.safeParse(req.body);
  if (!parsed.success) {
    return sendError(res, 400, "VALIDATION_ERROR", "Yönetici ayarları geçersiz.");
  }

  try {
    const adminUserId = req.user!.userId;
    const updated = await saveGenAiAdminRuntimeConfig(parsed.data, adminUserId);

    // Record audit log entry (no secrets, no chat text)
    try {
      await db.insert(adminAuditLogs).values({
        adminUserId,
        action: "GENAI_CONFIG_UPDATED",
        targetType: "genai_config",
        targetId: "global",
        metadata: {
          status: updated.status,
          fastEnabled: updated.fastEnabled,
          advancedEnabled: updated.advancedEnabled,
          defaultProfile: updated.defaultProfile,
          dailyLimit: updated.dailyLimit,
          perMinuteLimit: updated.perMinuteLimit,
          maxInputChars: updated.maxInputChars,
          maxOutputTokens: updated.maxOutputTokens,
          requestTimeoutMs: updated.requestTimeoutMs,
        },
      });
    } catch {
      // Non-fatal audit insert
    }

    const view = await getAdminGenAiConfigView();
    return res.json({ success: true, data: view });
  } catch {
    return sendError(res, 500, "ADMIN_CONFIG_UPDATE_FAILED", "Yönetici ayarları kaydedilemedi.");
  }
});

genaiRouter.get("/admin/stats", requireRole("ADMIN"), async (_req: Request, res: Response) => {
  try {
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const events: GenAiUsageEventRow[] = await db
      .select()
      .from(genaiUsageEvents)
      .where(gte(genaiUsageEvents.createdAt, sevenDaysAgo))
      .orderBy(desc(genaiUsageEvents.createdAt))
      .limit(5000);

    let totalRequests7d = 0;
    let totalRequests24h = 0;
    let completedCount = 0;
    let failedCount = 0;
    let cancelledCount = 0;
    let rateLimitedCount = 0;
    let fastCount = 0;
    let advancedCount = 0;
    let totalLatency = 0;
    let latencySamples = 0;
    let totalPromptTokens = 0;
    let totalCompletionTokens = 0;
    let totalTokens = 0;
    let tokenReportedCount = 0;

    const perUserMap = new Map<
      number,
      { userId: number; requests24h: number; rateLimited24h: number; failed24h: number }
    >();

    for (const ev of events) {
      totalRequests7d++;
      const isLast24h = ev.createdAt >= oneDayAgo;
      if (isLast24h) totalRequests24h++;

      if (ev.status === "completed") completedCount++;
      else if (ev.status === "failed") failedCount++;
      else if (ev.status === "cancelled") cancelledCount++;
      else if (ev.status === "rate_limited") rateLimitedCount++;

      if (ev.profile === "advanced") advancedCount++;
      else fastCount++;

      if (typeof ev.latencyMs === "number" && ev.latencyMs >= 0) {
        totalLatency += ev.latencyMs;
        latencySamples++;
      }

      if (typeof ev.totalTokens === "number") {
        totalTokens += ev.totalTokens;
        totalPromptTokens += ev.promptTokens || 0;
        totalCompletionTokens += ev.completionTokens || 0;
        tokenReportedCount++;
      }

      if (isLast24h) {
        const entry = perUserMap.get(ev.userId) || {
          userId: ev.userId,
          requests24h: 0,
          rateLimited24h: 0,
          failed24h: 0,
        };
        entry.requests24h++;
        if (ev.status === "rate_limited") entry.rateLimited24h++;
        if (ev.status === "failed") entry.failed24h++;
        perUserMap.set(ev.userId, entry);
      }
    }

    const topActiveUsers = Array.from(perUserMap.values())
      .sort((a, b) => b.rateLimited24h * 3 + b.requests24h - (a.rateLimited24h * 3 + a.requests24h))
      .slice(0, 10);

    const userIds = topActiveUsers.map((u) => u.userId);
    const usernameMap = new Map<number, string>();
    if (userIds.length > 0) {
      const userRows: Array<{ id: number; username: string }> = await db
        .select({ id: users.id, username: users.username })
        .from(users)
        .where(inArray(users.id, userIds));
      for (const u of userRows) {
        usernameMap.set(u.id, u.username);
      }
    }

    const totalChatsRows = await db
      .select({ total: sql<number>`count(*)::int` })
      .from(genaiChats);

    return res.json({
      success: true,
      data: {
        windowDays: 7,
        totalChats: Number(totalChatsRows[0]?.total || 0),
        totalRequests7d,
        totalRequests24h,
        completedCount,
        failedCount,
        cancelledCount,
        rateLimitedCount,
        errorRatePct:
          totalRequests7d > 0 ? Math.round((failedCount / totalRequests7d) * 1000) / 10 : 0,
        avgLatencyMs: latencySamples > 0 ? Math.round(totalLatency / latencySamples) : null,
        profileUsage: {
          fast: fastCount,
          advanced: advancedCount,
        },
        tokens: {
          reportedEvents: tokenReportedCount,
          promptTokens: totalPromptTokens,
          completionTokens: totalCompletionTokens,
          totalTokens,
        },
        abuseIndicators24h: topActiveUsers.map((u) => ({
          userId: u.userId,
          username: usernameMap.get(u.userId) || `kullanici-${u.userId}`,
          requests24h: u.requests24h,
          rateLimited24h: u.rateLimited24h,
          failed24h: u.failed24h,
        })),
      },
    });
  } catch {
    return sendError(res, 500, "ADMIN_STATS_FAILED", "Kullanım istatistikleri alınamadı.");
  }
});

genaiRouter.post("/admin/health-check", requireRole("ADMIN"), async (req: Request, res: Response) => {
  try {
    const result = await runServerHealthCheck();

    try {
      await db.insert(adminAuditLogs).values({
        adminUserId: req.user!.userId,
        action: "GENAI_HEALTH_CHECK",
        targetType: "genai_config",
        targetId: "health",
        metadata: {
          apiKeyConfigured: result.apiKeyConfigured,
          reachable: result.reachable,
          latencyMs: result.latencyMs,
          fastAvailable: result.profiles.fast.available,
          advancedAvailable: result.profiles.advanced.available,
        },
      });
    } catch {
      // Non-fatal audit insert
    }

    return res.json({
      success: true,
      data: result,
    });
  } catch {
    return sendError(res, 500, "HEALTH_CHECK_FAILED", "Durum kontrolü çalıştırılamadı.");
  }
});
