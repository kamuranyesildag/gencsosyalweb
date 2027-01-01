import { Router } from "express";
import { and, desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db } from "../../src/db/index.js";
import {
  comments,
  gShieldAppeals,
  gShieldLogs,
  gShieldStrikes,
  notifications,
  posts,
  profiles,
  users,
} from "../../src/db/schema.js";
import {
  requireAuth,
  requireAuthContext,
  requireRole,
} from "../middleware/auth.js";
import { getClientIp } from "../middleware/securityPolicy.js";
import { standardLimiter } from "../middleware/rateLimiter.js";
import {
  applyGraduatedStrike,
  CATEGORY_LABELS_TR,
  evaluateWithGShield,
  getGShieldAdminMetrics,
  getGShieldConfig,
  getUserActiveGShieldStatus,
  SENSITIVITY_PRESETS,
  updateGShieldConfig,
  type GShieldCategory,
  type GShieldTargetType,
} from "../services/gShieldService.js";

export const gShieldRouter = Router();

const appealCreateSchema = z.object({
  logId: z.coerce.number().int().positive(),
  userExplanation: z
    .string()
    .trim()
    .min(10, "Lütfen itiraz gerekçenizi en az 10 karakter ile açıklayın.")
    .max(500, "İtiraz açıklaması en fazla 500 karakter olabilir."),
});

const acknowledgeSchema = z.object({
  strikeId: z.coerce.number().int().positive().optional(),
});

const adminActionSchema = z.object({
  action: z.enum([
    "APPROVE_SAFE",
    "REMOVE_AND_WARN",
    "MUTE_1H",
    "MUTE_24H",
    "SUSPEND_7D",
  ]),
  note: z.string().trim().max(400).optional(),
});

const adminAppealResolveSchema = z.object({
  status: z.enum(["ACCEPTED", "REJECTED"]),
  adminNote: z.string().trim().max(500).optional(),
});

const adminConfigUpdateSchema = z.object({
  sensitivityPreset: z.enum(["LOW", "BALANCED", "STRICT"]).optional(),
  warnThreshold: z.number().int().min(10).max(70).optional(),
  reviewThreshold: z.number().int().min(20).max(85).optional(),
  blockThreshold: z.number().int().min(30).max(98).optional(),
  aiTimeoutMs: z.number().int().min(800).max(8000).optional(),
  failOpenEnabled: z.boolean().optional(),
  adminBypassEnabled: z.boolean().optional(),
  duplicateSpamWindowSec: z.number().int().min(15).max(600).optional(),
  duplicateSpamMaxRepeat: z.number().int().min(2).max(10).optional(),
  customBannedWords: z.array(z.string().trim().min(2).max(80)).max(200).optional(),
  customWhitelistWords: z.array(z.string().trim().min(2).max(80)).max(200).optional(),
  blockedDomains: z.array(z.string().trim().min(2).max(120)).max(200).optional(),
});

const adminSandboxTestSchema = z.object({
  content: z.string().trim().min(1, "Test edilecek metin boş olamaz.").max(2000),
  targetType: z
    .enum([
      "POST",
      "COMMENT",
      "MESSAGE",
      "STORY",
      "GROUP",
      "PROFILE_BIO",
      "COMMUNITY",
      "PROJECT",
    ])
    .default("POST"),
});

// ============================================================================
// USER-FACING G-SHIELD ENDPOINTS
// ============================================================================

// GET /api/v1/g-shield/status
gShieldRouter.get("/status", requireAuth, async (req, res) => {
  try {
    const userId = requireAuthContext(req);
    const status = await getUserActiveGShieldStatus(userId);
    const recentStrikes = await db
      .select()
      .from(gShieldStrikes)
      .where(eq(gShieldStrikes.userId, userId))
      .orderBy(desc(gShieldStrikes.createdAt))
      .limit(15);

    const recentAppeals = await db
      .select()
      .from(gShieldAppeals)
      .where(eq(gShieldAppeals.userId, userId))
      .orderBy(desc(gShieldAppeals.createdAt))
      .limit(15);

    return res.json({
      success: true,
      data: {
        activeStrikePoints: status.activeStrikePoints,
        maxStrikePoints: status.maxStrikePoints,
        level: status.level,
        restrictionType: status.restrictionType,
        restrictionEndsAt: status.restrictionEndsAt
          ? status.restrictionEndsAt.toISOString()
          : null,
        unacknowledgedStrike: status.unacknowledgedStrike,
        recentStrikes,
        recentAppeals,
      },
    });
  } catch (err) {
    console.error("[G-Shield] status error:", err);
    return res.status(500).json({
      success: false,
      error: { code: "SERVER_ERROR", message: "G-Shield durumu alınamadı." },
    });
  }
});

// POST /api/v1/g-shield/acknowledge
gShieldRouter.post("/acknowledge", requireAuth, standardLimiter, async (req, res) => {
  try {
    const userId = requireAuthContext(req);
    const parsed = acknowledgeSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: { code: "VALIDATION_ERROR", message: "Geçersiz onay isteği." },
      });
    }

    const now = new Date();
    if (parsed.data.strikeId) {
      await db
        .update(gShieldStrikes)
        .set({ acknowledgedAt: now })
        .where(
          and(
            eq(gShieldStrikes.id, parsed.data.strikeId),
            eq(gShieldStrikes.userId, userId)
          )
        );
    } else {
      await db
        .update(gShieldStrikes)
        .set({ acknowledgedAt: now })
        .where(eq(gShieldStrikes.userId, userId));
    }

    return res.json({
      success: true,
      data: { acknowledgedAt: now.toISOString() },
    });
  } catch (err) {
    console.error("[G-Shield] acknowledge error:", err);
    return res.status(500).json({
      success: false,
      error: { code: "SERVER_ERROR", message: "Uyarı onayı kaydedilemedi." },
    });
  }
});

// POST /api/v1/g-shield/appeals
gShieldRouter.post("/appeals", requireAuth, standardLimiter, async (req, res) => {
  try {
    const userId = requireAuthContext(req);
    const parsed = appealCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: parsed.error.issues[0]?.message || "Geçersiz itiraz verisi.",
        },
      });
    }

    const { logId, userExplanation } = parsed.data;

    const [logRow] = await db
      .select()
      .from(gShieldLogs)
      .where(and(eq(gShieldLogs.id, logId), eq(gShieldLogs.userId, userId)))
      .limit(1);

    if (!logRow) {
      return res.status(404).json({
        success: false,
        error: {
          code: "NOT_FOUND",
          message: "İtiraz edilecek G-Shield kaydı bulunamadı.",
        },
      });
    }

    const existing = await db
      .select({ id: gShieldAppeals.id })
      .from(gShieldAppeals)
      .where(
        and(
          eq(gShieldAppeals.userId, userId),
          eq(gShieldAppeals.logId, logId),
          eq(gShieldAppeals.status, "PENDING")
        )
      )
      .limit(1);

    if (existing.length > 0) {
      return res.status(409).json({
        success: false,
        error: {
          code: "CONFLICT",
          message: "Bu karar için zaten incelenmekte olan bir itirazınız var.",
        },
      });
    }

    const [created] = await db
      .insert(gShieldAppeals)
      .values({
        userId,
        logId,
        userExplanation,
        status: "PENDING",
      })
      .returning();

    return res.status(201).json({
      success: true,
      data: created,
    });
  } catch (err) {
    console.error("[G-Shield] appeal create error:", err);
    return res.status(500).json({
      success: false,
      error: { code: "SERVER_ERROR", message: "İtiraz gönderilemedi." },
    });
  }
});

// ============================================================================
// ADMIN G-SHIELD COMMAND CENTER ENDPOINTS
// ============================================================================

const requireAdmin = [requireAuth, requireRole("ADMIN")];

// GET /api/v1/g-shield/admin/overview
gShieldRouter.get("/admin/overview", ...requireAdmin, async (_req, res) => {
  try {
    const [metrics, config] = await Promise.all([
      getGShieldAdminMetrics(),
      getGShieldConfig(),
    ]);
    return res.json({
      success: true,
      data: { metrics, config, presets: SENSITIVITY_PRESETS },
    });
  } catch (err) {
    console.error("[G-Shield] admin overview error:", err);
    return res.status(500).json({
      success: false,
      error: { code: "SERVER_ERROR", message: "G-Shield özeti alınamadı." },
    });
  }
});

// GET /api/v1/g-shield/admin/queue?tab=review|blocked|critical|all
gShieldRouter.get("/admin/queue", ...requireAdmin, async (req, res) => {
  try {
    const tab = String(req.query.tab || "review").toLowerCase();
    const limit = Math.min(100, Math.max(10, Number(req.query.limit) || 50));

    let whereClause: any = undefined;
    if (tab === "review") {
      whereClause = eq(gShieldLogs.reviewStatus, "PENDING");
    } else if (tab === "blocked") {
      whereClause = inArray(gShieldLogs.action, [
        "BLOCK",
        "AUTO_MUTE",
        "AUTO_FREEZE",
      ]);
    } else if (tab === "critical") {
      whereClause = inArray(gShieldLogs.primaryCategory, [
        "CHILD_SAFETY",
        "SELF_HARM",
        "VIOLENCE",
        "DOXXING_PII",
      ]);
    }

    const rows = await db
      .select({
        id: gShieldLogs.id,
        userId: gShieldLogs.userId,
        targetType: gShieldLogs.targetType,
        targetId: gShieldLogs.targetId,
        contentSnapshot: gShieldLogs.contentSnapshot,
        normalizedContent: gShieldLogs.normalizedContent,
        riskScore: gShieldLogs.riskScore,
        confidence: gShieldLogs.confidence,
        primaryCategory: gShieldLogs.primaryCategory,
        matchedCategories: gShieldLogs.matchedCategories,
        action: gShieldLogs.action,
        reasonTr: gShieldLogs.reasonTr,
        aiProvider: gShieldLogs.aiProvider,
        fallbackUsed: gShieldLogs.fallbackUsed,
        latencyMs: gShieldLogs.latencyMs,
        ipAddress: gShieldLogs.ipAddress,
        reviewStatus: gShieldLogs.reviewStatus,
        reviewedBy: gShieldLogs.reviewedBy,
        reviewedAt: gShieldLogs.reviewedAt,
        createdAt: gShieldLogs.createdAt,
        username: users.username,
        displayName: profiles.displayName,
        avatarUrl: profiles.avatarUrl,
      })
      .from(gShieldLogs)
      .leftJoin(users, eq(gShieldLogs.userId, users.id))
      .leftJoin(profiles, eq(users.id, profiles.userId))
      .where(whereClause)
      .orderBy(desc(gShieldLogs.createdAt))
      .limit(limit);

    return res.json({
      success: true,
      data: rows.map((r: (typeof rows)[number]) => ({
        ...r,
        categoryLabelTr:
          CATEGORY_LABELS_TR[r.primaryCategory as GShieldCategory] ||
          r.primaryCategory,
      })),
    });
  } catch (err) {
    console.error("[G-Shield] admin queue error:", err);
    return res.status(500).json({
      success: false,
      error: { code: "SERVER_ERROR", message: "Moderasyon kuyruğu alınamadı." },
    });
  }
});

// POST /api/v1/g-shield/admin/logs/:id/action
gShieldRouter.post("/admin/logs/:id/action", ...requireAdmin, async (req, res) => {
  try {
    const adminId = requireAuthContext(req);
    const logId = parseInt(req.params.id as string, 10);
    if (!Number.isInteger(logId) || logId <= 0) {
      return res.status(400).json({
        success: false,
        error: { code: "BAD_REQUEST", message: "Geçersiz kayıt ID." },
      });
    }

    const parsed = adminActionSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: { code: "VALIDATION_ERROR", message: "Geçersiz işlem türü." },
      });
    }

    const [logRow] = await db
      .select()
      .from(gShieldLogs)
      .where(eq(gShieldLogs.id, logId))
      .limit(1);

    if (!logRow) {
      return res.status(404).json({
        success: false,
        error: { code: "NOT_FOUND", message: "Kayıt bulunamadı." },
      });
    }

    const { action, note } = parsed.data;
    const now = new Date();
    const numericTargetId = logRow.targetId ? parseInt(logRow.targetId, 10) : NaN;

    if (action === "APPROVE_SAFE") {
      await db
        .update(gShieldLogs)
        .set({
          reviewStatus: "APPROVED_SAFE",
          reviewedBy: adminId,
          reviewedAt: now,
        })
        .where(eq(gShieldLogs.id, logId));

      // Publish entity if it was held in PENDING moderation
      if (Number.isInteger(numericTargetId) && numericTargetId > 0) {
        if (logRow.targetType === "POST") {
          await db
            .update(posts)
            .set({ moderationStatus: "APPROVED" })
            .where(eq(posts.id, numericTargetId));
        } else if (logRow.targetType === "COMMENT") {
          await db
            .update(comments)
            .set({ moderationStatus: "APPROVED" })
            .where(eq(comments.id, numericTargetId));
        }
      }

      // Expire any strike issued from this false positive log
      await db
        .update(gShieldStrikes)
        .set({ expiresAt: now, restrictionType: "NONE", restrictionEndsAt: now })
        .where(eq(gShieldStrikes.logId, logId));

      return res.json({
        success: true,
        data: { message: "İçerik güvenli olarak onaylandı ve yayınlandı." },
      });
    }

    // Confirmed violation actions
    await db
      .update(gShieldLogs)
      .set({
        reviewStatus: "CONFIRMED_VIOLATION",
        reviewedBy: adminId,
        reviewedAt: now,
      })
      .where(eq(gShieldLogs.id, logId));

    if (Number.isInteger(numericTargetId) && numericTargetId > 0) {
      if (logRow.targetType === "POST") {
        await db
          .update(posts)
          .set({ moderationStatus: "REJECTED" })
          .where(eq(posts.id, numericTargetId));
      } else if (logRow.targetType === "COMMENT") {
        await db
          .update(comments)
          .set({ moderationStatus: "REJECTED" })
          .where(eq(comments.id, numericTargetId));
      }
    }

    if (logRow.userId) {
      const reasonText =
        note || logRow.reasonTr || "Moderatör incelemesi sonucu kural ihlali onaylandı.";
      const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

      if (action === "REMOVE_AND_WARN") {
        await applyGraduatedStrike({
          userId: logRow.userId,
          logId,
          pointsToAdd: 2,
          category: (logRow.primaryCategory as GShieldCategory) || "HARASSMENT",
          reasonTr: reasonText,
          isChildSafetyCritical: false,
        });
      } else if (action === "MUTE_1H" || action === "MUTE_24H") {
        const hours = action === "MUTE_1H" ? 1 : 24;
        const endsAt = new Date(Date.now() + hours * 60 * 60 * 1000);
        await db.insert(gShieldStrikes).values({
          userId: logRow.userId,
          logId,
          severity: hours === 24 ? 3 : 2,
          strikePoints: hours === 24 ? 4 : 2,
          warningTitle: `G-Shield — ${hours} Saat Yazma Kısıtlaması`,
          warningMessage: reasonText,
          restrictionType: "WRITE_MUTE",
          restrictionEndsAt: endsAt,
          acknowledgedAt: now,
          expiresAt,
        });
        await db.insert(notifications).values({
          userId: logRow.userId,
          actorId: null,
          type: "system_warning",
          content: `Paylaşım özelliğiniz moderatör kararıyla ${hours} saat duraklatıldı: ${reasonText}`,
          isRead: false,
        });
      } else if (action === "SUSPEND_7D") {
        const endsAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
        await db.insert(gShieldStrikes).values({
          userId: logRow.userId,
          logId,
          severity: 3,
          strikePoints: 6,
          warningTitle: "G-Shield — 7 Gün Geçici Askıya Alma",
          warningMessage: reasonText,
          restrictionType: "TEMP_SUSPEND",
          restrictionEndsAt: endsAt,
          acknowledgedAt: now,
          expiresAt,
        });
        await db
          .update(users)
          .set({
            bannedAt: now,
            banExpiresAt: endsAt,
            banReason: `G-Shield Moderatör Kararı: ${reasonText}`,
            updatedAt: now,
          })
          .where(eq(users.id, logRow.userId));
      }
    }

    return res.json({
      success: true,
      data: { message: "G-Shield moderasyon işlemi başarıyla uygulandı." },
    });
  } catch (err) {
    console.error("[G-Shield] admin action error:", err);
    return res.status(500).json({
      success: false,
      error: { code: "SERVER_ERROR", message: "İşlem uygulanamadı." },
    });
  }
});

// GET /api/v1/g-shield/admin/users/:userId/history
gShieldRouter.get("/admin/users/:userId/history", ...requireAdmin, async (req, res) => {
  try {
    const userId = parseInt(req.params.userId as string, 10);
    if (!Number.isInteger(userId) || userId <= 0) {
      return res.status(400).json({
        success: false,
        error: { code: "BAD_REQUEST", message: "Geçersiz kullanıcı ID." },
      });
    }

    const [status, strikes, logs] = await Promise.all([
      getUserActiveGShieldStatus(userId),
      db
        .select()
        .from(gShieldStrikes)
        .where(eq(gShieldStrikes.userId, userId))
        .orderBy(desc(gShieldStrikes.createdAt))
        .limit(25),
      db
        .select()
        .from(gShieldLogs)
        .where(eq(gShieldLogs.userId, userId))
        .orderBy(desc(gShieldLogs.createdAt))
        .limit(25),
    ]);

    return res.json({
      success: true,
      data: { status, strikes, logs },
    });
  } catch (err) {
    console.error("[G-Shield] user history error:", err);
    return res.status(500).json({
      success: false,
      error: { code: "SERVER_ERROR", message: "Kullanıcı geçmişi alınamadı." },
    });
  }
});

// GET /api/v1/g-shield/admin/appeals
gShieldRouter.get("/admin/appeals", ...requireAdmin, async (_req, res) => {
  try {
    const rows = await db
      .select({
        id: gShieldAppeals.id,
        userId: gShieldAppeals.userId,
        logId: gShieldAppeals.logId,
        userExplanation: gShieldAppeals.userExplanation,
        status: gShieldAppeals.status,
        adminNote: gShieldAppeals.adminNote,
        resolvedBy: gShieldAppeals.resolvedBy,
        resolvedAt: gShieldAppeals.resolvedAt,
        createdAt: gShieldAppeals.createdAt,
        username: users.username,
        displayName: profiles.displayName,
        contentSnapshot: gShieldLogs.contentSnapshot,
        riskScore: gShieldLogs.riskScore,
        primaryCategory: gShieldLogs.primaryCategory,
        action: gShieldLogs.action,
        reasonTr: gShieldLogs.reasonTr,
      })
      .from(gShieldAppeals)
      .leftJoin(users, eq(gShieldAppeals.userId, users.id))
      .leftJoin(profiles, eq(users.id, profiles.userId))
      .leftJoin(gShieldLogs, eq(gShieldAppeals.logId, gShieldLogs.id))
      .orderBy(desc(gShieldAppeals.createdAt))
      .limit(80);

    return res.json({ success: true, data: rows });
  } catch (err) {
    console.error("[G-Shield] admin appeals error:", err);
    return res.status(500).json({
      success: false,
      error: { code: "SERVER_ERROR", message: "İtiraz listesi alınamadı." },
    });
  }
});

// POST /api/v1/g-shield/admin/appeals/:id/resolve
gShieldRouter.post("/admin/appeals/:id/resolve", ...requireAdmin, async (req, res) => {
  try {
    const adminId = requireAuthContext(req);
    const appealId = parseInt(req.params.id as string, 10);
    if (!Number.isInteger(appealId) || appealId <= 0) {
      return res.status(400).json({
        success: false,
        error: { code: "BAD_REQUEST", message: "Geçersiz itiraz ID." },
      });
    }

    const parsed = adminAppealResolveSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: { code: "VALIDATION_ERROR", message: "Geçersiz karar verisi." },
      });
    }

    const [appeal] = await db
      .select()
      .from(gShieldAppeals)
      .where(eq(gShieldAppeals.id, appealId))
      .limit(1);

    if (!appeal) {
      return res.status(404).json({
        success: false,
        error: { code: "NOT_FOUND", message: "İtiraz kaydı bulunamadı." },
      });
    }

    const now = new Date();
    const { status, adminNote } = parsed.data;

    await db
      .update(gShieldAppeals)
      .set({
        status,
        adminNote: adminNote || null,
        resolvedBy: adminId,
        resolvedAt: now,
      })
      .where(eq(gShieldAppeals.id, appealId));

    if (status === "ACCEPTED") {
      await db
        .update(gShieldLogs)
        .set({
          reviewStatus: "APPROVED_SAFE",
          reviewedBy: adminId,
          reviewedAt: now,
        })
        .where(eq(gShieldLogs.id, appeal.logId));

      await db
        .update(gShieldStrikes)
        .set({
          expiresAt: now,
          restrictionType: "NONE",
          restrictionEndsAt: now,
        })
        .where(eq(gShieldStrikes.logId, appeal.logId));

      // Clear temporary G-Shield ban if user was suspended
      await db
        .update(users)
        .set({
          bannedAt: null,
          banExpiresAt: null,
          banReason: null,
          updatedAt: now,
        })
        .where(eq(users.id, appeal.userId));
    }

    try {
      await db.insert(notifications).values({
        userId: appeal.userId,
        actorId: null,
        type: "system_warning",
        content:
          status === "ACCEPTED"
            ? `G-Shield itirazınız kabul edildi ve ilgili ceza puanı kaldırıldı.${adminNote ? ` Not: ${adminNote}` : ""}`
            : `G-Shield itirazınız incelendi ve reddedildi.${adminNote ? ` Gerekçe: ${adminNote}` : ""}`,
        isRead: false,
      });
    } catch {
      // ignore
    }

    return res.json({
      success: true,
      data: { message: "İtiraz sonuçlandırıldı.", status },
    });
  } catch (err) {
    console.error("[G-Shield] resolve appeal error:", err);
    return res.status(500).json({
      success: false,
      error: { code: "SERVER_ERROR", message: "İtiraz sonuçlandırılamadı." },
    });
  }
});

// GET & PUT /api/v1/g-shield/admin/config
gShieldRouter.get("/admin/config", ...requireAdmin, async (_req, res) => {
  try {
    const config = await getGShieldConfig();
    return res.json({
      success: true,
      data: config,
      presets: SENSITIVITY_PRESETS,
    });
  } catch (err) {
    console.error("[G-Shield] get config error:", err);
    return res.status(500).json({
      success: false,
      error: { code: "SERVER_ERROR", message: "G-Shield ayarları alınamadı." },
    });
  }
});

gShieldRouter.put("/admin/config", ...requireAdmin, async (req, res) => {
  try {
    const adminId = requireAuthContext(req);
    const parsed = adminConfigUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: parsed.error.issues[0]?.message || "Geçersiz ayar değerleri.",
        },
      });
    }

    const updated = await updateGShieldConfig(parsed.data, adminId);
    return res.json({ success: true, data: updated });
  } catch (err) {
    console.error("[G-Shield] update config error:", err);
    return res.status(500).json({
      success: false,
      error: { code: "SERVER_ERROR", message: "G-Shield ayarları kaydedilemedi." },
    });
  }
});

// POST /api/v1/g-shield/admin/test (Live Sandbox — dryRun, never writes strikes)
gShieldRouter.post("/admin/test", ...requireAdmin, async (req, res) => {
  try {
    const parsed = adminSandboxTestSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: parsed.error.issues[0]?.message || "Geçersiz test girdisi.",
        },
      });
    }

    const result = await evaluateWithGShield({
      userId: null,
      userRole: "USER",
      targetType: parsed.data.targetType as GShieldTargetType,
      content: parsed.data.content,
      ipAddress: getClientIp(req),
      dryRun: true,
    });

    return res.json({
      success: true,
      data: {
        action: result.action,
        riskScore: result.riskScore,
        confidence: result.confidence,
        primaryCategory: result.primaryCategory,
        categoryLabelTr: CATEGORY_LABELS_TR[result.primaryCategory],
        matchedCategories: result.matchedCategories,
        reasonTr: result.reasonTr,
        aiProvider: result.aiProvider,
        fallbackUsed: result.fallbackUsed,
        latencyMs: result.latencyMs,
        localFilter: result.localFilter,
        previewPayload: result.clientPayload,
      },
    });
  } catch (err) {
    console.error("[G-Shield] admin test error:", err);
    return res.status(500).json({
      success: false,
      error: { code: "SERVER_ERROR", message: "G-Shield test çalıştırılamadı." },
    });
  }
});
