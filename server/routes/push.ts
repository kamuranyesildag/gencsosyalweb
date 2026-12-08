import { Router, Request, Response } from "express";
import { z } from "zod";
import { db } from "../../src/db/index.js";
import {
  pushSubscriptions,
  mobilePushTokens,
  notificationPreferences,
  type PushSubscriptionRow,
  type MobilePushTokenRow,
} from "../../src/db/schema.js";
import { and, desc, eq, inArray } from "drizzle-orm";
import { requireAuth, requireAuthContext } from "../middleware/auth.js";
import { standardLimiter, strictLimiter } from "../middleware/rateLimiter.js";
import {
  getVapidPublicKey,
  sendWebPushToUser,
  validatePushEndpoint,
} from "../services/webPush.js";
import {
  detectMobilePushProvider,
  resolveFcmConfiguration,
  validateMobilePushToken,
} from "../services/mobilePush.js";

export const pushRouter = Router();

const MAX_SUBSCRIPTIONS_PER_USER = 10;

const subscribeSchema = z.object({
  endpoint: z.string().trim().min(10).max(2048),
  keys: z.object({
    p256dh: z.string().trim().min(16).max(256),
    auth: z.string().trim().min(8).max(128),
  }),
  deviceLabel: z.string().trim().max(120).optional(),
});

const unsubscribeSchema = z.object({
  endpoint: z.string().trim().min(10).max(2048),
});

const mobileRegisterSchema = z
  .object({
    token: z.string().trim().min(16).max(512).optional(),
    fcmToken: z.string().trim().min(16).max(512).optional(),
    expoPushToken: z.string().trim().min(16).max(512).optional(),
    pushToken: z.string().trim().min(16).max(512).optional(),
    deviceToken: z.string().trim().min(16).max(512).optional(),
    provider: z.enum(["fcm", "expo", "apns"]).optional(),
    platform: z.enum(["android", "ios", "harmony", "mobile"]).optional(),
    deviceId: z.string().trim().max(128).optional(),
    deviceLabel: z.string().trim().max(120).optional(),
    appVersion: z.string().trim().max(40).optional(),
  })
  .refine(
    (d) =>
      Boolean(
        d.token || d.fcmToken || d.expoPushToken || d.pushToken || d.deviceToken
      ),
    { message: "Mobil bildirim anahtarı (token) zorunludur." }
  );

const mobileUnregisterSchema = z
  .object({
    token: z.string().trim().min(16).max(512).optional(),
    fcmToken: z.string().trim().min(16).max(512).optional(),
    expoPushToken: z.string().trim().min(16).max(512).optional(),
    pushToken: z.string().trim().min(16).max(512).optional(),
    deviceToken: z.string().trim().min(16).max(512).optional(),
  })
  .refine(
    (d) =>
      Boolean(
        d.token || d.fcmToken || d.expoPushToken || d.pushToken || d.deviceToken
      ),
    { message: "Kaldırılacak mobil bildirim anahtarı (token) zorunludur." }
  );

function inferDeviceLabel(userAgent: string): string {
  const ua = userAgent.toLowerCase();
  const os =
    ua.includes("iphone") || ua.includes("ipad")
      ? "iOS"
      : ua.includes("android")
      ? "Android"
      : ua.includes("mac os") || ua.includes("macintosh")
      ? "macOS"
      : ua.includes("windows")
      ? "Windows"
      : ua.includes("linux")
      ? "Linux"
      : "Cihaz";

  const browser = ua.includes("edg/")
    ? "Edge"
    : ua.includes("opr/") || ua.includes("opera")
    ? "Opera"
    : ua.includes("firefox")
    ? "Firefox"
    : ua.includes("chrome") || ua.includes("crios")
    ? "Chrome"
    : ua.includes("safari")
    ? "Safari"
    : "Tarayıcı";

  return `${os} · ${browser}`;
}

function inferMobilePlatform(
  userAgent: string,
  explicit?: "android" | "ios" | "harmony" | "mobile"
): "android" | "ios" | "harmony" | "mobile" {
  if (explicit) return explicit;
  const ua = userAgent.toLowerCase();
  if (ua.includes("iphone") || ua.includes("ipad") || ua.includes("ios") || ua.includes("darwin")) {
    return "ios";
  }
  if (ua.includes("harmony")) {
    return "harmony";
  }
  return "android";
}

function buildMobileDeviceLabel(
  platform: string,
  provider: string,
  explicitLabel?: string
): string {
  if (explicitLabel && explicitLabel.trim()) {
    return explicitLabel.trim().slice(0, 120);
  }
  const platName =
    platform === "ios"
      ? "iOS Mobil Uygulama"
      : platform === "harmony"
      ? "HarmonyOS Mobil Uygulama"
      : "Android Mobil Uygulama";
  const provName = provider === "expo" ? "Expo Push" : provider === "apns" ? "APNs" : "FCM";
  return `${platName} (${provName})`;
}

function getEndpointHost(endpoint: string): string {
  try {
    return new URL(endpoint).hostname;
  } catch {
    return "push";
  }
}

// Shared handler for registering a mobile push token (FCM / Expo / APNs)
export async function handleRegisterMobilePushToken(req: Request, res: Response) {
  try {
    const currentUserId = requireAuthContext(req);
    const parsed = mobileRegisterSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: parsed.error.issues[0]?.message || "Geçersiz mobil bildirim token verisi.",
        },
      });
    }

    const rawToken =
      parsed.data.token ||
      parsed.data.fcmToken ||
      parsed.data.expoPushToken ||
      parsed.data.pushToken ||
      parsed.data.deviceToken ||
      "";

    const check = validateMobilePushToken(rawToken);
    if (!check.valid) {
      return res.status(400).json({
        success: false,
        error: {
          code: "INVALID_MOBILE_TOKEN",
          message: check.error || "Geçersiz mobil bildirim anahtarı.",
        },
      });
    }

    const rawUa = String(req.headers["user-agent"] || "").slice(0, 255);
    const provider = detectMobilePushProvider(rawToken, parsed.data.provider);
    const platform = inferMobilePlatform(rawUa, parsed.data.platform);
    const label = buildMobileDeviceLabel(platform, provider, parsed.data.deviceLabel);
    const now = new Date();

    const [saved] = await db
      .insert(mobilePushTokens)
      .values({
        userId: currentUserId,
        token: rawToken.trim(),
        provider,
        platform,
        deviceId: parsed.data.deviceId?.trim() || null,
        deviceLabel: label,
        appVersion: parsed.data.appVersion?.trim() || null,
        isActive: true,
        lastUsedAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: mobilePushTokens.token,
        set: {
          userId: currentUserId,
          provider,
          platform,
          deviceId: parsed.data.deviceId?.trim() || null,
          deviceLabel: label,
          appVersion: parsed.data.appVersion?.trim() || null,
          isActive: true,
          lastUsedAt: now,
          updatedAt: now,
        },
      })
      .returning();

    // Ensure pushEnabled is true in notification_preferences
    await db
      .insert(notificationPreferences)
      .values({
        userId: currentUserId,
        pushEnabled: true,
      })
      .onConflictDoUpdate({
        target: notificationPreferences.userId,
        set: { pushEnabled: true },
      });

    // Cap per-user mobile tokens to prevent unbounded table growth
    const userTokens: Array<{ id: number }> = await db
      .select({ id: mobilePushTokens.id })
      .from(mobilePushTokens)
      .where(eq(mobilePushTokens.userId, currentUserId))
      .orderBy(desc(mobilePushTokens.lastUsedAt), desc(mobilePushTokens.id));

    if (userTokens.length > MAX_SUBSCRIPTIONS_PER_USER) {
      const overflowIds = userTokens.slice(MAX_SUBSCRIPTIONS_PER_USER).map((t: { id: number }) => t.id);
      if (overflowIds.length > 0) {
        await db
          .delete(mobilePushTokens)
          .where(inArray(mobilePushTokens.id, overflowIds));
      }
    }

    return res.status(201).json({
      success: true,
      data: {
        id: saved.id,
        kind: "mobile",
        provider: saved.provider,
        platform: saved.platform,
        deviceLabel: saved.deviceLabel || label,
        appVersion: saved.appVersion,
        createdAt: saved.createdAt,
        lastUsedAt: saved.lastUsedAt,
      },
    });
  } catch (error) {
    console.error("[MobilePush] Register token error:", error);
    return res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "Mobil bildirim anahtarı kaydedilemedi.",
      },
    });
  }
}

export async function handleUnregisterMobilePushToken(req: Request, res: Response) {
  try {
    const currentUserId = requireAuthContext(req);
    const parsed = mobileUnregisterSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: parsed.error.issues[0]?.message || "Geçersiz mobil bildirim anahtarı.",
        },
      });
    }

    const rawToken =
      parsed.data.token ||
      parsed.data.fcmToken ||
      parsed.data.expoPushToken ||
      parsed.data.pushToken ||
      parsed.data.deviceToken ||
      "";

    await db
      .delete(mobilePushTokens)
      .where(
        and(
          eq(mobilePushTokens.userId, currentUserId),
          eq(mobilePushTokens.token, rawToken.trim())
        )
      );

    return res.json({
      success: true,
      data: { message: "Mobil cihaz bildirim kaydı kaldırıldı." },
    });
  } catch (error) {
    console.error("[MobilePush] Unregister token error:", error);
    return res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "Mobil cihaz aboneliği kaldırılamadı.",
      },
    });
  }
}

// GET /api/v1/push/vapid-public-key — Returns public VAPID key only (never private key)
pushRouter.get("/vapid-public-key", async (_req, res) => {
  try {
    const publicKey = await getVapidPublicKey();
    res.json({
      success: true,
      data: {
        publicKey,
        supported: Boolean(publicKey),
      },
    });
  } catch (error) {
    console.error("[Push] VAPID public key error:", error);
    res.status(500).json({
      success: false,
      error: {
        code: "PUSH_CONFIG_ERROR",
        message: "Web Push yapılandırması alınamadı.",
      },
    });
  }
});

// GET /api/v1/push/mobile/status — Returns mobile push configuration status & user's registered mobile devices
pushRouter.get("/mobile/status", requireAuth, async (req, res) => {
  try {
    const currentUserId = requireAuthContext(req);
    const [fcmConfig, mobileRows] = await Promise.all([
      resolveFcmConfiguration(),
      db
        .select()
        .from(mobilePushTokens)
        .where(eq(mobilePushTokens.userId, currentUserId))
        .orderBy(desc(mobilePushTokens.lastUsedAt), desc(mobilePushTokens.createdAt)),
    ]);

    res.json({
      success: true,
      data: {
        fcmMode: fcmConfig.mode,
        fcmConfigured: fcmConfig.mode !== "unconfigured",
        expoConfigured: fcmConfig.expoConfigured,
        androidChannelId: "gencsosyal_default",
        deepLinkScheme: "gencsosyal://",
        endpoints: {
          register: "/api/v1/push/mobile/register",
          unregister: "/api/v1/push/mobile/unregister",
          test: "/api/v1/push/test",
        },
        devices: (mobileRows as MobilePushTokenRow[]).map((row: MobilePushTokenRow) => ({
          id: row.id,
          kind: "mobile",
          provider: row.provider,
          platform: row.platform,
          deviceLabel:
            row.deviceLabel || buildMobileDeviceLabel(row.platform, row.provider),
          appVersion: row.appVersion,
          tokenPreview: `${row.token.slice(0, 12)}...${row.token.slice(-6)}`,
          createdAt: row.createdAt,
          lastUsedAt: row.lastUsedAt,
        })),
      },
    });
  } catch (error) {
    console.error("[MobilePush] Status error:", error);
    res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "Mobil bildirim durumu alınamadı.",
      },
    });
  }
});

// POST /api/v1/push/mobile/register & POST /api/v1/push/device-token
pushRouter.post("/mobile/register", requireAuth, standardLimiter, handleRegisterMobilePushToken);
pushRouter.post("/device-token", requireAuth, standardLimiter, handleRegisterMobilePushToken);

// POST /api/v1/push/mobile/unregister & DELETE /api/v1/push/device-token
pushRouter.post("/mobile/unregister", requireAuth, standardLimiter, handleUnregisterMobilePushToken);
pushRouter.delete("/device-token", requireAuth, standardLimiter, handleUnregisterMobilePushToken);

// DELETE /api/v1/push/mobile/devices/:id
pushRouter.delete("/mobile/devices/:id", requireAuth, async (req, res) => {
  try {
    const currentUserId = requireAuthContext(req);
    const deviceId = parseInt(req.params.id as string, 10);
    if (!Number.isInteger(deviceId) || deviceId <= 0) {
      return res.status(400).json({
        success: false,
        error: { code: "INVALID_ID", message: "Geçersiz mobil cihaz kimliği." },
      });
    }

    const deleted = await db
      .delete(mobilePushTokens)
      .where(
        and(
          eq(mobilePushTokens.id, deviceId),
          eq(mobilePushTokens.userId, currentUserId)
        )
      )
      .returning({ id: mobilePushTokens.id });

    if (deleted.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: "NOT_FOUND", message: "Mobil cihaz kaydı bulunamadı." },
      });
    }

    res.json({ success: true, data: { message: "Mobil cihaz kaldırıldı." } });
  } catch (error) {
    console.error("[MobilePush] Delete device error:", error);
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_SERVER_ERROR", message: "Mobil cihaz kaldırılamadı." },
    });
  }
});

// GET /api/v1/push/subscriptions — List current user's subscribed web & mobile devices (no raw secret keys)
pushRouter.get("/subscriptions", requireAuth, async (req, res) => {
  try {
    const currentUserId = requireAuthContext(req);
    const [webRows, mobileRows]: [PushSubscriptionRow[], MobilePushTokenRow[]] =
      await Promise.all([
        db
          .select()
          .from(pushSubscriptions)
          .where(eq(pushSubscriptions.userId, currentUserId))
          .orderBy(desc(pushSubscriptions.lastUsedAt), desc(pushSubscriptions.createdAt)),
        db
          .select()
          .from(mobilePushTokens)
          .where(eq(mobilePushTokens.userId, currentUserId))
          .orderBy(desc(mobilePushTokens.lastUsedAt), desc(mobilePushTokens.createdAt)),
      ]);

    const webDevices = webRows.map((row) => ({
      id: row.id,
      kind: "web" as const,
      deviceLabel: row.deviceLabel || inferDeviceLabel(row.userAgent || ""),
      endpointHost: getEndpointHost(row.endpoint),
      createdAt: row.createdAt,
      lastUsedAt: row.lastUsedAt,
    }));

    const mobileDevices = mobileRows.map((row) => ({
      id: row.id,
      kind: "mobile" as const,
      provider: row.provider,
      platform: row.platform,
      deviceLabel:
        row.deviceLabel || buildMobileDeviceLabel(row.platform, row.provider),
      endpointHost: row.provider === "expo" ? "exp.host" : "fcm.googleapis.com",
      appVersion: row.appVersion,
      createdAt: row.createdAt,
      lastUsedAt: row.lastUsedAt,
    }));

    res.json({
      success: true,
      data: [...mobileDevices, ...webDevices],
    });
  } catch (error) {
    console.error("[Push] List subscriptions error:", error);
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_SERVER_ERROR", message: "Cihaz listesi alınamadı." },
    });
  }
});

// POST /api/v1/push/subscribe — Register or update a browser push subscription
pushRouter.post("/subscribe", requireAuth, standardLimiter, async (req, res) => {
  try {
    const currentUserId = requireAuthContext(req);
    const parsed = subscribeSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "Geçersiz push abonelik bilgileri.",
        },
      });
    }

    const { endpoint, keys, deviceLabel } = parsed.data;
    const check = validatePushEndpoint(endpoint);
    if (!check.valid) {
      return res.status(400).json({
        success: false,
        error: {
          code: "INVALID_ENDPOINT",
          message: check.error || "Geçersiz push uç noktası.",
        },
      });
    }

    const rawUa = String(req.headers["user-agent"] || "").slice(0, 255);
    const label = (deviceLabel?.trim() || inferDeviceLabel(rawUa)).slice(0, 120);
    const now = new Date();

    // Upsert by unique endpoint (re-assign to currentUserId if same browser switched accounts)
    const [saved] = await db
      .insert(pushSubscriptions)
      .values({
        userId: currentUserId,
        endpoint,
        p256dh: keys.p256dh,
        auth: keys.auth,
        deviceLabel: label,
        userAgent: rawUa || null,
        lastUsedAt: now,
      })
      .onConflictDoUpdate({
        target: pushSubscriptions.endpoint,
        set: {
          userId: currentUserId,
          p256dh: keys.p256dh,
          auth: keys.auth,
          deviceLabel: label,
          userAgent: rawUa || null,
          lastUsedAt: now,
        },
      })
      .returning();

    // Ensure pushEnabled is turned on when user explicitly subscribes
    await db
      .insert(notificationPreferences)
      .values({
        userId: currentUserId,
        pushEnabled: true,
      })
      .onConflictDoUpdate({
        target: notificationPreferences.userId,
        set: { pushEnabled: true },
      });

    // Cap per-user devices to prevent unbounded growth
    const userSubs: Array<{ id: number }> = await db
      .select({ id: pushSubscriptions.id })
      .from(pushSubscriptions)
      .where(eq(pushSubscriptions.userId, currentUserId))
      .orderBy(desc(pushSubscriptions.lastUsedAt), desc(pushSubscriptions.id));

    if (userSubs.length > MAX_SUBSCRIPTIONS_PER_USER) {
      const overflowIds = userSubs.slice(MAX_SUBSCRIPTIONS_PER_USER).map((s) => s.id);
      if (overflowIds.length > 0) {
        await db
          .delete(pushSubscriptions)
          .where(inArray(pushSubscriptions.id, overflowIds));
      }
    }

    res.status(201).json({
      success: true,
      data: {
        id: saved.id,
        kind: "web",
        deviceLabel: saved.deviceLabel || label,
        endpointHost: check.host || getEndpointHost(endpoint),
        createdAt: saved.createdAt,
        lastUsedAt: saved.lastUsedAt,
      },
    });
  } catch (error) {
    console.error("[Push] Subscribe error:", error);
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_SERVER_ERROR", message: "Push aboneliği kaydedilemedi." },
    });
  }
});

// POST /api/v1/push/unsubscribe — Unsubscribe current browser endpoint
pushRouter.post("/unsubscribe", requireAuth, standardLimiter, async (req, res) => {
  try {
    const currentUserId = requireAuthContext(req);
    const parsed = unsubscribeSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: { code: "VALIDATION_ERROR", message: "Geçersiz uç nokta." },
      });
    }

    await db
      .delete(pushSubscriptions)
      .where(
        and(
          eq(pushSubscriptions.userId, currentUserId),
          eq(pushSubscriptions.endpoint, parsed.data.endpoint)
        )
      );

    res.json({ success: true, data: { message: "Cihaz bildirimi kapatıldı." } });
  } catch (error) {
    console.error("[Push] Unsubscribe error:", error);
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_SERVER_ERROR", message: "Abonelik kaldırılamadı." },
    });
  }
});

// DELETE /api/v1/push/subscriptions/:id — Remove a specific subscribed web or mobile device owned by caller
pushRouter.delete("/subscriptions/:id", requireAuth, async (req, res) => {
  try {
    const currentUserId = requireAuthContext(req);
    const subId = parseInt(req.params.id as string, 10);
    const kind = typeof req.query.kind === "string" ? req.query.kind : undefined;
    if (!Number.isInteger(subId) || subId <= 0) {
      return res.status(400).json({
        success: false,
        error: { code: "INVALID_ID", message: "Geçersiz cihaz kimliği." },
      });
    }

    if (kind === "mobile") {
      const deletedMobile = await db
        .delete(mobilePushTokens)
        .where(
          and(
            eq(mobilePushTokens.id, subId),
            eq(mobilePushTokens.userId, currentUserId)
          )
        )
        .returning({ id: mobilePushTokens.id });

      if (deletedMobile.length === 0) {
        return res.status(404).json({
          success: false,
          error: { code: "NOT_FOUND", message: "Mobil cihaz kaydı bulunamadı." },
        });
      }
      return res.json({ success: true, data: { message: "Mobil cihaz kaldırıldı." } });
    }

    const deletedWeb = await db
      .delete(pushSubscriptions)
      .where(
        and(eq(pushSubscriptions.id, subId), eq(pushSubscriptions.userId, currentUserId))
      )
      .returning({ id: pushSubscriptions.id });

    if (deletedWeb.length > 0) {
      return res.json({ success: true, data: { message: "Cihaz kaldırıldı." } });
    }

    // Fallback: if no kind was specified, also check mobilePushTokens for this user
    const deletedMobileFallback = await db
      .delete(mobilePushTokens)
      .where(
        and(
          eq(mobilePushTokens.id, subId),
          eq(mobilePushTokens.userId, currentUserId)
        )
      )
      .returning({ id: mobilePushTokens.id });

    if (deletedMobileFallback.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: "NOT_FOUND", message: "Cihaz aboneliği bulunamadı." },
      });
    }

    res.json({ success: true, data: { message: "Mobil cihaz kaldırıldı." } });
  } catch (error) {
    console.error("[Push] Delete subscription error:", error);
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_SERVER_ERROR", message: "Cihaz kaldırılamadı." },
    });
  }
});

// POST /api/v1/push/test — Send a test Push notification to caller's active web & mobile devices
pushRouter.post("/test", requireAuth, strictLimiter, async (req, res) => {
  try {
    const currentUserId = requireAuthContext(req);
    const [webSubs, mobileSubs] = await Promise.all([
      db
        .select({ id: pushSubscriptions.id })
        .from(pushSubscriptions)
        .where(eq(pushSubscriptions.userId, currentUserId)),
      db
        .select({ id: mobilePushTokens.id })
        .from(mobilePushTokens)
        .where(and(eq(mobilePushTokens.userId, currentUserId), eq(mobilePushTokens.isActive, true))),
    ]);

    if (webSubs.length === 0 && mobileSubs.length === 0) {
      return res.status(400).json({
        success: false,
        error: {
          code: "NO_SUBSCRIPTIONS",
          message:
            "Kayıtlı bir tarayıcı veya mobil uygulama cihazı bulunamadı. Önce bildirim izni verin veya mobil uygulamadan giriş yapın.",
        },
      });
    }

    const result = await sendWebPushToUser(
      currentUserId,
      {
        title: "Genç Sosyal Bildirimleri Hazır!",
        body: "Anlık mobil ve web push bildirimlerin aktif. Beğeni, yorum, takip ve mesajlar anında cihazına gelecek.",
        url: "/notifications",
        tag: "gencsosyal-test-push",
        renotify: true,
        urgency: "high",
      },
      { bypassPreferences: true }
    );

    if (result.sent === 0) {
      return res.status(502).json({
        success: false,
        error: {
          code: "PUSH_DELIVERY_FAILED",
          message:
            result.pruned > 0
              ? "Cihaz aboneliği süresi dolduğu için temizlendi. Lütfen bildirimleri yeniden etkinleştirin."
              : "Test bildirimi iletilemedi. FCM aboneliklerinde sunucu ortam değişkenlerinin (FIREBASE_SERVICE_ACCOUNT_JSON / FCM_SERVER_KEY) tanımlı olduğundan emin olun.",
        },
      });
    }

    res.json({
      success: true,
      data: {
        sent: result.sent,
        pruned: result.pruned,
        message: `${result.sent} cihaza test bildirimi gönderildi.`,
      },
    });
  } catch (error) {
    console.error("[Push] Test notification error:", error);
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_SERVER_ERROR", message: "Test bildirimi gönderilemedi." },
    });
  }
});
