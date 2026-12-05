import { Router, Request, Response } from "express";
import { z } from "zod";
import { and, desc, eq, asc, ilike, gte, sql } from "drizzle-orm";
import { db } from "../../src/db/index.js";
import {
  genaiChats,
  genaiMessages,
  genaiFeedback,
  genaiUserPreferences,
  genaiUsageEvents,
  adminAuditLogs,
  users,
} from "../../src/db/schema.js";
import { requireAuth, requireRole, getUserId } from "../middleware/auth.js";
import { standardLimiter } from "../middleware/rateLimiter.js";
import {
  getGenAiSettings,
  updateGenAiSettings,
  getUserUsageSnapshot,
  acquireGenerationSlot,
  recordUsageEvent,
  getActiveConcurrencyStats,
  type GenAiProfile,
} from "../services/genaiConfigService.js";
import {
  generateChatCompletion,
  getProviderConfigReadiness,
  runProviderHealthCheck,
  GenAiProviderError,
} from "../services/genaiNvidiaService.js";

export const genaiRouter = Router();

const CURRENT_TOUR_VERSION = 1;

const profileEnum = z.enum(["fast", "advanced"]);

const createChatSchema = z
  .object({
    title: z.string().trim().min(1).max(120).optional(),
    profile: profileEnum.optional(),
  })
  .strict();

const updateChatSchema = z
  .object({
    title: z.string().trim().min(1).max(120).optional(),
    profile: profileEnum.optional(),
    isPinned: z.boolean().optional(),
    isArchived: z.boolean().optional(),
  })
  .strict();

const sendMessageSchema = z
  .object({
    content: z.string().trim().min(1, "Mesaj boş olamaz."),
    profile: profileEnum.optional(),
    stream: z.boolean().optional().default(true),
    editMessageId: z.number().int().positive().optional(),
  })
  .strict();

const regenerateSchema = z
  .object({
    profile: profileEnum.optional(),
    stream: z.boolean().optional().default(true),
  })
  .strict();

const feedbackSchema = z
  .object({
    rating: z.enum(["up", "down"]).nullable(),
  })
  .strict();

const onboardingUpdateSchema = z
  .object({
    onboardingStatus: z.enum(["not_started", "skipped", "completed"]).optional(),
    onboardingTourVersion: z.number().int().min(1).max(100).optional(),
    hideTourForever: z.boolean().optional(),
    defaultProfile: profileEnum.optional(),
  })
  .strict();

const adminSettingsUpdateSchema = z
  .object({
    serviceStatus: z.enum(["active", "maintenance", "disabled"]).optional(),
    fastEnabled: z.boolean().optional(),
    advancedEnabled: z.boolean().optional(),
    defaultProfile: profileEnum.optional(),
    dailyLimitPerUser: z.number().int().min(1).max(5000).optional(),
    minuteLimitPerUser: z.number().int().min(1).max(120).optional(),
    advancedWeight: z.number().int().min(1).max(10).optional(),
    maxMessageChars: z.number().int().min(200).max(20000).optional(),
    maxOutputTokens: z.number().int().min(128).max(8192).optional(),
    requestTimeoutMs: z.number().int().min(5000).max(120000).optional(),
    maxConcurrentRequests: z.number().int().min(1).max(200).optional(),
    maintenanceMessage: z.string().trim().min(1).max(400).optional(),
    customErrorMessage: z.string().trim().min(1).max(400).optional(),
  })
  .strict();

function parsePositiveInt(raw: string | string[] | undefined): number | null {
  const str = Array.isArray(raw) ? raw[0] : raw;
  if (!str || !/^\d{1,10}$/.test(str)) return null;
  const num = Number(str);
  return Number.isSafeInteger(num) && num > 0 ? num : null;
}

function buildAutoTitle(content: string): string {
  const cleaned = content.replace(/\s+/g, " ").trim();
  if (!cleaned) return "Yeni Sohbet";
  if (cleaned.length <= 52) return cleaned;
  const cut = cleaned.slice(0, 52);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > 20 ? cut.slice(0, lastSpace) : cut).trim()}…`;
}

function formatZodError(err: z.ZodError): string {
  const first = err.issues[0];
  if (!first) return "Geçersiz istek parametreleri.";
  if (first.code === "unrecognized_keys") {
    return "İzin verilmeyen istek parametreleri reddedildi.";
  }
  return first.message || "Geçersiz istek parametreleri.";
}

// All Genç AI endpoints require an authenticated Genç Sosyal session
genaiRouter.use(requireAuth);
genaiRouter.use(standardLimiter);

// --- 1. PUBLIC USER CONFIG (NO SECRETS, NO MODEL IDS, NO PROVIDER NAME, NO ALIASES) ---
genaiRouter.get("/config", async (_req: Request, res: Response) => {
  try {
    const settings = await getGenAiSettings();
    const readiness = getProviderConfigReadiness();

    const fastAvailable =
      settings.serviceStatus === "active" &&
      settings.fastEnabled &&
      readiness.apiKeyConfigured &&
      readiness.fastModelConfigured;

    const advancedAvailable =
      settings.serviceStatus === "active" &&
      settings.advancedEnabled &&
      readiness.apiKeyConfigured &&
      readiness.advancedModelConfigured;

    const anyConfigured =
      readiness.apiKeyConfigured &&
      (readiness.fastModelConfigured || readiness.advancedModelConfigured);

    const effectiveDefault: GenAiProfile =
      settings.defaultProfile === "advanced" && advancedAvailable
        ? "advanced"
        : fastAvailable
        ? "fast"
        : advancedAvailable
        ? "advanced"
        : settings.defaultProfile;

    res.json({
      success: true,
      data: {
        productName: "Genç AI",
        tagline: "Fikirlerini geliştir, öğren, üret ve keşfet.",
        serviceStatus: settings.serviceStatus,
        configured: anyConfigured,
        available: fastAvailable || advancedAvailable,
        maintenanceMessage: settings.maintenanceMessage,
        defaultProfile: effectiveDefault,
        currentTourVersion: CURRENT_TOUR_VERSION,
        limits: {
          maxMessageChars: settings.maxMessageChars,
          dailyLimitPerUser: settings.dailyLimitPerUser,
          minuteLimitPerUser: settings.minuteLimitPerUser,
          advancedWeight: settings.advancedWeight,
        },
        profiles: [
          {
            id: "fast" as const,
            label: "Hızlı Yanıt",
            shortLabel: "Hızlı",
            description: "Günlük sorular, kısa açıklamalar, hızlı fikirler ve pratik görevler için.",
            enabled: settings.fastEnabled,
            available: fastAvailable,
            quotaWeight: 1,
          },
          {
            id: "advanced" as const,
            label: "Derin Yanıt",
            shortLabel: "Derin",
            description: "Daha kapsamlı açıklama, çok aşamalı planlama, uzun metin ve karmaşık problem çözme için.",
            enabled: settings.advancedEnabled,
            available: advancedAvailable,
            quotaWeight: settings.advancedWeight,
          },
        ],
        capabilities: {
          streaming: true,
          attachments: false,
          imageInput: false,
          attachmentsNote:
            "Bu sürümde dosya ve görsel analizi henüz etkinleştirilmedi; yalnızca metin tabanlı sorular desteklenir.",
        },
        privacyNotice:
          "Genç AI yanıtları üretilirken mesajların güvenli sunucular üzerinden üçüncü taraf yapay zekâ işleme servisine iletilir. Şifre, doğrulama kodu veya kişisel hassas bilgilerini paylaşma. Sohbetlerini dilediğin zaman kalıcı olarak silebilirsin.",
      },
    });
  } catch (err) {
    console.error("[GenAI] GET /config error:", (err as Error)?.message);
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_ERROR", message: "Genç AI yapılandırması yüklenemedi." },
    });
  }
});

// --- 2. ONBOARDING & PREFERENCES ---
genaiRouter.get("/onboarding", async (req: Request, res: Response) => {
  try {
    const userId = getUserId(req);
    const settings = await getGenAiSettings();

    const rows = await db
      .select()
      .from(genaiUserPreferences)
      .where(eq(genaiUserPreferences.userId, userId))
      .limit(1);

    if (rows.length === 0) {
      res.json({
        success: true,
        data: {
          onboardingStatus: "not_started",
          onboardingTourVersion: 0,
          currentTourVersion: CURRENT_TOUR_VERSION,
          hideTourForever: false,
          defaultProfile: settings.defaultProfile,
          shouldShowWelcome: true,
          shouldShowTour: true,
        },
      });
      return;
    }

    const pref = rows[0];
    const isOutdatedVersion = pref.onboardingTourVersion < CURRENT_TOUR_VERSION;
    const shouldShowWelcome = pref.onboardingStatus === "not_started";
    const shouldShowTour =
      !pref.hideTourForever &&
      (pref.onboardingStatus === "not_started" ||
        (pref.onboardingStatus === "completed" && isOutdatedVersion));

    res.json({
      success: true,
      data: {
        onboardingStatus: pref.onboardingStatus,
        onboardingTourVersion: pref.onboardingTourVersion,
        currentTourVersion: CURRENT_TOUR_VERSION,
        hideTourForever: pref.hideTourForever,
        defaultProfile: pref.defaultProfile === "advanced" ? "advanced" : "fast",
        shouldShowWelcome,
        shouldShowTour,
        updatedAt: pref.updatedAt,
      },
    });
  } catch (err) {
    console.error("[GenAI] GET /onboarding error:", (err as Error)?.message);
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_ERROR", message: "Genç AI tercihleri alınamadı." },
    });
  }
});

genaiRouter.patch("/onboarding", async (req: Request, res: Response) => {
  const parsed = onboardingUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      error: { code: "VALIDATION_ERROR", message: formatZodError(parsed.error) },
    });
    return;
  }

  try {
    const userId = getUserId(req);
    const existing = await db
      .select()
      .from(genaiUserPreferences)
      .where(eq(genaiUserPreferences.userId, userId))
      .limit(1);

    const cur = existing[0];
    const nextStatus = parsed.data.onboardingStatus ?? cur?.onboardingStatus ?? "not_started";
    const nextVersion =
      parsed.data.onboardingTourVersion ??
      (nextStatus === "completed" ? CURRENT_TOUR_VERSION : cur?.onboardingTourVersion ?? 0);
    const nextHide = parsed.data.hideTourForever ?? cur?.hideTourForever ?? false;
    const nextProfile = parsed.data.defaultProfile ?? cur?.defaultProfile ?? "fast";

    await db
      .insert(genaiUserPreferences)
      .values({
        userId,
        onboardingStatus: nextStatus,
        onboardingTourVersion: nextVersion,
        hideTourForever: nextHide,
        defaultProfile: nextProfile,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: genaiUserPreferences.userId,
        set: {
          onboardingStatus: nextStatus,
          onboardingTourVersion: nextVersion,
          hideTourForever: nextHide,
          defaultProfile: nextProfile,
          updatedAt: new Date(),
        },
      });

    res.json({
      success: true,
      data: {
        onboardingStatus: nextStatus,
        onboardingTourVersion: nextVersion,
        currentTourVersion: CURRENT_TOUR_VERSION,
        hideTourForever: nextHide,
        defaultProfile: nextProfile,
      },
    });
  } catch (err) {
    console.error("[GenAI] PATCH /onboarding error:", (err as Error)?.message);
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_ERROR", message: "Tercihler güncellenemedi." },
    });
  }
});

// --- 3. USER USAGE SNAPSHOT ---
genaiRouter.get("/usage", async (req: Request, res: Response) => {
  try {
    const userId = getUserId(req);
    const usage = await getUserUsageSnapshot(userId);
    res.json({ success: true, data: usage });
  } catch (err) {
    console.error("[GenAI] GET /usage error:", (err as Error)?.message);
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_ERROR", message: "Kullanım bilgisi alınamadı." },
    });
  }
});

// --- 4. CHATS CRUD ---
genaiRouter.post("/chats", async (req: Request, res: Response) => {
  const parsed = createChatSchema.safeParse(req.body || {});
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      error: { code: "VALIDATION_ERROR", message: formatZodError(parsed.error) },
    });
    return;
  }

  try {
    const userId = getUserId(req);
    const settings = await getGenAiSettings();

    // Check user's saved default profile if not specified
    let chosenProfile: GenAiProfile = parsed.data.profile || settings.defaultProfile;
    if (!parsed.data.profile) {
      const [pref] = await db
        .select({ defaultProfile: genaiUserPreferences.defaultProfile })
        .from(genaiUserPreferences)
        .where(eq(genaiUserPreferences.userId, userId))
        .limit(1);
      if (pref?.defaultProfile === "fast" || pref?.defaultProfile === "advanced") {
        chosenProfile = pref.defaultProfile;
      }
    }

    // Fallback if chosen profile is disabled
    if (chosenProfile === "advanced" && !settings.advancedEnabled && settings.fastEnabled) {
      chosenProfile = "fast";
    } else if (chosenProfile === "fast" && !settings.fastEnabled && settings.advancedEnabled) {
      chosenProfile = "advanced";
    }

    const now = new Date();
    const [created] = await db
      .insert(genaiChats)
      .values({
        userId,
        title: parsed.data.title || "Yeni Sohbet",
        profile: chosenProfile,
        isPinned: false,
        isArchived: false,
        createdAt: now,
        updatedAt: now,
        lastMessageAt: now,
      })
      .returning();

    res.status(201).json({
      success: true,
      data: {
        ...created,
        lastMessagePreview: null,
      },
    });
  } catch (err) {
    console.error("[GenAI] POST /chats error:", (err as Error)?.message);
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_ERROR", message: "Yeni sohbet oluşturulamadı." },
    });
  }
});

genaiRouter.get("/chats", async (req: Request, res: Response) => {
  try {
    const userId = getUserId(req);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 25));
    const offset = Math.max(0, Number(req.query.offset) || 0);
    const search = typeof req.query.search === "string" ? req.query.search.trim().slice(0, 100) : "";
    const archivedParam = String(req.query.archived || "false").toLowerCase();

    const conditions = [eq(genaiChats.userId, userId)];
    if (archivedParam === "true") {
      conditions.push(eq(genaiChats.isArchived, true));
    } else if (archivedParam !== "all") {
      conditions.push(eq(genaiChats.isArchived, false));
    }
    if (search) {
      conditions.push(ilike(genaiChats.title, `%${search}%`));
    }

    const chats = await db
      .select()
      .from(genaiChats)
      .where(and(...conditions))
      .orderBy(desc(genaiChats.isPinned), desc(genaiChats.lastMessageAt), desc(genaiChats.id))
      .limit(limit + 1)
      .offset(offset);

    const hasMore = chats.length > limit;
    const sliced = hasMore ? chats.slice(0, limit) : chats;

    // Fetch last message previews cleanly for the page
    const previews = new Map<number, string>();
    if (sliced.length > 0) {
      for (const c of sliced) {
        const [lastMsg] = await db
          .select({ content: genaiMessages.content })
          .from(genaiMessages)
          .where(
            and(
              eq(genaiMessages.chatId, c.id),
              eq(genaiMessages.userId, userId),
              eq(genaiMessages.isActiveVersion, true)
            )
          )
          .orderBy(desc(genaiMessages.createdAt), desc(genaiMessages.id))
          .limit(1);
        if (lastMsg?.content) {
          const clean = lastMsg.content.replace(/\s+/g, " ").trim();
          previews.set(c.id, clean.length > 90 ? `${clean.slice(0, 90)}…` : clean);
        }
      }
    }

    res.json({
      success: true,
      data: {
        items: sliced.map((c: typeof genaiChats.$inferSelect) => ({
          ...c,
          lastMessagePreview: previews.get(c.id) || null,
        })),
        pagination: {
          limit,
          offset,
          hasMore,
        },
      },
    });
  } catch (err) {
    console.error("[GenAI] GET /chats error:", (err as Error)?.message);
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_ERROR", message: "Sohbet geçmişi yüklenemedi." },
    });
  }
});

genaiRouter.get("/chats/:chatId", async (req: Request, res: Response) => {
  const chatId = parsePositiveInt(req.params.chatId);
  if (!chatId) {
    res.status(404).json({
      success: false,
      error: { code: "NOT_FOUND", message: "Sohbet bulunamadı." },
    });
    return;
  }

  try {
    const userId = getUserId(req);
    const [chat] = await db
      .select()
      .from(genaiChats)
      .where(and(eq(genaiChats.id, chatId), eq(genaiChats.userId, userId)))
      .limit(1);

    if (!chat) {
      res.status(404).json({
        success: false,
        error: { code: "NOT_FOUND", message: "Sohbet bulunamadı." },
      });
      return;
    }

    const rawMessages = await db
      .select({
        id: genaiMessages.id,
        chatId: genaiMessages.chatId,
        role: genaiMessages.role,
        content: genaiMessages.content,
        status: genaiMessages.status,
        profile: genaiMessages.profile,
        parentMessageId: genaiMessages.parentMessageId,
        versionIndex: genaiMessages.versionIndex,
        isActiveVersion: genaiMessages.isActiveVersion,
        errorCode: genaiMessages.errorCode,
        createdAt: genaiMessages.createdAt,
        updatedAt: genaiMessages.updatedAt,
      })
      .from(genaiMessages)
      .where(and(eq(genaiMessages.chatId, chatId), eq(genaiMessages.userId, userId)))
      .orderBy(asc(genaiMessages.createdAt), asc(genaiMessages.id));

    const feedbackRows = await db
      .select({
        messageId: genaiFeedback.messageId,
        rating: genaiFeedback.rating,
      })
      .from(genaiFeedback)
      .where(eq(genaiFeedback.userId, userId));

    const feedbackMap = new Map<number, "up" | "down">();
    for (const f of feedbackRows) {
      if (f.rating === "up" || f.rating === "down") {
        feedbackMap.set(f.messageId, f.rating);
      }
    }

    // Group alternate versions by parentMessageId so frontend can let user inspect regenerated versions
    const versionGroups = new Map<number, Array<{ id: number; versionIndex: number; content: string; status: string; profile: string; createdAt: Date }>>();
    for (const m of rawMessages) {
      if (m.role === "assistant" && m.parentMessageId) {
        const list = versionGroups.get(m.parentMessageId) || [];
        list.push({
          id: m.id,
          versionIndex: m.versionIndex,
          content: m.content,
          status: m.status,
          profile: m.profile,
          createdAt: m.createdAt,
        });
        versionGroups.set(m.parentMessageId, list);
      }
    }

    const activeMessages = rawMessages
      .filter((m: any) => m.isActiveVersion)
      .map((m: any) => {
        const versions = m.role === "assistant" && m.parentMessageId
          ? versionGroups.get(m.parentMessageId) || []
          : [];
        return {
          ...m,
          feedback: feedbackMap.get(m.id) || null,
          versionCount: versions.length || 1,
          versions: versions.length > 1 ? versions : undefined,
        };
      });

    res.json({
      success: true,
      data: {
        chat,
        messages: activeMessages,
      },
    });
  } catch (err) {
    console.error("[GenAI] GET /chats/:chatId error:", (err as Error)?.message);
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_ERROR", message: "Sohbet detayları alınamadı." },
    });
  }
});

genaiRouter.patch("/chats/:chatId", async (req: Request, res: Response) => {
  const chatId = parsePositiveInt(req.params.chatId);
  if (!chatId) {
    res.status(404).json({
      success: false,
      error: { code: "NOT_FOUND", message: "Sohbet bulunamadı." },
    });
    return;
  }

  const parsed = updateChatSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      error: { code: "VALIDATION_ERROR", message: formatZodError(parsed.error) },
    });
    return;
  }

  try {
    const userId = getUserId(req);
    const [existing] = await db
      .select()
      .from(genaiChats)
      .where(and(eq(genaiChats.id, chatId), eq(genaiChats.userId, userId)))
      .limit(1);

    if (!existing) {
      res.status(404).json({
        success: false,
        error: { code: "NOT_FOUND", message: "Sohbet bulunamadı." },
      });
      return;
    }

    const updateSet: Record<string, any> = { updatedAt: new Date() };
    if (parsed.data.title !== undefined) updateSet.title = parsed.data.title;
    if (parsed.data.profile !== undefined) updateSet.profile = parsed.data.profile;
    if (parsed.data.isPinned !== undefined) updateSet.isPinned = parsed.data.isPinned;
    if (parsed.data.isArchived !== undefined) {
      updateSet.isArchived = parsed.data.isArchived;
      if (parsed.data.isArchived) updateSet.isPinned = false;
    }

    const [updated] = await db
      .update(genaiChats)
      .set(updateSet)
      .where(and(eq(genaiChats.id, chatId), eq(genaiChats.userId, userId)))
      .returning();

    res.json({ success: true, data: updated });
  } catch (err) {
    console.error("[GenAI] PATCH /chats/:chatId error:", (err as Error)?.message);
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_ERROR", message: "Sohbet güncellenemedi." },
    });
  }
});

genaiRouter.delete("/chats/:chatId", async (req: Request, res: Response) => {
  const chatId = parsePositiveInt(req.params.chatId);
  if (!chatId) {
    res.status(404).json({
      success: false,
      error: { code: "NOT_FOUND", message: "Sohbet bulunamadı." },
    });
    return;
  }

  try {
    const userId = getUserId(req);
    const deleted = await db
      .delete(genaiChats)
      .where(and(eq(genaiChats.id, chatId), eq(genaiChats.userId, userId)))
      .returning({ id: genaiChats.id });

    if (deleted.length === 0) {
      res.status(404).json({
        success: false,
        error: { code: "NOT_FOUND", message: "Sohbet bulunamadı." },
      });
      return;
    }

    res.json({
      success: true,
      data: { id: chatId, deleted: true },
    });
  } catch (err) {
    console.error("[GenAI] DELETE /chats/:chatId error:", (err as Error)?.message);
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_ERROR", message: "Sohbet silinemedi." },
    });
  }
});

// Helper to run generation (shared by send-message and regenerate)
async function executeGenerationResponse(params: {
  req: Request;
  res: Response;
  userId: number;
  chatId: number;
  profile: GenAiProfile;
  userMessageRow: any;
  assistantMessageRow: any;
  history: Array<{ role: "user" | "assistant"; content: string }>;
  wantStream: boolean;
  updatedChatTitle?: string;
  settings: Awaited<ReturnType<typeof getGenAiSettings>>;
  releaseSlot: () => void;
}) {
  const {
    req,
    res,
    userId,
    chatId,
    profile,
    userMessageRow,
    assistantMessageRow,
    history,
    wantStream,
    updatedChatTitle,
    settings,
    releaseSlot,
  } = params;

  const abortController = new AbortController();
  let clientDisconnected = false;

  const onClose = () => {
    if (!res.writableEnded) {
      clientDisconnected = true;
      abortController.abort(new Error("CLIENT_DISCONNECTED"));
    }
  };
  req.on("close", onClose);
  res.on("close", onClose);

  const sendSseEvent = (eventPayload: Record<string, unknown>) => {
    if (!res.writableEnded && !clientDisconnected) {
      res.write(`data: ${JSON.stringify(eventPayload)}\n\n`);
    }
  };

  if (wantStream) {
    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders?.();

    sendSseEvent({
      type: "meta",
      chatId,
      chatTitle: updatedChatTitle,
      profile,
      userMessage: {
        id: userMessageRow.id,
        role: userMessageRow.role,
        content: userMessageRow.content,
        status: userMessageRow.status,
        profile: userMessageRow.profile,
        createdAt: userMessageRow.createdAt,
      },
      assistantMessage: {
        id: assistantMessageRow.id,
        role: "assistant",
        content: "",
        status: "streaming",
        profile,
        parentMessageId: assistantMessageRow.parentMessageId,
        versionIndex: assistantMessageRow.versionIndex,
        createdAt: assistantMessageRow.createdAt,
      },
    });
  }

  let streamedSoFar = "";
  const startedAt = Date.now();

  try {
    const result = await generateChatCompletion({
      profile,
      history,
      maxOutputTokens: settings.maxOutputTokens,
      timeoutMs: settings.requestTimeoutMs,
      stream: wantStream,
      signal: abortController.signal,
      onDelta: wantStream
        ? (delta) => {
            streamedSoFar += delta;
            sendSseEvent({
              type: "delta",
              messageId: assistantMessageRow.id,
              delta,
            });
          }
        : undefined,
    });

    const now = new Date();
    const [completedMsg] = await db
      .update(genaiMessages)
      .set({
        content: result.content,
        status: "completed",
        providerRequestId: result.providerRequestId ? result.providerRequestId.slice(0, 128) : null,
        errorCode: null,
        updatedAt: now,
      })
      .where(eq(genaiMessages.id, assistantMessageRow.id))
      .returning();

    await db
      .update(genaiChats)
      .set({ lastMessageAt: now, updatedAt: now, profile })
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

    const usage = await getUserUsageSnapshot(userId, settings);

    if (wantStream) {
      sendSseEvent({
        type: "done",
        message: {
          id: completedMsg.id,
          chatId: completedMsg.chatId,
          role: completedMsg.role,
          content: completedMsg.content,
          status: completedMsg.status,
          profile: completedMsg.profile,
          parentMessageId: completedMsg.parentMessageId,
          versionIndex: completedMsg.versionIndex,
          createdAt: completedMsg.createdAt,
          updatedAt: completedMsg.updatedAt,
        },
        usage,
      });
      res.end();
    } else {
      res.status(200).json({
        success: true,
        data: {
          chatId,
          chatTitle: updatedChatTitle,
          userMessage: {
            id: userMessageRow.id,
            role: userMessageRow.role,
            content: userMessageRow.content,
            status: userMessageRow.status,
            profile: userMessageRow.profile,
            createdAt: userMessageRow.createdAt,
          },
          assistantMessage: {
            id: completedMsg.id,
            chatId: completedMsg.chatId,
            role: completedMsg.role,
            content: completedMsg.content,
            status: completedMsg.status,
            profile: completedMsg.profile,
            parentMessageId: completedMsg.parentMessageId,
            versionIndex: completedMsg.versionIndex,
            createdAt: completedMsg.createdAt,
            updatedAt: completedMsg.updatedAt,
          },
          usage,
        },
      });
    }
  } catch (err: any) {
    const latencyMs = Date.now() - startedAt;
    const isProviderErr = err instanceof GenAiProviderError;
    const errorClass = isProviderErr ? err.errorClass : "PROVIDER_ERROR";
    const isCancelled = errorClass === "CANCELLED" || clientDisconnected;
    const finalStatus = isCancelled ? "cancelled" : "failed";
    const partial =
      streamedSoFar ||
      (typeof err?.partialContent === "string" ? err.partialContent : "");

    const userFriendlyMsg = isCancelled
      ? "Yanıt üretimi durduruldu."
      : isProviderErr
      ? err.userMessage
      : settings.customErrorMessage;

    await db
      .update(genaiMessages)
      .set({
        content: partial,
        status: finalStatus,
        errorCode: isCancelled ? "CANCELLED" : errorClass,
        updatedAt: new Date(),
      })
      .where(eq(genaiMessages.id, assistantMessageRow.id));

    await recordUsageEvent({
      userId,
      chatId,
      profile,
      status: isCancelled ? "cancelled" : "failed",
      latencyMs,
      errorClass,
    });

    if (wantStream) {
      sendSseEvent({
        type: isCancelled ? "cancelled" : "error",
        messageId: assistantMessageRow.id,
        error: {
          code: errorClass,
          message: userFriendlyMsg,
        },
        partialContent: partial,
      });
      if (!res.writableEnded) {
        res.end();
      }
    } else {
      const statusCode = isProviderErr ? err.httpStatus : 502;
      res.status(statusCode === 499 ? 499 : statusCode).json({
        success: false,
        error: {
          code: errorClass,
          message: userFriendlyMsg,
        },
        data: {
          userMessageId: userMessageRow.id,
          assistantMessageId: assistantMessageRow.id,
          status: finalStatus,
        },
      });
    }
  } finally {
    req.off("close", onClose);
    res.off("close", onClose);
    releaseSlot();
  }
}

// --- 5. SEND MESSAGE & GENERATE RESPONSE (SSE OR JSON) ---
genaiRouter.post("/chats/:chatId/messages", async (req: Request, res: Response) => {
  const chatId = parsePositiveInt(req.params.chatId);
  if (!chatId) {
    res.status(404).json({
      success: false,
      error: { code: "NOT_FOUND", message: "Sohbet bulunamadı." },
    });
    return;
  }

  const parsed = sendMessageSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      error: { code: "VALIDATION_ERROR", message: formatZodError(parsed.error) },
    });
    return;
  }

  const userId = getUserId(req);
  const settings = await getGenAiSettings();

  // Check service status
  if (settings.serviceStatus === "disabled") {
    res.status(503).json({
      success: false,
      error: {
        code: "SERVICE_DISABLED",
        message: "Genç AI şu anda geçici olarak devre dışı bırakılmıştır.",
      },
    });
    return;
  }
  if (settings.serviceStatus === "maintenance") {
    res.status(503).json({
      success: false,
      error: {
        code: "SERVICE_MAINTENANCE",
        message: settings.maintenanceMessage,
      },
    });
    return;
  }

  // Message length check enforced on backend
  if (parsed.data.content.length > settings.maxMessageChars) {
    res.status(400).json({
      success: false,
      error: {
        code: "MESSAGE_TOO_LONG",
        message: `Mesajın en fazla ${settings.maxMessageChars} karakter olabilir.`,
      },
    });
    return;
  }

  // Ownership check
  const [chat] = await db
    .select()
    .from(genaiChats)
    .where(and(eq(genaiChats.id, chatId), eq(genaiChats.userId, userId)))
    .limit(1);

  if (!chat) {
    res.status(404).json({
      success: false,
      error: { code: "NOT_FOUND", message: "Sohbet bulunamadı." },
    });
    return;
  }

  const profile: GenAiProfile =
    parsed.data.profile || (chat.profile === "advanced" ? "advanced" : "fast");

  if (profile === "fast" && !settings.fastEnabled) {
    res.status(503).json({
      success: false,
      error: {
        code: "PROFILE_DISABLED",
        message: "Hızlı Yanıt modu şu anda kapalı. Derin Yanıt modunu seçebilirsin.",
      },
    });
    return;
  }
  if (profile === "advanced" && !settings.advancedEnabled) {
    res.status(503).json({
      success: false,
      error: {
        code: "PROFILE_DISABLED",
        message: "Derin Yanıt modu şu anda kapalı. Hızlı Yanıt modunu seçebilirsin.",
      },
    });
    return;
  }

  // Check provider readiness BEFORE consuming user quota or creating failed rows
  const readiness = getProviderConfigReadiness();
  const profileModelReady =
    profile === "advanced" ? readiness.advancedModelConfigured : readiness.fastModelConfigured;

  if (!readiness.apiKeyConfigured || !profileModelReady) {
    res.status(503).json({
      success: false,
      error: {
        code: !readiness.apiKeyConfigured ? "CONFIG_MISSING" : "MODEL_NOT_CONFIGURED",
        message: "Genç AI şu anda kullanılamıyor; yönetici yapılandırmayı kontrol etmeli.",
      },
    });
    return;
  }

  // Acquire concurrency + quota slot atomically
  const slot = await acquireGenerationSlot(userId, chatId, profile, settings);
  if (!slot.ok) {
    if (slot.code === "MINUTE_LIMIT_EXCEEDED" || slot.code === "DAILY_LIMIT_EXCEEDED") {
      await recordUsageEvent({
        userId,
        chatId,
        profile,
        status: "rate_limited",
        errorClass: slot.code,
      });
    }
    res.status(slot.status).json({
      success: false,
      error: {
        code: slot.code,
        message: slot.message,
        resetAt: slot.resetAt || null,
      },
    });
    return;
  }

  try {
    // Load existing active messages for context
    const existingMessages = await db
      .select()
      .from(genaiMessages)
      .where(
        and(
          eq(genaiMessages.chatId, chatId),
          eq(genaiMessages.userId, userId),
          eq(genaiMessages.isActiveVersion, true)
        )
      )
      .orderBy(asc(genaiMessages.createdAt), asc(genaiMessages.id));

    let contextSource = existingMessages;
    let userMessageRow: any;

    // Optional edit-and-resend flow for an existing user message
    if (parsed.data.editMessageId) {
      const targetIdx = existingMessages.findIndex(
        (m: typeof genaiMessages.$inferSelect) => m.id === parsed.data.editMessageId && m.role === "user"
      );
      if (targetIdx === -1) {
        slot.release();
        res.status(404).json({
          success: false,
          error: { code: "NOT_FOUND", message: "Düzenlenecek mesaj bulunamadı." },
        });
        return;
      }

      // Mark subsequent messages inactive to keep branch clean
      const toDeactivate = existingMessages
        .slice(targetIdx + 1)
        .map((m: typeof genaiMessages.$inferSelect) => m.id);
      for (const msgId of toDeactivate) {
        await db
          .update(genaiMessages)
          .set({ isActiveVersion: false, updatedAt: new Date() })
          .where(and(eq(genaiMessages.id, msgId), eq(genaiMessages.userId, userId)));
      }

      const [updatedUserMsg] = await db
        .update(genaiMessages)
        .set({
          content: parsed.data.content,
          profile,
          updatedAt: new Date(),
        })
        .where(eq(genaiMessages.id, parsed.data.editMessageId))
        .returning();

      userMessageRow = updatedUserMsg;
      contextSource = [...existingMessages.slice(0, targetIdx), updatedUserMsg];
    } else {
      const now = new Date();
      const [insertedUser] = await db
        .insert(genaiMessages)
        .values({
          chatId,
          userId,
          role: "user",
          content: parsed.data.content,
          status: "completed",
          profile,
          versionIndex: 1,
          isActiveVersion: true,
          createdAt: now,
          updatedAt: now,
        })
        .returning();
      userMessageRow = insertedUser;
      contextSource = [...existingMessages, insertedUser];
    }

    // Auto-title chat on first message if still default
    let updatedChatTitle = chat.title;
    if (existingMessages.length === 0 && (chat.title === "Yeni Sohbet" || !chat.title.trim())) {
      updatedChatTitle = buildAutoTitle(parsed.data.content);
      await db
        .update(genaiChats)
        .set({
          title: updatedChatTitle,
          profile,
          lastMessageAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(genaiChats.id, chatId));
    } else if (chat.profile !== profile) {
      await db
        .update(genaiChats)
        .set({ profile, updatedAt: new Date() })
        .where(eq(genaiChats.id, chatId));
    }

    const nowAssistant = new Date();
    const [assistantMessageRow] = await db
      .insert(genaiMessages)
      .values({
        chatId,
        userId,
        role: "assistant",
        content: "",
        status: "streaming",
        profile,
        parentMessageId: userMessageRow.id,
        versionIndex: 1,
        isActiveVersion: true,
        createdAt: nowAssistant,
        updatedAt: nowAssistant,
      })
      .returning();

    const history = contextSource
      .filter((m: typeof genaiMessages.$inferSelect) => m.status === "completed" && m.content.trim().length > 0)
      .map((m: typeof genaiMessages.$inferSelect) => ({
        role: (m.role === "assistant" ? "assistant" : "user") as "user" | "assistant",
        content: m.content,
      }));

    const acceptHeader = String(req.headers.accept || "");
    const wantStream = parsed.data.stream !== false && !acceptHeader.includes("application/json");

    await executeGenerationResponse({
      req,
      res,
      userId,
      chatId,
      profile,
      userMessageRow,
      assistantMessageRow,
      history,
      wantStream,
      updatedChatTitle,
      settings,
      releaseSlot: slot.release,
    });
  } catch (err) {
    slot.release();
    console.error("[GenAI] POST /chats/:chatId/messages unexpected error:", (err as Error)?.message);
    if (!res.headersSent) {
      res.status(500).json({
        success: false,
        error: { code: "INTERNAL_ERROR", message: "Mesaj işlenirken hata oluştu." },
      });
    }
  }
});

// --- 6. REGENERATE ASSISTANT MESSAGE (PRESERVES VERSION HISTORY) ---
genaiRouter.post("/chats/:chatId/messages/:messageId/regenerate", async (req: Request, res: Response) => {
  const chatId = parsePositiveInt(req.params.chatId);
  const messageId = parsePositiveInt(req.params.messageId);
  if (!chatId || !messageId) {
    res.status(404).json({
      success: false,
      error: { code: "NOT_FOUND", message: "Mesaj bulunamadı." },
    });
    return;
  }

  const parsed = regenerateSchema.safeParse(req.body || {});
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      error: { code: "VALIDATION_ERROR", message: formatZodError(parsed.error) },
    });
    return;
  }

  const userId = getUserId(req);
  const settings = await getGenAiSettings();

  if (settings.serviceStatus !== "active") {
    res.status(503).json({
      success: false,
      error: {
        code: settings.serviceStatus === "maintenance" ? "SERVICE_MAINTENANCE" : "SERVICE_DISABLED",
        message:
          settings.serviceStatus === "maintenance"
            ? settings.maintenanceMessage
            : "Genç AI şu anda devre dışı.",
      },
    });
    return;
  }

  const [chat] = await db
    .select()
    .from(genaiChats)
    .where(and(eq(genaiChats.id, chatId), eq(genaiChats.userId, userId)))
    .limit(1);

  if (!chat) {
    res.status(404).json({
      success: false,
      error: { code: "NOT_FOUND", message: "Sohbet bulunamadı." },
    });
    return;
  }

  const [targetMsg] = await db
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

  if (!targetMsg || targetMsg.role !== "assistant") {
    res.status(404).json({
      success: false,
      error: { code: "NOT_FOUND", message: "Yeniden oluşturulacak asistan mesajı bulunamadı." },
    });
    return;
  }

  const profile: GenAiProfile =
    parsed.data.profile || (chat.profile === "advanced" ? "advanced" : "fast");

  const readiness = getProviderConfigReadiness();
  const profileModelReady =
    profile === "advanced" ? readiness.advancedModelConfigured : readiness.fastModelConfigured;

  if (!readiness.apiKeyConfigured || !profileModelReady) {
    res.status(503).json({
      success: false,
      error: {
        code: !readiness.apiKeyConfigured ? "CONFIG_MISSING" : "MODEL_NOT_CONFIGURED",
        message: "Genç AI şu anda kullanılamıyor; yönetici yapılandırmayı kontrol etmeli.",
      },
    });
    return;
  }

  const slot = await acquireGenerationSlot(userId, chatId, profile, settings);
  if (!slot.ok) {
    res.status(slot.status).json({
      success: false,
      error: {
        code: slot.code,
        message: slot.message,
        resetAt: slot.resetAt || null,
      },
    });
    return;
  }

  try {
    const allChatMessages = await db
      .select()
      .from(genaiMessages)
      .where(and(eq(genaiMessages.chatId, chatId), eq(genaiMessages.userId, userId)))
      .orderBy(asc(genaiMessages.createdAt), asc(genaiMessages.id));

    // Find parent user message (either explicit parentMessageId or nearest preceding user message)
    let parentUserMsg: typeof genaiMessages.$inferSelect | undefined = targetMsg.parentMessageId
      ? allChatMessages.find((m: typeof genaiMessages.$inferSelect) => m.id === targetMsg.parentMessageId && m.role === "user")
      : undefined;

    if (!parentUserMsg) {
      const idx = allChatMessages.findIndex((m: typeof genaiMessages.$inferSelect) => m.id === targetMsg.id);
      for (let i = idx - 1; i >= 0; i--) {
        if (allChatMessages[i].role === "user" && allChatMessages[i].isActiveVersion) {
          parentUserMsg = allChatMessages[i];
          break;
        }
      }
    }

    if (!parentUserMsg) {
      slot.release();
      res.status(400).json({
        success: false,
        error: { code: "CONTEXT_MISSING", message: "Bu yanıt için kaynak kullanıcı mesajı bulunamadı." },
      });
      return;
    }

    // Build history up to and including parentUserMsg
    const parentIdx = allChatMessages.findIndex((m: typeof genaiMessages.$inferSelect) => m.id === parentUserMsg!.id);
    const history = allChatMessages
      .slice(0, parentIdx + 1)
      .filter((m: typeof genaiMessages.$inferSelect) => m.isActiveVersion && m.status === "completed" && m.content.trim().length > 0)
      .map((m: typeof genaiMessages.$inferSelect) => ({
        role: (m.role === "assistant" ? "assistant" : "user") as "user" | "assistant",
        content: m.content,
      }));

    // Compute next version index & deactivate previous versions for this parentMessageId (preserving history!)
    const siblingVersions = allChatMessages.filter(
      (m: typeof genaiMessages.$inferSelect) => m.role === "assistant" && (m.parentMessageId === parentUserMsg!.id || m.id === targetMsg.id)
    );
    const maxVersion = siblingVersions.reduce((acc: number, m: typeof genaiMessages.$inferSelect) => Math.max(acc, m.versionIndex || 1), 1);

    for (const sib of siblingVersions) {
      await db
        .update(genaiMessages)
        .set({
          isActiveVersion: false,
          parentMessageId: parentUserMsg.id,
          updatedAt: new Date(),
        })
        .where(eq(genaiMessages.id, sib.id));
    }

    const now = new Date();
    const [newAssistantRow] = await db
      .insert(genaiMessages)
      .values({
        chatId,
        userId,
        role: "assistant",
        content: "",
        status: "streaming",
        profile,
        parentMessageId: parentUserMsg.id,
        versionIndex: maxVersion + 1,
        isActiveVersion: true,
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    const acceptHeader = String(req.headers.accept || "");
    const wantStream = parsed.data.stream !== false && !acceptHeader.includes("application/json");

    await executeGenerationResponse({
      req,
      res,
      userId,
      chatId,
      profile,
      userMessageRow: parentUserMsg,
      assistantMessageRow: newAssistantRow,
      history,
      wantStream,
      updatedChatTitle: chat.title,
      settings,
      releaseSlot: slot.release,
    });
  } catch (err) {
    slot.release();
    console.error("[GenAI] Regenerate error:", (err as Error)?.message);
    if (!res.headersSent) {
      res.status(500).json({
        success: false,
        error: { code: "INTERNAL_ERROR", message: "Yanıt yeniden oluşturulamadı." },
      });
    }
  }
});

// Switch active regenerated version for a message group
genaiRouter.patch("/chats/:chatId/messages/:messageId/activate", async (req: Request, res: Response) => {
  const chatId = parsePositiveInt(req.params.chatId);
  const messageId = parsePositiveInt(req.params.messageId);
  if (!chatId || !messageId) {
    res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Mesaj bulunamadı." } });
    return;
  }

  try {
    const userId = getUserId(req);
    const [target] = await db
      .select()
      .from(genaiMessages)
      .where(
        and(
          eq(genaiMessages.id, messageId),
          eq(genaiMessages.chatId, chatId),
          eq(genaiMessages.userId, userId),
          eq(genaiMessages.role, "assistant")
        )
      )
      .limit(1);

    if (!target || !target.parentMessageId) {
      res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Mesaj sürümü bulunamadı." } });
      return;
    }

    await db
      .update(genaiMessages)
      .set({ isActiveVersion: false, updatedAt: new Date() })
      .where(
        and(
          eq(genaiMessages.chatId, chatId),
          eq(genaiMessages.userId, userId),
          eq(genaiMessages.parentMessageId, target.parentMessageId)
        )
      );

    await db
      .update(genaiMessages)
      .set({ isActiveVersion: true, updatedAt: new Date() })
      .where(eq(genaiMessages.id, target.id));

    res.json({ success: true, data: { activeMessageId: target.id } });
  } catch (err) {
    console.error("[GenAI] Activate version error:", (err as Error)?.message);
    res.status(500).json({ success: false, error: { code: "INTERNAL_ERROR", message: "Sürüm değiştirilemedi." } });
  }
});

// --- 7. MESSAGE FEEDBACK ---
genaiRouter.post("/messages/:messageId/feedback", async (req: Request, res: Response) => {
  const messageId = parsePositiveInt(req.params.messageId);
  if (!messageId) {
    res.status(404).json({
      success: false,
      error: { code: "NOT_FOUND", message: "Mesaj bulunamadı." },
    });
    return;
  }

  const parsed = feedbackSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      error: { code: "VALIDATION_ERROR", message: formatZodError(parsed.error) },
    });
    return;
  }

  try {
    const userId = getUserId(req);
    const [msg] = await db
      .select({ id: genaiMessages.id, role: genaiMessages.role })
      .from(genaiMessages)
      .where(and(eq(genaiMessages.id, messageId), eq(genaiMessages.userId, userId)))
      .limit(1);

    if (!msg || msg.role !== "assistant") {
      res.status(404).json({
        success: false,
        error: { code: "NOT_FOUND", message: "Mesaj bulunamadı." },
      });
      return;
    }

    if (parsed.data.rating === null) {
      await db
        .delete(genaiFeedback)
        .where(and(eq(genaiFeedback.messageId, messageId), eq(genaiFeedback.userId, userId)));
      res.json({ success: true, data: { messageId, rating: null } });
      return;
    }

    await db
      .insert(genaiFeedback)
      .values({
        messageId,
        userId,
        rating: parsed.data.rating,
        createdAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [genaiFeedback.messageId, genaiFeedback.userId],
        set: { rating: parsed.data.rating, createdAt: new Date() },
      });

    res.json({ success: true, data: { messageId, rating: parsed.data.rating } });
  } catch (err) {
    console.error("[GenAI] POST /messages/:messageId/feedback error:", (err as Error)?.message);
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_ERROR", message: "Geri bildirim kaydedilemedi." },
    });
  }
});

// =========================================================================
// ADMIN ENDPOINTS (STRICT ROLE CHECK + AUDIT LOGGING + ZERO SECRET EXPOSURE)
// =========================================================================

genaiRouter.get("/admin/settings", requireRole("ADMIN"), async (_req: Request, res: Response) => {
  try {
    const settings = await getGenAiSettings();
    const readiness = getProviderConfigReadiness();
    const concurrency = getActiveConcurrencyStats();

    res.json({
      success: true,
      data: {
        settings,
        // Only booleans — NEVER return raw API keys, provider host secrets, or model IDs
        environmentReadiness: {
          apiKeyConfigured: readiness.apiKeyConfigured,
          baseUrlConfigured: readiness.baseUrlConfigured,
          fastProfileConfigured: readiness.fastModelConfigured,
          advancedProfileConfigured: readiness.advancedModelConfigured,
        },
        concurrency,
      },
    });
  } catch (err) {
    console.error("[GenAI Admin] GET /admin/settings error:", (err as Error)?.message);
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_ERROR", message: "Genç AI ayarları yüklenemedi." },
    });
  }
});

genaiRouter.patch("/admin/settings", requireRole("ADMIN"), async (req: Request, res: Response) => {
  const parsed = adminSettingsUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      error: { code: "VALIDATION_ERROR", message: formatZodError(parsed.error) },
    });
    return;
  }

  try {
    const adminUserId = getUserId(req);
    const updated = await updateGenAiSettings(parsed.data, adminUserId);

    // Record audit log (no secrets or user chat content)
    try {
      await db.insert(adminAuditLogs).values({
        adminUserId,
        action: "GENAI_SETTINGS_UPDATED",
        targetType: "genai_settings",
        targetId: "1",
        metadata: {
          changedFields: Object.keys(parsed.data),
          serviceStatus: updated.serviceStatus,
          fastEnabled: updated.fastEnabled,
          advancedEnabled: updated.advancedEnabled,
          dailyLimitPerUser: updated.dailyLimitPerUser,
          minuteLimitPerUser: updated.minuteLimitPerUser,
        },
      });
    } catch (auditErr) {
      console.warn("[GenAI Admin] Audit log write warning:", (auditErr as Error)?.message);
    }

    res.json({ success: true, data: updated });
  } catch (err) {
    console.error("[GenAI Admin] PATCH /admin/settings error:", (err as Error)?.message);
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_ERROR", message: "Genç AI ayarları kaydedilemedi." },
    });
  }
});

genaiRouter.get("/admin/stats", requireRole("ADMIN"), async (_req: Request, res: Response) => {
  try {
    const since7d = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const events = await db
      .select({
        userId: genaiUsageEvents.userId,
        profile: genaiUsageEvents.profile,
        status: genaiUsageEvents.status,
        promptTokens: genaiUsageEvents.promptTokens,
        completionTokens: genaiUsageEvents.completionTokens,
        totalTokens: genaiUsageEvents.totalTokens,
        latencyMs: genaiUsageEvents.latencyMs,
        errorClass: genaiUsageEvents.errorClass,
        createdAt: genaiUsageEvents.createdAt,
      })
      .from(genaiUsageEvents)
      .where(gte(genaiUsageEvents.createdAt, since7d));

    let totalRequests7d = 0;
    let totalRequests24h = 0;
    let completedCount = 0;
    let failedCount = 0;
    let cancelledCount = 0;
    let rateLimitedCount = 0;
    let latencySum = 0;
    let latencySamples = 0;
    let fastCount = 0;
    let advancedCount = 0;
    let totalPromptTokens = 0;
    let totalCompletionTokens = 0;
    let totalTokens = 0;
    let hasReliableTokenData = false;

    const userStatsMap = new Map<number, { requests: number; errors: number; rateLimited: number }>();

    for (const ev of events) {
      totalRequests7d += 1;
      if (new Date(ev.createdAt).getTime() >= since24h.getTime()) {
        totalRequests24h += 1;
      }

      if (ev.profile === "advanced") advancedCount += 1;
      else fastCount += 1;

      if (ev.status === "completed") completedCount += 1;
      else if (ev.status === "failed") failedCount += 1;
      else if (ev.status === "cancelled") cancelledCount += 1;
      else if (ev.status === "rate_limited") rateLimitedCount += 1;

      if (typeof ev.latencyMs === "number" && ev.latencyMs > 0) {
        latencySum += ev.latencyMs;
        latencySamples += 1;
      }

      if (typeof ev.totalTokens === "number") {
        totalTokens += ev.totalTokens;
        hasReliableTokenData = true;
      }
      if (typeof ev.promptTokens === "number") {
        totalPromptTokens += ev.promptTokens;
        hasReliableTokenData = true;
      }
      if (typeof ev.completionTokens === "number") {
        totalCompletionTokens += ev.completionTokens;
        hasReliableTokenData = true;
      }

      if (ev.userId) {
        const cur = userStatsMap.get(ev.userId) || { requests: 0, errors: 0, rateLimited: 0 };
        cur.requests += 1;
        if (ev.status === "failed") cur.errors += 1;
        if (ev.status === "rate_limited") cur.rateLimited += 1;
        userStatsMap.set(ev.userId, cur);
      }
    }

    // Top 8 highest-volume users (abuse indicator — strictly counts, NO chat content)
    const topUserEntries = Array.from(userStatsMap.entries())
      .sort((a, b) => b[1].requests - a[1].requests)
      .slice(0, 8);

    const topUsers: Array<{
      userId: number;
      username: string;
      requests: number;
      errors: number;
      rateLimited: number;
    }> = [];

    for (const [uid, st] of topUserEntries) {
      const [u] = await db
        .select({ username: users.username })
        .from(users)
        .where(eq(users.id, uid))
        .limit(1);
      topUsers.push({
        userId: uid,
        username: u?.username || `user_${uid}`,
        requests: st.requests,
        errors: st.errors,
        rateLimited: st.rateLimited,
      });
    }

    const totalChatsRes = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(genaiChats);
    const totalChats = Number(totalChatsRes[0]?.count || 0);

    const errorRate =
      totalRequests7d > 0 ? Number(((failedCount / totalRequests7d) * 100).toFixed(1)) : 0;
    const avgLatencyMs = latencySamples > 0 ? Math.round(latencySum / latencySamples) : null;

    res.json({
      success: true,
      data: {
        window: "7d",
        totalChats,
        totalRequests7d,
        totalRequests24h,
        completedCount,
        failedCount,
        cancelledCount,
        rateLimitedCount,
        errorRatePercent: errorRate,
        avgLatencyMs,
        profileUsage: {
          fast: fastCount,
          advanced: advancedCount,
        },
        tokens: hasReliableTokenData
          ? {
              promptTokens: totalPromptTokens,
              completionTokens: totalCompletionTokens,
              totalTokens,
            }
          : null,
        topUsers,
        concurrency: getActiveConcurrencyStats(),
      },
    });
  } catch (err) {
    console.error("[GenAI Admin] GET /admin/stats error:", (err as Error)?.message);
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_ERROR", message: "Kullanım istatistikleri alınamadı." },
    });
  }
});

genaiRouter.post("/admin/health-check", requireRole("ADMIN"), async (req: Request, res: Response) => {
  try {
    const adminUserId = getUserId(req);
    const report = await runProviderHealthCheck();

    try {
      await db.insert(adminAuditLogs).values({
        adminUserId,
        action: "GENAI_HEALTH_CHECK",
        targetType: "genai_service",
        targetId: "provider",
        metadata: {
          overallStatus: report.overallStatus,
          fastStatus: report.profiles.fast.status,
          advancedStatus: report.profiles.advanced.status,
        },
      });
    } catch {
      // Non-blocking
    }

    res.json({ success: true, data: report });
  } catch (err) {
    console.error("[GenAI Admin] POST /admin/health-check error:", (err as Error)?.message);
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_ERROR", message: "Sistem durum kontrolü çalıştırılamadı." },
    });
  }
});
