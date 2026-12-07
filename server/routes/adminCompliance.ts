import crypto from "crypto";
import argon2 from "argon2";
import { Router, type Request, type Response } from "express";
import { z } from "zod";
import { and, desc, eq, gte, ilike, inArray, lte, or, sql } from "drizzle-orm";
import { db } from "../../src/db/index.js";
import {
  adminAuditLogs,
  comments,
  genaiUsageEvents,
  legalRequests,
  moderationActions,
  notifications,
  postMedia,
  posts,
  profiles,
  pushSubscriptions,
  refreshTokens,
  reports,
  userConsents,
  users,
} from "../../src/db/schema.js";
import {
  normalizeAdminRole,
  requireAdminRoles,
  requireAuth,
  type AdminRole,
} from "../middleware/auth.js";
import {
  adminMutationRateLimiter,
  adminRateLimiter,
} from "../middleware/rateLimiter.js";
import {
  computeSha256,
  decryptLegalSnapshot,
  encryptLegalSnapshot,
  recordAdminAudit,
  sanitizeCsvCell,
} from "../services/adminAuditService.js";
import {
  getActiveWsMetrics,
  getPlatformSettings,
  updatePlatformSettings,
} from "../services/platformSettingsService.js";

export const adminComplianceRouter = Router();

// Enforce noindex, no-cache, strict rate-limiting and authentication on every compliance/admin v2 endpoint
adminComplianceRouter.use((_req, res, next) => {
  res.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive, nosnippet");
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, private");
  next();
});
adminComplianceRouter.use(adminRateLimiter, requireAuth);

const ALL_ADMIN_ROLES: AdminRole[] = ["super_admin", "moderator", "compliance_officer"];
const MODERATION_ROLES: AdminRole[] = ["super_admin", "moderator"];
const LEGAL_ROLES: AdminRole[] = ["super_admin", "compliance_officer"];
const SUPER_ADMIN_ONLY: AdminRole[] = ["super_admin"];

const CHILD_SAFETY_PATTERN =
  /(çocuk|cocuk|15\s*yaş|15\s*yas|reşit|resit|minor|child|csam|istismar|pedofil|grooming|ebeveyn|veli|yaş\s*altı|yas\s*alti)/i;

function parsePositiveInt(raw: unknown): number | null {
  const s = Array.isArray(raw) ? raw[0] : raw;
  if (typeof s !== "string" && typeof s !== "number") return null;
  const n = Number(s);
  if (!Number.isSafeInteger(n) || n <= 0) return null;
  return n;
}

function parseDateParam(raw: unknown, endOfDay = false): Date | null {
  if (typeof raw !== "string" || !raw.trim()) return null;
  const d = new Date(raw.trim());
  if (Number.isNaN(d.getTime())) return null;
  if (endOfDay && /^\d{4}-\d{2}-\d{2}$/.test(raw.trim())) {
    d.setUTCHours(23, 59, 59, 999);
  }
  return d;
}

function getDefaultSlaDueDate(type: string): Date {
  const now = Date.now();
  switch (type) {
    case "child_safety":
      return new Date(now + 2 * 60 * 60 * 1000); // 2 saat acil SLA
    case "5651_takedown":
      return new Date(now + 4 * 60 * 60 * 1000); // 5651 Madde 8/9: 4 saat acil SLA
    case "copyright":
      return new Date(now + 72 * 60 * 60 * 1000); // 5846 FSEK: 72 saat
    case "kvkk_export":
    case "kvkk_erasure":
    default:
      return new Date(now + 30 * 24 * 60 * 60 * 1000); // 6698 KVKK: 30 gün
  }
}

async function captureTargetSnapshot(
  targetType: string,
  targetRef: string
): Promise<{
  envelope: ReturnType<typeof encryptLegalSnapshot> | null;
  removed: boolean;
  targetUserId: number | null;
}> {
  const normalizedType = targetType.toLowerCase();
  const numericId = /^\d+$/.test(targetRef.trim())
    ? Number(targetRef.trim())
    : (() => {
        const m = targetRef.match(/\/(post|posts|comment|comments|user|users)\/(\d+)/i);
        return m ? Number(m[2]) : null;
      })();

  if ((normalizedType === "post" || /\/post\//i.test(targetRef)) && numericId) {
    const postRows = await db.select().from(posts).where(eq(posts.id, numericId)).limit(1);
    if (postRows.length > 0) {
      const post = postRows[0];
      const [authorRows, mediaRows] = await Promise.all([
        db
          .select({ id: users.id, username: users.username, email: users.email })
          .from(users)
          .where(eq(users.id, post.userId))
          .limit(1),
        db.select().from(postMedia).where(eq(postMedia.postId, post.id)),
      ]);
      const envelope = encryptLegalSnapshot("post", `post:${post.id}`, {
        post,
        author: authorRows[0] || null,
        media: mediaRows,
      });
      await db
        .update(posts)
        .set({
          moderationStatus: "REMOVED",
          visibility: "PRIVATE",
          contentWarning: "5651 / Yasal talep kapsamında yayından kaldırıldı.",
          updatedAt: new Date(),
        })
        .where(eq(posts.id, post.id));
      return { envelope, removed: true, targetUserId: post.userId };
    }
  }

  if ((normalizedType === "comment" || /\/comment\//i.test(targetRef)) && numericId) {
    const commentRows = await db.select().from(comments).where(eq(comments.id, numericId)).limit(1);
    if (commentRows.length > 0) {
      const comment = commentRows[0];
      const authorRows = await db
        .select({ id: users.id, username: users.username, email: users.email })
        .from(users)
        .where(eq(users.id, comment.userId))
        .limit(1);
      const envelope = encryptLegalSnapshot("comment", `comment:${comment.id}`, {
        comment,
        author: authorRows[0] || null,
      });
      await db
        .update(comments)
        .set({
          moderationStatus: "REMOVED",
          updatedAt: new Date(),
        })
        .where(eq(comments.id, comment.id));
      return { envelope, removed: true, targetUserId: comment.userId };
    }
  }

  if (normalizedType === "user" && numericId) {
    const userRows = await db
      .select({
        id: users.id,
        username: users.username,
        email: users.email,
        role: users.role,
        isActive: users.isActive,
        isMinor: users.isMinor,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(eq(users.id, numericId))
      .limit(1);
    if (userRows.length > 0) {
      const profileRows = await db.select().from(profiles).where(eq(profiles.userId, numericId)).limit(1);
      const envelope = encryptLegalSnapshot("user", `user:${numericId}`, {
        user: userRows[0],
        profile: profileRows[0] || null,
      });
      return { envelope, removed: false, targetUserId: numericId };
    }
  }

  // Fallback archival snapshot of the reference metadata itself
  const envelope = encryptLegalSnapshot(normalizedType || "content", targetRef, {
    targetType: normalizedType,
    targetRef,
    note: "Hedef içerik veritabanında bulunamadı veya harici referans olarak arşivlendi.",
  });
  return { envelope, removed: false, targetUserId: null };
}

// ---------------------------------------------------------------------------
// 1. CURRENT ADMIN ROLE & PERMISSIONS MATRIX
// ---------------------------------------------------------------------------
adminComplianceRouter.get("/me", requireAdminRoles(ALL_ADMIN_ROLES), async (req: Request, res: Response) => {
  const adminRole = normalizeAdminRole(req.user?.role) as AdminRole;
  const userId = req.user!.userId;
  const rows = await db
    .select({
      id: users.id,
      username: users.username,
      email: users.email,
      role: users.role,
      displayName: profiles.displayName,
      avatarUrl: profiles.avatarUrl,
    })
    .from(users)
    .leftJoin(profiles, eq(users.id, profiles.userId))
    .where(eq(users.id, userId))
    .limit(1);

  const actor = rows[0];
  res.json({
    success: true,
    data: {
      id: actor?.id ?? userId,
      username: actor?.username ?? req.user?.username ?? "",
      displayName: actor?.displayName || actor?.username || "Yönetici",
      avatarUrl: actor?.avatarUrl || null,
      rawRole: actor?.role || req.user?.role,
      adminRole,
      permissions: {
        canViewOverview: true,
        canModerate: MODERATION_ROLES.includes(adminRole),
        canManageLegal: LEGAL_ROLES.includes(adminRole),
        canExportLegal: LEGAL_ROLES.includes(adminRole),
        canAnonymizeKvkk: LEGAL_ROLES.includes(adminRole),
        canViewAuditLogs: true,
        canManageSettings: SUPER_ADMIN_ONLY.includes(adminRole),
        canManageRoles: SUPER_ADMIN_ONLY.includes(adminRole),
      },
    },
  });
});

// ---------------------------------------------------------------------------
// 2. OVERVIEW DASHBOARD (KPIs, Live WebSocket, Genç AI Quotas, System Health)
// ---------------------------------------------------------------------------
adminComplianceRouter.get("/overview", requireAdminRoles(ALL_ADMIN_ROLES), async (_req: Request, res: Response) => {
  try {
    const dbStart = Date.now();
    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const startOfTodayUtc = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0, 0)
    );

    const [
      totalUsersRes,
      activeUsersRes,
      newUsers7dRes,
      minorUsersRes,
      bannedUsersRes,
      pendingReportsRows,
      openLegalRows,
      genaiTodayRows,
      recentActionsCountRes,
      recentAuditRows,
      settings,
    ] = await Promise.all([
      db.select({ count: sql<number>`cast(count(*) as integer)` }).from(users),
      db.select({ count: sql<number>`cast(count(*) as integer)` }).from(users).where(eq(users.isActive, true)),
      db.select({ count: sql<number>`cast(count(*) as integer)` }).from(users).where(gte(users.createdAt, sevenDaysAgo)),
      db.select({ count: sql<number>`cast(count(*) as integer)` }).from(users).where(eq(users.isMinor, true)),
      db.select({ count: sql<number>`cast(count(*) as integer)` }).from(users).where(eq(users.isActive, false)),
      db
        .select({
          id: reports.id,
          targetType: reports.targetType,
          targetId: reports.targetId,
          reason: reports.reason,
          createdAt: reports.createdAt,
        })
        .from(reports)
        .where(eq(reports.status, "PENDING")),
      db
        .select({
          id: legalRequests.id,
          type: legalRequests.type,
          status: legalRequests.status,
          priority: legalRequests.priority,
          dueAt: legalRequests.dueAt,
        })
        .from(legalRequests)
        .where(inArray(legalRequests.status, ["open", "in_review"])),
      db
        .select({
          profile: genaiUsageEvents.profile,
          count: sql<number>`cast(count(*) as integer)`,
        })
        .from(genaiUsageEvents)
        .where(gte(genaiUsageEvents.createdAt, startOfTodayUtc))
        .groupBy(genaiUsageEvents.profile),
      db
        .select({ count: sql<number>`cast(count(*) as integer)` })
        .from(moderationActions)
        .where(gte(moderationActions.createdAt, sevenDaysAgo)),
      db
        .select({
          id: adminAuditLogs.id,
          action: adminAuditLogs.action,
          targetType: adminAuditLogs.targetType,
          targetId: adminAuditLogs.targetId,
          reason: adminAuditLogs.reason,
          ipAddress: adminAuditLogs.ipAddress,
          createdAt: adminAuditLogs.createdAt,
          actorUsername: users.username,
        })
        .from(adminAuditLogs)
        .leftJoin(users, eq(adminAuditLogs.adminUserId, users.id))
        .orderBy(desc(adminAuditLogs.createdAt))
        .limit(8),
      getPlatformSettings(),
    ]);

    const dbLatencyMs = Math.max(1, Date.now() - dbStart);

    // Detect child-safety priority reports
    const userTargetIds = pendingReportsRows
      .filter((r: any) => r.targetType === "user")
      .map((r: any) => r.targetId);
    const minorTargetIds = new Set<number>();
    if (userTargetIds.length > 0) {
      const minorRows = await db
        .select({ id: users.id })
        .from(users)
        .where(and(inArray(users.id, userTargetIds), eq(users.isMinor, true)));
      for (const m of minorRows) minorTargetIds.add(m.id);
    }

    const childSafetyReportsCount = pendingReportsRows.filter(
      (r: any) =>
        CHILD_SAFETY_PATTERN.test(r.reason) ||
        (r.targetType === "user" && minorTargetIds.has(r.targetId))
    ).length;

    const overdueLegalCount = openLegalRows.filter(
      (lr: any) => new Date(lr.dueAt).getTime() < now.getTime()
    ).length;
    const childSafetyLegalCount = openLegalRows.filter((lr: any) => lr.type === "child_safety").length;

    let fastToday = 0;
    let deepToday = 0;
    for (const row of genaiTodayRows) {
      if (row.profile === "advanced") deepToday += row.count;
      else fastToday += row.count;
    }

    const wsMetrics = getActiveWsMetrics();
    const memUsage = process.memoryUsage();

    res.json({
      success: true,
      data: {
        kpis: {
          totalUsers: totalUsersRes[0]?.count || 0,
          activeUsers: activeUsersRes[0]?.count || 0,
          newUsers7d: newUsers7dRes[0]?.count || 0,
          minorUsers: minorUsersRes[0]?.count || 0,
          bannedUsers: bannedUsersRes[0]?.count || 0,
          pendingReports: pendingReportsRows.length,
          childSafetyUrgentCount: childSafetyReportsCount + childSafetyLegalCount,
          openLegalRequests: openLegalRows.length,
          overdueLegalRequests: overdueLegalCount,
          sanctions7d: recentActionsCountRes[0]?.count || 0,
        },
        realtime: {
          activeWsConnections: wsMetrics.total,
          channels: wsMetrics.channels,
        },
        genaiQuota: {
          fastRequestsToday: fastToday,
          deepRequestsToday: deepToday,
          totalRequestsToday: fastToday + deepToday,
          fastDailyLimitPerUser: settings.genaiFastDailyLimit,
          deepDailyLimitPerUser: settings.genaiDeepDailyLimit,
        },
        platformStatus: {
          maintenanceMode: settings.maintenanceMode,
          bannerEnabled: settings.bannerEnabled,
          bannerSeverity: settings.bannerSeverity,
          registrationEnabled: settings.registrationEnabled,
        },
        systemHealth: {
          status: dbLatencyMs < 500 ? "healthy" : "degraded",
          dbLatencyMs,
          uptimeSeconds: Math.floor(process.uptime()),
          memoryRssMb: Math.round(memUsage.rss / (1024 * 1024)),
          heapUsedMb: Math.round(memUsage.heapUsed / (1024 * 1024)),
          nodeVersion: process.version,
        },
        recentAuditLogs: recentAuditRows,
      },
    });
  } catch (error) {
    console.error("[AdminCompliance] Overview error:", error);
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_ERROR", message: "Yönetim paneli özeti yüklenemedi." },
    });
  }
});

// ---------------------------------------------------------------------------
// 3. GLOBAL CTRL+K QUICK SEARCH
// ---------------------------------------------------------------------------
adminComplianceRouter.get("/search", requireAdminRoles(ALL_ADMIN_ROLES), async (req: Request, res: Response) => {
  try {
    const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
    if (q.length < 2) {
      res.json({ success: true, data: { users: [], reports: [], legalRequests: [] } });
      return;
    }

    const pattern = `%${q.slice(0, 80)}%`;
    const [matchedUsers, matchedReports, matchedLegal] = await Promise.all([
      db
        .select({
          id: users.id,
          username: users.username,
          email: users.email,
          role: users.role,
          isActive: users.isActive,
          isMinor: users.isMinor,
          displayName: profiles.displayName,
        })
        .from(users)
        .leftJoin(profiles, eq(users.id, profiles.userId))
        .where(
          or(
            ilike(users.username, pattern),
            ilike(users.email, pattern),
            ilike(profiles.displayName, pattern)
          )
        )
        .limit(6),
      db
        .select({
          id: reports.id,
          targetType: reports.targetType,
          targetId: reports.targetId,
          reason: reports.reason,
          status: reports.status,
          createdAt: reports.createdAt,
        })
        .from(reports)
        .where(ilike(reports.reason, pattern))
        .orderBy(desc(reports.createdAt))
        .limit(6),
      db
        .select({
          id: legalRequests.id,
          requestCode: legalRequests.requestCode,
          type: legalRequests.type,
          status: legalRequests.status,
          priority: legalRequests.priority,
          targetRef: legalRequests.targetRef,
          requesterInfo: legalRequests.requesterInfo,
        })
        .from(legalRequests)
        .where(
          or(
            ilike(legalRequests.requestCode, pattern),
            ilike(legalRequests.targetRef, pattern),
            ilike(legalRequests.requesterInfo, pattern),
            ilike(legalRequests.legalBasis, pattern)
          )
        )
        .orderBy(desc(legalRequests.createdAt))
        .limit(6),
    ]);

    res.json({
      success: true,
      data: {
        users: matchedUsers,
        reports: matchedReports,
        legalRequests: matchedLegal,
      },
    });
  } catch (error) {
    console.error("[AdminCompliance] Search error:", error);
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_ERROR", message: "Arama sırasında bir hata oluştu." },
    });
  }
});

// ---------------------------------------------------------------------------
// 4. MODERATION QUEUE (Child Safety / Under-15 Pinned First) & GRADUATED SANCTIONS
// ---------------------------------------------------------------------------
adminComplianceRouter.get(
  "/moderation/queue",
  requireAdminRoles(ALL_ADMIN_ROLES),
  async (req: Request, res: Response) => {
    try {
      const statusFilter =
        typeof req.query.status === "string" && ["PENDING", "RESOLVED", "DISMISSED", "ALL"].includes(req.query.status.toUpperCase())
          ? req.query.status.toUpperCase()
          : "PENDING";

      const reportRows = await db
        .select({
          id: reports.id,
          reporterId: reports.reporterId,
          targetType: reports.targetType,
          targetId: reports.targetId,
          reason: reports.reason,
          status: reports.status,
          createdAt: reports.createdAt,
          resolvedAt: reports.resolvedAt,
          reporterUsername: users.username,
        })
        .from(reports)
        .leftJoin(users, eq(reports.reporterId, users.id))
        .where(statusFilter === "ALL" ? undefined : eq(reports.status, statusFilter))
        .orderBy(desc(reports.createdAt))
        .limit(100);

      // Hydrate targets (posts, comments, users) and prior sanctions count
      const postIds = reportRows.filter((r: any) => r.targetType === "post").map((r: any) => r.targetId);
      const commentIds = reportRows.filter((r: any) => r.targetType === "comment").map((r: any) => r.targetId);
      const directUserIds = reportRows.filter((r: any) => r.targetType === "user").map((r: any) => r.targetId);

      const [postMap, commentMap] = await Promise.all([
        postIds.length > 0
          ? db
              .select({
                id: posts.id,
                userId: posts.userId,
                content: posts.content,
                moderationStatus: posts.moderationStatus,
                createdAt: posts.createdAt,
              })
              .from(posts)
              .where(inArray(posts.id, postIds))
              .then((rows: any[]) => new Map<number, any>(rows.map((p: any) => [p.id, p])))
          : Promise.resolve(new Map<number, any>()),
        commentIds.length > 0
          ? db
              .select({
                id: comments.id,
                postId: comments.postId,
                userId: comments.userId,
                content: comments.content,
                moderationStatus: comments.moderationStatus,
                createdAt: comments.createdAt,
              })
              .from(comments)
              .where(inArray(comments.id, commentIds))
              .then((rows: any[]) => new Map<number, any>(rows.map((c: any) => [c.id, c])))
          : Promise.resolve(new Map<number, any>()),
      ]);

      const allInvolvedUserIds = new Set<number>(directUserIds);
      postMap.forEach((p: any) => allInvolvedUserIds.add(p.userId));
      commentMap.forEach((c: any) => allInvolvedUserIds.add(c.userId));
      const userIdList = Array.from(allInvolvedUserIds);

      const [targetUserMap, priorSanctionsMap] = await Promise.all([
        userIdList.length > 0
          ? db
              .select({
                id: users.id,
                username: users.username,
                isActive: users.isActive,
                isMinor: users.isMinor,
                ageVerificationStatus: users.ageVerificationStatus,
                role: users.role,
                displayName: profiles.displayName,
              })
              .from(users)
              .leftJoin(profiles, eq(users.id, profiles.userId))
              .where(inArray(users.id, userIdList))
              .then((rows: any[]) => new Map<number, any>(rows.map((u: any) => [u.id, u])))
          : Promise.resolve(new Map<number, any>()),
        userIdList.length > 0
          ? db
              .select({
                userId: moderationActions.userId,
                count: sql<number>`cast(count(*) as integer)`,
              })
              .from(moderationActions)
              .where(inArray(moderationActions.userId, userIdList))
              .groupBy(moderationActions.userId)
              .then((rows: any[]) => new Map<number, number>(rows.map((r: any) => [r.userId, r.count])))
          : Promise.resolve(new Map<number, number>()),
      ]);

      const enriched = reportRows.map((r: any) => {
        let targetUserId: number | null = null;
        let contentPreview: string | null = null;
        let moderationStatus: string | null = null;

        if (r.targetType === "post") {
          const p = postMap.get(r.targetId);
          targetUserId = p?.userId ?? null;
          contentPreview = p?.content ?? "(Gönderi silinmiş veya medya içerikli)";
          moderationStatus = p?.moderationStatus ?? null;
        } else if (r.targetType === "comment") {
          const c = commentMap.get(r.targetId);
          targetUserId = c?.userId ?? null;
          contentPreview = c?.content ?? "(Yorum bulunamadı)";
          moderationStatus = c?.moderationStatus ?? null;
        } else if (r.targetType === "user") {
          targetUserId = r.targetId;
        }

        const targetUser = targetUserId ? targetUserMap.get(targetUserId) || null : null;
        const isChildSafety =
          CHILD_SAFETY_PATTERN.test(r.reason) ||
          Boolean(targetUser?.isMinor) ||
          (contentPreview ? CHILD_SAFETY_PATTERN.test(contentPreview) : false);

        const priority = isChildSafety
          ? "critical"
          : (priorSanctionsMap.get(targetUserId || -1) || 0) >= 2
          ? "high"
          : "normal";

        return {
          ...r,
          isChildSafety,
          priority,
          targetUserId,
          targetUser,
          priorSanctionsCount: targetUserId ? priorSanctionsMap.get(targetUserId) || 0 : 0,
          contentPreview,
          moderationStatus,
        };
      });

      // Strictly pin child_safety / critical reports to the top, then high, then newest
      const priorityRank: Record<string, number> = { critical: 0, high: 1, normal: 2 };
      enriched.sort((a: any, b: any) => {
        if (a.isChildSafety !== b.isChildSafety) return a.isChildSafety ? -1 : 1;
        const diff = priorityRank[a.priority] - priorityRank[b.priority];
        if (diff !== 0) return diff;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });

      res.json({
        success: true,
        data: {
          items: enriched,
          childSafetyCount: enriched.filter((i: any) => i.isChildSafety && i.status === "PENDING").length,
          totalCount: enriched.length,
        },
      });
    } catch (error) {
      console.error("[AdminCompliance] Moderation queue error:", error);
      res.status(500).json({
        success: false,
        error: { code: "INTERNAL_ERROR", message: "Moderasyon kuyruğu alınamadı." },
      });
    }
  }
);

const sanctionSchema = z.object({
  userId: z.number().int().positive(),
  actionType: z.enum(["warn", "mute", "suspend", "ban"]),
  durationHours: z.number().int().min(1).max(24 * 365).optional().nullable(),
  ruleCode: z.string().trim().min(2).max(48),
  reason: z.string().trim().min(5).max(1000),
  reportId: z.number().int().positive().optional().nullable(),
  removeContent: z.boolean().optional(),
  targetContentType: z.enum(["post", "comment", "user", "community"]).optional().nullable(),
  targetContentId: z.union([z.number().int().positive(), z.string().trim().min(1).max(64)]).optional().nullable(),
});

adminComplianceRouter.post(
  "/moderation/sanction",
  adminMutationRateLimiter,
  requireAdminRoles(MODERATION_ROLES),
  async (req: Request, res: Response) => {
    try {
      const parsed = sanctionSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          success: false,
          error: { code: "VALIDATION_ERROR", message: parsed.error.issues[0]?.message || "Geçersiz yaptırım verisi." },
        });
        return;
      }

      const data = parsed.data;
      const actorId = req.user!.userId;

      if (data.userId === actorId) {
        res.status(400).json({
          success: false,
          error: { code: "SELF_ACTION_FORBIDDEN", message: "Kendi hesabınıza yaptırım uygulayamazsınız." },
        });
        return;
      }

      const targetRows = await db.select().from(users).where(eq(users.id, data.userId)).limit(1);
      if (targetRows.length === 0) {
        res.status(404).json({
          success: false,
          error: { code: "USER_NOT_FOUND", message: "Hedef kullanıcı bulunamadı." },
        });
        return;
      }

      const targetUser = targetRows[0];
      if (normalizeAdminRole(targetUser.role) === "super_admin") {
        res.status(403).json({
          success: false,
          error: { code: "PROTECTED_ACCOUNT", message: "Süper yönetici hesabına moderasyon yaptırımı uygulanamaz." },
        });
        return;
      }

      const expiresAt =
        data.actionType === "ban"
          ? null
          : data.durationHours
          ? new Date(Date.now() + data.durationHours * 60 * 60 * 1000)
          : data.actionType === "suspend"
          ? new Date(Date.now() + 72 * 60 * 60 * 1000)
          : data.actionType === "mute"
          ? new Date(Date.now() + 24 * 60 * 60 * 1000)
          : null;

      // Archive and remove offending content if requested
      let archivedSnapshot: ReturnType<typeof encryptLegalSnapshot> | null = null;
      if (data.removeContent && data.targetContentType && data.targetContentId) {
        const snapResult = await captureTargetSnapshot(
          data.targetContentType,
          String(data.targetContentId)
        );
        archivedSnapshot = snapResult.envelope;
      }

      // Insert graduated sanction record
      const [createdAction] = await db
        .insert(moderationActions)
        .values({
          userId: data.userId,
          actorId,
          reportId: data.reportId ?? null,
          actionType: data.actionType,
          expiresAt,
          ruleCode: data.ruleCode,
          reason: data.reason,
          appealStatus: "none",
          targetContentType: data.targetContentType ?? null,
          targetContentId: data.targetContentId ? String(data.targetContentId) : null,
        })
        .returning();

      // Apply account state changes for suspend / ban
      if (data.actionType === "suspend" || data.actionType === "ban") {
        await db
          .update(users)
          .set({
            isActive: false,
            bannedAt: new Date(),
            banReason: `[${data.ruleCode}] ${data.reason}`,
            banExpiresAt: expiresAt,
            updatedAt: new Date(),
          })
          .where(eq(users.id, data.userId));

        // Revoke active refresh tokens immediately
        await db
          .update(refreshTokens)
          .set({ revokedAt: new Date() })
          .where(eq(refreshTokens.userId, data.userId));
      }

      // Resolve linked report if provided
      if (data.reportId) {
        await db
          .update(reports)
          .set({ status: "RESOLVED", resolvedAt: new Date() })
          .where(eq(reports.id, data.reportId));
      }

      // Send reasoned notification to target user
      const actionLabelMap: Record<string, string> = {
        warn: "Resmî Uyarı",
        mute: "Geçici Susturma",
        suspend: "Geçici Hesap Askıya Alma",
        ban: "Kalıcı Hesap Kapatma",
      };
      const expiryNote = expiresAt
        ? ` Bitiş: ${expiresAt.toLocaleString("tr-TR")}.`
        : data.actionType === "ban"
        ? " Bu yaptırım kalıcıdır."
        : "";
      await db.insert(notifications).values({
        recipientId: data.userId,
        actorId,
        type: "moderation_sanction",
        content: `[${actionLabelMap[data.actionType]} · Kural ${data.ruleCode}] ${data.reason}${expiryNote} İtiraz hakkınızı destek/itiraz merkezinden kullanabilirsiniz.`,
      });

      await recordAdminAudit(req, {
        action: `MODERATION_${data.actionType.toUpperCase()}`,
        targetType: "user",
        targetId: data.userId,
        reason: data.reason,
        metadata: {
          sanctionId: createdAction.id,
          ruleCode: data.ruleCode,
          expiresAt: expiresAt?.toISOString() || null,
          reportId: data.reportId ?? null,
          contentRemoved: Boolean(data.removeContent),
          snapshotSha256: archivedSnapshot?.sha256 || null,
        },
      });

      res.status(201).json({
        success: true,
        data: {
          sanction: createdAction,
          snapshotArchived: Boolean(archivedSnapshot),
        },
      });
    } catch (error) {
      console.error("[AdminCompliance] Sanction error:", error);
      res.status(500).json({
        success: false,
        error: { code: "INTERNAL_ERROR", message: "Yaptırım uygulanırken hata oluştu." },
      });
    }
  }
);

adminComplianceRouter.post(
  "/moderation/reports/:id/dismiss",
  adminMutationRateLimiter,
  requireAdminRoles(MODERATION_ROLES),
  async (req: Request, res: Response) => {
    try {
      const reportId = parsePositiveInt(req.params.id);
      if (!reportId) {
        res.status(400).json({ success: false, error: { code: "INVALID_ID", message: "Geçersiz bildirim ID." } });
        return;
      }
      const reason =
        typeof req.body?.reason === "string" && req.body.reason.trim().length > 0
          ? req.body.reason.trim().slice(0, 500)
          : "İhlal tespit edilmedi.";

      const updated = await db
        .update(reports)
        .set({ status: "DISMISSED", resolvedAt: new Date() })
        .where(eq(reports.id, reportId))
        .returning();

      if (updated.length === 0) {
        res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Bildirim bulunamadı." } });
        return;
      }

      await recordAdminAudit(req, {
        action: "REPORT_DISMISSED",
        targetType: "report",
        targetId: reportId,
        reason,
      });

      res.json({ success: true, data: updated[0] });
    } catch (error) {
      console.error("[AdminCompliance] Dismiss report error:", error);
      res.status(500).json({ success: false, error: { code: "INTERNAL_ERROR", message: "Bildirim reddedilemedi." } });
    }
  }
);

adminComplianceRouter.get(
  "/moderation/actions",
  requireAdminRoles(ALL_ADMIN_ROLES),
  async (req: Request, res: Response) => {
    try {
      const limit = Math.min(100, Math.max(10, parsePositiveInt(req.query.limit) || 50));
      const rows = await db
        .select({
          id: moderationActions.id,
          userId: moderationActions.userId,
          actorId: moderationActions.actorId,
          reportId: moderationActions.reportId,
          actionType: moderationActions.actionType,
          expiresAt: moderationActions.expiresAt,
          ruleCode: moderationActions.ruleCode,
          reason: moderationActions.reason,
          appealStatus: moderationActions.appealStatus,
          targetContentType: moderationActions.targetContentType,
          targetContentId: moderationActions.targetContentId,
          createdAt: moderationActions.createdAt,
          targetUsername: users.username,
          targetIsMinor: users.isMinor,
        })
        .from(moderationActions)
        .leftJoin(users, eq(moderationActions.userId, users.id))
        .orderBy(desc(moderationActions.createdAt))
        .limit(limit);

      res.json({ success: true, data: rows });
    } catch (error) {
      console.error("[AdminCompliance] List actions error:", error);
      res.status(500).json({ success: false, error: { code: "INTERNAL_ERROR", message: "Yaptırım geçmişi alınamadı." } });
    }
  }
);

const appealUpdateSchema = z.object({
  appealStatus: z.enum(["none", "pending", "approved", "rejected"]),
  reason: z.string().trim().min(3).max(500),
});

adminComplianceRouter.patch(
  "/moderation/actions/:id/appeal",
  adminMutationRateLimiter,
  requireAdminRoles(MODERATION_ROLES),
  async (req: Request, res: Response) => {
    try {
      const actionId = parsePositiveInt(req.params.id);
      if (!actionId) {
        res.status(400).json({ success: false, error: { code: "INVALID_ID", message: "Geçersiz yaptırım ID." } });
        return;
      }
      const parsed = appealUpdateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ success: false, error: { code: "VALIDATION_ERROR", message: "Geçersiz itiraz durumu." } });
        return;
      }

      const [updated] = await db
        .update(moderationActions)
        .set({ appealStatus: parsed.data.appealStatus })
        .where(eq(moderationActions.id, actionId))
        .returning();

      if (!updated) {
        res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Yaptırım kaydı bulunamadı." } });
        return;
      }

      // If appeal is approved on suspend/ban, restore account immediately
      if (parsed.data.appealStatus === "approved" && (updated.actionType === "suspend" || updated.actionType === "ban")) {
        await db
          .update(users)
          .set({
            isActive: true,
            bannedAt: null,
            banReason: null,
            banExpiresAt: null,
            updatedAt: new Date(),
          })
          .where(eq(users.id, updated.userId));

        await db.insert(notifications).values({
          recipientId: updated.userId,
          actorId: req.user!.userId,
          type: "moderation_appeal_approved",
          content: `Yaptırım itirazınız onaylandı ve hesabınız yeniden erişime açıldı. Açıklama: ${parsed.data.reason}`,
        });
      }

      await recordAdminAudit(req, {
        action: `APPEAL_${parsed.data.appealStatus.toUpperCase()}`,
        targetType: "moderation_action",
        targetId: actionId,
        reason: parsed.data.reason,
        metadata: { userId: updated.userId, actionType: updated.actionType },
      });

      res.json({ success: true, data: updated });
    } catch (error) {
      console.error("[AdminCompliance] Appeal update error:", error);
      res.status(500).json({ success: false, error: { code: "INTERNAL_ERROR", message: "İtiraz güncellenemedi." } });
    }
  }
);

// ---------------------------------------------------------------------------
// 5. LEGAL & KVKK CENTER (5651 Takedown, Encrypted Snapshot, Consents, Export, Anonymize)
// ---------------------------------------------------------------------------
adminComplianceRouter.get(
  "/legal/requests",
  requireAdminRoles(ALL_ADMIN_ROLES),
  async (req: Request, res: Response) => {
    try {
      const status = typeof req.query.status === "string" ? req.query.status : "";
      const type = typeof req.query.type === "string" ? req.query.type : "";
      const conditions = [];
      if (status && ["open", "in_review", "resolved", "rejected"].includes(status)) {
        conditions.push(eq(legalRequests.status, status));
      }
      if (type && ["5651_takedown", "kvkk_export", "kvkk_erasure", "child_safety", "copyright"].includes(type)) {
        conditions.push(eq(legalRequests.type, type));
      }

      const rows = await db
        .select({
          id: legalRequests.id,
          requestCode: legalRequests.requestCode,
          type: legalRequests.type,
          status: legalRequests.status,
          priority: legalRequests.priority,
          requesterInfo: legalRequests.requesterInfo,
          targetType: legalRequests.targetType,
          targetRef: legalRequests.targetRef,
          legalBasis: legalRequests.legalBasis,
          dueAt: legalRequests.dueAt,
          resolutionNote: legalRequests.resolutionNote,
          hasSnapshot: sql<boolean>`${legalRequests.snapshotJson} is not null`,
          assignedTo: legalRequests.assignedTo,
          resolvedBy: legalRequests.resolvedBy,
          resolvedAt: legalRequests.resolvedAt,
          createdAt: legalRequests.createdAt,
          updatedAt: legalRequests.updatedAt,
        })
        .from(legalRequests)
        .where(conditions.length > 0 ? and(...conditions) : undefined)
        .orderBy(desc(legalRequests.createdAt))
        .limit(100);

      // Sort open/in_review urgent items by closest SLA deadline first
      rows.sort((a: any, b: any) => {
        const aOpen = a.status === "open" || a.status === "in_review";
        const bOpen = b.status === "open" || b.status === "in_review";
        if (aOpen !== bOpen) return aOpen ? -1 : 1;
        if (aOpen && bOpen) {
          return new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime();
        }
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });

      res.json({ success: true, data: rows });
    } catch (error) {
      console.error("[AdminCompliance] Legal requests list error:", error);
      res.status(500).json({ success: false, error: { code: "INTERNAL_ERROR", message: "Hukuki talepler alınamadı." } });
    }
  }
);

const createLegalRequestSchema = z.object({
  type: z.enum(["5651_takedown", "kvkk_export", "kvkk_erasure", "child_safety", "copyright"]),
  priority: z.enum(["critical", "high", "normal", "low"]).optional(),
  requesterInfo: z.string().trim().min(3).max(500),
  targetType: z.enum(["post", "comment", "user", "community", "content"]).default("content"),
  targetRef: z.string().trim().min(1).max(300),
  legalBasis: z.string().trim().min(3).max(1000),
  dueAt: z.string().optional(),
});

adminComplianceRouter.post(
  "/legal/requests",
  adminMutationRateLimiter,
  requireAdminRoles(LEGAL_ROLES),
  async (req: Request, res: Response) => {
    try {
      const parsed = createLegalRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          success: false,
          error: { code: "VALIDATION_ERROR", message: parsed.error.issues[0]?.message || "Geçersiz hukuki talep verisi." },
        });
        return;
      }

      const d = parsed.data;
      const customDue = d.dueAt ? new Date(d.dueAt) : null;
      const dueAt =
        customDue && !Number.isNaN(customDue.getTime())
          ? customDue
          : getDefaultSlaDueDate(d.type);

      const priority =
        d.priority ||
        (d.type === "child_safety" || d.type === "5651_takedown" ? "critical" : "high");
      const requestCode = `HUK-${new Date().getUTCFullYear()}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;

      const [created] = await db
        .insert(legalRequests)
        .values({
          requestCode,
          type: d.type,
          status: "open",
          priority,
          requesterInfo: d.requesterInfo,
          targetType: d.targetType,
          targetRef: d.targetRef,
          legalBasis: d.legalBasis,
          dueAt,
          assignedTo: req.user!.userId,
        })
        .returning();

      await recordAdminAudit(req, {
        action: "LEGAL_REQUEST_CREATED",
        targetType: "legal_request",
        targetId: created.id,
        reason: `${d.type}: ${d.legalBasis.slice(0, 180)}`,
        metadata: { requestCode, type: d.type, targetRef: d.targetRef, dueAt: dueAt.toISOString() },
      });

      res.status(201).json({ success: true, data: created });
    } catch (error) {
      console.error("[AdminCompliance] Create legal request error:", error);
      res.status(500).json({ success: false, error: { code: "INTERNAL_ERROR", message: "Hukuki talep oluşturulamadı." } });
    }
  }
);

const updateLegalRequestSchema = z.object({
  status: z.enum(["open", "in_review", "resolved", "rejected"]).optional(),
  priority: z.enum(["critical", "high", "normal", "low"]).optional(),
  resolutionNote: z.string().trim().max(2000).optional(),
  executeTakedown: z.boolean().optional(),
});

adminComplianceRouter.patch(
  "/legal/requests/:id",
  adminMutationRateLimiter,
  requireAdminRoles(LEGAL_ROLES),
  async (req: Request, res: Response) => {
    try {
      const id = parsePositiveInt(req.params.id);
      if (!id) {
        res.status(400).json({ success: false, error: { code: "INVALID_ID", message: "Geçersiz talep ID." } });
        return;
      }

      const parsed = updateLegalRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ success: false, error: { code: "VALIDATION_ERROR", message: "Geçersiz güncelleme verisi." } });
        return;
      }

      const existingRows = await db.select().from(legalRequests).where(eq(legalRequests.id, id)).limit(1);
      if (existingRows.length === 0) {
        res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Hukuki talep bulunamadı." } });
        return;
      }

      const existing = existingRows[0];
      let snapshotJson = existing.snapshotJson;
      let contentRemoved = false;

      // When executing 5651 / copyright / child_safety takedown, archive original content encrypted in snapshotJson
      if (parsed.data.executeTakedown) {
        const snap = await captureTargetSnapshot(existing.targetType, existing.targetRef);
        snapshotJson = snap.envelope;
        contentRemoved = snap.removed;
      }

      const nextStatus = parsed.data.status || (parsed.data.executeTakedown ? "resolved" : existing.status);
      const isClosing = nextStatus === "resolved" || nextStatus === "rejected";

      const [updated] = await db
        .update(legalRequests)
        .set({
          status: nextStatus,
          priority: parsed.data.priority ?? existing.priority,
          resolutionNote: parsed.data.resolutionNote ?? existing.resolutionNote,
          snapshotJson,
          resolvedBy: isClosing ? req.user!.userId : existing.resolvedBy,
          resolvedAt: isClosing ? new Date() : existing.resolvedAt,
          updatedAt: new Date(),
        })
        .where(eq(legalRequests.id, id))
        .returning();

      await recordAdminAudit(req, {
        action: parsed.data.executeTakedown ? "LEGAL_5651_TAKEDOWN_EXECUTED" : "LEGAL_REQUEST_UPDATED",
        targetType: "legal_request",
        targetId: id,
        reason: parsed.data.resolutionNote || `Durum: ${nextStatus}`,
        metadata: {
          requestCode: existing.requestCode,
          nextStatus,
          contentRemoved,
          snapshotArchived: Boolean(snapshotJson),
        },
      });

      res.json({
        success: true,
        data: {
          ...updated,
          hasSnapshot: Boolean(updated.snapshotJson),
          snapshotJson: undefined,
          contentRemoved,
        },
      });
    } catch (error) {
      console.error("[AdminCompliance] Update legal request error:", error);
      res.status(500).json({ success: false, error: { code: "INTERNAL_ERROR", message: "Hukuki talep güncellenemedi." } });
    }
  }
);

adminComplianceRouter.get(
  "/legal/requests/:id/snapshot",
  requireAdminRoles(LEGAL_ROLES),
  async (req: Request, res: Response) => {
    try {
      const id = parsePositiveInt(req.params.id);
      if (!id) {
        res.status(400).json({ success: false, error: { code: "INVALID_ID", message: "Geçersiz talep ID." } });
        return;
      }

      const rows = await db.select().from(legalRequests).where(eq(legalRequests.id, id)).limit(1);
      if (rows.length === 0 || !rows[0].snapshotJson) {
        res.status(404).json({ success: false, error: { code: "SNAPSHOT_NOT_FOUND", message: "Şifreli delil arşivi bulunamadı." } });
        return;
      }

      const decrypted = decryptLegalSnapshot(rows[0].snapshotJson);
      if (!decrypted) {
        res.status(500).json({ success: false, error: { code: "DECRYPT_ERROR", message: "Arşiv çözümlenemedi." } });
        return;
      }

      await recordAdminAudit(req, {
        action: "LEGAL_SNAPSHOT_VIEWED",
        targetType: "legal_request",
        targetId: id,
        reason: `${rows[0].requestCode} şifreli içerik arşivi görüntülendi.`,
        metadata: { sha256: decrypted.sha256, verified: decrypted.verified },
      });

      res.json({
        success: true,
        data: {
          requestCode: rows[0].requestCode,
          verified: decrypted.verified,
          sha256: decrypted.sha256,
          archivedAt: decrypted.archivedAt,
          payload: decrypted.data,
        },
      });
    } catch (error) {
      console.error("[AdminCompliance] View snapshot error:", error);
      res.status(500).json({ success: false, error: { code: "INTERNAL_ERROR", message: "Delil arşivi açılamadı." } });
    }
  }
);

// User Consents Version History
adminComplianceRouter.get(
  "/legal/consents",
  requireAdminRoles(LEGAL_ROLES),
  async (req: Request, res: Response) => {
    try {
      const policyType = typeof req.query.policyType === "string" ? req.query.policyType : "";
      const q = typeof req.query.q === "string" ? req.query.q.trim() : "";

      const conditions = [];
      if (policyType && ["terms", "privacy", "kvkk"].includes(policyType)) {
        conditions.push(eq(userConsents.policyType, policyType));
      }
      if (q) {
        conditions.push(
          or(
            ilike(users.username, `%${q}%`),
            ilike(userConsents.policyVersion, `%${q}%`),
            ilike(userConsents.ipAddress, `%${q}%`)
          )
        );
      }

      const [rows, summaryRows] = await Promise.all([
        db
          .select({
            id: userConsents.id,
            userId: userConsents.userId,
            username: users.username,
            policyType: userConsents.policyType,
            policyVersion: userConsents.policyVersion,
            acceptedAt: userConsents.acceptedAt,
            ipAddress: userConsents.ipAddress,
            userAgent: userConsents.userAgent,
          })
          .from(userConsents)
          .leftJoin(users, eq(userConsents.userId, users.id))
          .where(conditions.length > 0 ? and(...conditions) : undefined)
          .orderBy(desc(userConsents.acceptedAt))
          .limit(100),
        db
          .select({
            policyType: userConsents.policyType,
            policyVersion: userConsents.policyVersion,
            count: sql<number>`cast(count(*) as integer)`,
          })
          .from(userConsents)
          .groupBy(userConsents.policyType, userConsents.policyVersion),
      ]);

      res.json({
        success: true,
        data: {
          items: rows,
          summary: summaryRows,
        },
      });
    } catch (error) {
      console.error("[AdminCompliance] Consents list error:", error);
      res.status(500).json({ success: false, error: { code: "INTERNAL_ERROR", message: "Onay kayıtları alınamadı." } });
    }
  }
);

// Legal Report Export (JSON / CSV) with Date-Range Filter & SHA-256 Checksum
adminComplianceRouter.get(
  "/legal/export",
  adminMutationRateLimiter,
  requireAdminRoles(LEGAL_ROLES),
  async (req: Request, res: Response) => {
    try {
      const format = req.query.format === "csv" ? "csv" : "json";
      const scope =
        typeof req.query.scope === "string" &&
        ["all", "audit", "legal", "moderation", "consents"].includes(req.query.scope)
          ? req.query.scope
          : "all";

      const fromDate = parseDateParam(req.query.from, false);
      const toDate = parseDateParam(req.query.to, true);

      const rangeCond = (col: any) => {
        const parts = [];
        if (fromDate) parts.push(gte(col, fromDate));
        if (toDate) parts.push(lte(col, toDate));
        return parts.length > 0 ? and(...parts) : undefined;
      };

      const [auditRows, legalRows, modRows, consentRows] = await Promise.all([
        scope === "all" || scope === "audit"
          ? db
              .select({
                id: adminAuditLogs.id,
                actorId: adminAuditLogs.adminUserId,
                action: adminAuditLogs.action,
                targetType: adminAuditLogs.targetType,
                targetId: adminAuditLogs.targetId,
                reason: adminAuditLogs.reason,
                ipAddress: adminAuditLogs.ipAddress,
                userAgent: adminAuditLogs.userAgent,
                createdAt: adminAuditLogs.createdAt,
              })
              .from(adminAuditLogs)
              .where(rangeCond(adminAuditLogs.createdAt))
              .orderBy(desc(adminAuditLogs.createdAt))
              .limit(2000)
          : Promise.resolve([]),
        scope === "all" || scope === "legal"
          ? db
              .select({
                id: legalRequests.id,
                requestCode: legalRequests.requestCode,
                type: legalRequests.type,
                status: legalRequests.status,
                priority: legalRequests.priority,
                targetType: legalRequests.targetType,
                targetRef: legalRequests.targetRef,
                legalBasis: legalRequests.legalBasis,
                dueAt: legalRequests.dueAt,
                resolutionNote: legalRequests.resolutionNote,
                resolvedAt: legalRequests.resolvedAt,
                createdAt: legalRequests.createdAt,
              })
              .from(legalRequests)
              .where(rangeCond(legalRequests.createdAt))
              .orderBy(desc(legalRequests.createdAt))
              .limit(2000)
          : Promise.resolve([]),
        scope === "all" || scope === "moderation"
          ? db
              .select({
                id: moderationActions.id,
                userId: moderationActions.userId,
                actorId: moderationActions.actorId,
                actionType: moderationActions.actionType,
                ruleCode: moderationActions.ruleCode,
                reason: moderationActions.reason,
                appealStatus: moderationActions.appealStatus,
                expiresAt: moderationActions.expiresAt,
                createdAt: moderationActions.createdAt,
              })
              .from(moderationActions)
              .where(rangeCond(moderationActions.createdAt))
              .orderBy(desc(moderationActions.createdAt))
              .limit(2000)
          : Promise.resolve([]),
        scope === "all" || scope === "consents"
          ? db
              .select({
                id: userConsents.id,
                userId: userConsents.userId,
                policyType: userConsents.policyType,
                policyVersion: userConsents.policyVersion,
                acceptedAt: userConsents.acceptedAt,
                ipAddress: userConsents.ipAddress,
              })
              .from(userConsents)
              .where(rangeCond(userConsents.acceptedAt))
              .orderBy(desc(userConsents.acceptedAt))
              .limit(2000)
          : Promise.resolve([]),
      ]);

      const exportedAt = new Date().toISOString();
      const filenameBase = `gencsosyal-hukuki-rapor-${scope}-${exportedAt.slice(0, 10)}`;

      if (format === "csv") {
        const headers = [
          "record_group",
          "id",
          "timestamp",
          "type_or_action",
          "actor_or_user_id",
          "target",
          "status_or_version",
          "ip_address",
          "details",
        ];
        const lines: string[] = [headers.join(",")];

        for (const r of auditRows) {
          lines.push(
            [
              "audit_log",
              r.id,
              r.createdAt?.toISOString() || "",
              r.action,
              r.actorId,
              `${r.targetType}:${r.targetId}`,
              "recorded",
              r.ipAddress || "",
              r.reason || "",
            ]
              .map(sanitizeCsvCell)
              .join(",")
          );
        }
        for (const r of legalRows) {
          lines.push(
            [
              "legal_request",
              r.id,
              r.createdAt?.toISOString() || "",
              r.type,
              r.requestCode,
              `${r.targetType}:${r.targetRef}`,
              r.status,
              "",
              `${r.legalBasis} | ${r.resolutionNote || ""}`,
            ]
              .map(sanitizeCsvCell)
              .join(",")
          );
        }
        for (const r of modRows) {
          lines.push(
            [
              "moderation_action",
              r.id,
              r.createdAt?.toISOString() || "",
              r.actionType,
              `user:${r.userId}/actor:${r.actorId ?? ""}`,
              r.ruleCode,
              r.appealStatus,
              "",
              r.reason,
            ]
              .map(sanitizeCsvCell)
              .join(",")
          );
        }
        for (const r of consentRows) {
          lines.push(
            [
              "user_consent",
              r.id,
              r.acceptedAt?.toISOString() || "",
              r.policyType,
              r.userId,
              r.policyVersion,
              "accepted",
              r.ipAddress || "",
              "",
            ]
              .map(sanitizeCsvCell)
              .join(",")
          );
        }

        const csvBody = lines.join("\n");
        const sha256 = computeSha256(csvBody);
        const signedCsv = `${csvBody}\n# EXPORTED_AT=${exportedAt}\n# SHA-256=${sha256}\n`;

        await recordAdminAudit(req, {
          action: "LEGAL_REPORT_EXPORTED",
          targetType: "legal_export",
          targetId: `${scope}:csv`,
          reason: `CSV hukuki rapor dışa aktarıldı (${fromDate?.toISOString() || "başlangıç"} - ${toDate?.toISOString() || "şimdi"})`,
          metadata: { format: "csv", scope, sha256, totalRows: lines.length - 1 },
        });

        res.setHeader("Content-Type", "text/csv; charset=utf-8");
        res.setHeader("Content-Disposition", `attachment; filename="${filenameBase}.csv"`);
        res.setHeader("X-Content-SHA256", sha256);
        res.send(signedCsv);
        return;
      }

      const payloadObj = {
        meta: {
          platform: "Genç Sosyal (gencsosyal.com)",
          complianceFrameworks: ["5651 Sayılı Kanun", "6698 Sayılı KVKK", "Çocuk Güvenliği Düzenlemesi"],
          scope,
          exportedAt,
          exportedByActorId: req.user!.userId,
          dateRange: {
            from: fromDate?.toISOString() || null,
            to: toDate?.toISOString() || null,
          },
          counts: {
            auditLogs: auditRows.length,
            legalRequests: legalRows.length,
            moderationActions: modRows.length,
            userConsents: consentRows.length,
          },
        },
        records: {
          auditLogs: auditRows,
          legalRequests: legalRows,
          moderationActions: modRows,
          userConsents: consentRows,
        },
      };

      const canonicalPayload = JSON.stringify(payloadObj);
      const sha256 = computeSha256(canonicalPayload);

      await recordAdminAudit(req, {
        action: "LEGAL_REPORT_EXPORTED",
        targetType: "legal_export",
        targetId: `${scope}:json`,
        reason: `JSON hukuki rapor dışa aktarıldı`,
        metadata: { format: "json", scope, sha256 },
      });

      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename="${filenameBase}.json"`);
      res.setHeader("X-Content-SHA256", sha256);
      res.send(
        JSON.stringify(
          {
            ...payloadObj,
            integrity: {
              algorithm: "SHA-256",
              sha256,
              verifiedAgainst: "meta+records canonical JSON",
            },
          },
          null,
          2
        )
      );
    } catch (error) {
      console.error("[AdminCompliance] Legal export error:", error);
      res.status(500).json({ success: false, error: { code: "INTERNAL_ERROR", message: "Hukuki rapor dışa aktarılamadı." } });
    }
  }
);

// KVKK User Anonymization (Madde 7 — Preserves Referential Integrity for Legal Logs)
const kvkkAnonymizeSchema = z.object({
  reason: z.string().trim().min(5).max(1000),
  legalRequestId: z.number().int().positive().optional().nullable(),
});

adminComplianceRouter.post(
  "/kvkk/anonymize/:userId",
  adminMutationRateLimiter,
  requireAdminRoles(LEGAL_ROLES),
  async (req: Request, res: Response) => {
    try {
      const targetUserId = parsePositiveInt(req.params.userId);
      if (!targetUserId) {
        res.status(400).json({ success: false, error: { code: "INVALID_ID", message: "Geçersiz kullanıcı ID." } });
        return;
      }

      const parsed = kvkkAnonymizeSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          success: false,
          error: { code: "VALIDATION_ERROR", message: "Anonimleştirme için en az 5 karakterlik hukuki gerekçe girilmelidir." },
        });
        return;
      }

      if (targetUserId === req.user!.userId) {
        res.status(400).json({
          success: false,
          error: { code: "SELF_ACTION_FORBIDDEN", message: "Kendi yönetici hesabınızı anonimleştiremezsiniz." },
        });
        return;
      }

      const existingRows = await db.select().from(users).where(eq(users.id, targetUserId)).limit(1);
      if (existingRows.length === 0) {
        res.status(404).json({ success: false, error: { code: "USER_NOT_FOUND", message: "Kullanıcı bulunamadı." } });
        return;
      }

      const existing = existingRows[0];
      if (normalizeAdminRole(existing.role) === "super_admin") {
        res.status(403).json({
          success: false,
          error: { code: "PROTECTED_ACCOUNT", message: "Süper yönetici hesabı anonimleştirilemez." },
        });
        return;
      }

      const shortHash = crypto.randomBytes(4).toString("hex");
      const anonymizedUsername = `anon_kvkk_${targetUserId}_${shortHash}`;
      const anonymizedEmail = `anon_${targetUserId}_${shortHash}@anonymized.local`;
      const randomPasswordHash = await argon2.hash(crypto.randomBytes(32).toString("hex"));

      await db
        .update(users)
        .set({
          username: anonymizedUsername,
          email: anonymizedEmail,
          passwordHash: randomPasswordHash,
          role: "USER",
          isActive: false,
          isVerified: false,
          twoFactorEnabled: false,
          twoFactorSecret: null,
          ageVerificationToken: null,
          bannedAt: new Date(),
          banReason: "6698 Sayılı KVKK Madde 7 kapsamında anonimleştirildi.",
          banExpiresAt: null,
          updatedAt: new Date(),
        })
        .where(eq(users.id, targetUserId));

      await db
        .update(profiles)
        .set({
          displayName: "Anonimleştirilmiş Kullanıcı",
          bio: null,
          avatarUrl: null,
          coverUrl: null,
          location: null,
          website: null,
          birthDate: null,
          isPrivate: true,
          allowSearchEngineIndexing: false,
          interests: [],
          profileCustomization: {},
          updatedAt: new Date(),
        })
        .where(eq(profiles.userId, targetUserId));

      // Revoke all sessions and push subscriptions
      await Promise.all([
        db.update(refreshTokens).set({ revokedAt: new Date() }).where(eq(refreshTokens.userId, targetUserId)),
        db.delete(pushSubscriptions).where(eq(pushSubscriptions.userId, targetUserId)),
      ]);

      // Resolve linked KVKK erasure legal request if provided
      if (parsed.data.legalRequestId) {
        await db
          .update(legalRequests)
          .set({
            status: "resolved",
            resolutionNote: `Kullanıcı #${targetUserId} KVKK Madde 7 kapsamında anonimleştirildi (${anonymizedUsername}). ${parsed.data.reason}`,
            resolvedBy: req.user!.userId,
            resolvedAt: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(legalRequests.id, parsed.data.legalRequestId));
      }

      await recordAdminAudit(req, {
        action: "KVKK_USER_ANONYMIZED",
        targetType: "user",
        targetId: targetUserId,
        reason: parsed.data.reason,
        metadata: {
          anonymizedUsername,
          legalRequestId: parsed.data.legalRequestId ?? null,
        },
      });

      res.json({
        success: true,
        data: {
          userId: targetUserId,
          anonymizedUsername,
          anonymizedAt: new Date().toISOString(),
        },
      });
    } catch (error) {
      console.error("[AdminCompliance] KVKK anonymize error:", error);
      res.status(500).json({ success: false, error: { code: "INTERNAL_ERROR", message: "Kullanıcı anonimleştirilemedi." } });
    }
  }
);

// ---------------------------------------------------------------------------
// 6. APPEND-ONLY AUDIT LOGS (Strictly Read-Only GET)
// ---------------------------------------------------------------------------
adminComplianceRouter.get(
  "/audit-logs",
  requireAdminRoles(ALL_ADMIN_ROLES),
  async (req: Request, res: Response) => {
    try {
      const page = Math.max(1, parsePositiveInt(req.query.page) || 1);
      const limit = Math.min(100, Math.max(10, parsePositiveInt(req.query.limit) || 30));
      const offset = (page - 1) * limit;

      const actorId = parsePositiveInt(req.query.actorId);
      const action = typeof req.query.action === "string" ? req.query.action.trim() : "";
      const ip = typeof req.query.ip === "string" ? req.query.ip.trim() : "";
      const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
      const fromDate = parseDateParam(req.query.from, false);
      const toDate = parseDateParam(req.query.to, true);

      const conditions = [];
      if (actorId) conditions.push(eq(adminAuditLogs.adminUserId, actorId));
      if (action) conditions.push(ilike(adminAuditLogs.action, `%${action}%`));
      if (ip) conditions.push(ilike(adminAuditLogs.ipAddress, `%${ip}%`));
      if (fromDate) conditions.push(gte(adminAuditLogs.createdAt, fromDate));
      if (toDate) conditions.push(lte(adminAuditLogs.createdAt, toDate));
      if (q) {
        conditions.push(
          or(
            ilike(adminAuditLogs.action, `%${q}%`),
            ilike(adminAuditLogs.targetType, `%${q}%`),
            ilike(adminAuditLogs.targetId, `%${q}%`),
            ilike(adminAuditLogs.reason, `%${q}%`),
            ilike(users.username, `%${q}%`)
          )
        );
      }

      const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

      const [rows, countRes, distinctActions] = await Promise.all([
        db
          .select({
            id: adminAuditLogs.id,
            actorId: adminAuditLogs.adminUserId,
            actorUsername: users.username,
            actorRole: users.role,
            action: adminAuditLogs.action,
            targetType: adminAuditLogs.targetType,
            targetId: adminAuditLogs.targetId,
            reason: adminAuditLogs.reason,
            ipAddress: adminAuditLogs.ipAddress,
            userAgent: adminAuditLogs.userAgent,
            metadataJson: sql`coalesce(${adminAuditLogs.metadataJson}, ${adminAuditLogs.metadata})`,
            createdAt: adminAuditLogs.createdAt,
          })
          .from(adminAuditLogs)
          .leftJoin(users, eq(adminAuditLogs.adminUserId, users.id))
          .where(whereClause)
          .orderBy(desc(adminAuditLogs.createdAt))
          .limit(limit)
          .offset(offset),
        db
          .select({ count: sql<number>`cast(count(*) as integer)` })
          .from(adminAuditLogs)
          .leftJoin(users, eq(adminAuditLogs.adminUserId, users.id))
          .where(whereClause),
        db
          .selectDistinct({ action: adminAuditLogs.action })
          .from(adminAuditLogs)
          .limit(60),
      ]);

      const total = countRes[0]?.count || 0;
      res.json({
        success: true,
        data: {
          items: rows,
          total,
          page,
          totalPages: Math.max(1, Math.ceil(total / limit)),
          availableActions: distinctActions.map((d: any) => d.action).sort(),
        },
      });
    } catch (error) {
      console.error("[AdminCompliance] Audit logs error:", error);
      res.status(500).json({ success: false, error: { code: "INTERNAL_ERROR", message: "Denetim kayıtları alınamadı." } });
    }
  }
);

// ---------------------------------------------------------------------------
// 7. PLATFORM SETTINGS & USERS RBAC MANAGEMENT
// ---------------------------------------------------------------------------
adminComplianceRouter.get(
  "/settings",
  requireAdminRoles(ALL_ADMIN_ROLES),
  async (_req: Request, res: Response) => {
    const settings = await getPlatformSettings();
    res.json({ success: true, data: settings });
  }
);

const platformSettingsSchema = z.object({
  maintenanceMode: z.boolean().optional(),
  maintenanceMessage: z.string().trim().min(5).max(600).optional(),
  bannerEnabled: z.boolean().optional(),
  bannerText: z.string().trim().max(400).optional(),
  bannerSeverity: z.enum(["info", "warning", "critical"]).optional(),
  bannerLink: z.string().trim().max(255).nullable().optional(),
  registrationEnabled: z.boolean().optional(),
  genaiFastDailyLimit: z.number().int().min(1).max(5000).optional(),
  genaiDeepDailyLimit: z.number().int().min(1).max(5000).optional(),
  reason: z.string().trim().max(500).optional(),
});

adminComplianceRouter.put(
  "/settings",
  adminMutationRateLimiter,
  requireAdminRoles(SUPER_ADMIN_ONLY),
  async (req: Request, res: Response) => {
    try {
      const parsed = platformSettingsSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          success: false,
          error: { code: "VALIDATION_ERROR", message: parsed.error.issues[0]?.message || "Geçersiz platform ayarları." },
        });
        return;
      }

      const { reason, ...patch } = parsed.data;
      const updated = await updatePlatformSettings(patch, req.user!.userId);

      await recordAdminAudit(req, {
        action: "PLATFORM_SETTINGS_UPDATED",
        targetType: "platform_settings",
        targetId: "1",
        reason: reason || "Platform yapılandırma ayarları güncellendi.",
        metadata: patch as Record<string, unknown>,
      });

      res.json({ success: true, data: updated });
    } catch (error) {
      console.error("[AdminCompliance] Update settings error:", error);
      res.status(500).json({ success: false, error: { code: "INTERNAL_ERROR", message: "Platform ayarları kaydedilemedi." } });
    }
  }
);

adminComplianceRouter.get(
  "/users",
  requireAdminRoles(ALL_ADMIN_ROLES),
  async (req: Request, res: Response) => {
    try {
      const page = Math.max(1, parsePositiveInt(req.query.page) || 1);
      const limit = Math.min(50, Math.max(10, parsePositiveInt(req.query.limit) || 25));
      const offset = (page - 1) * limit;
      const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
      const roleFilter = typeof req.query.role === "string" ? req.query.role.trim().toUpperCase() : "";

      const conditions = [];
      if (q) {
        const pattern = `%${q.slice(0, 80)}%`;
        conditions.push(
          or(
            ilike(users.username, pattern),
            ilike(users.email, pattern),
            ilike(profiles.displayName, pattern)
          )
        );
      }
      if (roleFilter && ["USER", "MODERATOR", "COMPLIANCE_OFFICER", "ADMIN", "SUPER_ADMIN"].includes(roleFilter)) {
        conditions.push(eq(users.role, roleFilter));
      }

      const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

      const [rows, countRes] = await Promise.all([
        db
          .select({
            id: users.id,
            username: users.username,
            email: users.email,
            role: users.role,
            isActive: users.isActive,
            isVerified: users.isVerified,
            isMinor: users.isMinor,
            ageVerificationStatus: users.ageVerificationStatus,
            twoFactorEnabled: users.twoFactorEnabled,
            banReason: users.banReason,
            banExpiresAt: users.banExpiresAt,
            createdAt: users.createdAt,
            displayName: profiles.displayName,
            avatarUrl: profiles.avatarUrl,
          })
          .from(users)
          .leftJoin(profiles, eq(users.id, profiles.userId))
          .where(whereClause)
          .orderBy(desc(users.createdAt))
          .limit(limit)
          .offset(offset),
        db
          .select({ count: sql<number>`cast(count(*) as integer)` })
          .from(users)
          .leftJoin(profiles, eq(users.id, profiles.userId))
          .where(whereClause),
      ]);

      const total = countRes[0]?.count || 0;
      res.json({
        success: true,
        data: {
          items: rows.map((r: any) => ({
            ...r,
            normalizedAdminRole: normalizeAdminRole(r.role),
          })),
          total,
          page,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        },
      });
    } catch (error) {
      console.error("[AdminCompliance] List users error:", error);
      res.status(500).json({ success: false, error: { code: "INTERNAL_ERROR", message: "Kullanıcı listesi alınamadı." } });
    }
  }
);

const roleUpdateSchema = z.object({
  role: z.enum(["USER", "MODERATOR", "COMPLIANCE_OFFICER", "SUPER_ADMIN"]),
  reason: z.string().trim().min(3).max(500),
});

adminComplianceRouter.patch(
  "/users/:id/role",
  adminMutationRateLimiter,
  requireAdminRoles(SUPER_ADMIN_ONLY),
  async (req: Request, res: Response) => {
    try {
      const targetId = parsePositiveInt(req.params.id);
      if (!targetId) {
        res.status(400).json({ success: false, error: { code: "INVALID_ID", message: "Geçersiz kullanıcı ID." } });
        return;
      }

      const parsed = roleUpdateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ success: false, error: { code: "VALIDATION_ERROR", message: "Geçersiz rol veya gerekçe." } });
        return;
      }

      if (targetId === req.user!.userId && parsed.data.role !== "SUPER_ADMIN") {
        res.status(400).json({
          success: false,
          error: { code: "SELF_DEMOTION_FORBIDDEN", message: "Kendi süper yönetici yetkinizi düşüremezsiniz." },
        });
        return;
      }

      const [updated] = await db
        .update(users)
        .set({ role: parsed.data.role, updatedAt: new Date() })
        .where(eq(users.id, targetId))
        .returning({ id: users.id, username: users.username, role: users.role });

      if (!updated) {
        res.status(404).json({ success: false, error: { code: "USER_NOT_FOUND", message: "Kullanıcı bulunamadı." } });
        return;
      }

      await recordAdminAudit(req, {
        action: "USER_ROLE_UPDATED",
        targetType: "user",
        targetId,
        reason: parsed.data.reason,
        metadata: { newRole: parsed.data.role, username: updated.username },
      });

      res.json({ success: true, data: updated });
    } catch (error) {
      console.error("[AdminCompliance] Role update error:", error);
      res.status(500).json({ success: false, error: { code: "INTERNAL_ERROR", message: "Kullanıcı rolü güncellenemedi." } });
    }
  }
);
