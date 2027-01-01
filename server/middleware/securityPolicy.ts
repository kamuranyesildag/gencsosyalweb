import { Request, Response, NextFunction } from "express";
import net from "net";
import { eq } from "drizzle-orm";
import { db } from "../../src/db/index.js";
import { systemSettings, users } from "../../src/db/schema.js";
import { verifyAccessToken } from "../utils/jwt.js";
import { buildGShieldRateLimitPayload } from "../services/gShieldService.js";

export interface SecurityPolicy {
  registrationsEnabled: boolean;
  lockdownReadOnlyMode: boolean;
  requireEmailVerificationForPosting: boolean;
  strictRateLimitMode: boolean;
  maxActiveSessionsPerUser: number;
  maintenanceMessage: string;
}

export interface IpBlockEntry {
  ip: string;
  reason: string;
  blockedBy: number;
  blockedByUsername?: string;
  createdAt: string;
  expiresAt: string | null;
}

export type SecurityEventType =
  | "IP_BLOCKED"
  | "LOCKDOWN_BLOCKED"
  | "REGISTRATION_BLOCKED"
  | "STRICT_RATE_LIMIT"
  | "EMAIL_VERIFY_REQUIRED"
  | "FAILED_LOGIN";

export interface SecurityTelemetryEvent {
  id: string;
  type: SecurityEventType;
  ip: string;
  path: string;
  method: string;
  detail: string;
  timestamp: string;
}

export const DEFAULT_SECURITY_POLICY: SecurityPolicy = {
  registrationsEnabled: true,
  lockdownReadOnlyMode: false,
  requireEmailVerificationForPosting: false,
  strictRateLimitMode: false,
  maxActiveSessionsPerUser: 10,
  maintenanceMessage:
    "Platform şu anda güvenlik ve bakım amaçlı salt-okunur moddadır. Kısa süre içinde normale dönecektir.",
};

const POLICY_SETTING_KEY = "security_policy";
const IP_BLOCKLIST_SETTING_KEY = "ip_blocklist";
const CACHE_TTL_MS = 10_000;
const MAX_TELEMETRY_EVENTS = 100;

let cachedPolicy: SecurityPolicy | null = null;
let cachedBlocklist: IpBlockEntry[] | null = null;
let cacheLoadedAt = 0;

// Bounded in-memory telemetry & strict rate limit counters
const telemetryEvents: SecurityTelemetryEvent[] = [];
const telemetryCounters: Record<SecurityEventType, number> = {
  IP_BLOCKED: 0,
  LOCKDOWN_BLOCKED: 0,
  REGISTRATION_BLOCKED: 0,
  STRICT_RATE_LIMIT: 0,
  EMAIL_VERIFY_REQUIRED: 0,
  FAILED_LOGIN: 0,
};

const strictRateMap = new Map<string, { count: number; resetAt: number }>();

export function normalizeClientIp(raw: string): string {
  const cleaned = (raw || "").split(",")[0].trim();
  if (!cleaned) return "unknown";
  // Strip IPv4-mapped IPv6 prefix
  if (cleaned.startsWith("::ffff:")) {
    const v4 = cleaned.slice(7);
    if (net.isIPv4(v4)) return v4;
  }
  return cleaned;
}

export function getClientIp(req: Request): string {
  // 1. Primary source: Cloudflare edge real client IP (prevents Docker/Nginx proxy IP collision)
  const cfIp = req.headers["cf-connecting-ip"];
  if (typeof cfIp === "string" && cfIp.trim()) {
    return normalizeClientIp(cfIp);
  }
  if (Array.isArray(cfIp) && cfIp[0]) {
    return normalizeClientIp(cfIp[0]);
  }
  // 2. Fallback: first IP in X-Forwarded-For
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim()) {
    return normalizeClientIp(forwarded);
  }
  if (Array.isArray(forwarded) && forwarded[0]) {
    return normalizeClientIp(forwarded[0]);
  }
  // 3. Direct socket / Express req.ip
  return normalizeClientIp(req.ip || req.socket.remoteAddress || "");
}

export function isLoopbackIp(ip: string): boolean {
  const norm = normalizeClientIp(ip);
  return norm === "127.0.0.1" || norm === "::1" || norm === "localhost" || norm === "0.0.0.0";
}

export function invalidateSecurityPolicyCache(): void {
  cachedPolicy = null;
  cachedBlocklist = null;
  cacheLoadedAt = 0;
}

export function __overrideSecurityPolicyCacheForTest(
  policy: Partial<SecurityPolicy>,
  blocklist: IpBlockEntry[] = []
): void {
  cachedPolicy = { ...DEFAULT_SECURITY_POLICY, ...policy };
  cachedBlocklist = blocklist;
  cacheLoadedAt = Date.now() + 60_000;
  strictRateMap.clear();
}

export function recordSecurityEvent(
  event: Omit<SecurityTelemetryEvent, "id" | "timestamp">
): void {
  telemetryCounters[event.type] = (telemetryCounters[event.type] || 0) + 1;
  telemetryEvents.unshift({
    ...event,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
  });
  if (telemetryEvents.length > MAX_TELEMETRY_EVENTS) {
    telemetryEvents.length = MAX_TELEMETRY_EVENTS;
  }
}

export function getSecurityTelemetry() {
  return {
    counters: { ...telemetryCounters },
    totalBlockedEvents:
      telemetryCounters.IP_BLOCKED +
      telemetryCounters.LOCKDOWN_BLOCKED +
      telemetryCounters.REGISTRATION_BLOCKED +
      telemetryCounters.STRICT_RATE_LIMIT +
      telemetryCounters.EMAIL_VERIFY_REQUIRED,
    recentEvents: telemetryEvents.slice(0, 35),
  };
}

async function ensureCacheLoaded(): Promise<{ policy: SecurityPolicy; blocklist: IpBlockEntry[] }> {
  const now = Date.now();
  if (cachedPolicy && cachedBlocklist && now - cacheLoadedAt < CACHE_TTL_MS) {
    return { policy: cachedPolicy, blocklist: cachedBlocklist };
  }

  let policy: SecurityPolicy = { ...DEFAULT_SECURITY_POLICY };
  let blocklist: IpBlockEntry[] = [];

  try {
    const rows = await db
      .select()
      .from(systemSettings);

    for (const row of rows) {
      if (row.key === POLICY_SETTING_KEY) {
        try {
          const parsed = JSON.parse(row.value);
          policy = {
            registrationsEnabled:
              typeof parsed.registrationsEnabled === "boolean"
                ? parsed.registrationsEnabled
                : DEFAULT_SECURITY_POLICY.registrationsEnabled,
            lockdownReadOnlyMode:
              typeof parsed.lockdownReadOnlyMode === "boolean"
                ? parsed.lockdownReadOnlyMode
                : DEFAULT_SECURITY_POLICY.lockdownReadOnlyMode,
            requireEmailVerificationForPosting:
              typeof parsed.requireEmailVerificationForPosting === "boolean"
                ? parsed.requireEmailVerificationForPosting
                : DEFAULT_SECURITY_POLICY.requireEmailVerificationForPosting,
            strictRateLimitMode:
              typeof parsed.strictRateLimitMode === "boolean"
                ? parsed.strictRateLimitMode
                : DEFAULT_SECURITY_POLICY.strictRateLimitMode,
            maxActiveSessionsPerUser:
              typeof parsed.maxActiveSessionsPerUser === "number" &&
              parsed.maxActiveSessionsPerUser >= 1 &&
              parsed.maxActiveSessionsPerUser <= 50
                ? Math.floor(parsed.maxActiveSessionsPerUser)
                : DEFAULT_SECURITY_POLICY.maxActiveSessionsPerUser,
            maintenanceMessage:
              typeof parsed.maintenanceMessage === "string" && parsed.maintenanceMessage.trim()
                ? parsed.maintenanceMessage.trim().slice(0, 300)
                : DEFAULT_SECURITY_POLICY.maintenanceMessage,
          };
        } catch {
          // Fallback to defaults if malformed
        }
      } else if (row.key === IP_BLOCKLIST_SETTING_KEY) {
        try {
          const parsed = JSON.parse(row.value);
          if (Array.isArray(parsed)) {
            const nowMs = Date.now();
            blocklist = parsed.filter(
              (entry: any) =>
                entry &&
                typeof entry.ip === "string" &&
                net.isIP(normalizeClientIp(entry.ip)) !== 0 &&
                (!entry.expiresAt || new Date(entry.expiresAt).getTime() > nowMs)
            );
          }
        } catch {
          blocklist = [];
        }
      }
    }
  } catch (err) {
    // Fail open safely only if DB isn't initialized yet during startup
    console.error("[SecurityPolicy] Failed loading policy from DB:", err);
  }

  cachedPolicy = policy;
  cachedBlocklist = blocklist;
  cacheLoadedAt = now;
  return { policy, blocklist };
}

export async function getSecurityPolicy(): Promise<SecurityPolicy> {
  const { policy } = await ensureCacheLoaded();
  return { ...policy };
}

export async function getIpBlocklist(): Promise<IpBlockEntry[]> {
  const { blocklist } = await ensureCacheLoaded();
  const nowMs = Date.now();
  return blocklist.filter((e) => !e.expiresAt || new Date(e.expiresAt).getTime() > nowMs);
}

export async function saveSecurityPolicy(
  policy: SecurityPolicy,
  adminUserId: number
): Promise<SecurityPolicy> {
  const sanitized: SecurityPolicy = {
    registrationsEnabled: Boolean(policy.registrationsEnabled),
    lockdownReadOnlyMode: Boolean(policy.lockdownReadOnlyMode),
    requireEmailVerificationForPosting: Boolean(policy.requireEmailVerificationForPosting),
    strictRateLimitMode: Boolean(policy.strictRateLimitMode),
    maxActiveSessionsPerUser: Math.min(50, Math.max(1, Math.floor(policy.maxActiveSessionsPerUser || 10))),
    maintenanceMessage:
      (policy.maintenanceMessage || DEFAULT_SECURITY_POLICY.maintenanceMessage).trim().slice(0, 300),
  };

  await db
    .insert(systemSettings)
    .values({
      key: POLICY_SETTING_KEY,
      value: JSON.stringify(sanitized),
      updatedBy: adminUserId,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: systemSettings.key,
      set: {
        value: JSON.stringify(sanitized),
        updatedBy: adminUserId,
        updatedAt: new Date(),
      },
    });

  invalidateSecurityPolicyCache();
  return sanitized;
}

export async function saveIpBlocklist(
  entries: IpBlockEntry[],
  adminUserId: number
): Promise<IpBlockEntry[]> {
  const nowMs = Date.now();
  const activeEntries = entries.filter(
    (e) =>
      e &&
      typeof e.ip === "string" &&
      net.isIP(normalizeClientIp(e.ip)) !== 0 &&
      (!e.expiresAt || new Date(e.expiresAt).getTime() > nowMs)
  );

  await db
    .insert(systemSettings)
    .values({
      key: IP_BLOCKLIST_SETTING_KEY,
      value: JSON.stringify(activeEntries),
      updatedBy: adminUserId,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: systemSettings.key,
      set: {
        value: JSON.stringify(activeEntries),
        updatedBy: adminUserId,
        updatedAt: new Date(),
      },
    });

  invalidateSecurityPolicyCache();
  return activeEntries;
}

function extractOptionalTokenRole(req: Request): { userId: number; role: string } | null {
  try {
    let token: string | null = null;
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.toLowerCase().startsWith("bearer ")) {
      const raw = authHeader.slice(7).trim();
      if (raw && raw !== "null" && raw !== "undefined") token = raw;
    }
    if (!token && typeof req.cookies?.accessToken === "string" && req.cookies.accessToken.trim()) {
      token = req.cookies.accessToken.trim();
    }
    if (!token) return null;
    const decoded = verifyAccessToken(token);
    if (decoded && decoded.userId) {
      return { userId: decoded.userId, role: (decoded.role || "USER").toUpperCase() };
    }
  } catch {
    // Ignore expired/invalid tokens here; actual auth middleware handles 401
  }
  return null;
}

/**
 * Global API Security Policy Enforcement Middleware
 * Mounted on `/api` before route handlers.
 */
export const securityPolicyMiddleware = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  // Defense-in-depth security headers for API responses
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  if (
    req.originalUrl.startsWith("/api/v1/admin") ||
    req.originalUrl.startsWith("/api/v1/auth") ||
    req.originalUrl.startsWith("/api/v1/users/me") ||
    req.originalUrl.startsWith("/api/v1/blocks") ||
    req.originalUrl.startsWith("/api/v1/verification") ||
    req.originalUrl.startsWith("/api/v1/child-safety") ||
    req.originalUrl.startsWith("/api/v1/genai") ||
    req.originalUrl.startsWith("/api/genai")
  ) {
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, private");
    res.setHeader("Pragma", "no-cache");
    res.setHeader("Expires", "0");
  }

  // Always allow health checks
  if (req.path === "/v1/health" || req.path === "/health") {
    next();
    return;
  }

  const clientIp = getClientIp(req);
  const { policy, blocklist } = await ensureCacheLoaded();
  const tokenUser = extractOptionalTokenRole(req);
  const roleUpper = (tokenUser?.role || "").toUpperCase();
  const isAdmin =
    roleUpper === "ADMIN" ||
    roleUpper === "SUPERADMIN" ||
    roleUpper === "MODERATOR";

  // 1. IP Blocklist Enforcement (never blocks loopback or admin routes for authenticated admins)
  if (blocklist.length > 0 && !isLoopbackIp(clientIp)) {
    const nowMs = Date.now();
    const matched = blocklist.find(
      (entry) =>
        normalizeClientIp(entry.ip) === clientIp &&
        (!entry.expiresAt || new Date(entry.expiresAt).getTime() > nowMs)
    );
    if (matched) {
      recordSecurityEvent({
        type: "IP_BLOCKED",
        ip: clientIp,
        path: req.originalUrl,
        method: req.method,
        detail: matched.reason || "IP engelleme listesinde",
      });
      res.status(403).json({
        success: false,
        error: {
          code: "IP_BLOCKED",
          message: "Erişiminiz güvenlik politikaları kapsamında kısıtlanmıştır.",
        },
      });
      return;
    }
  }

  // 2. Strict Global Rate Limit Mode (Anti-Spam / DDoS Throttle when toggled by Admin)
  // - Admin/Moderator sessions are ALWAYS exempt (especially on /admin/*, /analytics/*, /g-shield/admin/*)
  // - Separate buckets for READ (GET/HEAD/OPTIONS) vs WRITE (POST/PUT/PATCH/DELETE) so parallel analytics GETs never collide
  const isAnalyticsOrAdminReadPath =
    req.originalUrl.startsWith("/api/v1/admin") ||
    req.originalUrl.startsWith("/api/v1/analytics") ||
    req.originalUrl.startsWith("/api/v1/users/me/analytics") ||
    req.originalUrl.startsWith("/api/v1/g-shield/admin");

  if (policy.strictRateLimitMode && !isAdmin && !isAnalyticsOrAdminReadPath) {
    const now = Date.now();
    const windowMs = 60_000;
    const methodUpper = req.method.toUpperCase();
    const isReadMethod =
      methodUpper === "GET" ||
      methodUpper === "HEAD" ||
      methodUpper === "OPTIONS";
    const bucketType = isReadMethod ? "READ" : "WRITE";
    const maxPerMin = isReadMethod ? 140 : 35;
    const bucketKey = `${bucketType}:${clientIp}`;

    if (strictRateMap.size > 5000) {
      for (const [k, v] of strictRateMap.entries()) {
        if (v.resetAt <= now) strictRateMap.delete(k);
      }
    }

    const bucket = strictRateMap.get(bucketKey);
    if (!bucket || bucket.resetAt <= now) {
      strictRateMap.set(bucketKey, { count: 1, resetAt: now + windowMs });
    } else {
      bucket.count += 1;
      if (bucket.count > maxPerMin) {
        const retryAfterSec = Math.max(
          1,
          Math.ceil((bucket.resetAt - now) / 1000)
        );
        recordSecurityEvent({
          type: "STRICT_RATE_LIMIT",
          ip: clientIp,
          path: req.originalUrl,
          method: req.method,
          detail: `G-Shield hız koruması aşıldı [${bucketType}] (${bucket.count}/${maxPerMin} dk)`,
        });
        res.setHeader("Retry-After", String(retryAfterSec));
        res.status(429).json(buildGShieldRateLimitPayload(retryAfterSec));
        return;
      }
    }
  }

  // 3. Registration Lock Enforcement
  if (
    !policy.registrationsEnabled &&
    req.method === "POST" &&
    (req.originalUrl.startsWith("/api/v1/auth/register") ||
      req.originalUrl.startsWith("/api/v1/auth/send-register-otp"))
  ) {
    recordSecurityEvent({
      type: "REGISTRATION_BLOCKED",
      ip: clientIp,
      path: req.originalUrl,
      method: req.method,
      detail: "Yeni üye kayıtları yönetici tarafından duraklatıldı",
    });
    res.status(403).json({
      success: false,
      error: {
        code: "REGISTRATIONS_DISABLED",
        message: "Yeni üye kayıtları geçici olarak duraklatılmıştır. Lütfen daha sonra tekrar deneyin.",
      },
    });
    return;
  }

  // 4. Read-Only Lockdown Mode Enforcement
  const isMutating = !["GET", "HEAD", "OPTIONS"].includes(req.method.toUpperCase());
  const isAuthOrAdminBypass =
    req.originalUrl.startsWith("/api/v1/auth") ||
    req.originalUrl.startsWith("/api/v1/admin");

  if (policy.lockdownReadOnlyMode && isMutating && !isAuthOrAdminBypass && !isAdmin) {
    recordSecurityEvent({
      type: "LOCKDOWN_BLOCKED",
      ip: clientIp,
      path: req.originalUrl,
      method: req.method,
      detail: "Salt-okunur güvenlik kilit modu aktif",
    });
    res.status(503).json({
      success: false,
      error: {
        code: "LOCKDOWN_READ_ONLY",
        message: policy.maintenanceMessage,
      },
    });
    return;
  }

  // 5. Email Verification Gate for Posting, Commenting & Stories
  if (
    policy.requireEmailVerificationForPosting &&
    req.method === "POST" &&
    !isAdmin &&
    tokenUser &&
    (req.originalUrl === "/api/v1/posts" ||
      req.originalUrl.startsWith("/api/v1/posts?") ||
      req.originalUrl === "/api/v1/stories" ||
      req.originalUrl.startsWith("/api/v1/stories?") ||
      /^\/api\/v1\/posts\/\d+\/comments/.test(req.originalUrl))
  ) {
    try {
      const [u] = await db
        .select({ emailVerified: users.emailVerified, role: users.role })
        .from(users)
        .where(eq(users.id, tokenUser.userId))
        .limit(1);
      if (u && u.role.toUpperCase() !== "ADMIN" && !u.emailVerified) {
        recordSecurityEvent({
          type: "EMAIL_VERIFY_REQUIRED",
          ip: clientIp,
          path: req.originalUrl,
          method: req.method,
          detail: `Doğrulanmamış e-posta ile paylaşım engellendi (User #${tokenUser.userId})`,
        });
        res.status(403).json({
          success: false,
          error: {
            code: "EMAIL_VERIFICATION_REQUIRED",
            message:
              "Gönderi veya yorum paylaşabilmek için e-posta adresinizi doğrulamanız gerekmektedir.",
          },
        });
        return;
      }
    } catch (err) {
      console.error("[SecurityPolicy] Email verification gate check failed:", err);
    }
  }

  next();
};
