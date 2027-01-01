import crypto from "crypto";
import { db } from "../../src/db/index.js";
import {
  mobilePushTokens,
  systemSettings,
  type MobilePushTokenRow,
} from "../../src/db/schema.js";
import { and, eq, inArray } from "drizzle-orm";
import { sanitizeInternalPath, type WebPushPayload } from "./webPush.js";

const FCM_SETTINGS_KEY = "mobile_push_fcm_config_v1";
const EXPO_PUSH_ENDPOINT = "https://exp.host/--/api/v2/push/send";
const FCM_LEGACY_ENDPOINT = "https://fcm.googleapis.com/fcm/send";
const GOOGLE_TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token";
const FCM_MESSAGING_SCOPE = "https://www.googleapis.com/auth/firebase.messaging";

export type MobilePushProvider = "fcm" | "expo" | "apns";
export type MobilePlatform = "android" | "ios" | "harmony" | "mobile";

export interface FcmServiceAccountConfig {
  projectId: string;
  clientEmail: string;
  privateKey: string;
  serverKey?: string;
}

let cachedAccessToken: { token: string; expiresAtMs: number; projectId: string } | null = null;

function base64UrlEncode(input: Buffer | string): string {
  const buf = typeof input === "string" ? Buffer.from(input, "utf8") : input;
  return buf
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

export function detectMobilePushProvider(
  token: string,
  explicitProvider?: string | null
): MobilePushProvider {
  const t = token.trim();
  if (
    t.startsWith("ExponentPushToken[") ||
    t.startsWith("ExpoPushToken[") ||
    explicitProvider?.toLowerCase() === "expo"
  ) {
    return "expo";
  }
  if (explicitProvider?.toLowerCase() === "apns") {
    return "apns";
  }
  return "fcm";
}

export function validateMobilePushToken(token: string): {
  valid: boolean;
  provider?: MobilePushProvider;
  error?: string;
} {
  if (!token || typeof token !== "string") {
    return { valid: false, error: "Geçersiz mobil bildirim anahtarı (token)." };
  }
  const trimmed = token.trim();
  if (trimmed.length < 16 || trimmed.length > 512) {
    return {
      valid: false,
      error: "Mobil bildirim anahtarı 16 ile 512 karakter arasında olmalıdır.",
    };
  }
  if (/[\s<>'"\\]/.test(trimmed)) {
    return {
      valid: false,
      error: "Mobil bildirim anahtarı geçersiz karakterler içeriyor.",
    };
  }
  const provider = detectMobilePushProvider(trimmed);
  return { valid: true, provider };
}

export async function resolveFcmConfiguration(): Promise<{
  mode: "fcm_v1" | "fcm_legacy" | "unconfigured";
  projectId?: string;
  clientEmail?: string;
  privateKey?: string;
  serverKey?: string;
  expoConfigured: boolean;
}> {
  const expoConfigured = true; // Expo push API works out of the box for ExponentPushToken[...]

  // 1. Check FIREBASE_SERVICE_ACCOUNT_JSON env var
  const rawJsonEnv = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  if (rawJsonEnv) {
    try {
      const parsed = JSON.parse(rawJsonEnv);
      if (parsed.project_id && parsed.client_email && parsed.private_key) {
        return {
          mode: "fcm_v1",
          projectId: String(parsed.project_id),
          clientEmail: String(parsed.client_email),
          privateKey: String(parsed.private_key).replace(/\\n/g, "\n"),
          expoConfigured,
        };
      }
    } catch {
      // Fall through to individual env vars
    }
  }

  // 2. Check individual FCM_PROJECT_ID + FCM_CLIENT_EMAIL + FCM_PRIVATE_KEY env vars
  const envProjectId = process.env.FCM_PROJECT_ID?.trim();
  const envClientEmail = process.env.FCM_CLIENT_EMAIL?.trim();
  const envPrivateKey = process.env.FCM_PRIVATE_KEY?.trim();
  if (envProjectId && envClientEmail && envPrivateKey) {
    return {
      mode: "fcm_v1",
      projectId: envProjectId,
      clientEmail: envClientEmail,
      privateKey: envPrivateKey.replace(/\\n/g, "\n"),
      expoConfigured,
    };
  }

  // 3. Check DB system_settings fallback
  try {
    const rows = await db
      .select({ value: systemSettings.value })
      .from(systemSettings)
      .where(eq(systemSettings.key, FCM_SETTINGS_KEY))
      .limit(1);

    if (rows[0]?.value) {
      const parsed = JSON.parse(rows[0].value) as Partial<FcmServiceAccountConfig>;
      if (parsed.projectId && parsed.clientEmail && parsed.privateKey) {
        return {
          mode: "fcm_v1",
          projectId: parsed.projectId,
          clientEmail: parsed.clientEmail,
          privateKey: parsed.privateKey.replace(/\\n/g, "\n"),
          expoConfigured,
        };
      }
      if (parsed.serverKey) {
        return {
          mode: "fcm_legacy",
          serverKey: parsed.serverKey,
          expoConfigured,
        };
      }
    }
  } catch {
    // Ignore DB read issues
  }

  // 4. Check legacy FCM_SERVER_KEY env var
  const envServerKey = process.env.FCM_SERVER_KEY?.trim();
  if (envServerKey) {
    return {
      mode: "fcm_legacy",
      serverKey: envServerKey,
      expoConfigured,
    };
  }

  return {
    mode: "unconfigured",
    expoConfigured,
  };
}

async function getFcmV1AccessToken(
  projectId: string,
  clientEmail: string,
  privateKey: string
): Promise<string> {
  const nowMs = Date.now();
  if (
    cachedAccessToken &&
    cachedAccessToken.projectId === projectId &&
    cachedAccessToken.expiresAtMs - 120_000 > nowMs
  ) {
    return cachedAccessToken.token;
  }

  const iat = Math.floor(nowMs / 1000);
  const exp = iat + 3600;

  const header = base64UrlEncode(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claimSet = base64UrlEncode(
    JSON.stringify({
      iss: clientEmail,
      scope: FCM_MESSAGING_SCOPE,
      aud: GOOGLE_TOKEN_ENDPOINT,
      iat,
      exp,
    })
  );

  const unsignedJwt = `${header}.${claimSet}`;
  const signer = crypto.createSign("RSA-SHA256");
  signer.update(unsignedJwt);
  signer.end();
  const signature = base64UrlEncode(signer.sign(privateKey));
  const assertion = `${unsignedJwt}.${signature}`;

  const body = new URLSearchParams({
    grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
    assertion,
  });

  const res = await fetch(GOOGLE_TOKEN_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`FCM OAuth2 token alınamadı (${res.status}): ${errText.slice(0, 200)}`);
  }

  const data = (await res.json()) as { access_token?: string; expires_in?: number };
  if (!data.access_token) {
    throw new Error("FCM OAuth2 yanıtında access_token bulunamadı.");
  }

  cachedAccessToken = {
    token: data.access_token,
    expiresAtMs: nowMs + (Number(data.expires_in || 3600) * 1000),
    projectId,
  };

  return data.access_token;
}

async function deliverExpoBatch(
  rows: MobilePushTokenRow[],
  payload: WebPushPayload
): Promise<{ sentIds: number[]; staleIds: number[]; failed: number }> {
  const sentIds: number[] = [];
  const staleIds: number[] = [];
  let failed = 0;

  if (rows.length === 0) return { sentIds, staleIds, failed };

  const targetPath = sanitizeInternalPath(payload.url);
  const deepLink = `gencsosyal://${targetPath.replace(/^\//, "")}`;

  const messages = rows.map((row) => ({
    to: row.token,
    title: payload.title,
    body: payload.body,
    sound: "default",
    priority: payload.urgency === "high" ? "high" : "default",
    channelId: "gencsosyal_default",
    badge: 1,
    data: {
      url: targetPath,
      path: targetPath,
      deepLink,
      tag: payload.tag || "gencsosyal-notification",
      title: payload.title,
      body: payload.body,
      timestamp: Date.now(),
    },
  }));

  const headers: Record<string, string> = {
    Accept: "application/json",
    "Content-Type": "application/json",
  };
  const expoAccessToken = process.env.EXPO_ACCESS_TOKEN?.trim();
  if (expoAccessToken) {
    headers.Authorization = `Bearer ${expoAccessToken}`;
  }

  try {
    const res = await fetch(EXPO_PUSH_ENDPOINT, {
      method: "POST",
      headers,
      body: JSON.stringify(messages),
    });

    if (!res.ok) {
      failed += rows.length;
      return { sentIds, staleIds, failed };
    }

    const json = (await res.json()) as {
      data?: Array<{
        status?: string;
        details?: { error?: string };
      }>;
    };

    const tickets = Array.isArray(json?.data) ? json.data : [];
    rows.forEach((row, index) => {
      const ticket = tickets[index];
      if (!ticket || ticket.status === "ok") {
        sentIds.push(row.id);
      } else if (
        ticket.details?.error === "DeviceNotRegistered" ||
        ticket.details?.error === "InvalidCredentials"
      ) {
        if (ticket.details?.error === "DeviceNotRegistered") {
          staleIds.push(row.id);
        } else {
          failed += 1;
        }
      } else {
        failed += 1;
      }
    });
  } catch (err) {
    console.warn("[MobilePush] Expo gönderim hatası:", err);
    failed += rows.length;
  }

  return { sentIds, staleIds, failed };
}

async function deliverFcmTokens(
  rows: MobilePushTokenRow[],
  payload: WebPushPayload
): Promise<{ sentIds: number[]; staleIds: number[]; failed: number }> {
  const sentIds: number[] = [];
  const staleIds: number[] = [];
  let failed = 0;

  if (rows.length === 0) return { sentIds, staleIds, failed };

  const config = await resolveFcmConfiguration();
  const targetPath = sanitizeInternalPath(payload.url);
  const deepLink = `gencsosyal://${targetPath.replace(/^\//, "")}`;
  const lowerPath = targetPath.toLowerCase();
  const lowerTag = String(payload.tag || "").toLowerCase();
  const androidChannelId = lowerPath.startsWith("/messages") || lowerTag.includes("message")
    ? "genc_sosyal_messages"
    : lowerPath.startsWith("/announcements") || lowerTag.includes("emergency") || lowerTag.includes("announcement")
      ? "genc_sosyal_official"
      : lowerPath.startsWith("/quiz") || lowerPath.startsWith("/youth-league") || lowerPath.startsWith("/teams")
        ? "genc_sosyal_platform"
        : "genc_sosyal_default";
  const inferredType = lowerPath.startsWith("/messages")
    ? "message"
    : lowerPath.startsWith("/announcements")
      ? "announcement"
      : lowerPath.startsWith("/quiz")
        ? "quiz"
        : lowerPath.startsWith("/youth-league")
          ? "league"
          : lowerPath.startsWith("/teams")
            ? "team"
            : "social";

  if (config.mode === "fcm_v1" && config.projectId && config.clientEmail && config.privateKey) {
    let accessToken: string;
    try {
      accessToken = await getFcmV1AccessToken(
        config.projectId,
        config.clientEmail,
        config.privateKey
      );
    } catch (err) {
      console.warn("[MobilePush] FCM v1 yetkilendirme hatası:", err);
      return { sentIds, staleIds, failed: rows.length };
    }

    const endpoint = `https://fcm.googleapis.com/v1/projects/${encodeURIComponent(
      config.projectId
    )}/messages:send`;

    await Promise.all(
      rows.map(async (row) => {
        try {
          const messageBody = {
            message: {
              token: row.token,
              notification: {
                title: payload.title,
                body: payload.body,
              },
              data: {
                url: targetPath,
                path: targetPath,
                deepLink,
                type: payload.data?.type || inferredType,
                tag: String(payload.tag || "gencsosyal-notification"),
                title: payload.title,
                body: payload.body,
                ...(payload.icon ? { avatarUrl: String(payload.icon) } : {}),
                ...(payload.data || {}),
                click_action: "FLUTTER_NOTIFICATION_CLICK",
                timestamp: String(Date.now()),
              },
              android: {
                priority: "HIGH",
                notification: {
                  channel_id: androidChannelId,
                  color: "#3478F6",
                  default_sound: true,
                  sound: "default",
                  notification_priority: "PRIORITY_HIGH",
                  tag: String(payload.tag || "gencsosyal-notification"),
                  click_action: "FLUTTER_NOTIFICATION_CLICK",
                },
              },
              apns: {
                headers: {
                  "apns-priority": payload.urgency === "high" ? "10" : "5",
                },
                payload: {
                  aps: {
                    alert: {
                      title: payload.title,
                      body: payload.body,
                    },
                    sound: "default",
                    badge: 1,
                    "mutable-content": 1,
                  },
                },
              },
            },
          };

          const res = await fetch(endpoint, {
            method: "POST",
            headers: {
              Authorization: `Bearer ${accessToken}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify(messageBody),
          });

          if (res.ok) {
            sentIds.push(row.id);
            return;
          }

          const errBody = await res.text().catch(() => "");
          if (
            res.status === 404 ||
            errBody.includes("UNREGISTERED") ||
            errBody.includes("NotRegistered") ||
            (res.status === 400 && errBody.includes("Invalid registration token"))
          ) {
            staleIds.push(row.id);
          } else {
            failed += 1;
            console.warn(
              `[MobilePush] FCM v1 gönderim hatası (id=${row.id}, status=${res.status}):`,
              errBody.slice(0, 180)
            );
          }
        } catch (err) {
          failed += 1;
          console.warn(`[MobilePush] FCM v1 ağ hatası (id=${row.id}):`, err);
        }
      })
    );

    return { sentIds, staleIds, failed };
  }

  if (config.mode === "fcm_legacy" && config.serverKey) {
    await Promise.all(
      rows.map(async (row) => {
        try {
          const res = await fetch(FCM_LEGACY_ENDPOINT, {
            method: "POST",
            headers: {
              Authorization: `key=${config.serverKey}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              to: row.token,
              priority: payload.urgency === "high" ? "high" : "normal",
              notification: {
                title: payload.title,
                body: payload.body,
                sound: "default",
                android_channel_id: androidChannelId,
                click_action: "FLUTTER_NOTIFICATION_CLICK",
              },
              data: {
                url: targetPath,
                path: targetPath,
                deepLink,
                tag: String(payload.tag || "gencsosyal-notification"),
                title: payload.title,
                body: payload.body,
                timestamp: String(Date.now()),
              },
            }),
          });

          if (!res.ok) {
            failed += 1;
            return;
          }

          const json = (await res.json().catch(() => ({}))) as {
            success?: number;
            results?: Array<{ error?: string }>;
          };
          const errCode = json?.results?.[0]?.error;
          if (errCode === "NotRegistered" || errCode === "InvalidRegistration") {
            staleIds.push(row.id);
          } else if (json.success && json.success > 0) {
            sentIds.push(row.id);
          } else {
            failed += 1;
          }
        } catch {
          failed += 1;
        }
      })
    );

    return { sentIds, staleIds, failed };
  }

  // FCM credentials not yet configured in environment
  return { sentIds, staleIds, failed: rows.length };
}

export async function deliverToMobilePushTokens(
  tokens: MobilePushTokenRow[],
  payload: WebPushPayload
): Promise<{ sent: number; failed: number; pruned: number }> {
  const activeTokens = tokens.filter((t) => t.isActive && t.token);
  if (activeTokens.length === 0) {
    return { sent: 0, failed: 0, pruned: 0 };
  }

  const expoTokens: MobilePushTokenRow[] = [];
  const fcmTokens: MobilePushTokenRow[] = [];

  for (const row of activeTokens) {
    const provider = detectMobilePushProvider(row.token, row.provider);
    if (provider === "expo") {
      expoTokens.push(row);
    } else {
      fcmTokens.push(row);
    }
  }

  const [expoRes, fcmRes] = await Promise.all([
    deliverExpoBatch(expoTokens, payload),
    deliverFcmTokens(fcmTokens, payload),
  ]);

  const allSentIds = [...expoRes.sentIds, ...fcmRes.sentIds];
  const allStaleIds = [...expoRes.staleIds, ...fcmRes.staleIds];
  const totalFailed = expoRes.failed + fcmRes.failed;

  if (allStaleIds.length > 0) {
    try {
      await db
        .delete(mobilePushTokens)
        .where(inArray(mobilePushTokens.id, allStaleIds));
    } catch (err) {
      console.warn("[MobilePush] Geçersiz mobil tokenlar silinemedi:", err);
    }
  }

  if (allSentIds.length > 0) {
    try {
      await db
        .update(mobilePushTokens)
        .set({ lastUsedAt: new Date(), updatedAt: new Date() })
        .where(inArray(mobilePushTokens.id, allSentIds));
    } catch {}
  }

  return {
    sent: allSentIds.length,
    failed: totalFailed,
    pruned: allStaleIds.length,
  };
}

export async function deliverMobileTokensForUser(
  userId: number,
  payload: WebPushPayload
): Promise<{ sent: number; failed: number; pruned: number }> {
  try {
    const rows = await db
      .select()
      .from(mobilePushTokens)
      .where(and(eq(mobilePushTokens.userId, userId), eq(mobilePushTokens.isActive, true)));

    return await deliverToMobilePushTokens(rows, payload);
  } catch (err) {
    console.warn("[MobilePush] deliverMobileTokensForUser hatası:", err);
    return { sent: 0, failed: 0, pruned: 0 };
  }
}

export async function deliverMobileTokensForUsers(
  userIds: number[],
  payload: WebPushPayload
): Promise<{ sent: number; failed: number; pruned: number }> {
  if (userIds.length === 0) return { sent: 0, failed: 0, pruned: 0 };
  try {
    const rows = await db
      .select()
      .from(mobilePushTokens)
      .where(
        and(inArray(mobilePushTokens.userId, userIds), eq(mobilePushTokens.isActive, true))
      );

    return await deliverToMobilePushTokens(rows, payload);
  } catch (err) {
    console.warn("[MobilePush] deliverMobileTokensForUsers hatası:", err);
    return { sent: 0, failed: 0, pruned: 0 };
  }
}
