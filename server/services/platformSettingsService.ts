import type { Request, Response, NextFunction } from "express";
import type { WebSocketServer } from "ws";
import { eq } from "drizzle-orm";
import { db } from "../../src/db/index.js";
import { platformSettings, type PlatformSettingsRow } from "../../src/db/schema.js";
import { saveGenAiAdminRuntimeConfig } from "./genaiConfigService.js";
import { normalizeAdminRole } from "../middleware/auth.js";

export interface PlatformSettingsState {
  maintenanceMode: boolean;
  maintenanceMessage: string;
  bannerEnabled: boolean;
  bannerText: string;
  bannerSeverity: "info" | "warning" | "critical";
  bannerLink: string | null;
  registrationEnabled: boolean;
  genaiFastDailyLimit: number;
  genaiDeepDailyLimit: number;
  updatedBy: number | null;
  updatedAt: string;
}

const DEFAULT_SETTINGS: PlatformSettingsState = {
  maintenanceMode: false,
  maintenanceMessage:
    "Genç Sosyal şu anda planlı bakım çalışması nedeniyle kısa süreliğine kapalıdır. En kısa sürede geri döneceğiz.",
  bannerEnabled: false,
  bannerText: "",
  bannerSeverity: "info",
  bannerLink: null,
  registrationEnabled: true,
  genaiFastDailyLimit: 60,
  genaiDeepDailyLimit: 25,
  updatedBy: null,
  updatedAt: new Date(0).toISOString(),
};

let cachedSettings: { value: PlatformSettingsState; loadedAt: number } | null = null;
const SETTINGS_CACHE_TTL_MS = 10_000;

export function invalidatePlatformSettingsCache(): void {
  cachedSettings = null;
}

function rowToState(row: PlatformSettingsRow): PlatformSettingsState {
  const sev =
    row.bannerSeverity === "warning" || row.bannerSeverity === "critical"
      ? row.bannerSeverity
      : "info";
  return {
    maintenanceMode: Boolean(row.maintenanceMode),
    maintenanceMessage: row.maintenanceMessage || DEFAULT_SETTINGS.maintenanceMessage,
    bannerEnabled: Boolean(row.bannerEnabled),
    bannerText: row.bannerText || "",
    bannerSeverity: sev,
    bannerLink: row.bannerLink || null,
    registrationEnabled: row.registrationEnabled !== false,
    genaiFastDailyLimit: Math.max(1, Math.min(5000, Number(row.genaiFastDailyLimit) || 60)),
    genaiDeepDailyLimit: Math.max(1, Math.min(5000, Number(row.genaiDeepDailyLimit) || 25)),
    updatedBy: row.updatedBy ?? null,
    updatedAt: row.updatedAt ? new Date(row.updatedAt).toISOString() : new Date().toISOString(),
  };
}

export async function getPlatformSettings(): Promise<PlatformSettingsState> {
  if (cachedSettings && Date.now() - cachedSettings.loadedAt < SETTINGS_CACHE_TTL_MS) {
    return cachedSettings.value;
  }

  try {
    const rows = await db
      .select()
      .from(platformSettings)
      .where(eq(platformSettings.id, 1))
      .limit(1);

    if (rows.length === 0) {
      await db.insert(platformSettings).values({ id: 1 }).onConflictDoNothing();
      const fresh = await db
        .select()
        .from(platformSettings)
        .where(eq(platformSettings.id, 1))
        .limit(1);
      const state = fresh.length > 0 ? rowToState(fresh[0]) : { ...DEFAULT_SETTINGS };
      cachedSettings = { value: state, loadedAt: Date.now() };
      return state;
    }

    const state = rowToState(rows[0]);
    cachedSettings = { value: state, loadedAt: Date.now() };
    return state;
  } catch (err) {
    console.error("[PlatformSettings] Read fallback:", err);
    return { ...DEFAULT_SETTINGS };
  }
}

export async function updatePlatformSettings(
  patch: Partial<Omit<PlatformSettingsState, "updatedBy" | "updatedAt">>,
  adminUserId: number
): Promise<PlatformSettingsState> {
  const current = await getPlatformSettings();

  const next = {
    maintenanceMode:
      typeof patch.maintenanceMode === "boolean" ? patch.maintenanceMode : current.maintenanceMode,
    maintenanceMessage:
      typeof patch.maintenanceMessage === "string" && patch.maintenanceMessage.trim().length > 0
        ? patch.maintenanceMessage.trim().slice(0, 600)
        : current.maintenanceMessage,
    bannerEnabled:
      typeof patch.bannerEnabled === "boolean" ? patch.bannerEnabled : current.bannerEnabled,
    bannerText:
      typeof patch.bannerText === "string" ? patch.bannerText.trim().slice(0, 400) : current.bannerText,
    bannerSeverity:
      patch.bannerSeverity === "warning" ||
      patch.bannerSeverity === "critical" ||
      patch.bannerSeverity === "info"
        ? patch.bannerSeverity
        : current.bannerSeverity,
    bannerLink:
      patch.bannerLink === null
        ? null
        : typeof patch.bannerLink === "string"
        ? patch.bannerLink.trim().slice(0, 255) || null
        : current.bannerLink,
    registrationEnabled:
      typeof patch.registrationEnabled === "boolean"
        ? patch.registrationEnabled
        : current.registrationEnabled,
    genaiFastDailyLimit:
      typeof patch.genaiFastDailyLimit === "number" && Number.isFinite(patch.genaiFastDailyLimit)
        ? Math.max(1, Math.min(5000, Math.round(patch.genaiFastDailyLimit)))
        : current.genaiFastDailyLimit,
    genaiDeepDailyLimit:
      typeof patch.genaiDeepDailyLimit === "number" && Number.isFinite(patch.genaiDeepDailyLimit)
        ? Math.max(1, Math.min(5000, Math.round(patch.genaiDeepDailyLimit)))
        : current.genaiDeepDailyLimit,
  };

  await db
    .insert(platformSettings)
    .values({
      id: 1,
      ...next,
      updatedBy: adminUserId,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: platformSettings.id,
      set: {
        ...next,
        updatedBy: adminUserId,
        updatedAt: new Date(),
      },
    });

  invalidatePlatformSettingsCache();

  // Keep Genç AI runtime config dailyLimit aligned with Huwen 1.1 / 1.9 quotas
  try {
    const effectiveDailyLimit = Math.max(next.genaiFastDailyLimit, next.genaiDeepDailyLimit * 2);
    await saveGenAiAdminRuntimeConfig(
      {
        dailyLimit: effectiveDailyLimit,
      },
      adminUserId
    );
  } catch (err) {
    console.warn("[PlatformSettings] Genç AI quota sync skipped:", err);
  }

  return getPlatformSettings();
}

// --- Live WebSocket Connection Registry ---
const registeredWsServers = new Map<string, WebSocketServer>();

export function registerWsServer(name: string, wss: WebSocketServer): void {
  registeredWsServers.set(name, wss);
}

export function getActiveWsMetrics(): { total: number; channels: Record<string, number> } {
  let total = 0;
  const channels: Record<string, number> = {};
  for (const [name, wss] of registeredWsServers.entries()) {
    let openCount = 0;
    wss.clients.forEach((client) => {
      if (client.readyState === 1) {
        openCount += 1;
      }
    });
    channels[name] = openCount;
    total += openCount;
  }
  return { total, channels };
}

// --- Maintenance Mode Guard Middleware (Non-Admin API Protection) ---
const MAINTENANCE_EXEMPT_PREFIXES = [
  "/api/v1/health",
  "/api/v1/platform/status",
  "/api/v1/admin",
  "/api/v1/auth/login",
  "/api/v1/auth/me",
  "/api/v1/auth/refresh",
  "/api/v1/auth/logout",
  "/api/v1/auth/2fa",
];

export async function maintenanceGuardMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  if (!req.path.startsWith("/api/v1/")) {
    next();
    return;
  }

  if (MAINTENANCE_EXEMPT_PREFIXES.some((prefix) => req.path.startsWith(prefix))) {
    next();
    return;
  }

  try {
    const settings = await getPlatformSettings();
    if (!settings.maintenanceMode) {
      next();
      return;
    }

    // Allow authenticated admin roles even during maintenance
    if (req.user && normalizeAdminRole(req.user.role)) {
      next();
      return;
    }

    // Only block mutating requests or sensitive user actions; allow GET status reads to prevent client crash loops
    if (req.method === "GET" || req.method === "HEAD" || req.method === "OPTIONS") {
      next();
      return;
    }

    res.status(503).json({
      success: false,
      error: {
        code: "MAINTENANCE_MODE",
        message: settings.maintenanceMessage,
      },
    });
  } catch {
    next();
  }
}
