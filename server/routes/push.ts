import { Router } from "express";
import { z } from "zod";
import { db } from "../../src/db/index.js";
import {
  pushSubscriptions,
  notificationPreferences,
  type PushSubscriptionRow,
} from "../../src/db/schema.js";
import { and, desc, eq, inArray } from "drizzle-orm";
import { requireAuth, requireAuthContext } from "../middleware/auth.js";
import { standardLimiter, strictLimiter } from "../middleware/rateLimiter.js";
import {
  getVapidPublicKey,
  sendWebPushToUser,
  validatePushEndpoint,
} from "../services/webPush.js";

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

function inferDeviceLabel(userAgent: string): string {
  const ua = userAgent.toLowerCase();
  const os = ua.includes("iphone") || ua.includes("ipad")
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

function getEndpointHost(endpoint: string): string {
  try {
    return new URL(endpoint).hostname;
  } catch {
    return "push";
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

// GET /api/v1/push/subscriptions — List current user's subscribed devices (no raw secret keys)
pushRouter.get("/subscriptions", requireAuth, async (req, res) => {
  try {
    const currentUserId = requireAuthContext(req);
    const rows: PushSubscriptionRow[] = await db
      .select()
      .from(pushSubscriptions)
      .where(eq(pushSubscriptions.userId, currentUserId))
      .orderBy(desc(pushSubscriptions.lastUsedAt), desc(pushSubscriptions.createdAt));

    res.json({
      success: true,
      data: rows.map((row) => ({
        id: row.id,
        deviceLabel: row.deviceLabel || inferDeviceLabel(row.userAgent || ""),
        endpointHost: getEndpointHost(row.endpoint),
        createdAt: row.createdAt,
        lastUsedAt: row.lastUsedAt,
      })),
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

// DELETE /api/v1/push/subscriptions/:id — Remove a specific subscribed device owned by caller
pushRouter.delete("/subscriptions/:id", requireAuth, async (req, res) => {
  try {
    const currentUserId = requireAuthContext(req);
    const subId = parseInt(req.params.id as string, 10);
    if (!Number.isInteger(subId) || subId <= 0) {
      return res.status(400).json({
        success: false,
        error: { code: "INVALID_ID", message: "Geçersiz cihaz kimliği." },
      });
    }

    const deleted = await db
      .delete(pushSubscriptions)
      .where(
        and(eq(pushSubscriptions.id, subId), eq(pushSubscriptions.userId, currentUserId))
      )
      .returning({ id: pushSubscriptions.id });

    if (deleted.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: "NOT_FOUND", message: "Cihaz aboneliği bulunamadı." },
      });
    }

    res.json({ success: true, data: { message: "Cihaz kaldırıldı." } });
  } catch (error) {
    console.error("[Push] Delete subscription error:", error);
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_SERVER_ERROR", message: "Cihaz kaldırılamadı." },
    });
  }
});

// POST /api/v1/push/test — Send a test Web Push notification to caller's active devices
pushRouter.post("/test", requireAuth, strictLimiter, async (req, res) => {
  try {
    const currentUserId = requireAuthContext(req);
    const subs: Array<{ id: number }> = await db
      .select({ id: pushSubscriptions.id })
      .from(pushSubscriptions)
      .where(eq(pushSubscriptions.userId, currentUserId));

    if (subs.length === 0) {
      return res.status(400).json({
        success: false,
        error: {
          code: "NO_SUBSCRIPTIONS",
          message: "Önce bu tarayıcıda Web Push bildirimlerini etkinleştirin.",
        },
      });
    }

    const result = await sendWebPushToUser(
      currentUserId,
      {
        title: "Genç Sosyal Bildirimleri Hazır!",
        body: "Anlık web push bildirimlerin aktif. Beğeni, yorum, takip ve mesajlar anında burada görünecek.",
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
              ? "Tarayıcı aboneliği süresi dolduğu için temizlendi. Lütfen bildirimleri yeniden etkinleştirin."
              : "Test bildirimi tarayıcı servisine iletilemedi.",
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
