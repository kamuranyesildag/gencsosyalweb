import { eq, sql, and, gte } from "drizzle-orm";
import { db } from "../../src/db/index.js";
import { genaiSettings, genaiUsageEvents } from "../../src/db/schema.js";

export type GenAiProfile = "fast" | "advanced";
export type GenAiServiceStatus = "active" | "maintenance" | "disabled";

export interface GenAiRuntimeSettings {
  serviceStatus: GenAiServiceStatus;
  fastEnabled: boolean;
  advancedEnabled: boolean;
  defaultProfile: GenAiProfile;
  dailyLimitPerUser: number;
  minuteLimitPerUser: number;
  advancedWeight: number;
  maxMessageChars: number;
  maxOutputTokens: number;
  requestTimeoutMs: number;
  maxConcurrentRequests: number;
  maintenanceMessage: string;
  customErrorMessage: string;
  updatedAt: string;
}

const DEFAULT_SETTINGS: GenAiRuntimeSettings = {
  serviceStatus: "active",
  fastEnabled: true,
  advancedEnabled: true,
  defaultProfile: process.env.GENAI_DEFAULT_PROFILE === "advanced" ? "advanced" : "fast",
  dailyLimitPerUser: 60,
  minuteLimitPerUser: 8,
  advancedWeight: 2,
  maxMessageChars: 4000,
  maxOutputTokens: Math.min(8192, Math.max(256, Number(process.env.GENAI_MAX_OUTPUT_TOKENS) || 2048)),
  requestTimeoutMs: Math.min(120000, Math.max(5000, Number(process.env.GENAI_REQUEST_TIMEOUT_MS) || 45000)),
  maxConcurrentRequests: 15,
  maintenanceMessage: "Genç AI şu anda kısa bir bakım çalışmasından geçiyor. Lütfen biraz sonra tekrar dene.",
  customErrorMessage: "Şu anda yanıt üretilirken bir sorun oluştu. Lütfen tekrar dene.",
  updatedAt: new Date().toISOString(),
};

let cachedSettings: GenAiRuntimeSettings | null = null;
let cacheLoadedAt = 0;
const SETTINGS_CACHE_TTL_MS = 10_000;

export function invalidateGenAiSettingsCache(): void {
  cachedSettings = null;
  cacheLoadedAt = 0;
}

export async function getGenAiSettings(): Promise<GenAiRuntimeSettings> {
  const now = Date.now();
  if (cachedSettings && now - cacheLoadedAt < SETTINGS_CACHE_TTL_MS) {
    return { ...cachedSettings };
  }

  try {
    const rows = await db
      .select()
      .from(genaiSettings)
      .where(eq(genaiSettings.id, 1))
      .limit(1);

    if (rows.length === 0) {
      try {
        await db.insert(genaiSettings).values({ id: 1 }).onConflictDoNothing();
      } catch {
        // Ignore race condition on initial insert
      }
      cachedSettings = { ...DEFAULT_SETTINGS };
      cacheLoadedAt = now;
      return { ...cachedSettings };
    }

    const row = rows[0];
    const parsed: GenAiRuntimeSettings = {
      serviceStatus:
        row.serviceStatus === "maintenance" || row.serviceStatus === "disabled"
          ? row.serviceStatus
          : "active",
      fastEnabled: Boolean(row.fastEnabled),
      advancedEnabled: Boolean(row.advancedEnabled),
      defaultProfile: row.defaultProfile === "advanced" ? "advanced" : "fast",
      dailyLimitPerUser: Math.max(1, Math.min(5000, Number(row.dailyLimitPerUser) || 60)),
      minuteLimitPerUser: Math.max(1, Math.min(120, Number(row.minuteLimitPerUser) || 8)),
      advancedWeight: Math.max(1, Math.min(10, Number(row.advancedWeight) || 2)),
      maxMessageChars: Math.max(200, Math.min(20000, Number(row.maxMessageChars) || 4000)),
      maxOutputTokens: Math.max(128, Math.min(8192, Number(row.maxOutputTokens) || 2048)),
      requestTimeoutMs: Math.max(5000, Math.min(120000, Number(row.requestTimeoutMs) || 45000)),
      maxConcurrentRequests: Math.max(1, Math.min(200, Number(row.maxConcurrentRequests) || 15)),
      maintenanceMessage: row.maintenanceMessage || DEFAULT_SETTINGS.maintenanceMessage,
      customErrorMessage: row.customErrorMessage || DEFAULT_SETTINGS.customErrorMessage,
      updatedAt: row.updatedAt ? new Date(row.updatedAt).toISOString() : new Date().toISOString(),
    };

    cachedSettings = parsed;
    cacheLoadedAt = now;
    return { ...parsed };
  } catch (err) {
    console.error("[GenAI] Failed to load settings from DB, using defaults:", (err as Error)?.message);
    return { ...DEFAULT_SETTINGS };
  }
}

export async function updateGenAiSettings(
  updates: Partial<Omit<GenAiRuntimeSettings, "updatedAt">>,
  adminUserId: number
): Promise<GenAiRuntimeSettings> {
  const current = await getGenAiSettings();
  const next: GenAiRuntimeSettings = {
    ...current,
    ...updates,
    updatedAt: new Date().toISOString(),
  };

  await db
    .insert(genaiSettings)
    .values({
      id: 1,
      serviceStatus: next.serviceStatus,
      fastEnabled: next.fastEnabled,
      advancedEnabled: next.advancedEnabled,
      defaultProfile: next.defaultProfile,
      dailyLimitPerUser: next.dailyLimitPerUser,
      minuteLimitPerUser: next.minuteLimitPerUser,
      advancedWeight: next.advancedWeight,
      maxMessageChars: next.maxMessageChars,
      maxOutputTokens: next.maxOutputTokens,
      requestTimeoutMs: next.requestTimeoutMs,
      maxConcurrentRequests: next.maxConcurrentRequests,
      maintenanceMessage: next.maintenanceMessage,
      customErrorMessage: next.customErrorMessage,
      updatedBy: adminUserId,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: genaiSettings.id,
      set: {
        serviceStatus: next.serviceStatus,
        fastEnabled: next.fastEnabled,
        advancedEnabled: next.advancedEnabled,
        defaultProfile: next.defaultProfile,
        dailyLimitPerUser: next.dailyLimitPerUser,
        minuteLimitPerUser: next.minuteLimitPerUser,
        advancedWeight: next.advancedWeight,
        maxMessageChars: next.maxMessageChars,
        maxOutputTokens: next.maxOutputTokens,
        requestTimeoutMs: next.requestTimeoutMs,
        maxConcurrentRequests: next.maxConcurrentRequests,
        maintenanceMessage: next.maintenanceMessage,
        customErrorMessage: next.customErrorMessage,
        updatedBy: adminUserId,
        updatedAt: new Date(),
      },
    });

  invalidateGenAiSettingsCache();
  return getGenAiSettings();
}

// --- CONCURRENCY & USAGE QUOTA GUARD (NO RACE CONDITIONS) ---

let activeGlobalRequests = 0;
const activeUserChats = new Set<string>(); // `${userId}:${chatId}`
const inFlightUserReservations = new Map<number, { count: number; points: number }>();

export interface UsageSnapshot {
  dailyUsedPoints: number;
  dailyLimitPoints: number;
  dailyRemainingPoints: number;
  minuteUsedRequests: number;
  minuteLimitRequests: number;
  minuteRemainingRequests: number;
  advancedWeight: number;
  dailyResetAt: string;
  minuteResetAt: string | null;
}

export function getStartOfTodayUtc(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0, 0));
}

export function getNextDailyResetUtc(): Date {
  const start = getStartOfTodayUtc();
  return new Date(start.getTime() + 24 * 60 * 60 * 1000);
}

export async function getUserUsageSnapshot(
  userId: number,
  settings?: GenAiRuntimeSettings
): Promise<UsageSnapshot> {
  const cfg = settings || (await getGenAiSettings());
  const now = Date.now();
  const oneMinuteAgo = new Date(now - 60_000);
  const startOfDay = getStartOfTodayUtc();

  const todayEvents = await db
    .select({
      profile: genaiUsageEvents.profile,
      status: genaiUsageEvents.status,
      createdAt: genaiUsageEvents.createdAt,
    })
    .from(genaiUsageEvents)
    .where(
      and(
        eq(genaiUsageEvents.userId, userId),
        gte(genaiUsageEvents.createdAt, startOfDay)
      )
    );

  // Only completed or cancelled (that consumed provider generation) count toward quota;
  // config errors or rate-limit rejections do not double-charge users.
  let dailyPoints = 0;
  let minuteCount = 0;
  let oldestMinuteTs: number | null = null;

  for (const ev of todayEvents) {
    if (ev.status !== "completed" && ev.status !== "cancelled") continue;
    const weight = ev.profile === "advanced" ? cfg.advancedWeight : 1;
    dailyPoints += weight;

    const ts = new Date(ev.createdAt).getTime();
    if (ts >= oneMinuteAgo.getTime()) {
      minuteCount += 1;
      if (oldestMinuteTs === null || ts < oldestMinuteTs) {
        oldestMinuteTs = ts;
      }
    }
  }

  const pending = inFlightUserReservations.get(userId);
  if (pending) {
    dailyPoints += pending.points;
    minuteCount += pending.count;
  }

  return {
    dailyUsedPoints: dailyPoints,
    dailyLimitPoints: cfg.dailyLimitPerUser,
    dailyRemainingPoints: Math.max(0, cfg.dailyLimitPerUser - dailyPoints),
    minuteUsedRequests: minuteCount,
    minuteLimitRequests: cfg.minuteLimitPerUser,
    minuteRemainingRequests: Math.max(0, cfg.minuteLimitPerUser - minuteCount),
    advancedWeight: cfg.advancedWeight,
    dailyResetAt: getNextDailyResetUtc().toISOString(),
    minuteResetAt: oldestMinuteTs ? new Date(oldestMinuteTs + 60_000).toISOString() : null,
  };
}

export type ReservationResult =
  | { ok: true; release: () => void }
  | {
      ok: false;
      code:
        | "CHAT_BUSY"
        | "SERVER_BUSY"
        | "MINUTE_LIMIT_EXCEEDED"
        | "DAILY_LIMIT_EXCEEDED";
      message: string;
      resetAt?: string | null;
      status: number;
    };

export async function acquireGenerationSlot(
  userId: number,
  chatId: number,
  profile: GenAiProfile,
  settings: GenAiRuntimeSettings
): Promise<ReservationResult> {
  const lockKey = `${userId}:${chatId}`;
  if (activeUserChats.has(lockKey)) {
    return {
      ok: false,
      code: "CHAT_BUSY",
      status: 409,
      message: "Bu sohbette zaten devam eden bir yanıt var. Lütfen bitmesini bekle veya durdur.",
    };
  }

  if (activeGlobalRequests >= settings.maxConcurrentRequests) {
    return {
      ok: false,
      code: "SERVER_BUSY",
      status: 503,
      message: "Genç AI şu anda yoğun. Lütfen birkaç saniye sonra tekrar dene.",
    };
  }

  const weight = profile === "advanced" ? settings.advancedWeight : 1;

  // Reserve atomically before awaiting DB check to prevent concurrent double-submit race conditions
  activeUserChats.add(lockKey);
  activeGlobalRequests += 1;
  const prev = inFlightUserReservations.get(userId) || { count: 0, points: 0 };
  inFlightUserReservations.set(userId, {
    count: prev.count + 1,
    points: prev.points + weight,
  });

  let released = false;
  const release = () => {
    if (released) return;
    released = true;
    activeUserChats.delete(lockKey);
    activeGlobalRequests = Math.max(0, activeGlobalRequests - 1);
    const cur = inFlightUserReservations.get(userId);
    if (cur) {
      const nextCount = cur.count - 1;
      const nextPoints = cur.points - weight;
      if (nextCount <= 0) {
        inFlightUserReservations.delete(userId);
      } else {
        inFlightUserReservations.set(userId, {
          count: nextCount,
          points: Math.max(0, nextPoints),
        });
      }
    }
  };

  try {
    // Check usage snapshot (snapshot includes our current reservation, so check > limit)
    const snapshot = await getUserUsageSnapshot(userId, settings);
    if (snapshot.minuteUsedRequests > settings.minuteLimitPerUser) {
      release();
      return {
        ok: false,
        code: "MINUTE_LIMIT_EXCEEDED",
        status: 429,
        message: "Dakikalık kullanım sınırına ulaştın. Kısa bir süre sonra tekrar deneyebilirsin.",
        resetAt: snapshot.minuteResetAt || new Date(Date.now() + 60_000).toISOString(),
      };
    }

    if (snapshot.dailyUsedPoints > settings.dailyLimitPerUser) {
      release();
      return {
        ok: false,
        code: "DAILY_LIMIT_EXCEEDED",
        status: 429,
        message: "Günlük Genç AI kullanım sınırına ulaştın. Hakların yeni gün başladığında yenilenecek.",
        resetAt: snapshot.dailyResetAt,
      };
    }

    return { ok: true, release };
  } catch (err) {
    release();
    throw err;
  }
}

export async function recordUsageEvent(input: {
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
      userId: input.userId,
      chatId: input.chatId,
      profile: input.profile,
      status: input.status,
      promptTokens: typeof input.promptTokens === "number" ? input.promptTokens : null,
      completionTokens: typeof input.completionTokens === "number" ? input.completionTokens : null,
      totalTokens: typeof input.totalTokens === "number" ? input.totalTokens : null,
      latencyMs: typeof input.latencyMs === "number" ? Math.max(0, Math.round(input.latencyMs)) : null,
      errorClass: input.errorClass ? input.errorClass.slice(0, 40) : null,
      createdAt: new Date(),
    });
  } catch (err) {
    // Never fail user request if telemetry write fails, and never log chat content
    console.warn("[GenAI] Usage event insert failed:", (err as Error)?.message);
  }
}

export function getActiveConcurrencyStats() {
  return {
    activeGlobalRequests,
    activeChatLocks: activeUserChats.size,
  };
}

export { sql };
