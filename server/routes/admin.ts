import { encryptString } from "../utils/encryption.js";
import { Router, Request, Response } from "express";
import net from "net";
import { z } from "zod";
import { db } from "../../src/db/index.js";
import type { DbTransaction } from "../../src/db/index.js";
import { users, profiles, verificationRequests, adminAuditLogs, securityAuditLogs, moderationLogs, posts, comments, projectComments, projects, reports, communities, systemSettings, recoveryCodes, refreshTokens, notifications, notificationPreferences, announcements, announcementViews, featureAnnouncements, featureAnnouncementSteps, userSeenAnnouncements, appeals, supportTickets, supportTicketMessages, parentalControls, ageVerificationLogs } from "../../src/db/schema.js";
import { eq, ilike, or, desc, asc, sql, and, inArray, isNull, gt, gte, ne } from "drizzle-orm";
import { requireAuth, requireAuthContext, optionalAuthContext, requireRole } from "../middleware/auth.js";
import { adminRateLimiter } from "../middleware/rateLimiter.js";
import { adminComplianceRouter } from "./adminCompliance.js";
import {
  featureAnnouncementCreateSchema,
  featureAnnouncementUpdateSchema,
} from "./featureAnnouncements.js";
import {
  readAnnouncementMetaMap,
  saveAnnouncementTourMeta,
  deleteAnnouncementTourMeta,
} from "../utils/announcementMeta.js";
import {
  getSecurityPolicy,
  saveSecurityPolicy,
  getIpBlocklist,
  saveIpBlocklist,
  getSecurityTelemetry,
  getClientIp,
  normalizeClientIp,
  isLoopbackIp,
} from "../middleware/securityPolicy.js";
import {
  sendVerificationStatusEmail,
  sendSmtpTestEmail,
  sendAccountModerationEmail,
  sendPlatformAnnouncementEmail,
  sendSupportTicketEmail,
  EMAIL_TEMPLATE_CATALOG,
  renderEmailTemplatePreview,
  sendPreviewTemplateTestEmail,
} from "../utils/mailer.js";
import {
  evaluateUserVerificationEligibility,
  VERIFICATION_CATEGORIES,
  VERIFICATION_CATEGORY_LABELS,
  type VerificationCategory,
} from "./verification.js";
import argon2 from "argon2";

export const adminRouter = Router();

// Helper for pagination
const getPagination = (req: Request) => {
  const page = Math.max(1, parseInt(req.query.page as string) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit as string) || 20));
  return { page, limit, offset: (page - 1) * limit };
};

// Enforce noindex/nofollow, no-store, and strict admin rate limiting on ALL admin endpoints
adminRouter.use((_req, res, next) => {
  res.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive, nosnippet");
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, private");
  next();
});
adminRouter.use(adminRateLimiter);

// Mount M3 Expressive RBAC Compliance & Governance API (/api/v1/admin/v2/*)
// Supports super_admin, moderator, and compliance_officer with granular per-route RBAC
adminRouter.use("/v2", adminComplianceRouter);

// Apply auth and super-admin role check to legacy admin routes
adminRouter.use(requireAuth, requireRole("ADMIN"));

// GET /api/v1/admin/stats - Comprehensive admin dashboard & security stats
adminRouter.get("/stats", async (req: Request, res: Response): Promise<void> => {
  try {
    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    const [
      totalUsersRes,
      newUsers7dRes,
      bannedUsersRes,
      verifiedUsersRes,
      twoFactorUsersRes,
      adminsCountRes,
      officialAccountsRes,
      totalPostsRes,
      totalProjectsRes,
      totalCommunitiesRes,
      pendingVerificationsRes,
      pendingReportsRes,
      pendingAppealsRes,
      pendingModerationRes,
      activeSessionsRes,
      recentAuditRows,
      securityPolicy,
      ipBlocklist,
      smtpRow,
      admin2faRes,
      openSupportTicketsRes,
      minorUsersCountRes,
    ] = await Promise.all([
      db.select({ count: sql<number>`cast(count(*) as integer)` }).from(users),
      db.select({ count: sql<number>`cast(count(*) as integer)` }).from(users).where(gte(users.createdAt, sevenDaysAgo)),
      db.select({ count: sql<number>`cast(count(*) as integer)` }).from(users).where(eq(users.isActive, false)),
      db.select({ count: sql<number>`cast(count(*) as integer)` }).from(users).where(eq(users.isVerified, true)),
      db.select({ count: sql<number>`cast(count(*) as integer)` }).from(users).where(eq(users.twoFactorEnabled, true)),
      db.select({ count: sql<number>`cast(count(*) as integer)` }).from(users).where(eq(users.role, "ADMIN")),
      db.select({ count: sql<number>`cast(count(*) as integer)` }).from(users).where(eq(users.isOfficialAccount, true)),
      db.select({ count: sql<number>`cast(count(*) as integer)` }).from(posts),
      db.select({ count: sql<number>`cast(count(*) as integer)` }).from(projects),
      db.select({ count: sql<number>`cast(count(*) as integer)` }).from(communities).where(isNull(communities.deletedAt)),
      db.select({ count: sql<number>`cast(count(*) as integer)` }).from(verificationRequests).where(inArray(verificationRequests.status, ['pending', 'under_review', 'info_required'])),
      db.select({ count: sql<number>`cast(count(*) as integer)` }).from(reports).where(eq(reports.status, 'PENDING')),
      db.select({ count: sql<number>`cast(count(*) as integer)` }).from(appeals).where(eq(appeals.status, 'PENDING')),
      db.select({ count: sql<number>`cast(count(*) as integer)` }).from(moderationLogs).where(eq(moderationLogs.status, 'PENDING')),
      db.select({ count: sql<number>`cast(count(*) as integer)` }).from(refreshTokens).where(and(isNull(refreshTokens.revokedAt), gt(refreshTokens.expiresAt, now))),
      db
        .select({
          id: adminAuditLogs.id,
          action: adminAuditLogs.action,
          targetType: adminAuditLogs.targetType,
          targetId: adminAuditLogs.targetId,
          createdAt: adminAuditLogs.createdAt,
          adminUsername: users.username,
          adminDisplayName: profiles.displayName,
        })
        .from(adminAuditLogs)
        .leftJoin(users, eq(adminAuditLogs.adminUserId, users.id))
        .leftJoin(profiles, eq(users.id, profiles.userId))
        .orderBy(desc(adminAuditLogs.createdAt))
        .limit(6),
      getSecurityPolicy(),
      getIpBlocklist(),
      db.select().from(systemSettings).where(eq(systemSettings.key, "smtp_host")).limit(1),
      db.select({ count: sql<number>`cast(count(*) as integer)` }).from(users).where(and(eq(users.role, "ADMIN"), eq(users.twoFactorEnabled, true))),
      db.select({ count: sql<number>`cast(count(*) as integer)` }).from(supportTickets).where(eq(supportTickets.status, "OPEN")),
      db.select({ count: sql<number>`cast(count(*) as integer)` }).from(users).where(eq(users.isMinor, true)),
    ]);

    const totalUsers = totalUsersRes[0]?.count || 0;
    const adminsCount = adminsCountRes[0]?.count || 0;
    const admin2faCount = admin2faRes[0]?.count || 0;
    const twoFactorUsers = twoFactorUsersRes[0]?.count || 0;
    const pendingReports = pendingReportsRes[0]?.count || 0;
    const pendingModeration = pendingModerationRes[0]?.count || 0;
    const smtpConfigured = smtpRow.length > 0 && Boolean(smtpRow[0].value?.trim());

    // Compute Security Posture Score (0-100) from live platform controls
    let securityScore = 50; // Baseline: Argon2id + Helmet + JWT + Rate Limiters
    if (adminsCount > 0 && admin2faCount === adminsCount) securityScore += 15;
    else if (admin2faCount > 0) securityScore += 8;
    if (smtpConfigured) securityScore += 10;
    if (securityPolicy.requireEmailVerificationForPosting) securityScore += 10;
    if (securityPolicy.strictRateLimitMode) securityScore += 5;
    if (pendingReports === 0 && pendingModeration === 0) securityScore += 5;
    if (totalUsers > 0 && twoFactorUsers / totalUsers >= 0.2) securityScore += 5;
    securityScore = Math.min(100, Math.max(0, securityScore));

    const telemetry = getSecurityTelemetry();

    res.json({
      success: true,
      data: {
        totalUsers,
        newUsers7d: newUsers7dRes[0]?.count || 0,
        bannedUsers: bannedUsersRes[0]?.count || 0,
        verifiedUsers: verifiedUsersRes[0]?.count || 0,
        twoFactorEnabledUsers: twoFactorUsers,
        adminsCount,
        officialAccounts: officialAccountsRes[0]?.count || 0,
        totalPosts: totalPostsRes[0]?.count || 0,
        totalProjects: totalProjectsRes[0]?.count || 0,
        totalCommunities: totalCommunitiesRes[0]?.count || 0,
        pendingVerifications: pendingVerificationsRes[0]?.count || 0,
        openReports: pendingReports,
        pendingAppeals: pendingAppealsRes[0]?.count || 0,
        pendingModeration,
        openSupportTickets: openSupportTicketsRes[0]?.count || 0,
        minorUsersCount: minorUsersCountRes[0]?.count || 0,
        activeSessionsCount: activeSessionsRes[0]?.count || 0,
        securityScore,
        lockdownReadOnlyMode: securityPolicy.lockdownReadOnlyMode,
        registrationsEnabled: securityPolicy.registrationsEnabled,
        strictRateLimitMode: securityPolicy.strictRateLimitMode,
        blockedIpCount: ipBlocklist.length,
        blockedRequestsCount: telemetry.totalBlockedEvents,
        recentAuditLogs: recentAuditRows,
      }
    });
  } catch (error) {
    console.error("Admin stats error:", error);
    res.status(500).json({ success: false, error: { message: "Sunucu hatası." } });
  }
});

// GET /api/v1/admin/users
adminRouter.get("/users", async (req: Request, res: Response): Promise<void> => {
  try {
    const q = req.query.q as string;
    const statusFilter = req.query.status as string; // 'ALL', 'ACTIVE', 'BANNED'
    const ageFilter = req.query.ageFilter as string; // 'ALL', 'MINOR', 'ADULT'
    const { limit, offset } = getPagination(req);
    
    let query = db.select({
      id: users.id,
      username: users.username,
      email: users.email,
      role: users.role,
      isActive: users.isActive,
      isVerified: users.isVerified,
      verificationCategory: users.verificationCategory,
      verifiedAt: users.verifiedAt,
      isOfficialAccount: users.isOfficialAccount,
      emailVerified: users.emailVerified,
      twoFactorEnabled: users.twoFactorEnabled,
      isMinor: users.isMinor,
      ageVerificationStatus: users.ageVerificationStatus,
      ageVerifiedAt: users.ageVerifiedAt,
      ageVerificationMethod: users.ageVerificationMethod,
      createdAt: users.createdAt,
      bannedAt: users.bannedAt,
      banReason: users.banReason,
      banExpiresAt: users.banExpiresAt,
      displayName: profiles.displayName,
      avatarUrl: profiles.avatarUrl,
      birthDate: profiles.birthDate,
      isPrivate: profiles.isPrivate,
      isScreenshotProtected: profiles.isScreenshotProtected,
      dailyScreenTimeLimitMinutes: profiles.dailyScreenTimeLimitMinutes,
    })
    .from(users)
    .leftJoin(profiles, eq(users.id, profiles.userId));
    
    const conditions = [];

    if (q && q.trim().length > 0) {
      const qTerm = `%${q.trim()}%`;
      conditions.push(
        or(
          ilike(users.username, qTerm),
          ilike(profiles.displayName, qTerm),
          ilike(users.email, qTerm)
        )
      );
    }

    if (statusFilter === 'ACTIVE') {
      conditions.push(eq(users.isActive, true));
    } else if (statusFilter === 'BANNED') {
      conditions.push(eq(users.isActive, false));
    }

    if (ageFilter === 'MINOR') {
      conditions.push(eq(users.isMinor, true));
    } else if (ageFilter === 'ADULT') {
      conditions.push(eq(users.isMinor, false));
    }
    
    if (conditions.length > 0) {
      query = query.where(and(...conditions)) as any;
    }
    
    const list = await query.limit(limit).offset(offset).orderBy(desc(users.createdAt));
    res.json({ success: true, data: list });
  } catch (error) {
    console.error("Admin users error:", error);
    res.status(500).json({ success: false, error: { message: "Sunucu hatası." } });
  }
});

// PATCH /api/v1/admin/users/:id/age-restriction - Remove or configure user age restriction
const adminAgeRestrictionSchema = z.object({
  mode: z.enum(["ADULT_18_PLUS", "MINOR_15_18"]).default("ADULT_18_PLUS"),
  birthDate: z.string().optional().nullable(),
  unlockProfileRestrictions: z.boolean().default(true),
  clearParentalControl: z.boolean().default(true),
  adminNote: z.string().max(1000).optional(),
});

adminRouter.patch("/users/:id/age-restriction", requireAuth, requireRole("ADMIN"), async (req: Request, res: Response): Promise<void> => {
  try {
    const targetUserId = parseInt(req.params.id as string, 10);
    if (isNaN(targetUserId)) {
      res.status(400).json({ success: false, error: { message: "Geçersiz kullanıcı ID." } });
      return;
    }

    const parsed = adminAgeRestrictionSchema.safeParse(req.body || {});
    if (!parsed.success) {
      res.status(400).json({ success: false, error: { message: parsed.error.issues[0].message } });
      return;
    }

    const adminId = requireAuthContext(req);
    const { mode, birthDate, unlockProfileRestrictions, clearParentalControl, adminNote } = parsed.data;

    const [targetUser] = await db
      .select({ id: users.id, username: users.username, email: users.email, isMinor: users.isMinor })
      .from(users)
      .where(eq(users.id, targetUserId))
      .limit(1);

    if (!targetUser) {
      res.status(404).json({ success: false, error: { message: "Kullanıcı bulunamadı." } });
      return;
    }

    const parsedBirthDate = birthDate && !isNaN(Date.parse(birthDate)) ? new Date(birthDate) : undefined;
    const calculatedAge = parsedBirthDate
      ? Math.max(0, Math.floor((Date.now() - parsedBirthDate.getTime()) / (365.25 * 24 * 60 * 60 * 1000)))
      : mode === "ADULT_18_PLUS"
        ? 18
        : 16;

    await db.transaction(async (tx: DbTransaction) => {
      if (mode === "ADULT_18_PLUS") {
        await tx
          .update(users)
          .set({
            isMinor: false,
            isActive: true,
            ageVerificationStatus: "VERIFIED_ADULT",
            ageVerifiedAt: new Date(),
            ageVerificationMethod: "ADMIN_OVERRIDE",
            updatedAt: new Date(),
          })
          .where(eq(users.id, targetUserId));

        const profileUpdate: Record<string, any> = {
          updatedAt: new Date(),
        };
        if (parsedBirthDate) {
          profileUpdate.birthDate = parsedBirthDate;
        }
        if (unlockProfileRestrictions) {
          profileUpdate.isPrivate = false;
          profileUpdate.allowSearchEngineIndexing = true;
          profileUpdate.messagePreference = "ANYONE";
          profileUpdate.defaultPostVisibility = "PUBLIC";
          profileUpdate.isScreenshotProtected = false;
          profileUpdate.dailyScreenTimeLimitMinutes = null;
        }

        await tx.update(profiles).set(profileUpdate).where(eq(profiles.userId, targetUserId));

        if (clearParentalControl) {
          await tx.delete(parentalControls).where(eq(parentalControls.childUserId, targetUserId));
        }

        // Automatically approve any pending age verification appeals for this user
        await tx
          .update(appeals)
          .set({
            status: "APPROVED",
            adminResponse: adminNote || "Yönetici tarafından yaş kısıtlamanız kaldırıldı ve hesabınız 18+ Yetişkin statüsüne geçirildi.",
            humanReviewNotes: "Admin paneli üzerinden doğrudan yaş kısıtlaması kaldırıldı.",
            reviewedBy: adminId,
            reviewedAt: new Date(),
            updatedAt: new Date(),
          })
          .where(and(eq(appeals.userId, targetUserId), eq(appeals.status, "PENDING")));

        await tx.insert(ageVerificationLogs).values({
          userId: targetUserId,
          action: "ADMIN_REMOVED_AGE_RESTRICTION",
          calculatedAge,
          verificationMethod: "ADMIN_OVERRIDE",
          notes: adminNote || "Yönetici tarafından yaş kısıtlaması kaldırıldı ve 18+ yetişkin statüsü tanımlandı.",
        });

        await tx.insert(notifications).values({
          recipientId: targetUserId,
          actorId: adminId,
          type: "appeal_approved",
          content: adminNote || "Hesabınızdaki yaş kısıtlaması yönetici incelemesi sonucunda kaldırıldı ve 18+ Yetişkin Hesabı olarak doğrulandı.",
          isRead: false,
          createdAt: new Date(),
        });
      } else {
        await tx
          .update(users)
          .set({
            isMinor: true,
            ageVerificationStatus: "VERIFIED_CHILD",
            ageVerifiedAt: new Date(),
            ageVerificationMethod: "ADMIN_OVERRIDE",
            updatedAt: new Date(),
          })
          .where(eq(users.id, targetUserId));

        const profileUpdate: Record<string, any> = {
          isPrivate: true,
          allowSearchEngineIndexing: false,
          messagePreference: "FOLLOWERS",
          defaultPostVisibility: "FOLLOWERS",
          isScreenshotProtected: true,
          dailyScreenTimeLimitMinutes: 120,
          updatedAt: new Date(),
        };
        if (parsedBirthDate) {
          profileUpdate.birthDate = parsedBirthDate;
        }
        await tx.update(profiles).set(profileUpdate).where(eq(profiles.userId, targetUserId));

        await tx.insert(ageVerificationLogs).values({
          userId: targetUserId,
          action: "ADMIN_ENFORCED_MINOR_PROTECTION",
          calculatedAge,
          verificationMethod: "ADMIN_OVERRIDE",
          notes: adminNote || "Yönetici tarafından 15-18 Genç koruma kalkanı etkinleştirildi.",
        });
      }

      await tx.insert(adminAuditLogs).values({
        adminUserId: adminId,
        action: mode === "ADULT_18_PLUS" ? "user_age_restriction_removed" : "user_age_restriction_enforced",
        targetType: "user",
        targetId: targetUserId.toString(),
        metadata: {
          mode,
          birthDate: birthDate || null,
          unlockProfileRestrictions,
          clearParentalControl,
          adminNote: adminNote || null,
        },
      });
    });

    res.json({
      success: true,
      data: {
        userId: targetUserId,
        isMinor: mode !== "ADULT_18_PLUS",
        ageVerificationStatus: mode === "ADULT_18_PLUS" ? "VERIFIED_ADULT" : "VERIFIED_CHILD",
        message:
          mode === "ADULT_18_PLUS"
            ? `@${targetUser.username} kullanıcısının yaş kısıtlaması kaldırıldı ve 18+ Yetişkin Hesabı olarak güncellendi.`
            : `@${targetUser.username} kullanıcısı için 15-18 Genç koruma kısıtlamaları etkinleştirildi.`,
      },
    });
  } catch (error) {
    console.error("Admin age restriction update error:", error);
    res.status(500).json({ success: false, error: { message: "Yaş kısıtlaması güncellenirken hata oluştu." } });
  }
});

// GET /api/v1/admin/verifications
adminRouter.get("/verifications", async (req: Request, res: Response): Promise<void> => {
  try {
    const status = req.query.status as string;
    const category = req.query.category as string;
    const q = req.query.q as string;
    const { limit, offset } = getPagination(req);
    
    let query = db.select({
      id: verificationRequests.id,
      userId: verificationRequests.userId,
      category: verificationRequests.category,
      status: verificationRequests.status,
      reason: verificationRequests.reason,
      supportingLinks: verificationRequests.supportingLinks,
      supportingDocuments: verificationRequests.supportingDocuments,
      infoRequestMessage: verificationRequests.infoRequestMessage,
      applicantResponse: verificationRequests.applicantResponse,
      eligibilitySnapshot: verificationRequests.eligibilitySnapshot,
      adminNote: verificationRequests.adminNote,
      rejectionReason: verificationRequests.rejectionReason,
      cooldownUntil: verificationRequests.cooldownUntil,
      reviewedBy: verificationRequests.reviewedBy,
      createdAt: verificationRequests.createdAt,
      reviewedAt: verificationRequests.reviewedAt,
      updatedAt: verificationRequests.updatedAt,
      username: users.username,
      email: users.email,
      isVerified: users.isVerified,
      verificationCategory: users.verificationCategory,
      verifiedAt: users.verifiedAt,
      isMinor: users.isMinor,
      accountCreatedAt: users.createdAt,
      displayName: profiles.displayName,
      avatarUrl: profiles.avatarUrl,
      bio: profiles.bio,
      website: profiles.website,
    })
    .from(verificationRequests)
    .innerJoin(users, eq(verificationRequests.userId, users.id))
    .leftJoin(profiles, eq(users.id, profiles.userId));
    
    const conditions = [];

    if (status && ['pending', 'under_review', 'info_required', 'approved', 'rejected', 'revoked'].includes(status)) {
      conditions.push(eq(verificationRequests.status, status));
    }

    if (category && VERIFICATION_CATEGORIES.includes(category as VerificationCategory)) {
      conditions.push(eq(verificationRequests.category, category));
    }

    if (q && q.trim().length > 0) {
      const qTerm = `%${q.trim()}%`;
      conditions.push(
        or(
          ilike(users.username, qTerm),
          ilike(profiles.displayName, qTerm),
          ilike(users.email, qTerm),
          ilike(verificationRequests.reason, qTerm)
        )
      );
    }

    if (conditions.length > 0) {
      query = query.where(and(...conditions)) as any;
    }
    
    const list = await query.limit(limit).offset(offset).orderBy(desc(verificationRequests.createdAt));

    // Enrich with live eligibility & anti-abuse metrics for admin reviewers
    const enrichedList = await Promise.all(
      list.map(async (item: any) => {
        try {
          const liveEligibility = await evaluateUserVerificationEligibility(
            item.userId,
            item.category || "INDIVIDUAL"
          );
          return {
            ...item,
            liveEligibility,
          };
        } catch (e) {
          return {
            ...item,
            liveEligibility: null,
          };
        }
      })
    );

    res.json({ success: true, data: enrichedList });
  } catch (error) {
    console.error("Admin verifications error:", error);
    res.status(500).json({ success: false, error: { message: "Sunucu hatası." } });
  }
});

// PATCH /api/v1/admin/verifications/:id
adminRouter.patch("/verifications/:id", async (req: Request, res: Response): Promise<void> => {
  try {
    const requestId = parseInt(req.params.id as string, 10);
    if (isNaN(requestId)) {
      res.status(400).json({ success: false, error: { message: "Geçersiz ID." } });
      return;
    }

    const {
      status,
      category,
      adminNote,
      rejectionReason,
      infoRequestMessage,
      cooldownDays = 14,
    } = req.body;
    const adminId = requireAuthContext(req);

    const allowedStatuses = [
      'pending',
      'under_review',
      'info_required',
      'approved',
      'rejected',
      'revoked',
    ];
    if (!allowedStatuses.includes(status)) {
      res.status(400).json({ success: false, error: { message: "Geçersiz başvuru durumu." } });
      return;
    }

    if (status === 'rejected' && (!rejectionReason || typeof rejectionReason !== 'string' || rejectionReason.trim().length < 5)) {
      res.status(400).json({
        success: false,
        error: { message: "Başvuruyu reddederken kullanıcıya gösterilecek geçerli bir ret gerekçesi (en az 5 karakter) girmelisiniz." },
      });
      return;
    }

    if (status === 'info_required' && (!infoRequestMessage || typeof infoRequestMessage !== 'string' || infoRequestMessage.trim().length < 5)) {
      res.status(400).json({
        success: false,
        error: { message: "Ek bilgi talep ederken kullanıcıya iletilecek açıklamayı (en az 5 karakter) belirtmelisiniz." },
      });
      return;
    }

    const vReq = await db.select().from(verificationRequests).where(eq(verificationRequests.id, requestId)).limit(1);
    if (vReq.length === 0) {
      res.status(404).json({ success: false, error: { message: "Başvuru bulunamadı." } });
      return;
    }

    const currentReq = vReq[0];
    const resolvedCategory: VerificationCategory =
      category && VERIFICATION_CATEGORIES.includes(category as VerificationCategory)
        ? (category as VerificationCategory)
        : (VERIFICATION_CATEGORIES.includes(currentReq.category as VerificationCategory)
            ? (currentReq.category as VerificationCategory)
            : "INDIVIDUAL");

    const parsedCooldownDays = Math.min(90, Math.max(1, Number(cooldownDays) || 14));
    const computedCooldownUntil =
      status === 'rejected'
        ? new Date(Date.now() + parsedCooldownDays * 24 * 60 * 60 * 1000)
        : null;

    await db.update(verificationRequests).set({
      status,
      category: resolvedCategory,
      adminNote: typeof adminNote === 'string' ? adminNote.trim() : currentReq.adminNote,
      rejectionReason:
        status === 'rejected' || status === 'revoked'
          ? (typeof rejectionReason === 'string' && rejectionReason.trim().length > 0
              ? rejectionReason.trim()
              : currentReq.rejectionReason)
          : null,
      infoRequestMessage:
        status === 'info_required'
          ? infoRequestMessage.trim()
          : currentReq.infoRequestMessage,
      cooldownUntil: computedCooldownUntil,
      reviewedBy: adminId,
      reviewedAt: new Date(),
      updatedAt: new Date(),
    }).where(eq(verificationRequests.id, requestId));

    // Synchronize user's verification badge and category
    if (status === 'approved') {
      await db.update(users).set({
        isVerified: true,
        verificationCategory: resolvedCategory,
        verifiedAt: new Date(),
        updatedAt: new Date(),
      }).where(eq(users.id, currentReq.userId));
    } else if (status === 'revoked' || (currentReq.status === 'approved' && status !== 'approved')) {
      await db.update(users).set({
        isVerified: false,
        verificationCategory: null,
        verifiedAt: null,
        updatedAt: new Date(),
      }).where(eq(users.id, currentReq.userId));
    }

    // Send email if approved or rejected
    if (status === 'approved' || status === 'rejected') {
      const userRecord = await db.select().from(users).where(eq(users.id, currentReq.userId)).limit(1);
      if (userRecord.length > 0) {
        sendVerificationStatusEmail(userRecord[0].email, userRecord[0].username, status).catch(console.error);
      }
    }

    // Create in-app notification for the applicant
    if (['approved', 'rejected', 'info_required', 'revoked', 'under_review'].includes(status)) {
      try {
        await db.insert(notifications).values({
          recipientId: currentReq.userId,
          actorId: adminId,
          type: `verification_${status}`,
          isRead: false,
          createdAt: new Date(),
        });
      } catch (notifErr) {
        console.warn("Verification notification insert warning:", notifErr);
      }
    }

    // Detailed Admin Audit Log
    await db.insert(adminAuditLogs).values({
      adminUserId: adminId,
      action: `verification_${status}`,
      targetType: 'verification_request',
      targetId: requestId.toString(),
      metadata: {
        userId: currentReq.userId,
        previousStatus: currentReq.status,
        newStatus: status,
        category: resolvedCategory,
        categoryLabel: VERIFICATION_CATEGORY_LABELS[resolvedCategory],
        adminNote: typeof adminNote === 'string' ? adminNote.trim() : null,
        rejectionReason: typeof rejectionReason === 'string' ? rejectionReason.trim() : null,
        infoRequestMessage: typeof infoRequestMessage === 'string' ? infoRequestMessage.trim() : null,
        cooldownUntil: computedCooldownUntil ? computedCooldownUntil.toISOString() : null,
        timestamp: new Date().toISOString(),
      },
    });

    res.json({
      success: true,
      data: {
        message: `Başvuru durumu güncellendi: ${status}`,
        status,
        category: resolvedCategory,
      },
    });
  } catch (error) {
    console.error("Admin verification update error:", error);
    res.status(500).json({ success: false, error: { message: "Sunucu hatası." } });
  }
});

// PATCH /api/v1/admin/users/:id/verify
adminRouter.patch("/users/:id/verify", async (req: Request, res: Response): Promise<void> => {
  try {
    const targetUserId = parseInt(req.params.id as string, 10);
    if (isNaN(targetUserId)) {
      res.status(400).json({ success: false, error: { message: "Geçersiz ID." } });
      return;
    }
    const { isVerified, verificationCategory, reason } = req.body;
    const adminId = requireAuthContext(req);
    
    if (typeof isVerified !== 'boolean') {
      res.status(400).json({ success: false, error: { message: "Geçersiz veri." } });
      return;
    }
    
    const userRecord = await db.select().from(users).where(eq(users.id, targetUserId)).limit(1);
    if (userRecord.length === 0) {
      res.status(404).json({ success: false, error: { message: "Kullanıcı bulunamadı." } });
      return;
    }

    const resolvedCategory: VerificationCategory =
      verificationCategory && VERIFICATION_CATEGORIES.includes(verificationCategory as VerificationCategory)
        ? (verificationCategory as VerificationCategory)
        : (userRecord[0].verificationCategory as VerificationCategory) || "INDIVIDUAL";

    await db.update(users).set({
      isVerified,
      verificationCategory: isVerified ? resolvedCategory : null,
      verifiedAt: isVerified ? new Date() : null,
      updatedAt: new Date(),
    }).where(eq(users.id, targetUserId));
    
    await db.insert(adminAuditLogs).values({
      adminUserId: adminId,
      action: isVerified ? 'user_verified_manual' : 'user_verification_revoked',
      targetType: 'user',
      targetId: targetUserId.toString(),
      metadata: {
        previousStatus: userRecord[0].isVerified,
        newStatus: isVerified,
        verificationCategory: isVerified ? resolvedCategory : null,
        reason: typeof reason === 'string' ? reason.trim() : 'Yönetici tarafından manuel işlem',
        timestamp: new Date().toISOString(),
      }
    });
    
    res.json({
      success: true,
      data: {
        message: isVerified
          ? `Kullanıcıya mavi tik (${VERIFICATION_CATEGORY_LABELS[resolvedCategory]}) tanımlandı.`
          : "Kullanıcının mavi tik doğrulaması kaldırıldı.",
      },
    });
  } catch (error) {
    console.error("Admin user verify update error:", error);
    res.status(500).json({ success: false, error: { message: "Sunucu hatası." } });
  }
});

// POST /api/v1/admin/users/:id/reset-2fa
adminRouter.post("/users/:id/reset-2fa", async (req: Request, res: Response): Promise<void> => {
  try {
    const targetUserId = parseInt(req.params.id as string);
    if (isNaN(targetUserId)) { res.status(400).json({ success: false, error: { message: "Geçersiz ID." } }); return; }
    const adminId = requireAuthContext(req);
    
    const userRecord = await db.select().from(users).where(eq(users.id, targetUserId)).limit(1);
    
    if (userRecord.length === 0) {
      res.status(404).json({ success: false, error: { message: "Kullanıcı bulunamadı." } });
      return;
    }

    
    await db.transaction(async (tx: DbTransaction) => {
      await tx.update(users).set({ twoFactorEnabled: false, twoFactorSecret: null }).where(eq(users.id, targetUserId));
      await tx.delete(recoveryCodes).where(eq(recoveryCodes.userId, targetUserId));
      
      await tx.insert(adminAuditLogs).values({
        adminUserId: adminId,
        action: 'admin_2fa_reset',
        targetType: 'user',
        targetId: targetUserId.toString(),
        metadata: { message: "2FA manually reset by admin." }
      });
    });

    res.json({ success: true, data: { message: "Kullanıcının 2FA ayarları başarıyla sıfırlandı." } });
  } catch (error) {
    console.error("Admin 2FA reset error:", error);
    res.status(500).json({ success: false, error: { message: "Sunucu hatası." } });
  }
});

// PATCH /api/v1/admin/users/:id/ban - Ban or unban user
adminRouter.patch("/users/:id/ban", async (req: Request, res: Response): Promise<void> => {
  try {
    const targetUserId = parseInt(req.params.id as string);
    if (isNaN(targetUserId)) {
      res.status(400).json({ success: false, error: { message: "Geçersiz kullanıcı ID." } });
      return;
    }
    const adminId = requireAuthContext(req);
    const { isActive, reason, isPermanent, banExpiresAt } = req.body;

    if (typeof isActive !== 'boolean') {
      res.status(400).json({ success: false, error: { message: "Geçersiz veri. 'isActive' boolean olmalıdır." } });
      return;
    }

    if (targetUserId === adminId) {
      res.status(400).json({ success: false, error: { message: "Kendi hesabınızı yasaklayamazsınız." } });
      return;
    }

    const userRecord = await db.select().from(users).where(eq(users.id, targetUserId)).limit(1);
    if (userRecord.length === 0) {
      res.status(404).json({ success: false, error: { message: "Kullanıcı bulunamadı." } });
      return;
    }

    const targetUser = userRecord[0];

    // Prevent banning other admins
    if (targetUser.role === 'ADMIN' && !isActive) {
      res.status(403).json({ success: false, error: { message: "Yönetici (ADMIN) rolüne sahip hesaplar doğrudan yasaklanamaz. Önce rolünü değiştiriniz." } });
      return;
    }

    const expiresAt = !isActive && !isPermanent && banExpiresAt ? new Date(banExpiresAt) : null;
    const finalReason = reason?.trim() || (isActive ? 'Yönetici tarafından yasak kaldırıldı' : 'Topluluk kurallarının ihlali');

    await db.transaction(async (tx: DbTransaction) => {
      await tx.update(users).set({
        isActive,
        bannedAt: isActive ? null : new Date(),
        banReason: isActive ? null : finalReason,
        banExpiresAt: isActive ? null : expiresAt,
        updatedAt: new Date()
      }).where(eq(users.id, targetUserId));

      // If banned, revoke all active sessions/refresh tokens immediately
      if (!isActive) {
        await tx.delete(refreshTokens).where(eq(refreshTokens.userId, targetUserId));
      }

      await tx.insert(adminAuditLogs).values({
        adminUserId: adminId,
        action: isActive ? 'user_unbanned' : 'user_banned',
        targetType: 'user',
        targetId: targetUserId.toString(),
        metadata: {
          username: targetUser.username,
          email: targetUser.email,
          reason: finalReason,
          isPermanent: !expiresAt,
          banExpiresAt: expiresAt ? expiresAt.toISOString() : null
        }
      });
    });

    // Notify user via email about account suspension/reactivation
    if (targetUser.email) {
      sendAccountModerationEmail({
        to: targetUser.email,
        displayName: targetUser.username,
        action: isActive ? "reactivated" : "suspended",
        reason: finalReason,
        expiresAt,
      }).catch((err) => console.warn("[Admin] Hesap durumu e-postası gönderilemedi:", err));
    }

    res.json({
      success: true,
      data: {
        isActive,
        isPermanent: !expiresAt,
        banReason: finalReason,
        banExpiresAt: expiresAt,
        message: isActive
          ? `@${targetUser.username} kullanıcısının yasağı kaldırıldı ve hesabı aktifleştirildi.`
          : `@${targetUser.username} kullanıcısı ${expiresAt ? 'geçici olarak' : 'kalıcı olarak'} yasaklandı ve tüm oturumları sonlandırıldı.`
      }
    });
  } catch (error) {
    console.error("Admin user ban error:", error);
    res.status(500).json({ success: false, error: { message: "Kullanıcı durumu güncellenemedi." } });
  }
});

// PATCH /api/v1/admin/users/:id/role - Update user role (USER, MODERATOR, ADMIN)
adminRouter.patch("/users/:id/role", async (req: Request, res: Response): Promise<void> => {
  try {
    const targetUserId = parseInt(req.params.id as string);
    if (isNaN(targetUserId)) {
      res.status(400).json({ success: false, error: { message: "Geçersiz kullanıcı ID." } });
      return;
    }
    const adminId = requireAuthContext(req);
    const { role } = req.body;

    const validRoles = ['USER', 'MODERATOR', 'ADMIN'];
    if (!validRoles.includes(role)) {
      res.status(400).json({ success: false, error: { message: `Geçersiz rol. Kabul edilen roller: ${validRoles.join(', ')}` } });
      return;
    }

    if (targetUserId === adminId && role !== 'ADMIN') {
      res.status(400).json({ success: false, error: { message: "Kendi yönetici rolünüzü düşüremezsiniz." } });
      return;
    }

    const userRecord = await db.select().from(users).where(eq(users.id, targetUserId)).limit(1);
    if (userRecord.length === 0) {
      res.status(404).json({ success: false, error: { message: "Kullanıcı bulunamadı." } });
      return;
    }

    const targetUser = userRecord[0];
    const oldRole = targetUser.role;

    await db.transaction(async (tx: DbTransaction) => {
      await tx.update(users).set({
        role,
        updatedAt: new Date()
      }).where(eq(users.id, targetUserId));

      await tx.insert(adminAuditLogs).values({
        adminUserId: adminId,
        action: 'user_role_change',
        targetType: 'user',
        targetId: targetUserId.toString(),
        metadata: {
          username: targetUser.username,
          oldRole,
          newRole: role
        }
      });
    });

    res.json({
      success: true,
      data: {
        role,
        message: `@${targetUser.username} kullanıcısının rolü '${role}' olarak güncellendi.`
      }
    });
  } catch (error) {
    console.error("Admin user role update error:", error);
    res.status(500).json({ success: false, error: { message: "Rol güncellenemedi." } });
  }
});

// POST /api/v1/admin/users/:id/reset-password - Set new password for user
adminRouter.post("/users/:id/reset-password", async (req: Request, res: Response): Promise<void> => {
  try {
    const targetUserId = parseInt(req.params.id as string);
    if (isNaN(targetUserId)) {
      res.status(400).json({ success: false, error: { message: "Geçersiz kullanıcı ID." } });
      return;
    }
    const adminId = requireAuthContext(req);
    const { newPassword } = req.body;

    if (!newPassword || typeof newPassword !== 'string' || newPassword.length < 8) {
      res.status(400).json({ success: false, error: { message: "Yeni parola en az 8 karakter uzunluğunda olmalıdır." } });
      return;
    }

    const userRecord = await db.select().from(users).where(eq(users.id, targetUserId)).limit(1);
    if (userRecord.length === 0) {
      res.status(404).json({ success: false, error: { message: "Kullanıcı bulunamadı." } });
      return;
    }

    const targetUser = userRecord[0];
    const passwordHash = await argon2.hash(newPassword);

    await db.transaction(async (tx: DbTransaction) => {
      await tx.update(users).set({
        passwordHash,
        updatedAt: new Date()
      }).where(eq(users.id, targetUserId));

      // Revoke all refresh tokens so re-login is required with new password
      await tx.delete(refreshTokens).where(eq(refreshTokens.userId, targetUserId));

      await tx.insert(adminAuditLogs).values({
        adminUserId: adminId,
        action: 'admin_password_reset',
        targetType: 'user',
        targetId: targetUserId.toString(),
        metadata: {
          username: targetUser.username,
          email: targetUser.email,
          reason: 'Yönetici tarafından parola sıfırlandı'
        }
      });
    });

    res.json({
      success: true,
      data: {
        message: `@${targetUser.username} için yeni parola başarıyla tanımlandı ve tüm mevcut oturumları kapatıldı.`
      }
    });
  } catch (error) {
    console.error("Admin user password reset error:", error);
    res.status(500).json({ success: false, error: { message: "Parola sıfırlanamadı." } });
  }
});

// POST /api/v1/admin/users/:id/purge-content - Delete all posts and comments by user
adminRouter.post("/users/:id/purge-content", async (req: Request, res: Response): Promise<void> => {
  try {
    const targetUserId = parseInt(req.params.id as string);
    if (isNaN(targetUserId)) {
      res.status(400).json({ success: false, error: { message: "Geçersiz kullanıcı ID." } });
      return;
    }
    const adminId = requireAuthContext(req);

    const userRecord = await db.select().from(users).where(eq(users.id, targetUserId)).limit(1);
    if (userRecord.length === 0) {
      res.status(404).json({ success: false, error: { message: "Kullanıcı bulunamadı." } });
      return;
    }

    const targetUser = userRecord[0];

    await db.transaction(async (tx: DbTransaction) => {
      await tx.delete(posts).where(eq(posts.userId, targetUserId));
      await tx.delete(comments).where(eq(comments.userId, targetUserId));

      await tx.insert(adminAuditLogs).values({
        adminUserId: adminId,
        action: 'user_content_purged',
        targetType: 'user',
        targetId: targetUserId.toString(),
        metadata: {
          username: targetUser.username,
          action: 'Tüm gönderi ve yorumlar yönetici tarafından temizlendi'
        }
      });
    });

    res.json({
      success: true,
      data: {
        message: `@${targetUser.username} kullanıcısının tüm gönderi ve yorumları silindi.`
      }
    });
  } catch (error) {
    console.error("Admin user purge-content error:", error);
    res.status(500).json({ success: false, error: { message: "İçerikler temizlenemedi." } });
  }
});

// DELETE /api/v1/admin/users/:id - Delete user permanently
adminRouter.delete("/users/:id", async (req: Request, res: Response): Promise<void> => {
  try {
    const targetUserId = parseInt(req.params.id as string);
    if (isNaN(targetUserId)) {
      res.status(400).json({ success: false, error: { message: "Geçersiz kullanıcı ID." } });
      return;
    }
    const adminId = requireAuthContext(req);

    if (targetUserId === adminId) {
      res.status(400).json({ success: false, error: { message: "Kendi yönetici hesabınızı silemezsiniz." } });
      return;
    }

    const userRecord = await db.select().from(users).where(eq(users.id, targetUserId)).limit(1);
    if (userRecord.length === 0) {
      res.status(404).json({ success: false, error: { message: "Kullanıcı bulunamadı." } });
      return;
    }

    const targetUser = userRecord[0];

    await db.transaction(async (tx: DbTransaction) => {
      await tx.delete(users).where(eq(users.id, targetUserId));

      await tx.insert(adminAuditLogs).values({
        adminUserId: adminId,
        action: 'user_deleted_permanently',
        targetType: 'user',
        targetId: targetUserId.toString(),
        metadata: {
          deletedUsername: targetUser.username,
          deletedEmail: targetUser.email,
          deletedRole: targetUser.role
        }
      });
    });

    res.json({
      success: true,
      data: {
        message: `@${targetUser.username} hesabı ve ilişkili tüm verileri kalıcı olarak silindi.`
      }
    });
  } catch (error) {
    console.error("Admin user delete error:", error);
    res.status(500).json({ success: false, error: { message: "Kullanıcı hesabı silinemedi." } });
  }
});

// POST /api/v1/admin/broadcast - Send platform notification broadcast
adminRouter.post("/broadcast", async (req: Request, res: Response): Promise<void> => {
  try {
    const adminId = requireAuthContext(req);
    const { title, message } = req.body;

    if (!message || typeof message !== 'string' || message.trim().length === 0) {
      res.status(400).json({ success: false, error: { message: "Duyuru mesajı boş olamaz." } });
      return;
    }

    const allActiveUsers = await db.select({ id: users.id }).from(users).where(eq(users.isActive, true));

    if (allActiveUsers.length > 0) {
      const announcementContent =
        typeof title === "string" && title.trim().length > 0
          ? `${title.trim()} — ${message.trim()}`
          : message.trim();

      const notificationRows = allActiveUsers.map((u: { id: number }) => ({
        recipientId: u.id,
        actorId: adminId,
        type: 'system_announcement',
        content: announcementContent,
        isRead: false,
        createdAt: new Date()
      }));

      // Insert notifications
      await db.insert(notifications).values(notificationRows);

      // Asynchronously deliver platform announcement email to users who opted into newsletters + emailEnabled
      setImmediate(async () => {
        try {
          const subscribers = await db
            .select({
              email: users.email,
              username: users.username,
              displayName: profiles.displayName,
            })
            .from(users)
            .innerJoin(notificationPreferences, eq(users.id, notificationPreferences.userId))
            .leftJoin(profiles, eq(users.id, profiles.userId))
            .where(
              and(
                eq(users.isActive, true),
                eq(notificationPreferences.emailEnabled, true),
                eq(notificationPreferences.newsletters, true)
              )
            )
            .limit(250);

          for (const sub of subscribers) {
            if (!sub.email) continue;
            await sendPlatformAnnouncementEmail({
              to: sub.email,
              displayName: sub.displayName || sub.username,
              title: (title || "Genç Sosyal Duyurusu").trim(),
              message: message.trim(),
            });
          }
        } catch (err) {
          console.warn("[Admin Broadcast] Duyuru e-postaları gönderilemedi:", err);
        }
      });
    }

    await db.insert(adminAuditLogs).values({
      adminUserId: adminId,
      action: 'system_broadcast_sent',
      targetType: 'system',
      targetId: 'all',
      metadata: { title: title || 'Genç Sosyal Duyurusu', messageSnippet: message.substring(0, 100), userCount: allActiveUsers.length }
    });

    res.json({
      success: true,
      data: {
        recipientCount: allActiveUsers.length,
        message: `${allActiveUsers.length} kullanıcıya sistem duyurusu başarıyla iletildi.`
      }
    });
  } catch (error) {
    console.error("Admin broadcast error:", error);
    res.status(500).json({ success: false, error: { message: "Duyuru gönderilemedi." } });
  }
});

// GET /api/v1/admin/reports
adminRouter.get("/reports", async (req: Request, res: Response): Promise<void> => {
  try {
    const status = (req.query.status as string) || 'PENDING';
    const { limit, offset } = getPagination(req);
    
    // We need to import reports from schema, let's just use it directly
    const list = await db.select({
      id: reports.id,
      reporterId: reports.reporterId,
      targetType: reports.targetType,
      targetId: reports.targetId,
      reason: reports.reason,
      status: reports.status,
      createdAt: reports.createdAt,
      reporterUsername: users.username,
    })
    .from(reports)
    .leftJoin(users, eq(reports.reporterId, users.id))
    .where(eq(reports.status, status))
    .orderBy(desc(reports.createdAt))
    .limit(limit).offset(offset);

    res.json({ success: true, data: list });
  } catch (error) {
    console.error("Admin reports error:", error);
    res.status(500).json({ success: false, error: { message: "Sunucu hatası." } });
  }
});

// PATCH /api/v1/admin/reports/:id
adminRouter.patch("/reports/:id", async (req: Request, res: Response): Promise<void> => {
  try {
    const reportId = parseInt(req.params.id as string);
    const { status, action } = req.body;
    const adminId = requireAuthContext(req);

    const r = await db.select().from(reports).where(eq(reports.id, reportId)).limit(1);
    if (r.length === 0) {
      res.status(404).json({ success: false, error: { message: "Rapor bulunamadı." } });
      return;
    }
    const report = r[0];

    if (action === 'remove_content') {
      if (report.targetType === 'post') {
        await db.delete(posts).where(eq(posts.id, report.targetId));
      } else if (report.targetType === 'comment') {
        await db.delete(comments).where(eq(comments.id, report.targetId));
      } else if (report.targetType === 'community') {
        await db.delete(communities).where(eq(communities.id, report.targetId));
      }
      
      await db.update(reports).set({ status: 'RESOLVED', resolvedAt: new Date() }).where(eq(reports.id, reportId));
    } else if (action === 'suspend_user') {
      let uId = report.targetId;
      if (report.targetType !== 'user') {
        // Find owner of content
        if (report.targetType === 'post') {
           const p = await db.select({ userId: posts.userId }).from(posts).where(eq(posts.id, report.targetId)).limit(1);
           if(p.length > 0) uId = p[0].userId;
        } else if (report.targetType === 'comment') {
           const c = await db.select({ userId: comments.userId }).from(comments).where(eq(comments.id, report.targetId)).limit(1);
           if(c.length > 0) uId = c[0].userId;
        }
      }
      
      await db.update(users).set({ isActive: false }).where(eq(users.id, uId));
      await db.update(reports).set({ status: 'RESOLVED', resolvedAt: new Date() }).where(eq(reports.id, reportId));
    } else if (status) {
      await db.update(reports).set({ status, resolvedAt: new Date() }).where(eq(reports.id, reportId));
    }

    await db.insert(adminAuditLogs).values({
      adminUserId: adminId,
      action: `report_${action || status}`,
      targetType: 'report',
      targetId: reportId.toString(),
      metadata: { targetType: report.targetType, targetId: report.targetId }
    });

    res.json({ success: true, data: { message: "Rapor güncellendi." } });
  } catch (error) {
    console.error("Admin report update error:", error);
    res.status(500).json({ success: false, error: { message: "Sunucu hatası." } });
  }
});

// --- ACCOUNT APPEALS (HESAP İTİRAZLARI) MANAGEMENT ---

// GET /api/v1/admin/appeals - List all appeals with optional status filter
adminRouter.get("/appeals", requireAuth, requireRole("ADMIN"), async (req: Request, res: Response): Promise<void> => {
  try {
    const { status } = req.query;
    let query = db.select({
      id: appeals.id,
      userId: appeals.userId,
      appealType: appeals.appealType,
      banReason: appeals.banReason,
      reason: appeals.reason,
      status: appeals.status,
      adminResponse: appeals.adminResponse,
      humanReviewNotes: appeals.humanReviewNotes,
      reviewedBy: appeals.reviewedBy,
      reviewedAt: appeals.reviewedAt,
      createdAt: appeals.createdAt,
      updatedAt: appeals.updatedAt,
      user: {
        id: users.id,
        username: users.username,
        email: users.email,
        isActive: users.isActive,
        isMinor: users.isMinor,
        ageVerificationStatus: users.ageVerificationStatus,
        bannedAt: users.bannedAt,
        banReason: users.banReason,
        banExpiresAt: users.banExpiresAt,
        displayName: profiles.displayName,
        avatarUrl: profiles.avatarUrl,
        birthDate: profiles.birthDate,
        isPrivate: profiles.isPrivate,
      }
    })
    .from(appeals)
    .innerJoin(users, eq(appeals.userId, users.id))
    .leftJoin(profiles, eq(users.id, profiles.userId))
    .orderBy(desc(appeals.createdAt));

    const appealsList = typeof status === "string" && status !== "ALL"
      ? await query.where(eq(appeals.status, status))
      : await query;

    res.json({
      success: true,
      data: appealsList
    });
  } catch (error) {
    console.error("Admin appeals list error:", error);
    res.status(500).json({ success: false, error: { message: "İtirazlar alınırken bir sunucu hatası oluştu." } });
  }
});

// PATCH /api/v1/admin/appeals/:id - Review and resolve an appeal (APPROVE or REJECT)
adminRouter.patch("/appeals/:id", requireAuth, requireRole("ADMIN"), async (req: Request, res: Response): Promise<void> => {
  try {
    const appealId = parseInt(req.params.id as string);
    if (isNaN(appealId)) {
      res.status(400).json({ success: false, error: { message: "Geçersiz itiraz ID." } });
      return;
    }

    const adminId = requireAuthContext(req);
    const { action, adminResponse, humanReviewNotes, removeAgeRestriction, birthDate } = req.body;

    if (action !== "APPROVE" && action !== "REJECT") {
      res.status(400).json({ success: false, error: { message: "Geçersiz işlem. 'action' parametresi 'APPROVE' veya 'REJECT' olmalıdır." } });
      return;
    }

    const existingAppeal = await db.select().from(appeals).where(eq(appeals.id, appealId)).limit(1);
    if (existingAppeal.length === 0) {
      res.status(404).json({ success: false, error: { message: "İtiraz kaydı bulunamadı." } });
      return;
    }

    const appeal = existingAppeal[0];
    const targetUserId = appeal.userId;
    const sanitizedResponse = typeof adminResponse === "string" ? adminResponse.trim() : null;
    const sanitizedHumanNotes = typeof humanReviewNotes === "string" ? humanReviewNotes.trim() : null;

    if (action === "APPROVE") {
      const shouldRemoveAgeRestriction = removeAgeRestriction !== false;
      const declaredDateMatch = /\[Beyan Edilen Doğum Tarihi:\s*(\d{4}-\d{2}-\d{2})\]/i.exec(appeal.reason || "");
      const candidateBirthDateStr = typeof birthDate === "string" && birthDate.trim() ? birthDate.trim() : declaredDateMatch?.[1];
      const parsedBirthDate = candidateBirthDateStr && !isNaN(Date.parse(candidateBirthDateStr)) ? new Date(candidateBirthDateStr) : undefined;

      await db.transaction(async (tx: DbTransaction) => {
        // 1. Update appeal status with human review notes
        await tx.update(appeals).set({
          status: "APPROVED",
          adminResponse: sanitizedResponse || "İtirazınız insan incelemesi neticesinde onaylandı, yaş kısıtlamanız kaldırıldı ve hesabınız tam erişime açıldı.",
          humanReviewNotes: sanitizedHumanNotes || "İnceleme yetkili moderatör tarafından mevzuat kriterlerine göre onaylandı.",
          reviewedBy: adminId,
          reviewedAt: new Date(),
          updatedAt: new Date()
        }).where(eq(appeals.id, appealId));

        // 2. Reactivate target user and remove age restriction if requested / applicable
        const [targetUserRec] = await tx.select({ ageVerificationStatus: users.ageVerificationStatus, isMinor: users.isMinor }).from(users).where(eq(users.id, targetUserId)).limit(1);
        const resolvedAgeStatus = shouldRemoveAgeRestriction
          ? "VERIFIED_ADULT"
          : targetUserRec?.ageVerificationStatus === 'REJECTED_UNDERAGE'
            ? 'UNVERIFIED'
            : targetUserRec?.ageVerificationStatus;

        await tx.update(users).set({
          isActive: true,
          isMinor: shouldRemoveAgeRestriction ? false : targetUserRec?.isMinor,
          ageVerificationStatus: resolvedAgeStatus,
          ageVerifiedAt: shouldRemoveAgeRestriction ? new Date() : undefined,
          ageVerificationMethod: shouldRemoveAgeRestriction ? "ADMIN_APPEAL_APPROVED" : undefined,
          banReason: null,
          bannedAt: null,
          banExpiresAt: null,
          updatedAt: new Date()
        }).where(eq(users.id, targetUserId));

        if (shouldRemoveAgeRestriction) {
          const profileUpdate: Record<string, any> = {
            isPrivate: false,
            allowSearchEngineIndexing: true,
            messagePreference: "ANYONE",
            defaultPostVisibility: "PUBLIC",
            isScreenshotProtected: false,
            dailyScreenTimeLimitMinutes: null,
            updatedAt: new Date(),
          };
          if (parsedBirthDate) {
            profileUpdate.birthDate = parsedBirthDate;
          }
          await tx.update(profiles).set(profileUpdate).where(eq(profiles.userId, targetUserId));
          await tx.delete(parentalControls).where(eq(parentalControls.childUserId, targetUserId));

          const calculatedAge = parsedBirthDate
            ? Math.max(18, Math.floor((Date.now() - parsedBirthDate.getTime()) / (365.25 * 24 * 60 * 60 * 1000)))
            : 18;

          await tx.insert(ageVerificationLogs).values({
            userId: targetUserId,
            action: "APPEAL_APPROVED_ADULT",
            calculatedAge,
            verificationMethod: "ADMIN_APPEAL_APPROVED",
            notes: sanitizedResponse || "İtiraz onaylandı ve yaş kısıtlaması kaldırıldı.",
          });
        }

        // 3. Log admin audit action
        await tx.insert(adminAuditLogs).values({
          adminUserId: adminId,
          action: "appeal_approved",
          targetType: "appeal",
          targetId: appealId.toString(),
          metadata: {
            userId: targetUserId,
            appealId,
            removeAgeRestriction: shouldRemoveAgeRestriction,
            birthDate: candidateBirthDateStr || null,
            adminResponse: sanitizedResponse
          }
        });

        // 4. Create in-app notification for the user
        await tx.insert(notifications).values({
          recipientId: targetUserId,
          actorId: adminId,
          type: "appeal_approved",
          content: sanitizedResponse || "İtirazınız onaylandı, yaş kısıtlamanız kaldırıldı ve hesabınız yeniden aktifleştirildi.",
          isRead: false,
          createdAt: new Date()
        });
      });

      // Notify user via email that appeal was approved
      setImmediate(async () => {
        try {
          const [u] = await db
            .select({ email: users.email, username: users.username, displayName: profiles.displayName })
            .from(users)
            .leftJoin(profiles, eq(users.id, profiles.userId))
            .where(eq(users.id, targetUserId))
            .limit(1);
          if (!u?.email) return;
          await sendAccountModerationEmail({
            to: u.email,
            displayName: u.displayName || u.username,
            action: "appeal_approved",
            adminNote: sanitizedResponse || "İtirazınız onaylandı, yaş kısıtlamanız kaldırıldı ve hesabınız yeniden aktifleştirildi.",
          });
        } catch (err) {
          console.warn("[Admin Appeal] İtiraz onay e-postası gönderilemedi:", err);
        }
      });

      res.json({
        success: true,
        data: {
          message: "İtiraz kabul edildi, yaş kısıtlaması kaldırıldı ve hesap aktifleştirildi."
        }
      });
      return;
    }

    if (action === "REJECT") {
      await db.transaction(async (tx: DbTransaction) => {
        // 1. Update appeal status
        await tx.update(appeals).set({
          status: "REJECTED",
          adminResponse: sanitizedResponse || "İtirazınız değerlendirildi ancak kural ihlali nedeniyle reddedildi.",
          reviewedBy: adminId,
          reviewedAt: new Date(),
          updatedAt: new Date()
        }).where(eq(appeals.id, appealId));

        // 2. Log admin audit action
        await tx.insert(adminAuditLogs).values({
          adminUserId: adminId,
          action: "appeal_rejected",
          targetType: "appeal",
          targetId: appealId.toString(),
          metadata: {
            userId: targetUserId,
            appealId,
            adminResponse: sanitizedResponse
          }
        });

        // 3. Create notification
        await tx.insert(notifications).values({
          recipientId: targetUserId,
          actorId: adminId,
          type: "appeal_rejected",
          content: sanitizedResponse || "İtirazınız değerlendirildi ancak kural ihlali nedeniyle reddedildi.",
          isRead: false,
          createdAt: new Date()
        });
      });

      // Notify user via email that appeal was rejected
      setImmediate(async () => {
        try {
          const [u] = await db
            .select({ email: users.email, username: users.username, displayName: profiles.displayName })
            .from(users)
            .leftJoin(profiles, eq(users.id, profiles.userId))
            .where(eq(users.id, targetUserId))
            .limit(1);
          if (!u?.email) return;
          await sendAccountModerationEmail({
            to: u.email,
            displayName: u.displayName || u.username,
            action: "appeal_rejected",
            adminNote: sanitizedResponse || "İtirazınız değerlendirildi ancak kısıtlama kararının devamına karar verildi.",
          });
        } catch (err) {
          console.warn("[Admin Appeal] İtiraz ret e-postası gönderilemedi:", err);
        }
      });

      res.json({
        success: true,
        data: {
          message: "İtiraz reddedildi."
        }
      });
      return;
    }
  } catch (error) {
    console.error("Admin appeal action error:", error);
    res.status(500).json({ success: false, error: { message: "İtiraz işlemi gerçekleştirilirken hata oluştu." } });
  }
});

// --- SUPPORT TICKETS (DESTEK TALEPLERİ) MANAGEMENT ---

// GET /api/v1/admin/support-tickets - List all support tickets with filtering and user details
adminRouter.get("/support-tickets", requireAuth, requireRole("ADMIN"), async (req: Request, res: Response): Promise<void> => {
  try {
    const status = (req.query.status as string) || "ALL";
    const category = (req.query.category as string) || "ALL";
    const q = (req.query.q as string) || "";

    const conditions = [];
    if (status !== "ALL") {
      conditions.push(eq(supportTickets.status, status));
    }
    if (category !== "ALL") {
      conditions.push(eq(supportTickets.category, category));
    }
    if (q.trim().length > 0) {
      const qTerm = `%${q.trim()}%`;
      conditions.push(
        or(
          ilike(supportTickets.subject, qTerm),
          ilike(supportTickets.description, qTerm),
          ilike(users.username, qTerm),
          ilike(users.email, qTerm),
          ilike(profiles.displayName, qTerm)
        )
      );
    }

    let query = db
      .select({
        id: supportTickets.id,
        userId: supportTickets.userId,
        category: supportTickets.category,
        subject: supportTickets.subject,
        description: supportTickets.description,
        status: supportTickets.status,
        createdAt: supportTickets.createdAt,
        updatedAt: supportTickets.updatedAt,
        messageCount: sql<number>`cast((select count(*) from support_ticket_messages stm where stm.ticket_id = ${supportTickets.id}) as integer)`,
        user: {
          id: users.id,
          username: users.username,
          email: users.email,
          isActive: users.isActive,
          isMinor: users.isMinor,
          ageVerificationStatus: users.ageVerificationStatus,
          displayName: profiles.displayName,
          avatarUrl: profiles.avatarUrl,
          birthDate: profiles.birthDate,
        },
      })
      .from(supportTickets)
      .innerJoin(users, eq(supportTickets.userId, users.id))
      .leftJoin(profiles, eq(users.id, profiles.userId))
      .orderBy(desc(supportTickets.updatedAt), desc(supportTickets.createdAt));

    if (conditions.length > 0) {
      query = query.where(and(...conditions)) as any;
    }

    const tickets = await query.limit(100);
    res.json({ success: true, data: tickets });
  } catch (error) {
    console.error("Admin support tickets list error:", error);
    res.status(500).json({ success: false, error: { message: "Destek talepleri alınamadı." } });
  }
});

// GET /api/v1/admin/support-tickets/:id - Get support ticket detail and conversation messages
adminRouter.get("/support-tickets/:id", requireAuth, requireRole("ADMIN"), async (req: Request, res: Response): Promise<void> => {
  try {
    const ticketId = parseInt(req.params.id as string, 10);
    if (isNaN(ticketId)) {
      res.status(400).json({ success: false, error: { message: "Geçersiz talep ID." } });
      return;
    }

    const [ticketRow] = await db
      .select({
        id: supportTickets.id,
        userId: supportTickets.userId,
        category: supportTickets.category,
        subject: supportTickets.subject,
        description: supportTickets.description,
        status: supportTickets.status,
        createdAt: supportTickets.createdAt,
        updatedAt: supportTickets.updatedAt,
        user: {
          id: users.id,
          username: users.username,
          email: users.email,
          isActive: users.isActive,
          isMinor: users.isMinor,
          ageVerificationStatus: users.ageVerificationStatus,
          displayName: profiles.displayName,
          avatarUrl: profiles.avatarUrl,
          birthDate: profiles.birthDate,
        },
      })
      .from(supportTickets)
      .innerJoin(users, eq(supportTickets.userId, users.id))
      .leftJoin(profiles, eq(users.id, profiles.userId))
      .where(eq(supportTickets.id, ticketId))
      .limit(1);

    if (!ticketRow) {
      res.status(404).json({ success: false, error: { message: "Destek talebi bulunamadı." } });
      return;
    }

    const messages = await db
      .select({
        id: supportTicketMessages.id,
        message: supportTicketMessages.message,
        isAdmin: supportTicketMessages.isAdmin,
        createdAt: supportTicketMessages.createdAt,
        sender: {
          id: users.id,
          username: users.username,
          displayName: profiles.displayName,
          avatarUrl: profiles.avatarUrl,
        },
      })
      .from(supportTicketMessages)
      .innerJoin(users, eq(supportTicketMessages.userId, users.id))
      .leftJoin(profiles, eq(users.id, profiles.userId))
      .where(eq(supportTicketMessages.ticketId, ticketId))
      .orderBy(supportTicketMessages.createdAt);

    res.json({
      success: true,
      data: {
        ticket: ticketRow,
        messages,
      },
    });
  } catch (error) {
    console.error("Admin support ticket detail error:", error);
    res.status(500).json({ success: false, error: { message: "Destek talebi detayı alınamadı." } });
  }
});

// POST /api/v1/admin/support-tickets/:id/reply - Reply to a support ticket (and optionally remove age restriction)
const adminTicketReplySchema = z.object({
  message: z.string().min(1, "Yanıt mesajı boş olamaz.").max(4000),
  status: z.enum(["OPEN", "ANSWERED", "CLOSED"]).default("ANSWERED"),
  removeAgeRestriction: z.boolean().optional(),
  birthDate: z.string().optional().nullable(),
});

adminRouter.post("/support-tickets/:id/reply", requireAuth, requireRole("ADMIN"), async (req: Request, res: Response): Promise<void> => {
  try {
    const ticketId = parseInt(req.params.id as string, 10);
    if (isNaN(ticketId)) {
      res.status(400).json({ success: false, error: { message: "Geçersiz talep ID." } });
      return;
    }

    const parsed = adminTicketReplySchema.safeParse(req.body || {});
    if (!parsed.success) {
      res.status(400).json({ success: false, error: { message: parsed.error.issues[0].message } });
      return;
    }

    const adminId = requireAuthContext(req);
    const { message, status: nextStatus, removeAgeRestriction, birthDate } = parsed.data;

    const [ticket] = await db.select().from(supportTickets).where(eq(supportTickets.id, ticketId)).limit(1);
    if (!ticket) {
      res.status(404).json({ success: false, error: { message: "Destek talebi bulunamadı." } });
      return;
    }

    let createdMsg: any = null;

    await db.transaction(async (tx: DbTransaction) => {
      const [msgRow] = await tx
        .insert(supportTicketMessages)
        .values({
          ticketId,
          userId: adminId,
          message: message.trim(),
          isAdmin: true,
        })
        .returning();
      createdMsg = msgRow;

      await tx
        .update(supportTickets)
        .set({
          status: nextStatus,
          updatedAt: new Date(),
        })
        .where(eq(supportTickets.id, ticketId));

      if (removeAgeRestriction) {
        const parsedBirthDate = birthDate && !isNaN(Date.parse(birthDate)) ? new Date(birthDate) : undefined;
        await tx
          .update(users)
          .set({
            isMinor: false,
            isActive: true,
            ageVerificationStatus: "VERIFIED_ADULT",
            ageVerifiedAt: new Date(),
            ageVerificationMethod: "ADMIN_SUPPORT_TICKET",
            updatedAt: new Date(),
          })
          .where(eq(users.id, ticket.userId));

        const profileUpdate: Record<string, any> = {
          isPrivate: false,
          allowSearchEngineIndexing: true,
          messagePreference: "ANYONE",
          defaultPostVisibility: "PUBLIC",
          isScreenshotProtected: false,
          dailyScreenTimeLimitMinutes: null,
          updatedAt: new Date(),
        };
        if (parsedBirthDate) {
          profileUpdate.birthDate = parsedBirthDate;
        }
        await tx.update(profiles).set(profileUpdate).where(eq(profiles.userId, ticket.userId));
        await tx.delete(parentalControls).where(eq(parentalControls.childUserId, ticket.userId));

        await tx
          .update(appeals)
          .set({
            status: "APPROVED",
            adminResponse: message.trim(),
            humanReviewNotes: `Destek talebi #${ticketId} üzerinden yaş kısıtlaması kaldırıldı.`,
            reviewedBy: adminId,
            reviewedAt: new Date(),
            updatedAt: new Date(),
          })
          .where(and(eq(appeals.userId, ticket.userId), eq(appeals.status, "PENDING")));
      }

      await tx.insert(notifications).values({
        recipientId: ticket.userId,
        actorId: adminId,
        type: "system",
        content: `Destek talebinize (#${ticket.id} - ${ticket.subject}) yeni bir yönetici yanıtı eklendi.`,
        isRead: false,
        createdAt: new Date(),
      });

      await tx.insert(adminAuditLogs).values({
        adminUserId: adminId,
        action: "support_ticket_replied",
        targetType: "support_ticket",
        targetId: ticketId.toString(),
        metadata: {
          userId: ticket.userId,
          status: nextStatus,
          removeAgeRestriction: Boolean(removeAgeRestriction),
        },
      });
    });

    setImmediate(async () => {
      try {
        const [u] = await db
          .select({ email: users.email, username: users.username, displayName: profiles.displayName })
          .from(users)
          .leftJoin(profiles, eq(users.id, profiles.userId))
          .where(eq(users.id, ticket.userId))
          .limit(1);
        if (!u?.email) return;
        await sendSupportTicketEmail({
          to: u.email,
          displayName: u.displayName || u.username,
          ticketId: ticket.id,
          subject: ticket.subject,
          category: ticket.category,
          mode: nextStatus === "CLOSED" ? "resolved" : "replied",
          messagePreview: message.trim(),
        });
      } catch (err) {
        console.warn("[Admin Support] Destek yanıt e-postası gönderilemedi:", err);
      }
    });

    res.json({
      success: true,
      data: {
        message: removeAgeRestriction
          ? "Yanıt gönderildi ve kullanıcının yaş kısıtlaması kaldırıldı."
          : "Destek talebine yanıt başarıyla gönderildi.",
        reply: createdMsg,
        status: nextStatus,
      },
    });
  } catch (error) {
    console.error("Admin support ticket reply error:", error);
    res.status(500).json({ success: false, error: { message: "Destek yanıtı gönderilemedi." } });
  }
});

// PATCH /api/v1/admin/support-tickets/:id/status - Update support ticket status
adminRouter.patch("/support-tickets/:id/status", requireAuth, requireRole("ADMIN"), async (req: Request, res: Response): Promise<void> => {
  try {
    const ticketId = parseInt(req.params.id as string, 10);
    if (isNaN(ticketId)) {
      res.status(400).json({ success: false, error: { message: "Geçersiz talep ID." } });
      return;
    }

    const { status } = req.body;
    if (!["OPEN", "ANSWERED", "CLOSED"].includes(status)) {
      res.status(400).json({ success: false, error: { message: "Geçersiz durum değeri." } });
      return;
    }

    const adminId = requireAuthContext(req);
    const [ticket] = await db
      .update(supportTickets)
      .set({ status, updatedAt: new Date() })
      .where(eq(supportTickets.id, ticketId))
      .returning();

    if (!ticket) {
      res.status(404).json({ success: false, error: { message: "Destek talebi bulunamadı." } });
      return;
    }

    await db.insert(adminAuditLogs).values({
      adminUserId: adminId,
      action: `support_ticket_status_${status.toLowerCase()}`,
      targetType: "support_ticket",
      targetId: ticketId.toString(),
      metadata: { userId: ticket.userId, status },
    });

    res.json({
      success: true,
      data: {
        ticket,
        message: `Destek talebi durumu ${status === "CLOSED" ? "Kapatıldı" : status === "ANSWERED" ? "Yanıtlandı" : "Açık"} olarak güncellendi.`,
      },
    });
  } catch (error) {
    console.error("Admin support ticket status error:", error);
    res.status(500).json({ success: false, error: { message: "Durum güncellenemedi." } });
  }
});



// --- SMTP SETTINGS ---

adminRouter.get("/smtp", requireAuth, requireRole("ADMIN"), async (req, res) => {
  try {
        const settings = await db.select().from(systemSettings);
    
    const config: Record<string, string> = {
      smtp_host: process.env.SMTP_HOST || "",
      smtp_port: process.env.SMTP_PORT || "587",
      smtp_secure: process.env.SMTP_SECURE || "false",
      smtp_user: process.env.SMTP_USER || "",
      smtp_from: process.env.SMTP_FROM || "",
    };

    let passConfigured = !!process.env.SMTP_PASS;

    for (const s of settings) {
      if (s.key === "smtp_pass") {
        passConfigured = true;
      } else if (s.key.startsWith("smtp_")) {
        config[s.key] = s.value;
      }
    }

    res.json({
      success: true,
      data: {
        host: config.smtp_host,
        port: parseInt(config.smtp_port),
        secure: config.smtp_secure === "true",
        user: config.smtp_user,
        from: config.smtp_from,
        passConfigured,
      }
    });
  } catch (error) {
    console.error("Get SMTP error:", error);
    res.status(500).json({ success: false, error: { message: "SMTP ayarları alınamadı." } });
  }
});

adminRouter.put("/smtp", requireAuth, requireRole("ADMIN"), async (req, res) => {
  try {
        const { host, port, secure, user, pass, from } = req.body;
    
    const updates = [
      { key: "smtp_host", value: host || "" },
      { key: "smtp_port", value: port ? String(port) : "587" },
      { key: "smtp_secure", value: secure ? "true" : "false" },
      { key: "smtp_user", value: user || "" },
      { key: "smtp_from", value: from || "" },
    ];
    
    if (pass) {
            updates.push({ key: "smtp_pass", value: encryptString(pass) });
    }

    await db.transaction(async (tx: DbTransaction) => {
      for (const update of updates) {
        await tx.insert(systemSettings)
          .values({ key: update.key, value: update.value, updatedBy: requireAuthContext(req) })
          .onConflictDoUpdate({
            target: systemSettings.key,
            set: { value: update.value, updatedBy: requireAuthContext(req), updatedAt: new Date() }
          });
      }

      await tx.insert(adminAuditLogs).values({
        adminUserId: requireAuthContext(req),
        action: "update_smtp_settings",
        targetId: '0',
        targetType: "system",
        metadata: { action: "Updated SMTP settings" }
      });
    });

    res.json({ success: true, message: "SMTP ayarları kaydedildi." });
  } catch (error) {
    console.error("Update SMTP error:", error);
    res.status(500).json({ success: false, error: { message: "SMTP ayarları kaydedilemedi." } });
  }
});

adminRouter.get("/smtp/templates", requireAuth, requireRole("ADMIN"), async (_req, res) => {
  res.json({ success: true, data: EMAIL_TEMPLATE_CATALOG });
});

adminRouter.get("/smtp/templates/:id/preview", requireAuth, requireRole("ADMIN"), async (req, res) => {
  try {
    const templateId = String(req.params.id || "welcome");
    const rendered = await renderEmailTemplatePreview(templateId);
    res.json({ success: true, data: rendered });
  } catch (error) {
    console.error("Email template preview error:", error);
    res.status(500).json({ success: false, error: { message: "E-posta şablonu önizlemesi oluşturulamadı." } });
  }
});

adminRouter.post("/smtp/test", requireAuth, requireRole("ADMIN"), async (req, res) => {
  try {
    const { email, templateId } = req.body;
    if (!email) {
      return res.status(400).json({ success: false, error: { message: "Test e-postası adresi gereklidir." } });
    }

    if (templateId && typeof templateId === "string" && templateId !== "smtp_test") {
      await sendPreviewTemplateTestEmail(email, templateId);
    } else {
      await sendSmtpTestEmail(email);
    }

    res.json({ success: true, message: "Test e-postası başarıyla gönderildi." });
  } catch (error) {
    console.error("Test email error:", error);
    res.status(500).json({ success: false, error: { message: "SMTP bağlantısı başarısız. Sunucu, port veya kimlik doğrulama bilgilerini kontrol edin." } });
  }
});

// --- OFFICIAL ACCOUNTS ---

adminRouter.get("/official-accounts", async (req, res) => {
  try {
    const data = await db
      .select({
        id: users.id,
        username: users.username,
        email: users.email,
        isVerified: users.isVerified,
        isOfficialAccount: users.isOfficialAccount,
        officialNotifyEnabled: users.officialNotifyEnabled,
        officialPriority: users.officialPriority,
        displayName: profiles.displayName,
        avatarUrl: profiles.avatarUrl,
      })
      .from(users)
      .leftJoin(profiles, eq(users.id, profiles.userId))
      .where(eq(users.isOfficialAccount, true))
      .orderBy(desc(users.createdAt));
      
    res.json({ success: true, data });
  } catch (error) {
    console.error("GET /official-accounts error:", error);
    res.status(500).json({ success: false, error: { message: "Resmi hesaplar alınamadı." } });
  }
});

adminRouter.put("/official-accounts/:id", async (req, res) => {
  try {
    const targetId = parseInt(req.params.id);
    if (isNaN(targetId)) {
      return res.status(400).json({ success: false, error: { message: "Geçersiz kullanıcı ID'si." } });
    }
    const { isOfficialAccount, officialNotifyEnabled, officialPriority } = req.body;
    
    await db.update(users)
      .set({ 
        isOfficialAccount: !!isOfficialAccount,
        officialNotifyEnabled: !!officialNotifyEnabled,
        officialPriority: officialPriority || 'normal',
        updatedAt: new Date()
      })
      .where(eq(users.id, targetId));
      
    res.json({ success: true, message: "Resmi hesap ayarları güncellendi." });
  } catch (error) {
    console.error("PUT /official-accounts/:id error:", error);
    res.status(500).json({ success: false, error: { message: "Ayarlar güncellenemedi." } });
  }
});

// --- AUTO FOLLOW ---

adminRouter.get("/auto-follow", async (req, res) => {
  try {
    const setting = await db.select().from(systemSettings).where(eq(systemSettings.key, 'auto_follow_users')).limit(1);
    
    let userIds: number[] = [];
    if (setting.length > 0 && setting[0].value) {
      try {
        const parsed = JSON.parse(setting[0].value);
        if (Array.isArray(parsed)) {
          userIds = parsed
            .map((u: any) => {
              if (typeof u === 'number') return u;
              if (typeof u === 'string') {
                const parsedInt = parseInt(u, 10);
                return isNaN(parsedInt) ? null : parsedInt;
              }
              if (u && typeof u === 'object' && 'id' in u) {
                const parsedInt = typeof u.id === 'number' ? u.id : parseInt(u.id, 10);
                return isNaN(parsedInt) ? null : parsedInt;
              }
              return null;
            })
            .filter((id): id is number => typeof id === 'number' && !isNaN(id) && id > 0);
        }
      } catch (e) {
        console.error("Failed to parse auto_follow_users setting:", e);
      }
    }
    
    let autoFollowUsers: any[] = [];
    if (userIds.length > 0) {
      autoFollowUsers = await db.select({
        id: users.id,
        username: users.username,
        email: users.email,
        isVerified: users.isVerified,
        displayName: profiles.displayName,
        avatarUrl: profiles.avatarUrl,
      })
      .from(users)
      .leftJoin(profiles, eq(users.id, profiles.userId))
      .where(inArray(users.id, userIds));
    }
    
    res.json({ success: true, data: autoFollowUsers });
  } catch (error) {
    console.error("GET /auto-follow error:", error);
    res.status(500).json({ success: false, error: { message: "Otomatik takip ayarları alınamadı." } });
  }
});

adminRouter.put("/auto-follow", async (req, res) => {
  try {
    const { userIds } = req.body; // array of numbers
    
    if (!Array.isArray(userIds)) {
      return res.status(400).json({ success: false, error: { message: "Geçersiz veri formatı. userIds dizi olmalıdır." } });
    }

    const cleanUserIds = userIds
      .map((u: any) => {
        if (typeof u === 'number') return u;
        if (typeof u === 'string') {
          const parsed = parseInt(u, 10);
          return isNaN(parsed) ? null : parsed;
        }
        if (u && typeof u === 'object' && 'id' in u) {
          const parsed = typeof u.id === 'number' ? u.id : parseInt(u.id, 10);
          return isNaN(parsed) ? null : parsed;
        }
        return null;
      })
      .filter((id): id is number => typeof id === 'number' && !isNaN(id) && id > 0);

    // Safely check if admin user exists in DB to prevent foreign key violation on updatedBy
    let adminUserId: number | null = null;
    try {
      const callerId = optionalAuthContext(req) || requireAuthContext(req);
      if (callerId) {
        const check = await db.select({ id: users.id }).from(users).where(eq(users.id, callerId)).limit(1);
        if (check.length > 0) {
          adminUserId = callerId;
        }
      }
    } catch {
      adminUserId = null;
    }
    
    await db.insert(systemSettings)
      .values({
        key: "auto_follow_users",
        value: JSON.stringify(cleanUserIds),
        updatedBy: adminUserId,
        updatedAt: new Date()
      })
      .onConflictDoUpdate({
        target: systemSettings.key,
        set: {
          value: JSON.stringify(cleanUserIds),
          updatedBy: adminUserId,
          updatedAt: new Date()
        }
      });
      
    res.json({ success: true, message: "Otomatik takip listesi güncellendi.", data: cleanUserIds });
  } catch (error) {
    console.error("PUT /auto-follow error:", error);
    res.status(500).json({ success: false, error: { message: "Otomatik takip listesi güncellenemedi." } });
  }
});

// --- AUDIT LOGS ---
adminRouter.get("/audit-logs", async (req: Request, res: Response): Promise<void> => {
  try {
    const { limit, offset } = getPagination(req);
    const action = req.query.action as string;

    let query = db
      .select({
        id: adminAuditLogs.id,
        adminUserId: adminAuditLogs.adminUserId,
        action: adminAuditLogs.action,
        targetType: adminAuditLogs.targetType,
        targetId: adminAuditLogs.targetId,
        metadata: adminAuditLogs.metadata,
        createdAt: adminAuditLogs.createdAt,
        adminUsername: users.username,
        adminDisplayName: profiles.displayName,
        adminAvatarUrl: profiles.avatarUrl,
      })
      .from(adminAuditLogs)
      .leftJoin(users, eq(adminAuditLogs.adminUserId, users.id))
      .leftJoin(profiles, eq(users.id, profiles.userId));

    if (action && action.trim().length > 0) {
      query = query.where(ilike(adminAuditLogs.action, `%${action.trim()}%`)) as any;
    }

    const list = await query
      .limit(limit)
      .offset(offset)
      .orderBy(desc(adminAuditLogs.createdAt));

    res.json({ success: true, data: list });
  } catch (error) {
    console.error("Admin audit logs error:", error);
    res.status(500).json({ success: false, error: { message: "Denetim kayıtları alınamadı." } });
  }
});



adminRouter.get("/moderation/queue", async (req, res) => {
  try {
    const pendingLogs = await db.select({
      id: moderationLogs.id,
      entityType: moderationLogs.entityType,
      entityId: moderationLogs.entityId,
      status: moderationLogs.status,
      riskLevel: moderationLogs.riskLevel,
      category: moderationLogs.category,
      createdAt: moderationLogs.createdAt,
      user: {
        id: users.id,
        username: users.username,
        displayName: profiles.displayName
      }
    })
    .from(moderationLogs)
    .innerJoin(users, eq(moderationLogs.userId, users.id))
    .leftJoin(profiles, eq(users.id, profiles.userId))
    .where(eq(moderationLogs.status, 'PENDING'))
    .orderBy(desc(moderationLogs.createdAt))
    .limit(50);
    
    // Fetch content
    const result = await Promise.all(pendingLogs.map(async (log: any) => {
      let content = "";
      if (log.entityType === 'POST') {
        const p = await db.select({ content: posts.content }).from(posts).where(eq(posts.id, log.entityId)).limit(1);
        if (p.length > 0) content = p[0].content || "";
      } else if (log.entityType === 'COMMENT') {
        const c = await db.select({ content: comments.content }).from(comments).where(eq(comments.id, log.entityId)).limit(1);
        if (c.length > 0) content = c[0].content || "";
      } else if (log.entityType === 'PROFILE') {
        const p = await db.select({ bio: profiles.bio }).from(profiles).where(eq(profiles.userId, log.entityId)).limit(1);
        if (p.length > 0) content = p[0].bio || "";
      } else if (log.entityType === 'PROJECT_COMMENT') {
        const pc = await db.select({ content: projectComments.content }).from(projectComments).where(eq(projectComments.id, log.entityId)).limit(1);
        if (pc.length > 0) content = pc[0].content || "";
      } else if (log.entityType === 'PROJECT') {
        const pj = await db.select({ description: projects.description }).from(projects).where(eq(projects.id, log.entityId)).limit(1);
        if (pj.length > 0) content = pj[0].description || "";
      }
      return { ...log, content };
    }));

    res.json({ success: true, data: result });
  } catch (error) {
    console.error("Admin moderation queue fetch error:", error);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "Sunucu hatası." }});
  }
});

adminRouter.post("/moderation/:id/action", async (req, res) => {
  try {
    const logId = parseInt(req.params.id);
    const { action } = req.body; // 'APPROVE' or 'REJECT'
    const adminId = requireAuthContext(req);

    if (action !== 'APPROVE' && action !== 'REJECT') {
      return res.status(400).json({ success: false, error: { code: "BAD_REQUEST", message: "Geçersiz aksiyon." }});
    }

    const logRecord = await db.select().from(moderationLogs).where(eq(moderationLogs.id, logId)).limit(1);
    if (logRecord.length === 0) {
      return res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Log bulunamadı." }});
    }

    const log = logRecord[0];

    await db.transaction(async (tx: DbTransaction) => {
      await tx.update(moderationLogs)
        .set({ status: 'RESOLVED', actionTaken: action === 'APPROVE' ? 'APPROVED' : 'REJECTED', adminId, updatedAt: new Date() })
        .where(eq(moderationLogs.id, logId));

      const newStatus = action === 'APPROVE' ? 'APPROVED' : 'REJECTED';
      
      if (log.entityType === 'POST') {
        await tx.update(posts).set({ moderationStatus: newStatus }).where(eq(posts.id, log.entityId));
      } else if (log.entityType === 'COMMENT') {
        await tx.update(comments).set({ moderationStatus: newStatus }).where(eq(comments.id, log.entityId));
      } else if (log.entityType === 'PROJECT_COMMENT') {
        await tx.update(projectComments).set({ moderationStatus: newStatus }).where(eq(projectComments.id, log.entityId));
      } else if (log.entityType === 'PROFILE' || log.entityType === 'PROJECT') {
        // Just resolve the log, entity is already either saved or blocked.
      }

      await tx.insert(adminAuditLogs).values({
        adminUserId: adminId,
        action: 'MODERATION_DECISION',
        targetType: 'MODERATION_LOG',
        targetId: logId.toString(),
        metadata: { action, entityType: log.entityType, entityId: log.entityId }
      });
    });

    res.json({ success: true });
  } catch (error) {
    console.error("Admin moderation action error:", error);
    res.status(500).json({ success: false, error: { code: "SERVER_ERROR", message: "Sunucu hatası." }});
  }
});

// ==========================================
// ADMIN ANNOUNCEMENTS SYSTEM (FAZ 58)
// ==========================================

const parseParamId = (param: string | string[]): number => parseInt(Array.isArray(param) ? param[0] : param, 10);

// GET /api/v1/admin/announcements - List announcements with view/click metrics
adminRouter.get("/announcements", async (req: Request, res: Response): Promise<void> => {
  try {
    const { status, q } = req.query;
    const { limit, offset, page } = getPagination(req);

    // Auto-update scheduled items to published if startsAt has passed
    const now = new Date();
    await db
      .update(announcements)
      .set({ status: 'published', updatedAt: now })
      .where(
        and(
          eq(announcements.status, 'scheduled'),
          sql`${announcements.startsAt} <= ${now}`
        )
      )
      .catch(() => {});

    let whereClause = undefined;
    const conditions = [];

    if (status && typeof status === 'string' && status !== 'ALL') {
      conditions.push(eq(announcements.status, status));
    }

    if (q && typeof q === 'string' && q.trim()) {
      const keyword = `%${q.trim()}%`;
      conditions.push(
        or(
          ilike(announcements.title, keyword),
          ilike(announcements.content, keyword)
        )
      );
    }

    if (conditions.length > 0) {
      whereClause = and(...conditions);
    }

    // Get total count
    const countRes = await db
      .select({ count: sql<number>`cast(count(*) as integer)` })
      .from(announcements)
      .where(whereClause);
    const total = countRes[0]?.count || 0;

    // Get items with metrics
    const items = await db
      .select({
        id: announcements.id,
        title: announcements.title,
        content: announcements.content,
        imageUrl: announcements.imageUrl,
        buttonText: announcements.buttonText,
        buttonUrl: announcements.buttonUrl,
        status: announcements.status,
        targetType: announcements.targetType,
        targetRole: announcements.targetRole,
        priority: announcements.priority,
        startsAt: announcements.startsAt,
        endsAt: announcements.endsAt,
        createdBy: announcements.createdBy,
        createdAt: announcements.createdAt,
        updatedAt: announcements.updatedAt,
        viewsCount: sql<number>`cast(count(distinct ${announcementViews.userId}) as integer)`,
        clicksCount: sql<number>`cast(count(distinct case when ${announcementViews.clickedCta} = true then ${announcementViews.userId} end) as integer)`,
      })
      .from(announcements)
      .leftJoin(announcementViews, eq(announcementViews.announcementId, announcements.id))
      .where(whereClause)
      .groupBy(announcements.id)
      .orderBy(desc(announcements.createdAt))
      .limit(limit)
      .offset(offset);

    const metaMap = items.length > 0 ? await readAnnouncementMetaMap() : {};
    const enrichedItems = items.map((it: (typeof items)[number]) => ({
      ...it,
      tourMeta: metaMap[String(it.id)] || null,
    }));

    res.json({
      success: true,
      data: {
        items: enrichedItems,
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Admin get announcements error:", error);
    res.status(500).json({ success: false, error: { message: "Duyurular listelenemedi." } });
  }
});

// GET /api/v1/admin/announcements/:id - Single announcement detail
adminRouter.get("/announcements/:id", async (req: Request, res: Response): Promise<void> => {
  try {
    const id = parseParamId(req.params.id);
    if (isNaN(id)) {
      res.status(400).json({ success: false, error: { message: "Geçersiz duyuru ID." } });
      return;
    }

    const item = await db
      .select({
        id: announcements.id,
        title: announcements.title,
        content: announcements.content,
        imageUrl: announcements.imageUrl,
        buttonText: announcements.buttonText,
        buttonUrl: announcements.buttonUrl,
        status: announcements.status,
        targetType: announcements.targetType,
        targetRole: announcements.targetRole,
        priority: announcements.priority,
        startsAt: announcements.startsAt,
        endsAt: announcements.endsAt,
        createdBy: announcements.createdBy,
        createdAt: announcements.createdAt,
        updatedAt: announcements.updatedAt,
        viewsCount: sql<number>`cast(count(distinct ${announcementViews.userId}) as integer)`,
        clicksCount: sql<number>`cast(count(distinct case when ${announcementViews.clickedCta} = true then ${announcementViews.userId} end) as integer)`,
      })
      .from(announcements)
      .leftJoin(announcementViews, eq(announcementViews.announcementId, announcements.id))
      .where(eq(announcements.id, id))
      .groupBy(announcements.id)
      .limit(1);

    if (!item || item.length === 0) {
      res.status(404).json({ success: false, error: { message: "Duyuru bulunamadı." } });
      return;
    }

    const metaMap = await readAnnouncementMetaMap();
    res.json({
      success: true,
      data: {
        ...item[0],
        tourMeta: metaMap[String(item[0].id)] || null,
      },
    });
  } catch (error) {
    console.error("Admin get announcement detail error:", error);
    res.status(500).json({ success: false, error: { message: "Duyuru detayı alınamadı." } });
  }
});

// POST /api/v1/admin/announcements - Create new announcement
adminRouter.post("/announcements", async (req: Request, res: Response): Promise<void> => {
  try {
    const adminId = requireAuthContext(req);
    const {
      title,
      content,
      imageUrl,
      buttonText,
      buttonUrl,
      status = 'draft',
      targetType = 'all',
      targetRole,
      priority = 0,
      startsAt,
      endsAt,
      tourMeta,
    } = req.body;

    if (!title || typeof title !== 'string' || !title.trim()) {
      res.status(400).json({ success: false, error: { message: "Duyuru başlığı zorunludur." } });
      return;
    }

    if (!content || typeof content !== 'string' || !content.trim()) {
      res.status(400).json({ success: false, error: { message: "Duyuru açıklaması zorunludur." } });
      return;
    }

    const trimmedTitle = title.trim().substring(0, 255);
    const trimmedContent = content.trim();
    const validStatus = ['draft', 'scheduled', 'published', 'archived'].includes(status) ? status : 'draft';
    const validTargetType = ['all', 'authenticated', 'specific_role'].includes(targetType) ? targetType : 'all';

    const trimmedButtonUrl = buttonUrl && typeof buttonUrl === 'string' ? buttonUrl.trim() : null;
    if (
      trimmedButtonUrl &&
      (trimmedButtonUrl.toLowerCase().startsWith('javascript:') ||
        trimmedButtonUrl.toLowerCase().startsWith('data:'))
    ) {
      res.status(400).json({ success: false, error: { message: "Geçersiz buton bağlantı adresi." } });
      return;
    }

    let parsedStartsAt: Date | null = startsAt ? new Date(startsAt) : null;
    const parsedEndsAt: Date | null = endsAt ? new Date(endsAt) : null;

    if (validStatus === 'published' && !parsedStartsAt) {
      parsedStartsAt = new Date();
    }

    const [created] = await db
      .insert(announcements)
      .values({
        title: trimmedTitle,
        content: trimmedContent,
        imageUrl: imageUrl && typeof imageUrl === 'string' ? imageUrl.trim() : null,
        buttonText: buttonText && typeof buttonText === 'string' ? buttonText.trim().substring(0, 100) : null,
        buttonUrl: trimmedButtonUrl,
        status: validStatus,
        targetType: validTargetType,
        targetRole: validTargetType === 'specific_role' && targetRole ? targetRole.trim() : null,
        priority: typeof priority === 'number' ? priority : 0,
        startsAt: parsedStartsAt,
        endsAt: parsedEndsAt,
        createdBy: adminId,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      .returning();

    let savedTourMeta = null;
    if (tourMeta && created?.id) {
      try {
        savedTourMeta = await saveAnnouncementTourMeta(created.id, tourMeta);
      } catch (metaErr: any) {
        await db.delete(announcements).where(eq(announcements.id, created.id));
        res.status(400).json({
          success: false,
          error: { message: metaErr?.message || "Geçersiz şablon turu verisi." },
        });
        return;
      }
    }

    // Log admin action
    await db.insert(adminAuditLogs).values({
      adminUserId: adminId,
      action: 'ANNOUNCEMENT_CREATE',
      targetType: 'ANNOUNCEMENT',
      targetId: created.id.toString(),
      metadata: {
        title: trimmedTitle,
        status: validStatus,
        targetType: validTargetType,
        hasTourMeta: Boolean(savedTourMeta),
      },
    }).catch(console.error);

    res.status(201).json({
      success: true,
      data: {
        ...created,
        tourMeta: savedTourMeta,
      },
    });
  } catch (error) {
    console.error("Admin create announcement error:", error);
    res.status(500).json({ success: false, error: { message: "Duyuru oluşturulamadı." } });
  }
});

// PUT /api/v1/admin/announcements/:id - Update announcement
adminRouter.put("/announcements/:id", async (req: Request, res: Response): Promise<void> => {
  try {
    const adminId = requireAuthContext(req);
    const id = parseParamId(req.params.id);
    if (isNaN(id)) {
      res.status(400).json({ success: false, error: { message: "Geçersiz duyuru ID." } });
      return;
    }

    const {
      title,
      content,
      imageUrl,
      buttonText,
      buttonUrl,
      status,
      targetType,
      targetRole,
      priority,
      startsAt,
      endsAt,
      tourMeta,
    } = req.body;

    const existing = await db.select().from(announcements).where(eq(announcements.id, id)).limit(1);
    if (!existing || existing.length === 0) {
      res.status(404).json({ success: false, error: { message: "Duyuru bulunamadı." } });
      return;
    }

    const updateData: any = {
      updatedAt: new Date(),
    };

    if (title !== undefined) {
      if (!title || typeof title !== 'string' || !title.trim()) {
        res.status(400).json({ success: false, error: { message: "Duyuru başlığı boş olamaz." } });
        return;
      }
      updateData.title = title.trim().substring(0, 255);
    }

    if (content !== undefined) {
      if (!content || typeof content !== 'string' || !content.trim()) {
        res.status(400).json({ success: false, error: { message: "Duyuru açıklaması boş olamaz." } });
        return;
      }
      updateData.content = content.trim();
    }

    if (imageUrl !== undefined) {
      updateData.imageUrl = imageUrl && typeof imageUrl === 'string' ? imageUrl.trim() : null;
    }

    if (buttonText !== undefined) {
      updateData.buttonText = buttonText && typeof buttonText === 'string' ? buttonText.trim().substring(0, 100) : null;
    }

    if (buttonUrl !== undefined) {
      const cleanedUrl = buttonUrl && typeof buttonUrl === 'string' ? buttonUrl.trim() : null;
      if (
        cleanedUrl &&
        (cleanedUrl.toLowerCase().startsWith('javascript:') ||
          cleanedUrl.toLowerCase().startsWith('data:'))
      ) {
        res.status(400).json({ success: false, error: { message: "Geçersiz buton bağlantı adresi." } });
        return;
      }
      updateData.buttonUrl = cleanedUrl;
    }

    if (status !== undefined) {
      if (['draft', 'scheduled', 'published', 'archived'].includes(status)) {
        updateData.status = status;
        if (status === 'published' && !startsAt && !existing[0].startsAt) {
          updateData.startsAt = new Date();
        }
      }
    }

    if (targetType !== undefined) {
      if (['all', 'authenticated', 'specific_role'].includes(targetType)) {
        updateData.targetType = targetType;
      }
    }

    if (targetRole !== undefined) {
      updateData.targetRole = targetRole ? targetRole.trim() : null;
    }

    if (priority !== undefined) {
      updateData.priority = typeof priority === 'number' ? priority : 0;
    }

    if (startsAt !== undefined) {
      updateData.startsAt = startsAt ? new Date(startsAt) : null;
    }

    if (endsAt !== undefined) {
      updateData.endsAt = endsAt ? new Date(endsAt) : null;
    }

    let savedTourMeta = null;
    if (tourMeta !== undefined) {
      if (tourMeta === null) {
        await deleteAnnouncementTourMeta(id);
      } else {
        try {
          savedTourMeta = await saveAnnouncementTourMeta(id, tourMeta);
        } catch (metaErr: any) {
          res.status(400).json({
            success: false,
            error: { message: metaErr?.message || "Geçersiz şablon turu verisi." },
          });
          return;
        }
      }
    }

    const [updated] = await db
      .update(announcements)
      .set(updateData)
      .where(eq(announcements.id, id))
      .returning();

    // Log admin action
    await db.insert(adminAuditLogs).values({
      adminUserId: adminId,
      action: 'ANNOUNCEMENT_UPDATE',
      targetType: 'ANNOUNCEMENT',
      targetId: id.toString(),
      metadata: {
        updatedFields: Object.keys(updateData),
      },
    }).catch(console.error);

    res.json({
      success: true,
      data: {
        ...updated,
        ...(tourMeta !== undefined ? { tourMeta: savedTourMeta } : {}),
      },
    });
  } catch (error) {
    console.error("Admin update announcement error:", error);
    res.status(500).json({ success: false, error: { message: "Duyuru güncellenemedi." } });
  }
});

// POST /api/v1/admin/announcements/:id/publish - Quick publish
adminRouter.post("/announcements/:id/publish", async (req: Request, res: Response): Promise<void> => {
  try {
    const adminId = requireAuthContext(req);
    const id = parseParamId(req.params.id);
    if (isNaN(id)) {
      res.status(400).json({ success: false, error: { message: "Geçersiz duyuru ID." } });
      return;
    }

    const now = new Date();
    const [updated] = await db
      .update(announcements)
      .set({
        status: 'published',
        startsAt: sql`COALESCE(${announcements.startsAt}, ${now})`,
        updatedAt: now,
      })
      .where(eq(announcements.id, id))
      .returning();

    if (!updated) {
      res.status(404).json({ success: false, error: { message: "Duyuru bulunamadı." } });
      return;
    }

    await db.insert(adminAuditLogs).values({
      adminUserId: adminId,
      action: 'ANNOUNCEMENT_PUBLISH',
      targetType: 'ANNOUNCEMENT',
      targetId: id.toString(),
      metadata: { title: updated.title },
    }).catch(console.error);

    res.json({ success: true, data: updated, message: "Duyuru yayına alındı." });
  } catch (error) {
    console.error("Admin publish announcement error:", error);
    res.status(500).json({ success: false, error: { message: "Duyuru yayınlanamadı." } });
  }
});

// POST /api/v1/admin/announcements/:id/archive - Quick archive
adminRouter.post("/announcements/:id/archive", async (req: Request, res: Response): Promise<void> => {
  try {
    const adminId = requireAuthContext(req);
    const id = parseParamId(req.params.id);
    if (isNaN(id)) {
      res.status(400).json({ success: false, error: { message: "Geçersiz duyuru ID." } });
      return;
    }

    const now = new Date();
    const [updated] = await db
      .update(announcements)
      .set({
        status: 'archived',
        updatedAt: now,
      })
      .where(eq(announcements.id, id))
      .returning();

    if (!updated) {
      res.status(404).json({ success: false, error: { message: "Duyuru bulunamadı." } });
      return;
    }

    await db.insert(adminAuditLogs).values({
      adminUserId: adminId,
      action: 'ANNOUNCEMENT_ARCHIVE',
      targetType: 'ANNOUNCEMENT',
      targetId: id.toString(),
      metadata: { title: updated.title },
    }).catch(console.error);

    res.json({ success: true, data: updated, message: "Duyuru arşivlendi." });
  } catch (error) {
    console.error("Admin archive announcement error:", error);
    res.status(500).json({ success: false, error: { message: "Duyuru arşivlenemedi." } });
  }
});

// POST /api/v1/admin/announcements/:id/republish-all - Reset view history so all users see it again
adminRouter.post("/announcements/:id/republish-all", async (req: Request, res: Response): Promise<void> => {
  try {
    const adminId = requireAuthContext(req);
    const id = parseParamId(req.params.id);
    if (isNaN(id)) {
      res.status(400).json({ success: false, error: { message: "Geçersiz duyuru ID." } });
      return;
    }

    const now = new Date();
    const [updated] = await db
      .update(announcements)
      .set({
        status: 'published',
        startsAt: now,
        updatedAt: now,
      })
      .where(eq(announcements.id, id))
      .returning();

    if (!updated) {
      res.status(404).json({ success: false, error: { message: "Duyuru bulunamadı." } });
      return;
    }

    await db.delete(announcementViews).where(eq(announcementViews.announcementId, id));

    await db.insert(adminAuditLogs).values({
      adminUserId: adminId,
      action: 'ANNOUNCEMENT_REPUBLISH_ALL',
      targetType: 'ANNOUNCEMENT',
      targetId: id.toString(),
      metadata: { title: updated.title },
    }).catch(console.error);

    res.json({ success: true, data: updated, message: "Duyuru tüm kullanıcılar için yeniden yayına alındı." });
  } catch (error) {
    console.error("Admin republish announcement error:", error);
    res.status(500).json({ success: false, error: { message: "Duyuru yeniden yayınlanamadı." } });
  }
});

// DELETE /api/v1/admin/announcements/:id - Delete announcement
adminRouter.delete("/announcements/:id", async (req: Request, res: Response): Promise<void> => {
  try {
    const adminId = requireAuthContext(req);
    const id = parseParamId(req.params.id);
    if (isNaN(id)) {
      res.status(400).json({ success: false, error: { message: "Geçersiz duyuru ID." } });
      return;
    }

    const [deleted] = await db
      .delete(announcements)
      .where(eq(announcements.id, id))
      .returning();

    if (!deleted) {
      res.status(404).json({ success: false, error: { message: "Duyuru bulunamadı." } });
      return;
    }

    await deleteAnnouncementTourMeta(id);

    await db.insert(adminAuditLogs).values({
      adminUserId: adminId,
      action: 'ANNOUNCEMENT_DELETE',
      targetType: 'ANNOUNCEMENT',
      targetId: id.toString(),
      metadata: { title: deleted.title },
    }).catch(console.error);

    res.json({ success: true, data: { message: "Duyuru başarıyla silindi." } });
  } catch (error) {
    console.error("Admin delete announcement error:", error);
    res.status(500).json({ success: false, error: { message: "Duyuru silinemedi." } });
  }
});

// ============================================================================
// SECURITY CENTER: POLICIES, IP BLOCKLIST, ACTIVE SESSIONS & SAFE AUDIT EXPORT
// ============================================================================

const securityPolicyUpdateSchema = z.object({
  registrationsEnabled: z.boolean().optional(),
  lockdownReadOnlyMode: z.boolean().optional(),
  requireEmailVerificationForPosting: z.boolean().optional(),
  strictRateLimitMode: z.boolean().optional(),
  maxActiveSessionsPerUser: z.number().int().min(1).max(50).optional(),
  maintenanceMessage: z.string().trim().min(5).max(300).optional(),
});

const ipBanSchema = z.object({
  ip: z.string().trim().min(3).max(64),
  reason: z.string().trim().min(3, "Engelleme sebebi en az 3 karakter olmalıdır.").max(200),
  durationHours: z.number().int().min(1).max(8760).nullable().optional(),
});

const ipUnbanSchema = z.object({
  ip: z.string().trim().min(3).max(64),
});

function sanitizeCsvCell(value: unknown): string {
  const str = value === null || value === undefined ? "" : String(value);
  // Neutralize spreadsheet formula injection characters (=, +, -, @, tab, CR)
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

// GET /api/v1/admin/security/overview
adminRouter.get("/security/overview", async (req: Request, res: Response): Promise<void> => {
  try {
    const now = new Date();
    const [
      policy,
      ipBlocklist,
      adminsRows,
      totalUsersRes,
      twoFactorUsersRes,
      emailVerifiedUsersRes,
      activeSessionsRes,
      smtpRow,
      recentSecurityEvents,
    ] = await Promise.all([
      getSecurityPolicy(),
      getIpBlocklist(),
      db
        .select({
          id: users.id,
          username: users.username,
          twoFactorEnabled: users.twoFactorEnabled,
          emailVerified: users.emailVerified,
        })
        .from(users)
        .where(eq(users.role, "ADMIN")),
      db.select({ count: sql<number>`cast(count(*) as integer)` }).from(users),
      db.select({ count: sql<number>`cast(count(*) as integer)` }).from(users).where(eq(users.twoFactorEnabled, true)),
      db.select({ count: sql<number>`cast(count(*) as integer)` }).from(users).where(eq(users.emailVerified, true)),
      db
        .select({ count: sql<number>`cast(count(*) as integer)` })
        .from(refreshTokens)
        .where(and(isNull(refreshTokens.revokedAt), gt(refreshTokens.expiresAt, now))),
      db.select().from(systemSettings).where(eq(systemSettings.key, "smtp_host")).limit(1),
      db
        .select({
          id: securityAuditLogs.id,
          userId: securityAuditLogs.userId,
          username: users.username,
          action: securityAuditLogs.action,
          ipAddress: securityAuditLogs.ipAddress,
          createdAt: securityAuditLogs.createdAt,
        })
        .from(securityAuditLogs)
        .leftJoin(users, eq(securityAuditLogs.userId, users.id))
        .orderBy(desc(securityAuditLogs.createdAt))
        .limit(15),
    ]);

    const totalUsers = totalUsersRes[0]?.count || 0;
    const twoFactorUsers = twoFactorUsersRes[0]?.count || 0;
    const emailVerifiedUsers = emailVerifiedUsersRes[0]?.count || 0;
    const adminsTotal = adminsRows.length;
    const adminsWith2FA = adminsRows.filter((a: { twoFactorEnabled: boolean }) => a.twoFactorEnabled).length;
    const smtpConfigured = smtpRow.length > 0 && Boolean(smtpRow[0].value?.trim());

    const postureChecks = [
      {
        id: "admin_2fa",
        title: "Yönetici 2FA Koruması",
        status: adminsTotal > 0 && adminsWith2FA === adminsTotal ? "pass" : adminsWith2FA > 0 ? "warn" : "fail",
        detail: `${adminsWith2FA}/${adminsTotal} yönetici hesabında 2FA etkin.`,
      },
      {
        id: "smtp_alerts",
        title: "Güvenlik Bildirim & E-posta (SMTP)",
        status: smtpConfigured ? "pass" : "warn",
        detail: smtpConfigured ? "SMTP sunucusu yapılandırılmış ve hazır." : "SMTP yapılandırılmadı; e-posta OTP/uyarıları devre dışı olabilir.",
      },
      {
        id: "posting_email_gate",
        title: "Paylaşım İçin E-posta Doğrulama Kapısı",
        status: policy.requireEmailVerificationForPosting ? "pass" : "warn",
        detail: policy.requireEmailVerificationForPosting
          ? "Yalnızca doğrulanmış e-postaya sahip hesaplar içerik üretebilir."
          : "Doğrulanmamış hesaplar paylaşım yapabilir (spam riski).",
      },
      {
        id: "headers_crypto",
        title: "Argon2id + Helmet + Rate Limiter",
        status: "pass",
        detail: "Şifreler Argon2id ile özetlenir; HTTP güvenlik başlıkları ve hız sınırları aktif.",
      },
      {
        id: "lockdown_state",
        title: "Platform Yazma Erişimi",
        status: policy.lockdownReadOnlyMode ? "warn" : "pass",
        detail: policy.lockdownReadOnlyMode
          ? "Salt-okunur acil kilit modu şu anda AKTİF."
          : "Platform normal operasyon modunda.",
      },
    ];

    let securityScore = 50;
    if (adminsTotal > 0 && adminsWith2FA === adminsTotal) securityScore += 15;
    else if (adminsWith2FA > 0) securityScore += 8;
    if (smtpConfigured) securityScore += 10;
    if (policy.requireEmailVerificationForPosting) securityScore += 10;
    if (policy.strictRateLimitMode) securityScore += 5;
    if (totalUsers > 0 && twoFactorUsers / totalUsers >= 0.2) securityScore += 5;
    if (totalUsers > 0 && emailVerifiedUsers / totalUsers >= 0.5) securityScore += 5;
    securityScore = Math.min(100, Math.max(0, securityScore));

    const mem = process.memoryUsage();
    const telemetry = getSecurityTelemetry();

    res.json({
      success: true,
      data: {
        securityScore,
        policy,
        ipBlocklist,
        currentAdminIp: getClientIp(req),
        telemetry,
        postureChecks,
        metrics: {
          totalUsers,
          twoFactorUsers,
          emailVerifiedUsers,
          adminsTotal,
          adminsWith2FA,
          activeSessionsCount: activeSessionsRes[0]?.count || 0,
        },
        serverHealth: {
          uptimeSeconds: Math.floor(process.uptime()),
          memoryRssMb: Math.round(mem.rss / 1024 / 1024),
          heapUsedMb: Math.round(mem.heapUsed / 1024 / 1024),
          nodeVersion: process.version,
          environment: process.env.NODE_ENV || "development",
        },
        recentSecurityEvents,
      },
    });
  } catch (error) {
    console.error("Admin security overview error:", error);
    res.status(500).json({ success: false, error: { message: "Güvenlik merkezi verileri alınamadı." } });
  }
});

// PUT /api/v1/admin/security/policy
adminRouter.put("/security/policy", async (req: Request, res: Response): Promise<void> => {
  try {
    const adminId = requireAuthContext(req);
    const parsed = securityPolicyUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        error: { message: parsed.error.issues[0]?.message || "Geçersiz güvenlik politikası verisi." },
      });
      return;
    }

    const current = await getSecurityPolicy();
    const merged = {
      ...current,
      ...parsed.data,
    };

    const updated = await saveSecurityPolicy(merged, adminId);

    await db.insert(adminAuditLogs).values({
      adminUserId: adminId,
      action: "SECURITY_POLICY_UPDATED",
      targetType: "SYSTEM_POLICY",
      targetId: "security_policy",
      metadata: {
        changes: parsed.data,
        resultingPolicy: updated,
      },
    }).catch(console.error);

    res.json({
      success: true,
      data: updated,
      message: "Platform güvenlik politikası güncellendi ve anında devreye alındı.",
    });
  } catch (error) {
    console.error("Admin update security policy error:", error);
    res.status(500).json({ success: false, error: { message: "Güvenlik politikası güncellenemedi." } });
  }
});

// POST /api/v1/admin/security/ip-ban
adminRouter.post("/security/ip-ban", async (req: Request, res: Response): Promise<void> => {
  try {
    const adminId = requireAuthContext(req);
    const parsed = ipBanSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        error: { message: parsed.error.issues[0]?.message || "Geçersiz IP engelleme bilgisi." },
      });
      return;
    }

    const normalizedIp = normalizeClientIp(parsed.data.ip);
    if (net.isIP(normalizedIp) === 0) {
      res.status(400).json({
        success: false,
        error: { message: "Geçerli bir IPv4 veya IPv6 adresi giriniz (ör. 203.0.113.42)." },
      });
      return;
    }

    const adminIp = getClientIp(req);
    if (isLoopbackIp(normalizedIp) || normalizedIp === adminIp) {
      res.status(400).json({
        success: false,
        error: { message: "Kendi IP adresinizi veya yerel sunucu adresini engelleyemezsiniz." },
      });
      return;
    }

    const existing = await getIpBlocklist();
    if (existing.some((entry) => normalizeClientIp(entry.ip) === normalizedIp)) {
      res.status(409).json({
        success: false,
        error: { message: "Bu IP adresi zaten engelleme listesinde bulunuyor." },
      });
      return;
    }

    if (existing.length >= 250) {
      res.status(400).json({
        success: false,
        error: { message: "IP engelleme listesi üst sınırına (250) ulaşıldı." },
      });
      return;
    }

    const expiresAt =
      parsed.data.durationHours && parsed.data.durationHours > 0
        ? new Date(Date.now() + parsed.data.durationHours * 60 * 60 * 1000).toISOString()
        : null;

    const newEntry = {
      ip: normalizedIp,
      reason: parsed.data.reason,
      blockedBy: adminId,
      blockedByUsername: req.user?.username || `admin_${adminId}`,
      createdAt: new Date().toISOString(),
      expiresAt,
    };

    const updated = await saveIpBlocklist([newEntry, ...existing], adminId);

    await db.insert(adminAuditLogs).values({
      adminUserId: adminId,
      action: "SECURITY_IP_BANNED",
      targetType: "IP_ADDRESS",
      targetId: normalizedIp,
      metadata: {
        reason: parsed.data.reason,
        durationHours: parsed.data.durationHours || null,
        expiresAt,
      },
    }).catch(console.error);

    res.status(201).json({
      success: true,
      data: updated,
      message: `${normalizedIp} adresi güvenlik duvarına eklendi.`,
    });
  } catch (error) {
    console.error("Admin IP ban error:", error);
    res.status(500).json({ success: false, error: { message: "IP engelleme işlemi başarısız oldu." } });
  }
});

// DELETE /api/v1/admin/security/ip-ban
adminRouter.delete("/security/ip-ban", async (req: Request, res: Response): Promise<void> => {
  try {
    const adminId = requireAuthContext(req);
    const rawIp = typeof req.body?.ip === "string" ? req.body.ip : (req.query.ip as string);
    const parsed = ipUnbanSchema.safeParse({ ip: rawIp || "" });
    if (!parsed.success) {
      res.status(400).json({ success: false, error: { message: "Kaldırılacak IP adresi gereklidir." } });
      return;
    }

    const normalizedIp = normalizeClientIp(parsed.data.ip);
    const existing = await getIpBlocklist();
    const filtered = existing.filter((entry) => normalizeClientIp(entry.ip) !== normalizedIp);

    if (filtered.length === existing.length) {
      res.status(404).json({ success: false, error: { message: "IP adresi engelleme listesinde bulunamadı." } });
      return;
    }

    const updated = await saveIpBlocklist(filtered, adminId);

    await db.insert(adminAuditLogs).values({
      adminUserId: adminId,
      action: "SECURITY_IP_UNBANNED",
      targetType: "IP_ADDRESS",
      targetId: normalizedIp,
      metadata: { removedIp: normalizedIp },
    }).catch(console.error);

    res.json({
      success: true,
      data: updated,
      message: `${normalizedIp} adresinin engeli kaldırıldı.`,
    });
  } catch (error) {
    console.error("Admin IP unban error:", error);
    res.status(500).json({ success: false, error: { message: "IP engeli kaldırılamadı." } });
  }
});

// GET /api/v1/admin/security/sessions
adminRouter.get("/security/sessions", async (req: Request, res: Response): Promise<void> => {
  try {
    const now = new Date();
    const q = typeof req.query.q === "string" ? req.query.q.trim() : "";

    const conditions = [
      isNull(refreshTokens.revokedAt),
      gt(refreshTokens.expiresAt, now),
    ];

    if (q.length > 0) {
      const term = `%${q}%`;
      conditions.push(
        or(
          ilike(users.username, term),
          ilike(users.email, term),
          ilike(refreshTokens.ipAddress, term)
        )!
      );
    }

    const rows = await db
      .select({
        id: refreshTokens.id,
        userId: refreshTokens.userId,
        username: users.username,
        email: users.email,
        role: users.role,
        displayName: profiles.displayName,
        avatarUrl: profiles.avatarUrl,
        ipAddress: refreshTokens.ipAddress,
        browser: refreshTokens.browser,
        os: refreshTokens.os,
        deviceInfo: refreshTokens.deviceInfo,
        lastActiveAt: refreshTokens.lastActiveAt,
        createdAt: refreshTokens.createdAt,
        expiresAt: refreshTokens.expiresAt,
      })
      .from(refreshTokens)
      .innerJoin(users, eq(refreshTokens.userId, users.id))
      .leftJoin(profiles, eq(users.id, profiles.userId))
      .where(and(...conditions))
      .orderBy(desc(refreshTokens.lastActiveAt))
      .limit(60);

    res.json({ success: true, data: rows });
  } catch (error) {
    console.error("Admin active sessions error:", error);
    res.status(500).json({ success: false, error: { message: "Aktif oturumlar listelenemedi." } });
  }
});

// DELETE /api/v1/admin/security/sessions/:tokenId
adminRouter.delete("/security/sessions/:tokenId", async (req: Request, res: Response): Promise<void> => {
  try {
    const adminId = requireAuthContext(req);
    const tokenId = parseParamId(req.params.tokenId);
    if (isNaN(tokenId)) {
      res.status(400).json({ success: false, error: { message: "Geçersiz oturum ID." } });
      return;
    }

    const [revoked] = await db
      .update(refreshTokens)
      .set({ revokedAt: new Date() })
      .where(and(eq(refreshTokens.id, tokenId), isNull(refreshTokens.revokedAt)))
      .returning();

    if (!revoked) {
      res.status(404).json({ success: false, error: { message: "Aktif oturum bulunamadı." } });
      return;
    }

    await db.insert(adminAuditLogs).values({
      adminUserId: adminId,
      action: "SECURITY_SESSION_REVOKED",
      targetType: "REFRESH_TOKEN",
      targetId: tokenId.toString(),
      metadata: {
        targetUserId: revoked.userId,
        ipAddress: revoked.ipAddress,
        browser: revoked.browser,
      },
    }).catch(console.error);

    res.json({ success: true, message: "Oturum başarıyla sonlandırıldı." });
  } catch (error) {
    console.error("Admin revoke session error:", error);
    res.status(500).json({ success: false, error: { message: "Oturum sonlandırılamadı." } });
  }
});

// POST /api/v1/admin/security/sessions/revoke-user/:userId
adminRouter.post("/security/sessions/revoke-user/:userId", async (req: Request, res: Response): Promise<void> => {
  try {
    const adminId = requireAuthContext(req);
    const targetUserId = parseParamId(req.params.userId);
    if (isNaN(targetUserId)) {
      res.status(400).json({ success: false, error: { message: "Geçersiz kullanıcı ID." } });
      return;
    }

    const revokedRows = await db
      .update(refreshTokens)
      .set({ revokedAt: new Date() })
      .where(and(eq(refreshTokens.userId, targetUserId), isNull(refreshTokens.revokedAt)))
      .returning({ id: refreshTokens.id });

    await db.insert(adminAuditLogs).values({
      adminUserId: adminId,
      action: "SECURITY_USER_SESSIONS_REVOKED",
      targetType: "USER",
      targetId: targetUserId.toString(),
      metadata: { revokedCount: revokedRows.length },
    }).catch(console.error);

    res.json({
      success: true,
      data: { revokedCount: revokedRows.length },
      message: `Kullanıcının ${revokedRows.length} aktif oturumu sonlandırıldı.`,
    });
  } catch (error) {
    console.error("Admin revoke user sessions error:", error);
    res.status(500).json({ success: false, error: { message: "Kullanıcı oturumları sonlandırılamadı." } });
  }
});

// POST /api/v1/admin/security/sessions/revoke-all-non-admin
adminRouter.post("/security/sessions/revoke-all-non-admin", async (req: Request, res: Response): Promise<void> => {
  try {
    const adminId = requireAuthContext(req);
    const nonAdminUsers = await db
      .select({ id: users.id })
      .from(users)
      .where(ne(users.role, "ADMIN"));

    const nonAdminIds = nonAdminUsers.map((u: { id: number }) => u.id);
    let revokedCount = 0;

    if (nonAdminIds.length > 0) {
      const revokedRows = await db
        .update(refreshTokens)
        .set({ revokedAt: new Date() })
        .where(and(inArray(refreshTokens.userId, nonAdminIds), isNull(refreshTokens.revokedAt)))
        .returning({ id: refreshTokens.id });
      revokedCount = revokedRows.length;
    }

    await db.insert(adminAuditLogs).values({
      adminUserId: adminId,
      action: "SECURITY_EMERGENCY_SESSION_PURGE",
      targetType: "SYSTEM",
      targetId: "all_non_admin_sessions",
      metadata: { revokedCount },
    }).catch(console.error);

    res.json({
      success: true,
      data: { revokedCount },
      message: `Yönetici olmayan toplam ${revokedCount} aktif oturum acil olarak sonlandırıldı.`,
    });
  } catch (error) {
    console.error("Admin emergency session purge error:", error);
    res.status(500).json({ success: false, error: { message: "Toplu oturum sonlandırma başarısız oldu." } });
  }
});

// GET /api/v1/admin/audit-logs/export?format=csv|json&action=...
adminRouter.get("/audit-logs/export", async (req: Request, res: Response): Promise<void> => {
  try {
    const adminId = requireAuthContext(req);
    const format = req.query.format === "json" ? "json" : "csv";
    const action = typeof req.query.action === "string" ? req.query.action.trim() : "";

    let query = db
      .select({
        id: adminAuditLogs.id,
        adminUserId: adminAuditLogs.adminUserId,
        adminUsername: users.username,
        action: adminAuditLogs.action,
        targetType: adminAuditLogs.targetType,
        targetId: adminAuditLogs.targetId,
        metadata: adminAuditLogs.metadata,
        createdAt: adminAuditLogs.createdAt,
      })
      .from(adminAuditLogs)
      .leftJoin(users, eq(adminAuditLogs.adminUserId, users.id));

    if (action.length > 0) {
      query = query.where(ilike(adminAuditLogs.action, `%${action}%`)) as any;
    }

    const rows = await query.orderBy(desc(adminAuditLogs.createdAt)).limit(500);

    await db.insert(adminAuditLogs).values({
      adminUserId: adminId,
      action: "AUDIT_LOGS_EXPORTED",
      targetType: "AUDIT_LOG",
      targetId: format,
      metadata: { format, actionFilter: action || null, exportedRows: rows.length },
    }).catch(console.error);

    const dateStamp = new Date().toISOString().slice(0, 10);
    res.setHeader("X-Content-Type-Options", "nosniff");

    if (format === "json") {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename="audit-logs-${dateStamp}.json"`);
      res.send(JSON.stringify({ exportedAt: new Date().toISOString(), count: rows.length, logs: rows }, null, 2));
      return;
    }

    const header = ["ID", "Yonetici_ID", "Yonetici", "Eylem", "Hedef_Tip", "Hedef_ID", "Tarih", "Metadata"].join(",");
    const lines = rows.map((row: any) =>
      [
        sanitizeCsvCell(row.id),
        sanitizeCsvCell(row.adminUserId),
        sanitizeCsvCell(row.adminUsername || ""),
        sanitizeCsvCell(row.action),
        sanitizeCsvCell(row.targetType),
        sanitizeCsvCell(row.targetId),
        sanitizeCsvCell(row.createdAt ? new Date(row.createdAt).toISOString() : ""),
        sanitizeCsvCell(JSON.stringify(row.metadata || {})),
      ].join(",")
    );

    const csvBody = "\uFEFF" + [header, ...lines].join("\r\n");
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="audit-logs-${dateStamp}.csv"`);
    res.send(csvBody);
  } catch (error) {
    console.error("Admin export audit logs error:", error);
    res.status(500).json({ success: false, error: { message: "Denetim kayıtları dışa aktarılamadı." } });
  }
});

// ============================================================================
// FEATURE SPOTLIGHT ANNOUNCEMENTS & INTERACTIVE TOURS (ADMIN)
// ============================================================================

// GET /api/v1/admin/feature-announcements - List all spotlight announcements with ordered steps & seen counts
adminRouter.get("/feature-announcements", async (_req: Request, res: Response): Promise<void> => {
  try {
    const items = await db
      .select()
      .from(featureAnnouncements)
      .orderBy(desc(featureAnnouncements.createdAt), desc(featureAnnouncements.id));

    if (items.length === 0) {
      res.json({ success: true, data: [] });
      return;
    }

    const ids = items.map((item: { id: number }) => item.id);

    const [stepRows, seenCountRows] = await Promise.all([
      db
        .select()
        .from(featureAnnouncementSteps)
        .where(inArray(featureAnnouncementSteps.announcementId, ids))
        .orderBy(asc(featureAnnouncementSteps.stepOrder), asc(featureAnnouncementSteps.id)),
      db
        .select({
          announcementId: userSeenAnnouncements.announcementId,
          seenCount: sql<number>`cast(count(*) as integer)`,
        })
        .from(userSeenAnnouncements)
        .where(inArray(userSeenAnnouncements.announcementId, ids))
        .groupBy(userSeenAnnouncements.announcementId),
    ]);

    const stepsMap = new Map<number, typeof stepRows>();
    for (const step of stepRows) {
      const arr = stepsMap.get(step.announcementId) || [];
      arr.push(step);
      stepsMap.set(step.announcementId, arr);
    }

    const seenMap = new Map<number, number>();
    for (const row of seenCountRows) {
      seenMap.set(row.announcementId, row.seenCount || 0);
    }

    const enriched = items.map((item: (typeof items)[number]) => ({
      ...item,
      steps: stepsMap.get(item.id) || [],
      seenCount: seenMap.get(item.id) || 0,
    }));

    res.json({ success: true, data: enriched });
  } catch (error) {
    console.error("Admin list feature announcements error:", error);
    res.status(500).json({ success: false, error: { message: "Özellik duyuruları yüklenemedi." } });
  }
});

// POST /api/v1/admin/feature-announcements - Create a new feature announcement + steps
adminRouter.post("/feature-announcements", async (req: Request, res: Response): Promise<void> => {
  try {
    const adminId = requireAuthContext(req);
    const parsed = featureAnnouncementCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        error: { message: parsed.error.issues[0]?.message || "Geçersiz özellik duyurusu verisi." },
      });
      return;
    }

    const { title, versionTag, isActive, steps } = parsed.data;

    const createdResult = await db.transaction(async (tx: DbTransaction) => {
      const [created] = await tx
        .insert(featureAnnouncements)
        .values({
          title,
          versionTag,
          isActive: Boolean(isActive),
          createdAt: new Date(),
        })
        .returning();

      const insertedSteps = await tx
        .insert(featureAnnouncementSteps)
        .values(
          steps.map((step, index) => ({
            announcementId: created.id,
            stepOrder: index + 1,
            stepTitle: step.stepTitle,
            description: step.description,
            targetSelector: step.targetSelector,
            animationType: step.animationType,
            mediaUrl: step.mediaUrl && step.mediaUrl.trim() ? step.mediaUrl.trim() : null,
          }))
        )
        .returning();

      await tx.insert(adminAuditLogs).values({
        adminUserId: adminId,
        action: "FEATURE_ANNOUNCEMENT_CREATE",
        targetType: "FEATURE_ANNOUNCEMENT",
        targetId: String(created.id),
        metadata: { title, versionTag, isActive, stepsCount: insertedSteps.length },
      });

      return {
        ...created,
        steps: insertedSteps,
        seenCount: 0,
      };
    });

    res.status(201).json({ success: true, data: createdResult });
  } catch (error) {
    console.error("Admin create feature announcement error:", error);
    res.status(500).json({ success: false, error: { message: "Özellik duyurusu oluşturulamadı." } });
  }
});

// PUT /api/v1/admin/feature-announcements/:id - Update announcement and steps
adminRouter.put("/feature-announcements/:id", async (req: Request, res: Response): Promise<void> => {
  try {
    const adminId = requireAuthContext(req);
    const id = parseParamId(req.params.id);
    if (isNaN(id) || id <= 0) {
      res.status(400).json({ success: false, error: { message: "Geçersiz duyuru kimliği." } });
      return;
    }

    const parsed = featureAnnouncementUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        error: { message: parsed.error.issues[0]?.message || "Geçersiz güncelleme verisi." },
      });
      return;
    }

    const existing = await db
      .select()
      .from(featureAnnouncements)
      .where(eq(featureAnnouncements.id, id))
      .limit(1);

    if (existing.length === 0) {
      res.status(404).json({ success: false, error: { message: "Özellik duyurusu bulunamadı." } });
      return;
    }

    const { title, versionTag, isActive, steps } = parsed.data;

    const updatedResult = await db.transaction(async (tx: DbTransaction) => {
      const patch: Partial<typeof featureAnnouncements.$inferInsert> = {};
      if (title !== undefined) patch.title = title;
      if (versionTag !== undefined) patch.versionTag = versionTag;
      if (isActive !== undefined) patch.isActive = isActive;

      const [updated] =
        Object.keys(patch).length > 0
          ? await tx
              .update(featureAnnouncements)
              .set(patch)
              .where(eq(featureAnnouncements.id, id))
              .returning()
          : existing;

      let resultSteps;
      if (steps !== undefined) {
        await tx
          .delete(featureAnnouncementSteps)
          .where(eq(featureAnnouncementSteps.announcementId, id));

        resultSteps = await tx
          .insert(featureAnnouncementSteps)
          .values(
            steps.map((step, index) => ({
              announcementId: id,
              stepOrder: index + 1,
              stepTitle: step.stepTitle,
              description: step.description,
              targetSelector: step.targetSelector,
              animationType: step.animationType,
              mediaUrl: step.mediaUrl && step.mediaUrl.trim() ? step.mediaUrl.trim() : null,
            }))
          )
          .returning();
      } else {
        resultSteps = await tx
          .select()
          .from(featureAnnouncementSteps)
          .where(eq(featureAnnouncementSteps.announcementId, id))
          .orderBy(asc(featureAnnouncementSteps.stepOrder), asc(featureAnnouncementSteps.id));
      }

      await tx.insert(adminAuditLogs).values({
        adminUserId: adminId,
        action: "FEATURE_ANNOUNCEMENT_UPDATE",
        targetType: "FEATURE_ANNOUNCEMENT",
        targetId: String(id),
        metadata: { title: updated.title, isActive: updated.isActive, stepsCount: resultSteps.length },
      });

      return { ...updated, steps: resultSteps };
    });

    res.json({ success: true, data: updatedResult });
  } catch (error) {
    console.error("Admin update feature announcement error:", error);
    res.status(500).json({ success: false, error: { message: "Özellik duyurusu güncellenemedi." } });
  }
});

// PATCH /api/v1/admin/feature-announcements/:id/toggle - Toggle active/passive state
adminRouter.patch("/feature-announcements/:id/toggle", async (req: Request, res: Response): Promise<void> => {
  try {
    const adminId = requireAuthContext(req);
    const id = parseParamId(req.params.id);
    if (isNaN(id) || id <= 0) {
      res.status(400).json({ success: false, error: { message: "Geçersiz duyuru kimliği." } });
      return;
    }

    const existing = await db
      .select()
      .from(featureAnnouncements)
      .where(eq(featureAnnouncements.id, id))
      .limit(1);

    if (existing.length === 0) {
      res.status(404).json({ success: false, error: { message: "Özellik duyurusu bulunamadı." } });
      return;
    }

    const nextActive =
      typeof req.body?.isActive === "boolean" ? req.body.isActive : !existing[0].isActive;

    const [updated] = await db
      .update(featureAnnouncements)
      .set({ isActive: nextActive })
      .where(eq(featureAnnouncements.id, id))
      .returning();

    await db.insert(adminAuditLogs).values({
      adminUserId: adminId,
      action: nextActive ? "FEATURE_ANNOUNCEMENT_ACTIVATED" : "FEATURE_ANNOUNCEMENT_PAUSED",
      targetType: "FEATURE_ANNOUNCEMENT",
      targetId: String(id),
      metadata: { title: updated.title, isActive: nextActive },
    }).catch(console.error);

    res.json({ success: true, data: updated });
  } catch (error) {
    console.error("Admin toggle feature announcement error:", error);
    res.status(500).json({ success: false, error: { message: "Durum değiştirilemedi." } });
  }
});

// POST /api/v1/admin/feature-announcements/:id/reset-seen - Allow all users to see the tour again
adminRouter.post("/feature-announcements/:id/reset-seen", async (req: Request, res: Response): Promise<void> => {
  try {
    const adminId = requireAuthContext(req);
    const id = parseParamId(req.params.id);
    if (isNaN(id) || id <= 0) {
      res.status(400).json({ success: false, error: { message: "Geçersiz duyuru kimliği." } });
      return;
    }

    await db.delete(userSeenAnnouncements).where(eq(userSeenAnnouncements.announcementId, id));

    await db.insert(adminAuditLogs).values({
      adminUserId: adminId,
      action: "FEATURE_ANNOUNCEMENT_RESET_SEEN",
      targetType: "FEATURE_ANNOUNCEMENT",
      targetId: String(id),
      metadata: {},
    }).catch(console.error);

    res.json({ success: true, message: "Görüldü kayıtları sıfırlandı." });
  } catch (error) {
    console.error("Admin reset seen feature announcement error:", error);
    res.status(500).json({ success: false, error: { message: "Sıfırlama başarısız oldu." } });
  }
});

// DELETE /api/v1/admin/feature-announcements/:id - Delete announcement (cascades steps & seen records)
adminRouter.delete("/feature-announcements/:id", async (req: Request, res: Response): Promise<void> => {
  try {
    const adminId = requireAuthContext(req);
    const id = parseParamId(req.params.id);
    if (isNaN(id) || id <= 0) {
      res.status(400).json({ success: false, error: { message: "Geçersiz duyuru kimliği." } });
      return;
    }

    const [deleted] = await db
      .delete(featureAnnouncements)
      .where(eq(featureAnnouncements.id, id))
      .returning();

    if (!deleted) {
      res.status(404).json({ success: false, error: { message: "Özellik duyurusu bulunamadı." } });
      return;
    }

    await db.insert(adminAuditLogs).values({
      adminUserId: adminId,
      action: "FEATURE_ANNOUNCEMENT_DELETE",
      targetType: "FEATURE_ANNOUNCEMENT",
      targetId: String(id),
      metadata: { title: deleted.title },
    }).catch(console.error);

    res.json({ success: true, data: { id } });
  } catch (error) {
    console.error("Admin delete feature announcement error:", error);
    res.status(500).json({ success: false, error: { message: "Özellik duyurusu silinemedi." } });
  }
});




