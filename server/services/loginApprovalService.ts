import crypto from "crypto";
import type { Request } from "express";
import { and, desc, eq, gt, isNull, lte, sql } from "drizzle-orm";
import { db } from "../../src/db/index.js";
import {
  gShieldLogs,
  loginApprovalRequests,
  mobilePushTokens,
  type LoginApprovalRequestRow,
} from "../../src/db/schema.js";
import { getClientIp, isLoopbackIp, recordSecurityEvent } from "../middleware/securityPolicy.js";
import { deliverMobileTokensForUser } from "./mobilePush.js";

export const LOGIN_APPROVAL_TTL_MS = 90_000; // 90 seconds
export const REJECTED_IP_BLOCK_MS = 15 * 60 * 1000; // 15 minutes
const RESEND_COOLDOWN_MS = 15_000; // 15 seconds

// Short-term rejected login IP blocklist (in-memory, auto-expiring)
const rejectedLoginIpBlocks = new Map<string, { expiresAt: number; userId: number }>();
// Resend cooldown tracker by requestId
const resendCooldownMap = new Map<string, number>();

export function hashApprovalToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

export function verifyApprovalTokenHash(rawToken: string, storedHash: string): boolean {
  if (!rawToken || !storedHash) return false;
  const computed = hashApprovalToken(rawToken);
  const a = Buffer.from(computed, "utf8");
  const b = Buffer.from(storedHash, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function isLoginIpTemporarilyBlocked(ip: string): { blocked: boolean; retryAfterSec: number } {
  const clean = (ip || "").trim();
  if (!clean || isLoopbackIp(clean)) return { blocked: false, retryAfterSec: 0 };
  const entry = rejectedLoginIpBlocks.get(clean);
  if (!entry) return { blocked: false, retryAfterSec: 0 };
  const remaining = entry.expiresAt - Date.now();
  if (remaining <= 0) {
    rejectedLoginIpBlocks.delete(clean);
    return { blocked: false, retryAfterSec: 0 };
  }
  return { blocked: true, retryAfterSec: Math.max(1, Math.ceil(remaining / 1000)) };
}

export function temporarilyBlockRejectedLoginIp(ip: string, userId: number): void {
  const clean = (ip || "").trim();
  if (!clean || isLoopbackIp(clean)) return;
  if (rejectedLoginIpBlocks.size > 2000) {
    const now = Date.now();
    for (const [k, v] of rejectedLoginIpBlocks.entries()) {
      if (v.expiresAt <= now) rejectedLoginIpBlocks.delete(k);
    }
  }
  rejectedLoginIpBlocks.set(clean, {
    expiresAt: Date.now() + REJECTED_IP_BLOCK_MS,
    userId,
  });
}

export function parseLoginClientMeta(req: Request): {
  ipAddress: string;
  browser: string;
  os: string;
  deviceInfo: string;
  approxLocation: string;
} {
  const ua = String(req.headers["user-agent"] || "");
  let browser = "Bilinmeyen Tarayıcı";
  if (ua.includes("Firefox/")) browser = "Firefox";
  else if (ua.includes("Edg/")) browser = "Microsoft Edge";
  else if (ua.includes("OPR/") || ua.includes("Opera")) browser = "Opera";
  else if (ua.includes("Chrome/") || ua.includes("CriOS/")) browser = "Google Chrome";
  else if (ua.includes("Safari/")) browser = "Safari";

  let os = "Bilinmeyen Cihaz";
  if (ua.includes("Windows")) os = "Windows";
  else if (ua.includes("Mac OS X")) os = "macOS";
  else if (ua.includes("Android")) os = "Android";
  else if (ua.includes("iPhone") || ua.includes("iPad")) os = "iOS";
  else if (ua.includes("Linux")) os = "Linux";

  const ipAddress = getClientIp(req).slice(0, 64);

  // Extract approximate city/country from Cloudflare headers when available
  const rawCity = String(req.headers["cf-ipcity"] || "").trim();
  const rawCountry = String(req.headers["cf-ipcountry"] || "").trim().toUpperCase();
  let approxLocation = "Türkiye";
  if (rawCity && rawCountry) {
    approxLocation = `${decodeSafe(rawCity)}, ${rawCountry}`;
  } else if (rawCity) {
    approxLocation = decodeSafe(rawCity);
  } else if (rawCountry && rawCountry !== "XX" && rawCountry !== "T1") {
    approxLocation = rawCountry === "TR" ? "Türkiye" : rawCountry;
  }

  return {
    ipAddress,
    browser,
    os,
    deviceInfo: `${os} · ${browser}`.slice(0, 180),
    approxLocation: approxLocation.slice(0, 120),
  };
}

function decodeSafe(val: string): string {
  try {
    return decodeURIComponent(val);
  } catch {
    return val;
  }
}

export async function getActiveMobileDeviceCount(userId: number): Promise<number> {
  const [row] = await db
    .select({ count: sql<number>`cast(count(*) as integer)` })
    .from(mobilePushTokens)
    .where(and(eq(mobilePushTokens.userId, userId), eq(mobilePushTokens.isActive, true)));
  return Number(row?.count || 0);
}

async function sendApprovalPushToUser(row: LoginApprovalRequestRow): Promise<void> {
  try {
    await deliverMobileTokensForUser(row.userId, {
      title: "Genç Sosyal Web Giriş Onayı",
      body: `${row.approxLocation} · ${row.browser} (${row.ipAddress}) — Güvenlik Kodu: ${row.matchCode}`,
      url: "/login-approval",
      tag: `login-approval-${row.id}`,
      urgency: "high",
      data: {
        type: "login_approval",
        requestId: row.id,
        matchCode: row.matchCode,
        deviceInfo: row.deviceInfo,
        browser: row.browser,
        ipAddress: row.ipAddress,
        approxLocation: row.approxLocation,
        expiresAt: row.expiresAt.toISOString(),
      },
    });
  } catch (err) {
    console.warn("[LoginApproval] FCM push gönderilemedi:", err);
  }
}

export async function createLoginApprovalRequest(userId: number, req: Request) {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + LOGIN_APPROVAL_TTL_MS);
  const meta = parseLoginClientMeta(req);
  const approvalToken = crypto.randomBytes(32).toString("hex");
  const approvalTokenHash = hashApprovalToken(approvalToken);
  const matchCode = String(crypto.randomInt(10, 100)); // 2-digit security code (10..99)
  const requestId = crypto.randomUUID();

  // Expire any older PENDING requests for this user so only the latest is active
  await db
    .update(loginApprovalRequests)
    .set({ status: "EXPIRED", resolvedAt: now })
    .where(
      and(
        eq(loginApprovalRequests.userId, userId),
        eq(loginApprovalRequests.status, "PENDING")
      )
    );

  const [created] = await db
    .insert(loginApprovalRequests)
    .values({
      id: requestId,
      userId,
      approvalTokenHash,
      status: "PENDING",
      deviceInfo: meta.deviceInfo,
      browser: meta.browser,
      ipAddress: meta.ipAddress,
      approxLocation: meta.approxLocation,
      matchCode,
      expiresAt,
    })
    .returning();

  // Fire-and-forget high-priority FCM push
  void sendApprovalPushToUser(created);

  return {
    request: created,
    approvalToken,
    meta,
  };
}

export async function expireOverdueRequests(userId?: number): Promise<void> {
  const now = new Date();
  const cond = userId
    ? and(
        eq(loginApprovalRequests.userId, userId),
        eq(loginApprovalRequests.status, "PENDING"),
        lte(loginApprovalRequests.expiresAt, now)
      )
    : and(
        eq(loginApprovalRequests.status, "PENDING"),
        lte(loginApprovalRequests.expiresAt, now)
      );

  await db
    .update(loginApprovalRequests)
    .set({ status: "EXPIRED", resolvedAt: now })
    .where(cond);
}

export async function resendLoginApprovalNotification(
  requestId: string,
  approvalToken: string
): Promise<{ ok: boolean; status: number; code?: string; message: string; retryAfterSec?: number }> {
  const [row] = await db
    .select()
    .from(loginApprovalRequests)
    .where(eq(loginApprovalRequests.id, requestId))
    .limit(1);

  if (!row || !verifyApprovalTokenHash(approvalToken, row.approvalTokenHash)) {
    return { ok: false, status: 404, code: "NOT_FOUND", message: "Onay talebi bulunamadı." };
  }

  const now = new Date();
  if (row.status === "PENDING" && row.expiresAt <= now) {
    await db
      .update(loginApprovalRequests)
      .set({ status: "EXPIRED", resolvedAt: now })
      .where(eq(loginApprovalRequests.id, row.id));
    return { ok: false, status: 410, code: "EXPIRED", message: "Giriş onay süresi doldu." };
  }

  if (row.status !== "PENDING") {
    return { ok: false, status: 409, code: row.status, message: "Bu onay talebi artık beklemede değil." };
  }

  const lastSent = resendCooldownMap.get(row.id) || 0;
  const elapsed = Date.now() - lastSent;
  if (elapsed < RESEND_COOLDOWN_MS) {
    const retryAfterSec = Math.ceil((RESEND_COOLDOWN_MS - elapsed) / 1000);
    return {
      ok: false,
      status: 429,
      code: "RESEND_COOLDOWN",
      message: `Tekrar bildirim göndermek için ${retryAfterSec} saniye bekleyin.`,
      retryAfterSec,
    };
  }

  resendCooldownMap.set(row.id, Date.now());
  await sendApprovalPushToUser(row);
  return { ok: true, status: 200, message: "Onay bildirimi telefonunuza tekrar gönderildi." };
}

export async function getAndMaybeConsumeApprovalStatus(
  requestId: string,
  approvalToken: string
): Promise<
  | { kind: "INVALID" }
  | { kind: "ALREADY_CONSUMED" }
  | { kind: "STATUS"; row: LoginApprovalRequestRow; remainingSec: number }
  | { kind: "CONSUMED_APPROVED"; row: LoginApprovalRequestRow }
> {
  const [row] = await db
    .select()
    .from(loginApprovalRequests)
    .where(eq(loginApprovalRequests.id, requestId))
    .limit(1);

  if (!row || !verifyApprovalTokenHash(approvalToken, row.approvalTokenHash)) {
    return { kind: "INVALID" };
  }

  const now = new Date();

  // Auto-expire overdue pending requests
  if (row.status === "PENDING" && row.expiresAt <= now) {
    const [expired] = await db
      .update(loginApprovalRequests)
      .set({ status: "EXPIRED", resolvedAt: now })
      .where(
        and(
          eq(loginApprovalRequests.id, row.id),
          eq(loginApprovalRequests.status, "PENDING")
        )
      )
      .returning();
    return { kind: "STATUS", row: expired || { ...row, status: "EXPIRED" }, remainingSec: 0 };
  }

  if (row.status === "APPROVED") {
    if (row.consumedAt) {
      return { kind: "ALREADY_CONSUMED" };
    }
    // Atomic one-time consume guarantee!
    const [consumed] = await db
      .update(loginApprovalRequests)
      .set({ consumedAt: now })
      .where(
        and(
          eq(loginApprovalRequests.id, row.id),
          eq(loginApprovalRequests.status, "APPROVED"),
          isNull(loginApprovalRequests.consumedAt)
        )
      )
      .returning();

    if (!consumed) {
      return { kind: "ALREADY_CONSUMED" };
    }
    return { kind: "CONSUMED_APPROVED", row: consumed };
  }

  const remainingSec =
    row.status === "PENDING"
      ? Math.max(0, Math.ceil((row.expiresAt.getTime() - now.getTime()) / 1000))
      : 0;
  return { kind: "STATUS", row, remainingSec };
}

export async function getPendingApprovalForUser(userId: number) {
  await expireOverdueRequests(userId);
  const now = new Date();
  const [row] = await db
    .select()
    .from(loginApprovalRequests)
    .where(
      and(
        eq(loginApprovalRequests.userId, userId),
        eq(loginApprovalRequests.status, "PENDING"),
        gt(loginApprovalRequests.expiresAt, now)
      )
    )
    .orderBy(desc(loginApprovalRequests.createdAt))
    .limit(1);

  if (!row) return null;

  return {
    id: row.id,
    requestId: row.id,
    status: row.status,
    deviceInfo: row.deviceInfo,
    browser: row.browser,
    ipAddress: row.ipAddress,
    approxLocation: row.approxLocation,
    matchCode: row.matchCode,
    expiresAt: row.expiresAt.toISOString(),
    createdAt: row.createdAt.toISOString(),
    remainingSec: Math.max(0, Math.ceil((row.expiresAt.getTime() - now.getTime()) / 1000)),
  };
}

export async function respondToMobileApproval(params: {
  userId: number;
  requestId: string;
  action: "APPROVE" | "REJECT";
}): Promise<
  | { ok: false; status: number; code: string; message: string }
  | {
      ok: true;
      status: "APPROVED" | "REJECTED";
      request: LoginApprovalRequestRow;
      ipBlockedMinutes?: number;
      suggestPasswordChange?: boolean;
    }
> {
  const [row] = await db
    .select()
    .from(loginApprovalRequests)
    .where(
      and(
        eq(loginApprovalRequests.id, params.requestId),
        eq(loginApprovalRequests.userId, params.userId)
      )
    )
    .limit(1);

  if (!row) {
    return {
      ok: false,
      status: 404,
      code: "NOT_FOUND",
      message: "Onay talebi bulunamadı veya hesabınıza ait değil.",
    };
  }

  const now = new Date();
  if (row.status === "PENDING" && row.expiresAt <= now) {
    await db
      .update(loginApprovalRequests)
      .set({ status: "EXPIRED", resolvedAt: now })
      .where(eq(loginApprovalRequests.id, row.id));
    return {
      ok: false,
      status: 410,
      code: "EXPIRED",
      message: "Bu giriş onay talebinin süresi dolmuş.",
    };
  }

  if (row.status !== "PENDING") {
    return {
      ok: false,
      status: 409,
      code: "ALREADY_RESOLVED",
      message: `Bu giriş talebi zaten yanıtlanmış (${row.status}).`,
    };
  }

  const nextStatus = params.action === "APPROVE" ? "APPROVED" : "REJECTED";

  const [updated] = await db
    .update(loginApprovalRequests)
    .set({
      status: nextStatus,
      resolvedAt: now,
    })
    .where(
      and(
        eq(loginApprovalRequests.id, row.id),
        eq(loginApprovalRequests.status, "PENDING")
      )
    )
    .returning();

  if (!updated) {
    return {
      ok: false,
      status: 409,
      code: "ALREADY_RESOLVED",
      message: "Bu giriş talebi zaten işlendi.",
    };
  }

  if (nextStatus === "REJECTED") {
    // 1. Short-term IP block (15 minutes)
    temporarilyBlockRejectedLoginIp(row.ipAddress, params.userId);

    // 2. Security telemetry event
    recordSecurityEvent({
      type: "IP_BLOCKED",
      ip: row.ipAddress,
      path: "/api/v1/auth/mobile-approval/respond",
      method: "POST",
      detail: `G-Shield Mobil Onay: Kullanıcı web girişini reddetti (${row.deviceInfo} / ${row.approxLocation})`,
    });

    // 3. Log suspicious/rejected login into g_shield_logs
    try {
      await db.insert(gShieldLogs).values({
        userId: params.userId,
        targetType: "LOGIN_APPROVAL",
        targetId: row.id,
        contentSnapshot: `${row.approxLocation} · ${row.deviceInfo} · IP: ${row.ipAddress}`,
        normalizedContent: `rejected_web_login:${row.ipAddress}`,
        riskScore: 92,
        confidence: 1.0,
        primaryCategory: "SCAM_PHISHING",
        matchedCategories: ["UNAUTHORIZED_LOGIN", "MOBILE_APPROVAL_REJECTED"],
        action: "BLOCK",
        reasonTr: `Kullanıcı mobil onay ekranında web girişini reddetti (${row.approxLocation}, ${row.browser}). IP adresi 15 dakika engellendi.`,
        aiProvider: "g-shield-auth",
        fallbackUsed: false,
        latencyMs: 1,
        ipAddress: row.ipAddress,
        reviewStatus: "PENDING",
      });
    } catch (err) {
      console.warn("[LoginApproval] g_shield_logs kaydı yazılamadı:", err);
    }

    return {
      ok: true,
      status: "REJECTED",
      request: updated,
      ipBlockedMinutes: Math.round(REJECTED_IP_BLOCK_MS / 60_000),
      suggestPasswordChange: true,
    };
  }

  // Log approved login audit entry in g_shield_logs
  try {
    await db.insert(gShieldLogs).values({
      userId: params.userId,
      targetType: "LOGIN_APPROVAL",
      targetId: row.id,
      contentSnapshot: `${row.approxLocation} · ${row.deviceInfo} · IP: ${row.ipAddress}`,
      normalizedContent: `approved_web_login:${row.ipAddress}`,
      riskScore: 0,
      confidence: 1.0,
      primaryCategory: "SAFE",
      matchedCategories: [],
      action: "ALLOW",
      reasonTr: `Kullanıcı mobil onay ekranından web girişini onayladı (${row.approxLocation}, ${row.browser}).`,
      aiProvider: "g-shield-auth",
      fallbackUsed: false,
      latencyMs: 1,
      ipAddress: row.ipAddress,
      reviewStatus: "NONE",
    });
  } catch {}

  return {
    ok: true,
    status: "APPROVED",
    request: updated,
  };
}
