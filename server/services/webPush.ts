import * as webpushModule from "web-push";
import net from "net";

const webpush = ((webpushModule as any).default ?? webpushModule) as typeof webpushModule;
import { db } from "../../src/db/index.js";
import {
  pushSubscriptions,
  notificationPreferences,
  systemSettings,
  type PushSubscriptionRow,
} from "../../src/db/schema.js";
import { eq, inArray } from "drizzle-orm";
import {
  deliverMobileTokensForUser,
  deliverMobileTokensForUsers,
} from "./mobilePush.js";

const VAPID_SETTINGS_KEY = "web_push_vapid_keys_v1";
const DEFAULT_VAPID_SUBJECT = "mailto:destek@gencsosyal.com";

export type PushCategory =
  | "likes"
  | "comments"
  | "mentions"
  | "follows"
  | "messages"
  | "newsletters"
  | "security"
  | "system";

export interface WebPushPayload {
  title: string;
  body: string;
  url?: string;
  icon?: string;
  badge?: string;
  tag?: string;
  renotify?: boolean;
  urgency?: "very-low" | "low" | "normal" | "high";
  data?: Record<string, string>;
}

interface StoredVapidKeys {
  publicKey: string;
  privateKey: string;
  subject: string;
}

let cachedVapid: StoredVapidKeys | null = null;
let vapidInitPromise: Promise<StoredVapidKeys> | null = null;

function isPrivateOrLoopbackHost(hostname: string): boolean {
  const lower = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    lower === "localhost" ||
    lower.endsWith(".localhost") ||
    lower.endsWith(".local") ||
    lower.endsWith(".internal") ||
    lower === "0.0.0.0" ||
    lower === "::1" ||
    lower === "::"
  ) {
    return true;
  }

  const ipVersion = net.isIP(lower);
  if (ipVersion === 4) {
    const parts = lower.split(".").map((n) => parseInt(n, 10));
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    return false;
  }

  if (ipVersion === 6) {
    if (
      lower === "::1" ||
      lower.startsWith("fc") ||
      lower.startsWith("fd") ||
      lower.startsWith("fe80") ||
      lower.startsWith("::ffff:127.") ||
      lower.startsWith("::ffff:10.") ||
      lower.startsWith("::ffff:192.168.") ||
      lower.startsWith("::ffff:169.254.")
    ) {
      return true;
    }
  }

  return false;
}

export function validatePushEndpoint(endpoint: string): { valid: boolean; host?: string; error?: string } {
  if (!endpoint || typeof endpoint !== "string" || endpoint.length > 2048) {
    return { valid: false, error: "Geçersiz push uç noktası." };
  }
  try {
    const parsed = new URL(endpoint);
    if (parsed.protocol !== "https:") {
      return { valid: false, error: "Push uç noktası HTTPS olmalıdır." };
    }
    if (parsed.username || parsed.password) {
      return { valid: false, error: "Push uç noktasında kimlik bilgisi bulunamaz." };
    }
    if (!parsed.hostname || isPrivateOrLoopbackHost(parsed.hostname)) {
      return { valid: false, error: "İzin verilmeyen push sunucu adresi." };
    }
    return { valid: true, host: parsed.hostname };
  } catch {
    return { valid: false, error: "Geçersiz push URL biçimi." };
  }
}

export function sanitizeInternalPath(url?: string): string {
  if (!url || typeof url !== "string") return "/notifications";
  const trimmed = url.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) {
    return "/notifications";
  }
  return trimmed.slice(0, 300);
}

async function initVapidKeys(): Promise<StoredVapidKeys> {
  const envPublic = process.env.VAPID_PUBLIC_KEY?.trim();
  const envPrivate = process.env.VAPID_PRIVATE_KEY?.trim();
  const envSubject = process.env.VAPID_SUBJECT?.trim() || DEFAULT_VAPID_SUBJECT;

  if (envPublic && envPrivate) {
    webpush.setVapidDetails(envSubject, envPublic, envPrivate);
    cachedVapid = { publicKey: envPublic, privateKey: envPrivate, subject: envSubject };
    return cachedVapid;
  }

  try {
    const existing: Array<{ value: string | null }> = await db
      .select({ value: systemSettings.value })
      .from(systemSettings)
      .where(eq(systemSettings.key, VAPID_SETTINGS_KEY))
      .limit(1);

    if (existing[0]?.value) {
      const parsed = JSON.parse(existing[0].value) as Partial<StoredVapidKeys>;
      if (parsed.publicKey && parsed.privateKey) {
        const subject = envSubject || parsed.subject || DEFAULT_VAPID_SUBJECT;
        webpush.setVapidDetails(subject, parsed.publicKey, parsed.privateKey);
        cachedVapid = {
          publicKey: parsed.publicKey,
          privateKey: parsed.privateKey,
          subject,
        };
        return cachedVapid;
      }
    }
  } catch (err) {
    console.warn("[WebPush] DB VAPID anahtarları okunamadı, yeni anahtar oluşturuluyor:", err);
  }

  const generated = webpush.generateVAPIDKeys();
  const toStore: StoredVapidKeys = {
    publicKey: generated.publicKey,
    privateKey: generated.privateKey,
    subject: envSubject,
  };

  try {
    await db
      .insert(systemSettings)
      .values({
        key: VAPID_SETTINGS_KEY,
        value: JSON.stringify(toStore),
      })
      .onConflictDoNothing();

    // Re-read in case another process wrote first
    const recheck: Array<{ value: string | null }> = await db
      .select({ value: systemSettings.value })
      .from(systemSettings)
      .where(eq(systemSettings.key, VAPID_SETTINGS_KEY))
      .limit(1);

    if (recheck[0]?.value) {
      const parsed = JSON.parse(recheck[0].value) as Partial<StoredVapidKeys>;
      if (parsed.publicKey && parsed.privateKey) {
        webpush.setVapidDetails(envSubject, parsed.publicKey, parsed.privateKey);
        cachedVapid = {
          publicKey: parsed.publicKey,
          privateKey: parsed.privateKey,
          subject: envSubject,
        };
        return cachedVapid;
      }
    }
  } catch (err) {
    console.warn("[WebPush] VAPID anahtarları veritabanına kaydedilemedi, bellek içi kullanılıyor:", err);
  }

  webpush.setVapidDetails(toStore.subject, toStore.publicKey, toStore.privateKey);
  cachedVapid = toStore;
  return toStore;
}

export async function ensureVapidConfigured(): Promise<StoredVapidKeys> {
  if (cachedVapid) return cachedVapid;
  if (!vapidInitPromise) {
    vapidInitPromise = initVapidKeys().finally(() => {
      vapidInitPromise = null;
    });
  }
  return vapidInitPromise;
}

export async function getVapidPublicKey(): Promise<string> {
  const keys = await ensureVapidConfigured();
  return keys.publicKey;
}

export function resolvePushCategory(type: string): PushCategory {
  const t = type.toLowerCase();
  if (t.includes("like") || t.includes("reaction")) return "likes";
  if (t.includes("comment") || t.includes("reply")) return "comments";
  if (t.includes("mention")) return "mentions";
  if (t.includes("follow")) return "follows";
  if (t.includes("message")) return "messages";
  if (t === "emergency_alert") return "security";
  if (t === "system_announcement" || t === "newsletter") return "newsletters";
  return "system";
}

function isCategoryAllowed(
  pref: {
    pushEnabled: boolean;
    likes: boolean;
    comments: boolean;
    mentions: boolean;
    follows: boolean;
    messages: boolean;
    newsletters: boolean;
  },
  category: PushCategory
): boolean {
  if (!pref.pushEnabled) return false;
  switch (category) {
    case "likes":
      return pref.likes;
    case "comments":
      return pref.comments;
    case "mentions":
      return pref.mentions;
    case "follows":
      return pref.follows;
    case "messages":
      return pref.messages;
    case "newsletters":
      return pref.newsletters;
    case "security":
    case "system":
    default:
      return true;
  }
}

export function buildSocialPushPayload(input: {
  type: string;
  actorName: string;
  actorUsername: string;
  snippet?: string;
  url?: string;
  icon?: string | null;
}): WebPushPayload {
  const actor = input.actorName || `@${input.actorUsername}`;
  const cleanSnippet = input.snippet
    ? input.snippet.replace(/\s+/g, " ").trim().slice(0, 120)
    : "";
  const t = input.type.toLowerCase();

  let title = "Genç Sosyal";
  let body = `${actor} yeni bir etkileşimde bulundu.`;

  if (t === "like" || t === "post_like") {
    title = `${actor} gönderini beğendi`;
    body = cleanSnippet || "Gönderine yeni bir beğeni geldi.";
  } else if (t === "reaction") {
    title = `${actor} gönderine tepki verdi`;
    body = cleanSnippet || "Gönderine yeni bir tepki bırakıldı.";
  } else if (t === "comment" || t === "post_comment") {
    title = `${actor} gönderine yorum yaptı`;
    body = cleanSnippet || "Gönderine yeni bir yorum eklendi.";
  } else if (t === "reply" || t === "comment_reply") {
    title = `${actor} yorumuna yanıt verdi`;
    body = cleanSnippet || "Yorumuna yeni bir yanıt geldi.";
  } else if (t === "mention") {
    title = `${actor} senden bahsetti`;
    body = cleanSnippet || "Bir paylaşımda etiketlendin.";
  } else if (t === "follow") {
    title = `${actor} seni takip etmeye başladı`;
    body = `@${input.actorUsername} profilini incele.`;
  } else if (t === "follow_request") {
    title = "Yeni takip isteği";
    body = `${actor} (@${input.actorUsername}) seni takip etmek istiyor.`;
  } else if (t === "follow_accepted") {
    title = "Takip isteğin onaylandı";
    body = `${actor} takip isteğini kabul etti.`;
  } else if (t === "repost") {
    title = `${actor} gönderini yeniden paylaştı`;
    body = cleanSnippet || "Paylaşımın daha fazla kişiye ulaşıyor.";
  } else if (t === "project_like") {
    title = `${actor} projeni beğendi`;
    body = cleanSnippet || "Projen yeni bir beğeni aldı.";
  } else if (t === "project_comment") {
    title = `${actor} projene yorum yaptı`;
    body = cleanSnippet || "Projene yeni bir yorum geldi.";
  } else if (t === "story_like") {
    title = `${actor} hikâyeni beğendi`;
    body = "Aktif hikâyen yeni bir beğeni aldı.";
  } else if (t === "story_reply") {
    title = `${actor} hikâyene yanıt verdi`;
    body = cleanSnippet || "Mesaj kutunu kontrol et.";
  } else if (t === "message") {
    title = `${actor} mesaj gönderdi`;
    body = cleanSnippet || "Yeni bir mesajın var.";
  } else if (t === "emergency_alert") {
    title = "Acil Güvenlik Duyurusu";
    body = cleanSnippet || "Genç Sosyal'den önemli bir güvenlik bildirimi var.";
  } else if (cleanSnippet) {
    title = actor;
    body = cleanSnippet;
  }

  return {
    title,
    body,
    url: sanitizeInternalPath(input.url),
    icon: input.icon && input.icon.startsWith("/") ? input.icon : "/icon-192.png",
    badge: "/favicon-32x32.png",
    tag: `gs-${t}-${input.actorUsername || "sys"}`,
    renotify: true,
    urgency: t === "emergency_alert" || t === "message" ? "high" : "normal",
  };
}

async function deliverToSubscriptions(
  subs: PushSubscriptionRow[],
  payload: WebPushPayload
): Promise<{ sent: number; failed: number; pruned: number }> {
  if (subs.length === 0) return { sent: 0, failed: 0, pruned: 0 };

  await ensureVapidConfigured();

  const serialized = JSON.stringify({
    title: payload.title,
    body: payload.body,
    url: sanitizeInternalPath(payload.url),
    icon: payload.icon || "/icon-192.png",
    badge: payload.badge || "/favicon-32x32.png",
    tag: payload.tag || "gencsosyal-notification",
    renotify: payload.renotify ?? true,
    timestamp: Date.now(),
  });

  const staleIds: number[] = [];
  const successIds: number[] = [];
  let failed = 0;

  await Promise.all(
    subs.map(async (sub) => {
      const check = validatePushEndpoint(sub.endpoint);
      if (!check.valid) {
        staleIds.push(sub.id);
        return;
      }

      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: {
              p256dh: sub.p256dh,
              auth: sub.auth,
            },
          },
          serialized,
          {
            TTL: 86400,
            urgency: payload.urgency || "normal",
          }
        );
        successIds.push(sub.id);
      } catch (err: any) {
        const statusCode = Number(err?.statusCode || 0);
        if (statusCode === 404 || statusCode === 410) {
          staleIds.push(sub.id);
        } else {
          failed += 1;
          console.warn(
            `[WebPush] Gönderim hatası (sub=${sub.id}, status=${statusCode || "unknown"}):`,
            err?.body || err?.message || err
          );
        }
      }
    })
  );

  if (staleIds.length > 0) {
    try {
      await db
        .delete(pushSubscriptions)
        .where(inArray(pushSubscriptions.id, staleIds));
    } catch (err) {
      console.warn("[WebPush] Geçersiz abonelikler temizlenemedi:", err);
    }
  }

  if (successIds.length > 0) {
    try {
      await db
        .update(pushSubscriptions)
        .set({ lastUsedAt: new Date() })
        .where(inArray(pushSubscriptions.id, successIds));
    } catch {}
  }

  return {
    sent: successIds.length,
    failed,
    pruned: staleIds.length,
  };
}

export async function sendWebPushToUser(
  userId: number,
  payload: WebPushPayload,
  options?: { category?: PushCategory; bypassPreferences?: boolean }
): Promise<{ sent: number; failed: number; pruned: number }> {
  try {
    if (!options?.bypassPreferences) {
      const prefRows: Array<typeof notificationPreferences.$inferSelect> = await db
        .select()
        .from(notificationPreferences)
        .where(eq(notificationPreferences.userId, userId))
        .limit(1);

      const pref = prefRows[0] || {
        pushEnabled: true,
        likes: true,
        comments: true,
        mentions: true,
        follows: true,
        messages: true,
        newsletters: false,
      };

      const category = options?.category || "system";
      if (!isCategoryAllowed(pref, category)) {
        return { sent: 0, failed: 0, pruned: 0 };
      }
    }

    const subs: PushSubscriptionRow[] = await db
      .select()
      .from(pushSubscriptions)
      .where(eq(pushSubscriptions.userId, userId));

    const [webRes, mobileRes] = await Promise.all([
      deliverToSubscriptions(subs, payload),
      deliverMobileTokensForUser(userId, payload),
    ]);

    return {
      sent: webRes.sent + mobileRes.sent,
      failed: webRes.failed + mobileRes.failed,
      pruned: webRes.pruned + mobileRes.pruned,
    };
  } catch (err) {
    console.warn("[WebPush] sendWebPushToUser hatası:", err);
    return { sent: 0, failed: 0, pruned: 0 };
  }
}

export async function sendWebPushToUsers(
  userIds: number[],
  payload: WebPushPayload,
  category: PushCategory = "security"
): Promise<{ sent: number; failed: number; pruned: number }> {
  const uniqueIds = Array.from(new Set(userIds)).filter((id) => Number.isInteger(id) && id > 0);
  if (uniqueIds.length === 0) return { sent: 0, failed: 0, pruned: 0 };

  let totalSent = 0;
  let totalFailed = 0;
  let totalPruned = 0;

  try {
    const CHUNK = 200;
    for (let i = 0; i < uniqueIds.length; i += CHUNK) {
      const slice = uniqueIds.slice(i, i + CHUNK);
      const [prefRows, subRows]: [
        Array<typeof notificationPreferences.$inferSelect>,
        PushSubscriptionRow[]
      ] = await Promise.all([
        db
          .select()
          .from(notificationPreferences)
          .where(inArray(notificationPreferences.userId, slice)),
        db
          .select()
          .from(pushSubscriptions)
          .where(inArray(pushSubscriptions.userId, slice)),
      ]);

      const prefMap = new Map<number, typeof notificationPreferences.$inferSelect>(
        prefRows.map((p) => [p.userId, p])
      );

      const allowedUserIds = slice.filter((uid) => {
        const pref = prefMap.get(uid) || {
          pushEnabled: true,
          likes: true,
          comments: true,
          mentions: true,
          follows: true,
          messages: true,
          newsletters: false,
        };
        return isCategoryAllowed(pref, category);
      });

      const allowedUserSet = new Set<number>(allowedUserIds);
      const allowedSubs = subRows.filter((sub) => allowedUserSet.has(sub.userId));

      const [webRes, mobileRes] = await Promise.all([
        allowedSubs.length > 0
          ? deliverToSubscriptions(allowedSubs, payload)
          : Promise.resolve({ sent: 0, failed: 0, pruned: 0 }),
        allowedUserIds.length > 0
          ? deliverMobileTokensForUsers(allowedUserIds, payload)
          : Promise.resolve({ sent: 0, failed: 0, pruned: 0 }),
      ]);

      totalSent += webRes.sent + mobileRes.sent;
      totalFailed += webRes.failed + mobileRes.failed;
      totalPruned += webRes.pruned + mobileRes.pruned;
    }
  } catch (err) {
    console.warn("[WebPush] sendWebPushToUsers hatası:", err);
  }

  return { sent: totalSent, failed: totalFailed, pruned: totalPruned };
}
