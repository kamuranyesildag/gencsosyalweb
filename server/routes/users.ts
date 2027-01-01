import argon2 from "argon2";
import { refreshTokens, recoveryCodes } from "../../src/db/schema.js";
import { changePasswordSchema, changeEmailSchema, deleteAccountSchema } from "../validators/api.js";
import { sendSecurityAlertEmail, sendVerificationEmail } from "../utils/mailer.js";
import { generateEmailToken, hashRefreshToken } from "../utils/jwt.js";
import {
  buildGShieldHttpErrorBody,
  evaluateWithGShield,
} from "../services/gShieldService.js";
import { getClientIp } from "../middleware/securityPolicy.js";
import crypto from "crypto";
import fs from "fs";
import path from "path";
import { Router } from "express";
import { db } from "../../src/db/index.js";
import {
  users,
  profiles,
  profileViews,
  follows,
  blocks,
  postMedia,
  posts,
  postViews,
  comments,
  bookmarks,
  projects,
  projectLikes,
  projectComments,
  stories,
  storyHighlights,
  notificationPreferences,
  reactions,
  communities,
  communityMembers,
  weeklyLeaderboards,
  userBadges
} from "../../src/db/schema.js";
import { eq, and, or, sql, inArray, ne, desc, isNull, gte } from "drizzle-orm";
import { requireAuth, requireAuthContext, optionalAuthContext, optionalAuth } from "../middleware/auth.js";
import { getBlockedIds } from "../utils/blocks.js";
import { authRateLimiter, standardLimiter } from "../middleware/rateLimiter.js";
import {
  updateProfileSchema,
  updateAccountTypeSchema,
  analyticsQuerySchema,
  suggestionQuerySchema,
  profileCustomizationSchema,
  saveProfileStudioSchema
} from "../validators/api.js";
import { moderateContent } from "../services/moderation/index.js";
import { moderationLogs } from "../../src/db/schema.js";
import { authenticator } from "otplib";
import { decryptString } from "../utils/encryption.js";
import { getFollowSuggestions } from "../services/suggestions.js";
import {
  awardCoffeeSupportBadge,
  COFFEE_SUPPORT_TIERS,
  getActiveSupportBadgesMap,
} from "../utils/supportBadges.js";

authenticator.options = { window: 1 };

export const usersRouter = Router();

// GET /api/v1/users/support-badge/me — Returns current user's active Coffee Support Badge
usersRouter.get("/support-badge/me", requireAuth, async (req, res) => {
  try {
    const currentUserId = requireAuthContext(req);
    const map = await getActiveSupportBadgesMap([currentUserId]);
    res.json({ success: true, data: map.get(currentUserId) || null });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_SERVER_ERROR", message: "Destekçi rozeti alınamadı." },
    });
  }
});

// POST /api/v1/users/support-badge & /api/users/support-badge — Sync verified Google Play Billing coffee badge
usersRouter.post("/support-badge", requireAuth, standardLimiter, async (req, res) => {
  try {
    const currentUserId = requireAuthContext(req);
    const productId = String(req.body?.productId || "").trim();
    const purchaseToken = String(req.body?.purchaseToken || "").trim();
    const purchaseId = req.body?.purchaseId ? String(req.body.purchaseId).trim() : null;
    const source = String(req.body?.source || "google_play").trim();

    if (!COFFEE_SUPPORT_TIERS[productId]) {
      return res.status(400).json({
        success: false,
        error: { code: "VALIDATION_ERROR", message: "Geçersiz kahve ürün kimliği." },
      });
    }
    if (purchaseToken.length < 8) {
      return res.status(400).json({
        success: false,
        error: { code: "VALIDATION_ERROR", message: "Google Play satın alma doğrulama jetonu gerekli." },
      });
    }

    const granted = await awardCoffeeSupportBadge(currentUserId, productId, {
      purchaseId,
      source,
    });
    if (!granted) {
      return res.status(500).json({
        success: false,
        error: { code: "INTERNAL_SERVER_ERROR", message: "Rozet tanımlanamadı." },
      });
    }

    res.status(201).json({ success: true, data: granted });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_SERVER_ERROR", message: "Destekçi rozeti kaydedilemedi." },
    });
  }
});

// GET /api/v1/users/me/customization
usersRouter.get("/me/customization", requireAuth, async (req, res) => {
  try {
    const currentUserId = requireAuthContext(req);
    const [row] = await db
      .select({
        id: users.id,
        username: users.username,
        isVerified: users.isVerified,
        twoFactorEnabled: users.twoFactorEnabled,
        createdAt: users.createdAt,
        displayName: profiles.displayName,
        bio: profiles.bio,
        location: profiles.location,
        website: profiles.website,
        profileCustomization: profiles.profileCustomization,
        coverUrl: profiles.coverUrl,
        avatarUrl: profiles.avatarUrl
      })
      .from(users)
      .leftJoin(profiles, eq(users.id, profiles.userId))
      .where(eq(users.id, currentUserId))
      .limit(1);

    const [followerCountRes, followingCountRes, postCountRes, projectCountRes] = await Promise.all([
      db.select({ count: sql<number>`count(*)` }).from(follows).where(and(eq(follows.followingId, currentUserId), eq(follows.status, "accepted"))),
      db.select({ count: sql<number>`count(*)` }).from(follows).where(and(eq(follows.followerId, currentUserId), eq(follows.status, "accepted"))),
      db.select({ count: sql<number>`count(*)` }).from(posts).where(and(eq(posts.userId, currentUserId), eq(posts.moderationStatus, "APPROVED"))),
      db.select({ count: sql<number>`count(*)` }).from(projects).where(eq(projects.userId, currentUserId))
    ]);

    res.json({
      success: true,
      data: {
        username: row?.username || "",
        displayName: row?.displayName || "",
        bio: row?.bio || "",
        location: row?.location || "",
        website: row?.website || "",
        isVerified: Boolean(row?.isVerified),
        twoFactorEnabled: Boolean(row?.twoFactorEnabled),
        createdAt: row?.createdAt || null,
        followersCount: Number(followerCountRes[0]?.count || 0),
        followingCount: Number(followingCountRes[0]?.count || 0),
        postsCount: Number(postCountRes[0]?.count || 0),
        projectsCount: Number(projectCountRes[0]?.count || 0),
        profileCustomization: row?.profileCustomization || {},
        coverUrl: row?.coverUrl || null,
        avatarUrl: row?.avatarUrl || null
      }
    });
  } catch (error) {
    console.error("GET /me/customization error:", error);
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_SERVER_ERROR", message: "Özelleştirme ayarları alınamadı." }
    });
  }
});

// PUT /api/v1/users/me/customization
usersRouter.put("/me/customization", requireAuth, standardLimiter, async (req, res) => {
  try {
    const currentUserId = requireAuthContext(req);
    const body = req.body || {};

    // Support both structured studio payload ({ customization, coverUrl, avatarUrl, ... }) and legacy flat payload
    const isStructuredPayload = body && typeof body === "object" && "customization" in body;
    let customizationData;
    let validatedCoverUrl: string | undefined;
    let validatedAvatarUrl: string | undefined;
    let validatedDisplayName: string | undefined;
    let validatedBio: string | undefined;
    let validatedLocation: string | undefined;
    let validatedWebsite: string | undefined;

    if (isStructuredPayload) {
      const parsed = saveProfileStudioSchema.safeParse(body);
      if (!parsed.success) {
        return res.status(400).json({
          success: false,
          error: {
            code: "VALIDATION_ERROR",
            message: parsed.error.issues[0]?.message || "Geçersiz özelleştirme verisi."
          }
        });
      }
      customizationData = parsed.data.customization;
      validatedCoverUrl = parsed.data.coverUrl === undefined ? undefined : (parsed.data.coverUrl || "");
      validatedAvatarUrl = parsed.data.avatarUrl === undefined ? undefined : (parsed.data.avatarUrl || "");
      validatedDisplayName = parsed.data.displayName;
      validatedBio = parsed.data.bio;
      validatedLocation = parsed.data.location;
      validatedWebsite = parsed.data.website;
    } else {
      const parsed = profileCustomizationSchema.safeParse(body);
      if (!parsed.success) {
        return res.status(400).json({
          success: false,
          error: {
            code: "VALIDATION_ERROR",
            message: parsed.error.issues[0]?.message || "Geçersiz özelleştirme verisi."
          }
        });
      }
      customizationData = parsed.data;
    }

    // Content moderation check for bio / status / featured text
    const textsToCheck = [
      validatedBio,
      customizationData.statusText,
      customizationData.featuredHighlight?.title,
      customizationData.featuredHighlight?.subtitle,
    ].filter((t): t is string => Boolean(t && t.trim()));

    if (textsToCheck.length > 0) {
      const modResult = await moderateContent(textsToCheck.join(" "));
      if (modResult.riskLevel === "HIGH_RISK" || modResult.riskLevel === "MEDIUM_RISK") {
        await db.insert(moderationLogs).values({
          entityType: "PROFILE",
          entityId: currentUserId,
          userId: currentUserId,
          status: "RESOLVED",
          actionTaken: "REJECTED",
          riskLevel: modResult.riskLevel,
          category: modResult.category,
          reason: modResult.reason || null
        });
        return res.status(403).json({
          success: false,
          error: {
            code: "POLICY_VIOLATION",
            message: "Profil metinleriniz topluluk kurallarına aykırı içerik barındırdığı için kaydedilemedi."
          }
        });
      }
    }

    const updatePayload: Record<string, unknown> = {
      profileCustomization: customizationData,
      updatedAt: new Date()
    };

    if (validatedCoverUrl !== undefined) updatePayload.coverUrl = validatedCoverUrl || null;
    if (validatedAvatarUrl !== undefined) updatePayload.avatarUrl = validatedAvatarUrl || null;
    if (validatedDisplayName !== undefined && validatedDisplayName.length >= 2) {
      updatePayload.displayName = validatedDisplayName;
    }
    if (validatedBio !== undefined) updatePayload.bio = validatedBio;
    if (validatedLocation !== undefined) updatePayload.location = validatedLocation;
    if (validatedWebsite !== undefined) updatePayload.website = validatedWebsite;

    const existingProfile = await db
      .select({ userId: profiles.userId })
      .from(profiles)
      .where(eq(profiles.userId, currentUserId))
      .limit(1);

    if (existingProfile.length === 0) {
      const [u] = await db
        .select({ username: users.username })
        .from(users)
        .where(eq(users.id, currentUserId))
        .limit(1);

      await db.insert(profiles).values({
        userId: currentUserId,
        displayName: (validatedDisplayName && validatedDisplayName.length >= 2) ? validatedDisplayName : (u?.username || "Kullanıcı"),
        bio: validatedBio || "",
        location: validatedLocation || "",
        website: validatedWebsite || "",
        avatarUrl: validatedAvatarUrl || null,
        coverUrl: validatedCoverUrl || null,
        profileCustomization: customizationData,
        updatedAt: new Date(),
      });
    } else {
      await db
        .update(profiles)
        .set(updatePayload)
        .where(eq(profiles.userId, currentUserId));
    }

    res.json({
      success: true,
      data: {
        message: "Profil görünümü başarıyla kaydedildi.",
        profileCustomization: customizationData,
        coverUrl: validatedCoverUrl !== undefined ? (validatedCoverUrl || null) : undefined,
        avatarUrl: validatedAvatarUrl !== undefined ? (validatedAvatarUrl || null) : undefined,
        displayName: validatedDisplayName,
        bio: validatedBio,
        location: validatedLocation,
        website: validatedWebsite,
      }
    });
  } catch (error) {
    console.error("PUT /me/customization error:", error);
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_SERVER_ERROR", message: "Özelleştirme kaydedilirken hata oluştu." }
    });
  }
});

// PUT /api/v1/users/me/account-type
usersRouter.put("/me/account-type", requireAuth, standardLimiter, async (req, res) => {
  try {
    const currentUserId = requireAuthContext(req);
    const parsed = updateAccountTypeSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: parsed.error.issues[0]?.message || "Geçersiz hesap türü verisi.",
        },
      });
    }

    const { accountType, accountCategory, publicAnalyticsEnabled } = parsed.data;

    const [currentUserRec] = await db
      .select({ isMinor: users.isMinor, username: users.username })
      .from(users)
      .where(eq(users.id, currentUserId))
      .limit(1);

    if (!currentUserRec) {
      return res.status(404).json({
        success: false,
        error: { code: "NOT_FOUND", message: "Kullanıcı bulunamadı." },
      });
    }

    // 10 Ekim 2026 Çocuk Güvenliği Yönetmeliği Koruması
    if (currentUserRec.isMinor) {
      if (accountType === "COMMUNITY_CLUB" || accountType === "TEAM_ORG") {
        return res.status(403).json({
          success: false,
          error: {
            code: "CHILD_PROTECTION_RESTRICTION",
            message:
              "10 Ekim 2026 Yönetmeliği gereğince 15–18 yaş genç hesapları kurumsal/kulüp hesap türüne geçirilemez. Kişisel, Geliştirici veya İçerik Üreticisi hesap türlerini güvenli modda kullanabilirsiniz.",
          },
        });
      }
      if (publicAnalyticsEnabled === true) {
        return res.status(403).json({
          success: false,
          error: {
            code: "CHILD_PROTECTION_RESTRICTION",
            message:
              "10 Ekim 2026 Yönetmeliği gereğince genç hesaplarında analiz özeti herkese açık paylaşılamaz; analizler yalnızca sizin tarafınızdan görüntülenebilir.",
          },
        });
      }
    }

    const cleanCategory =
      typeof accountCategory === "string" ? accountCategory.trim().slice(0, 60) : null;

    if (cleanCategory) {
      const modResult = await moderateContent(cleanCategory);
      if (modResult.riskLevel === "HIGH_RISK" || modResult.riskLevel === "MEDIUM_RISK") {
        return res.status(403).json({
          success: false,
          error: {
            code: "POLICY_VIOLATION",
            message: "Uzmanlık/kategori etiketi topluluk kurallarına aykırı ifadeler içeremez.",
          },
        });
      }
    }

    const updatePayload: Record<string, any> = {
      accountType,
      updatedAt: new Date(),
    };
    if (accountCategory !== undefined) {
      updatePayload.accountCategory = cleanCategory || null;
    }
    if (publicAnalyticsEnabled !== undefined) {
      updatePayload.publicAnalyticsEnabled = currentUserRec.isMinor
        ? false
        : Boolean(publicAnalyticsEnabled);
    }

    await db
      .update(profiles)
      .set(updatePayload)
      .where(eq(profiles.userId, currentUserId));

    return res.json({
      success: true,
      data: {
        message: "Hesap türü ve analiz tercihleri güncellendi.",
        accountType,
        accountCategory: accountCategory !== undefined ? cleanCategory || null : undefined,
        publicAnalyticsEnabled: updatePayload.publicAnalyticsEnabled,
      },
    });
  } catch (error) {
    console.error("PUT /me/account-type error:", error);
    return res.status(500).json({
      success: false,
      error: { code: "INTERNAL_SERVER_ERROR", message: "Hesap türü güncellenirken bir hata oluştu." },
    });
  }
});

// GET /api/v1/users/me/analytics
usersRouter.get("/me/analytics", requireAuth, standardLimiter, async (req, res) => {
  try {
    // Strict IDOR protection: always use authenticated context user ID
    const currentUserId = requireAuthContext(req);
    const parsedQuery = analyticsQuerySchema.safeParse({
      range: typeof req.query.range === "string" ? req.query.range : "30d",
    });
    const range = parsedQuery.success ? parsedQuery.data.range : "30d";
    const periodDays = range === "7d" ? 7 : range === "90d" ? 90 : 30;

    const now = new Date();
    const periodStart = new Date(now.getTime() - periodDays * 24 * 60 * 60 * 1000);
    const prevPeriodStart = new Date(periodStart.getTime() - periodDays * 24 * 60 * 60 * 1000);

    const [userRec] = await db
      .select({
        id: users.id,
        username: users.username,
        isVerified: users.isVerified,
        verificationCategory: users.verificationCategory,
        twoFactorEnabled: users.twoFactorEnabled,
        isMinor: users.isMinor,
        createdAt: users.createdAt,
        displayName: profiles.displayName,
        bio: profiles.bio,
        avatarUrl: profiles.avatarUrl,
        coverUrl: profiles.coverUrl,
        isPrivate: profiles.isPrivate,
        allowSearchEngineIndexing: profiles.allowSearchEngineIndexing,
        isScreenshotProtected: profiles.isScreenshotProtected,
        accountType: profiles.accountType,
        accountCategory: profiles.accountCategory,
        publicAnalyticsEnabled: profiles.publicAnalyticsEnabled,
      })
      .from(users)
      .leftJoin(profiles, eq(users.id, profiles.userId))
      .where(eq(users.id, currentUserId))
      .limit(1);

    if (!userRec) {
      return res.status(404).json({
        success: false,
        error: { code: "NOT_FOUND", message: "Kullanıcı bulunamadı." },
      });
    }

    // Parallel aggregated queries strictly scoped to currentUserId
    const [
      profileViewsAllRes,
      profileViewsCurrRes,
      profileViewsPrevRes,
      postsAggregateRes,
      postViewsCurrRes,
      postViewsPrevRes,
      likesAllRes,
      likesCurrRes,
      likesPrevRes,
      commentsAllRes,
      commentsCurrRes,
      commentsPrevRes,
      bookmarksAllRes,
      bookmarksCurrRes,
      projectLikesAllRes,
      projectLikesCurrRes,
      projectCommentsAllRes,
      followersAllRes,
      followersCurrRes,
      followersPrevRes,
      userPostsRows,
      userProjectsRows,
      storiesCountRes,
      highlightsCountRes,
      dailyProfileViewRows,
      dailyPostViewRows,
      dailyReactionRows,
      dailyCommentRows,
      dailyFollowRows,
    ] = await Promise.all([
      db.select({ count: sql<number>`count(*)` }).from(profileViews).where(eq(profileViews.profileUserId, currentUserId)),
      db.select({ count: sql<number>`count(*)` }).from(profileViews).where(and(eq(profileViews.profileUserId, currentUserId), gte(profileViews.createdAt, periodStart))),
      db.select({ count: sql<number>`count(*)` }).from(profileViews).where(and(eq(profileViews.profileUserId, currentUserId), gte(profileViews.createdAt, prevPeriodStart), sql`${profileViews.createdAt} < ${periodStart}`)),
      db.select({
        totalPosts: sql<number>`count(*)`,
        totalPostViews: sql<number>`coalesce(sum(${posts.viewCount}), 0)`,
      }).from(posts).where(and(eq(posts.userId, currentUserId), eq(posts.moderationStatus, "APPROVED"))),
      db.select({ count: sql<number>`count(*)` }).from(postViews).innerJoin(posts, eq(postViews.postId, posts.id)).where(and(eq(posts.userId, currentUserId), eq(posts.moderationStatus, "APPROVED"), gte(postViews.viewedAt, periodStart))),
      db.select({ count: sql<number>`count(*)` }).from(postViews).innerJoin(posts, eq(postViews.postId, posts.id)).where(and(eq(posts.userId, currentUserId), eq(posts.moderationStatus, "APPROVED"), gte(postViews.viewedAt, prevPeriodStart), sql`${postViews.viewedAt} < ${periodStart}`)),
      db.select({ count: sql<number>`count(*)` }).from(reactions).innerJoin(posts, eq(reactions.postId, posts.id)).where(and(eq(posts.userId, currentUserId), eq(posts.moderationStatus, "APPROVED"))),
      db.select({ count: sql<number>`count(*)` }).from(reactions).innerJoin(posts, eq(reactions.postId, posts.id)).where(and(eq(posts.userId, currentUserId), eq(posts.moderationStatus, "APPROVED"), gte(reactions.createdAt, periodStart))),
      db.select({ count: sql<number>`count(*)` }).from(reactions).innerJoin(posts, eq(reactions.postId, posts.id)).where(and(eq(posts.userId, currentUserId), eq(posts.moderationStatus, "APPROVED"), gte(reactions.createdAt, prevPeriodStart), sql`${reactions.createdAt} < ${periodStart}`)),
      db.select({ count: sql<number>`count(*)` }).from(comments).innerJoin(posts, eq(comments.postId, posts.id)).where(and(eq(posts.userId, currentUserId), eq(posts.moderationStatus, "APPROVED"), eq(comments.moderationStatus, "APPROVED"))),
      db.select({ count: sql<number>`count(*)` }).from(comments).innerJoin(posts, eq(comments.postId, posts.id)).where(and(eq(posts.userId, currentUserId), eq(posts.moderationStatus, "APPROVED"), eq(comments.moderationStatus, "APPROVED"), gte(comments.createdAt, periodStart))),
      db.select({ count: sql<number>`count(*)` }).from(comments).innerJoin(posts, eq(comments.postId, posts.id)).where(and(eq(posts.userId, currentUserId), eq(posts.moderationStatus, "APPROVED"), eq(comments.moderationStatus, "APPROVED"), gte(comments.createdAt, prevPeriodStart), sql`${comments.createdAt} < ${periodStart}`)),
      db.select({ count: sql<number>`count(*)` }).from(bookmarks).innerJoin(posts, eq(bookmarks.postId, posts.id)).where(and(eq(posts.userId, currentUserId), eq(posts.moderationStatus, "APPROVED"))),
      db.select({ count: sql<number>`count(*)` }).from(bookmarks).innerJoin(posts, eq(bookmarks.postId, posts.id)).where(and(eq(posts.userId, currentUserId), eq(posts.moderationStatus, "APPROVED"), gte(bookmarks.createdAt, periodStart))),
      db.select({ count: sql<number>`count(*)` }).from(projectLikes).innerJoin(projects, eq(projectLikes.projectId, projects.id)).where(eq(projects.userId, currentUserId)),
      db.select({ count: sql<number>`count(*)` }).from(projectLikes).innerJoin(projects, eq(projectLikes.projectId, projects.id)).where(and(eq(projects.userId, currentUserId), gte(projectLikes.createdAt, periodStart))),
      db.select({ count: sql<number>`count(*)` }).from(projectComments).innerJoin(projects, eq(projectComments.projectId, projects.id)).where(and(eq(projects.userId, currentUserId), eq(projectComments.moderationStatus, "APPROVED"))),
      db.select({ count: sql<number>`count(*)` }).from(follows).where(and(eq(follows.followingId, currentUserId), eq(follows.status, "accepted"))),
      db.select({ count: sql<number>`count(*)` }).from(follows).where(and(eq(follows.followingId, currentUserId), eq(follows.status, "accepted"), gte(follows.createdAt, periodStart))),
      db.select({ count: sql<number>`count(*)` }).from(follows).where(and(eq(follows.followingId, currentUserId), eq(follows.status, "accepted"), gte(follows.createdAt, prevPeriodStart), sql`${follows.createdAt} < ${periodStart}`)),
      db.select({
        id: posts.id,
        publicId: posts.publicId,
        content: posts.content,
        postType: posts.postType,
        viewCount: posts.viewCount,
        createdAt: posts.createdAt,
        likeCount: sql<number>`(SELECT count(*) FROM "reactions" WHERE "reactions"."post_id" = "posts"."id")`,
        commentCount: sql<number>`(SELECT count(*) FROM "comments" WHERE "comments"."post_id" = "posts"."id" AND "comments"."moderation_status" = 'APPROVED')`,
        bookmarkCount: sql<number>`(SELECT count(*) FROM "bookmarks" WHERE "bookmarks"."post_id" = "posts"."id")`,
        hasMedia: sql<boolean>`EXISTS(SELECT 1 FROM "post_media" WHERE "post_media"."post_id" = "posts"."id")`,
      })
        .from(posts)
        .where(and(eq(posts.userId, currentUserId), eq(posts.moderationStatus, "APPROVED")))
        .orderBy(desc(posts.createdAt))
        .limit(100),
      db.select({
        id: projects.id,
        title: projects.title,
        category: projects.category,
        status: projects.status,
        createdAt: projects.createdAt,
        likeCount: sql<number>`(SELECT count(*) FROM "project_likes" WHERE "project_likes"."project_id" = "projects"."id")`,
        commentCount: sql<number>`(SELECT count(*) FROM "project_comments" WHERE "project_comments"."project_id" = "projects"."id" AND "project_comments"."moderation_status" = 'APPROVED')`,
      })
        .from(projects)
        .where(eq(projects.userId, currentUserId))
        .orderBy(desc(projects.createdAt))
        .limit(30),
      db.select({ count: sql<number>`count(*)` }).from(stories).where(eq(stories.userId, currentUserId)),
      db.select({ count: sql<number>`count(*)` }).from(storyHighlights).where(eq(storyHighlights.userId, currentUserId)),
      db.select({ createdAt: profileViews.createdAt }).from(profileViews).where(and(eq(profileViews.profileUserId, currentUserId), gte(profileViews.createdAt, periodStart))),
      db.select({ viewedAt: postViews.viewedAt }).from(postViews).innerJoin(posts, eq(postViews.postId, posts.id)).where(and(eq(posts.userId, currentUserId), eq(posts.moderationStatus, "APPROVED"), gte(postViews.viewedAt, periodStart))),
      db.select({ createdAt: reactions.createdAt }).from(reactions).innerJoin(posts, eq(reactions.postId, posts.id)).where(and(eq(posts.userId, currentUserId), eq(posts.moderationStatus, "APPROVED"), gte(reactions.createdAt, periodStart))),
      db.select({ createdAt: comments.createdAt }).from(comments).innerJoin(posts, eq(comments.postId, posts.id)).where(and(eq(posts.userId, currentUserId), eq(posts.moderationStatus, "APPROVED"), eq(comments.moderationStatus, "APPROVED"), gte(comments.createdAt, periodStart))),
      db.select({ createdAt: follows.createdAt }).from(follows).where(and(eq(follows.followingId, currentUserId), eq(follows.status, "accepted"), gte(follows.createdAt, periodStart))),
    ]);

    const calcDeltaPct = (curr: number, prev: number): number => {
      if (prev <= 0) return curr > 0 ? 100 : 0;
      return Math.round(((curr - prev) / prev) * 100);
    };

    const profileViewsAll = Number(profileViewsAllRes[0]?.count || 0);
    const profileViewsCurr = Number(profileViewsCurrRes[0]?.count || 0);
    const profileViewsPrev = Number(profileViewsPrevRes[0]?.count || 0);

    const totalPosts = Number(postsAggregateRes[0]?.totalPosts || 0);
    const totalPostViewsAll = Number(postsAggregateRes[0]?.totalPostViews || 0);
    const postViewsCurr = Number(postViewsCurrRes[0]?.count || 0) || totalPostViewsAll;
    const postViewsPrev = Number(postViewsPrevRes[0]?.count || 0);

    const likesAll = Number(likesAllRes[0]?.count || 0);
    const likesCurr = Number(likesCurrRes[0]?.count || 0);
    const likesPrev = Number(likesPrevRes[0]?.count || 0);

    const commentsAll = Number(commentsAllRes[0]?.count || 0);
    const commentsCurr = Number(commentsCurrRes[0]?.count || 0);
    const commentsPrev = Number(commentsPrevRes[0]?.count || 0);

    const bookmarksAll = Number(bookmarksAllRes[0]?.count || 0);
    const bookmarksCurr = Number(bookmarksCurrRes[0]?.count || 0);

    const projectLikesAll = Number(projectLikesAllRes[0]?.count || 0);
    const projectLikesCurr = Number(projectLikesCurrRes[0]?.count || 0);
    const projectCommentsAll = Number(projectCommentsAllRes[0]?.count || 0);

    const followersAll = Number(followersAllRes[0]?.count || 0);
    const followersCurr = Number(followersCurrRes[0]?.count || 0);
    const followersPrev = Number(followersPrevRes[0]?.count || 0);

    const totalInteractionsAll =
      likesAll + commentsAll + bookmarksAll + projectLikesAll + projectCommentsAll;
    const totalInteractionsCurr =
      likesCurr + commentsCurr + bookmarksCurr + projectLikesCurr;
    const totalInteractionsPrev = likesPrev + commentsPrev;

    const reachDenominator = Math.max(totalPostViewsAll + profileViewsAll, followersAll * Math.max(totalPosts, 1), 1);
    const rawEngagementRate = (totalInteractionsAll / reachDenominator) * 100;
    const engagementRate = Number(Math.min(100, Math.max(0, rawEngagementRate)).toFixed(1));

    // Build daily time series across periodDays
    const trMonths = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];
    const dailyMap = new Map<
      string,
      { date: string; label: string; profileViews: number; postViews: number; interactions: number; newFollowers: number }
    >();

    for (let i = periodDays - 1; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
      const key = d.toISOString().slice(0, 10);
      const label = `${d.getUTCDate()} ${trMonths[d.getUTCMonth()]}`;
      dailyMap.set(key, {
        date: key,
        label,
        profileViews: 0,
        postViews: 0,
        interactions: 0,
        newFollowers: 0,
      });
    }

    const toDateKey = (val: Date | string | null | undefined): string => {
      if (!val) return "";
      const d = val instanceof Date ? val : new Date(val);
      return Number.isNaN(d.getTime()) ? "" : d.toISOString().slice(0, 10);
    };

    for (const r of dailyProfileViewRows) {
      const k = toDateKey(r.createdAt);
      const bucket = dailyMap.get(k);
      if (bucket) bucket.profileViews += 1;
    }
    for (const r of dailyPostViewRows) {
      const k = toDateKey(r.viewedAt);
      const bucket = dailyMap.get(k);
      if (bucket) bucket.postViews += 1;
    }
    for (const r of dailyReactionRows) {
      const k = toDateKey(r.createdAt);
      const bucket = dailyMap.get(k);
      if (bucket) bucket.interactions += 1;
    }
    for (const r of dailyCommentRows) {
      const k = toDateKey(r.createdAt);
      const bucket = dailyMap.get(k);
      if (bucket) bucket.interactions += 1;
    }
    for (const r of dailyFollowRows) {
      const k = toDateKey(r.createdAt);
      const bucket = dailyMap.get(k);
      if (bucket) bucket.newFollowers += 1;
    }

    const dailySeries = Array.from(dailyMap.values());

    // Content breakdown by format
    let normalPostsCount = 0;
    let mediaPostsCount = 0;
    let pollPostsCount = 0;

    for (const p of userPostsRows) {
      if (p.postType === "POLL") {
        pollPostsCount += 1;
      } else if (Boolean(p.hasMedia)) {
        mediaPostsCount += 1;
      } else {
        normalPostsCount += 1;
      }
    }

    const topPosts = [...userPostsRows]
      .map((p) => {
        const viewCount = Number(p.viewCount || 0);
        const likeCount = Number(p.likeCount || 0);
        const commentCount = Number(p.commentCount || 0);
        const bookmarkCount = Number(p.bookmarkCount || 0);
        const score = viewCount + likeCount * 3 + commentCount * 4 + bookmarkCount * 3;
        return {
          id: p.id,
          publicId: p.publicId || String(p.id),
          content: String(p.content || "").slice(0, 160),
          postType: p.postType || "NORMAL",
          hasMedia: Boolean(p.hasMedia),
          viewCount,
          likeCount,
          commentCount,
          bookmarkCount,
          score,
          createdAt: p.createdAt,
        };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);

    const topProjects = [...userProjectsRows]
      .map((proj) => {
        const likeCount = Number(proj.likeCount || 0);
        const commentCount = Number(proj.commentCount || 0);
        return {
          id: proj.id,
          title: proj.title,
          category: proj.category,
          status: proj.status,
          likeCount,
          commentCount,
          score: likeCount * 3 + commentCount * 4,
          createdAt: proj.createdAt,
        };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);

    // Security & Account Health evaluation
    const has2FA = Boolean(userRec.twoFactorEnabled);
    const hasProfileIdentity = Boolean(
      userRec.displayName &&
      userRec.bio &&
      userRec.bio.trim().length >= 10 &&
      userRec.avatarUrl
    );
    const hasVerifiedBadge = Boolean(userRec.isVerified);
    const isMinorProtected = Boolean(userRec.isMinor);

    let securityScore = 25; // Base active verified account
    if (has2FA) securityScore += 35;
    if (hasProfileIdentity) securityScore += 20;
    if (hasVerifiedBadge) securityScore += 10;
    if (userRec.isPrivate || userRec.isScreenshotProtected || has2FA) securityScore += 10;
    securityScore = Math.min(100, securityScore);

    const securityChecklist = [
      {
        id: "two_factor",
        title: "İki Aşamalı Doğrulama (2FA)",
        description: has2FA
          ? "Hesabınız TOTP 2FA ve kurtarma kodları ile korunuyor."
          : "Yetkisiz girişleri önlemek için 2FA korumasını etkinleştirin.",
        completed: has2FA,
        actionLabel: has2FA ? "Aktif" : "Etkinleştir",
        actionPath: "/settings",
      },
      {
        id: "profile_completeness",
        title: "Profil Kimlik Bütünlüğü",
        description: hasProfileIdentity
          ? "Görünen ad, biyografi, profil fotoğrafı ve hesap türü eksiksiz."
          : "Güven puanınızı artırmak için profil fotoğrafı ve en az 10 karakterlik biyografi ekleyin.",
        completed: hasProfileIdentity,
        actionLabel: hasProfileIdentity ? "Tamamlandı" : "Profili Düzenle",
        actionPath: "edit_profile",
      },
      {
        id: "child_or_privacy_shield",
        title: isMinorProtected
          ? "10 Ekim 2026 Genç Hesap Koruması"
          : "Gizlilik & Ekran Görüntüsü Kalkanı",
        description: isMinorProtected
          ? "15–18 yaş genç hesap koruma kuralları (gizli profil, arama motoru kapatma, DM filtresi) otomatik devrede."
          : userRec.isPrivate || userRec.isScreenshotProtected
            ? "Özel gizlilik veya ekran görüntüsü koruması etkin."
            : "İsteğe bağlı gizli hesap veya ekran görüntüsü korumasını Ayarlar'dan yönetebilirsiniz.",
        completed: Boolean(isMinorProtected || userRec.isPrivate || userRec.isScreenshotProtected || has2FA),
        actionLabel: "Ayarlar",
        actionPath: "/settings",
      },
      {
        id: "verified_status",
        title: "Mavi Tik (Doğrulanmış Hesap)",
        description: hasVerifiedBadge
          ? "Kimliğiniz veya topluluk/proje statünüz Genç Sosyal tarafından doğrulandı."
          : "Üretici, geliştirici veya topluluk doğrulaması için Mavi Tik kriterlerini inceleyin.",
        completed: hasVerifiedBadge,
        actionLabel: hasVerifiedBadge ? "Doğrulandı" : "Başvuru",
        actionPath: "/settings",
      },
    ];

    return res.json({
      success: true,
      data: {
        range,
        periodDays,
        account: {
          accountType: userRec.accountType || "PERSONAL",
          accountCategory: userRec.accountCategory || null,
          publicAnalyticsEnabled: Boolean(userRec.publicAnalyticsEnabled && !userRec.isMinor),
          isMinor: Boolean(userRec.isMinor),
          isPrivate: Boolean(userRec.isPrivate),
          isVerified: Boolean(userRec.isVerified),
        },
        overview: {
          profileViews: {
            current: profileViewsCurr,
            previous: profileViewsPrev,
            allTime: profileViewsAll,
            changePct: calcDeltaPct(profileViewsCurr, profileViewsPrev),
          },
          postViews: {
            current: postViewsCurr,
            previous: postViewsPrev,
            allTime: totalPostViewsAll,
            changePct: calcDeltaPct(postViewsCurr, postViewsPrev),
          },
          interactions: {
            current: totalInteractionsCurr,
            previous: totalInteractionsPrev,
            allTime: totalInteractionsAll,
            changePct: calcDeltaPct(totalInteractionsCurr, totalInteractionsPrev),
          },
          likesReceived: {
            current: likesCurr,
            previous: likesPrev,
            allTime: likesAll,
            changePct: calcDeltaPct(likesCurr, likesPrev),
          },
          commentsReceived: {
            current: commentsCurr,
            previous: commentsPrev,
            allTime: commentsAll,
            changePct: calcDeltaPct(commentsCurr, commentsPrev),
          },
          bookmarksReceived: {
            current: bookmarksCurr,
            allTime: bookmarksAll,
          },
          projectInteractions: {
            current: projectLikesCurr,
            allTime: projectLikesAll + projectCommentsAll,
            likesAllTime: projectLikesAll,
            commentsAllTime: projectCommentsAll,
          },
          followers: {
            currentNew: followersCurr,
            previousNew: followersPrev,
            allTime: followersAll,
            changePct: calcDeltaPct(followersCurr, followersPrev),
          },
          engagementRate,
        },
        dailySeries,
        contentBreakdown: {
          totalPosts,
          normalPosts: normalPostsCount,
          mediaPosts: mediaPostsCount,
          pollPosts: pollPostsCount,
          projects: userProjectsRows.length,
          storiesAndHighlights:
            Number(storiesCountRes[0]?.count || 0) + Number(highlightsCountRes[0]?.count || 0),
        },
        topPosts,
        topProjects,
        securityHealth: {
          score: securityScore,
          level:
            securityScore >= 80
              ? "Yüksek Koruma"
              : securityScore >= 55
                ? "Standart Koruma"
                : "Geliştirilmeli",
          twoFactorEnabled: has2FA,
          isMinor: isMinorProtected,
          checklist: securityChecklist,
        },
      },
    });
  } catch (error) {
    console.error("GET /me/analytics error:", error);
    return res.status(500).json({
      success: false,
      error: { code: "INTERNAL_SERVER_ERROR", message: "Analiz verileri alınırken hata oluştu." },
    });
  }
});

// DELETE /api/v1/users/me/customization (Reset to default)
usersRouter.delete("/me/customization", requireAuth, standardLimiter, async (req, res) => {
  try {
    const currentUserId = requireAuthContext(req);

    const existingProfile = await db
      .select({ userId: profiles.userId })
      .from(profiles)
      .where(eq(profiles.userId, currentUserId))
      .limit(1);

    if (existingProfile.length > 0) {
      await db
        .update(profiles)
        .set({
          profileCustomization: {},
          updatedAt: new Date()
        })
        .where(eq(profiles.userId, currentUserId));
    }

    res.json({
      success: true,
      data: {
        message: "Profil görünümü varsayılan ayarlara döndürüldü.",
        profileCustomization: {}
      }
    });
  } catch (error) {
    console.error("DELETE /me/customization error:", error);
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_SERVER_ERROR", message: "Varsayılana döndürülürken hata oluştu." }
    });
  }
});

// GET /api/v1/users/suggestions
usersRouter.get("/suggestions", requireAuth, standardLimiter, async (req, res) => {
  try {
    const currentUserId = requireAuthContext(req);

    // Security check: Do not allow querying recommendations on behalf of another user
    if (req.query.userId && Number(req.query.userId) !== currentUserId) {
      return res.status(403).json({
        success: false,
        error: {
          code: "FORBIDDEN",
          message: "Başka bir kullanıcının öneri listesine erişemezsiniz."
        }
      });
    }

    // Validate pagination params (limit, offset)
    const parseResult = suggestionQuerySchema.safeParse(req.query);
    if (!parseResult.success) {
      return res.status(400).json({
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: parseResult.error.issues[0]?.message || "Geçersiz parametreler."
        }
      });
    }

    const { limit, offset } = parseResult.data;

    // Optional excluded user IDs from client (e.g. dismissed recommendations)
    let excludeIds: number[] = [];
    if (req.query.exclude) {
      const raw = Array.isArray(req.query.exclude) ? req.query.exclude.join(",") : String(req.query.exclude);
      excludeIds = raw
        .split(",")
        .map((s) => parseInt(s.trim()))
        .filter((n) => !isNaN(n));
    }

    const result = await getFollowSuggestions(currentUserId, {
      limit,
      offset,
      excludeIds
    });

    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    console.error("Suggestions error:", error);
    res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "Öneriler getirilirken bir hata oluştu."
      }
    });
  }
});

usersRouter.get("/:username", optionalAuth, async (req, res) => {
  try {
    const { username } = req.params;
    const currentUserId = optionalAuthContext(req);

    const userRecords = await db.select({
      id: users.id,
      username: users.username,
      isVerified: users.isVerified,
      verificationCategory: users.verificationCategory,
      verifiedAt: users.verifiedAt,
      isOfficialAccount: users.isOfficialAccount,
      isMinor: users.isMinor,
      ageVerificationStatus: users.ageVerificationStatus,
      createdAt: users.createdAt,
      displayName: profiles.displayName,
      bio: profiles.bio,
      avatarUrl: profiles.avatarUrl,
      coverUrl: profiles.coverUrl,
      location: profiles.location,
      website: profiles.website,
      interests: profiles.interests,
      isPrivate: profiles.isPrivate,
      isScreenshotProtected: profiles.isScreenshotProtected,
      allowSearchEngineIndexing: profiles.allowSearchEngineIndexing,
      messagePreference: profiles.messagePreference,
      mentionPreference: profiles.mentionPreference,
      defaultPostVisibility: profiles.defaultPostVisibility,
      profileCustomization: profiles.profileCustomization,
      accountType: profiles.accountType,
      accountCategory: profiles.accountCategory,
      publicAnalyticsEnabled: profiles.publicAnalyticsEnabled,
    })
    .from(users)
    .leftJoin(profiles, eq(users.id, profiles.userId))
    .where(and(sql`lower(${users.username}) = lower(${String(username || "")})`, eq(users.isActive, true)))
    .limit(1);

    if (userRecords.length === 0) {
      res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Kullanıcı bulunamadı." }});
      return;
    }

    const targetUser = userRecords[0];

    // Check if blocked (only if viewer is authenticated)
    if (currentUserId) {
      const blockRecord = await db.select().from(blocks).where(
        or(
          and(eq(blocks.blockerId, currentUserId), eq(blocks.blockedId, targetUser.id)),
          and(eq(blocks.blockerId, targetUser.id), eq(blocks.blockedId, currentUserId))
        )
      ).limit(1);

      if (blockRecord.length > 0) {
        res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Kullanıcı bulunamadı." }});
        return;
      }
    }

    const weekCutoff = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000);

    // Parallel stats: Follow, Contributions, Total Likes, Badges, Communities, Weekly Rank
    const [
      followerCountRes,
      followingCountRes,
      postCountRes,
      projectCountRes,
      totalLikesRes,
      badgesCountRes,
      userCommunitiesRows,
      weeklyRankRows,
    ] = await Promise.all([
      db.select({ count: sql<number>`count(*)` }).from(follows).where(and(eq(follows.followingId, targetUser.id), eq(follows.status, 'accepted'))),
      db.select({ count: sql<number>`count(*)` }).from(follows).where(and(eq(follows.followerId, targetUser.id), eq(follows.status, 'accepted'))),
      db.select({ count: sql<number>`count(*)` }).from(posts).where(and(eq(posts.userId, targetUser.id), eq(posts.moderationStatus, 'APPROVED'))),
      db.select({ count: sql<number>`count(*)` }).from(projects).where(eq(projects.userId, targetUser.id)),
      db.select({ count: sql<number>`count(*)` }).from(reactions).innerJoin(posts, eq(reactions.postId, posts.id)).where(and(eq(posts.userId, targetUser.id), eq(posts.moderationStatus, 'APPROVED'))),
      db.select({ count: sql<number>`count(*)` }).from(userBadges).where(eq(userBadges.userId, targetUser.id)),
      db.select({
        id: communities.id,
        name: communities.name,
        slug: communities.slug,
        avatarUrl: communities.avatarUrl,
        category: communities.category,
        role: communityMembers.role,
      })
        .from(communityMembers)
        .innerJoin(communities, eq(communityMembers.communityId, communities.id))
        .where(and(eq(communityMembers.userId, targetUser.id), isNull(communities.deletedAt), eq(communities.isPrivate, false)))
        .orderBy(desc(communityMembers.createdAt))
        .limit(6),
      db.select({
        rank: weeklyLeaderboards.rank,
        score: weeklyLeaderboards.score,
        weekStart: weeklyLeaderboards.weekStart,
      })
        .from(weeklyLeaderboards)
        .where(eq(weeklyLeaderboards.userId, targetUser.id))
        .orderBy(desc(weeklyLeaderboards.weekStart))
        .limit(1),
    ]);

    let isFollowing = false;
    let followStatus = 'none';
    let followsMe = false;
    let notificationPreference = null;
    if (currentUserId) {
      const isFollowingRes = await db.select().from(follows).where(and(eq(follows.followerId, currentUserId), eq(follows.followingId, targetUser.id))).limit(1);
      if (isFollowingRes.length > 0) {
        followStatus = isFollowingRes[0].status;
        isFollowing = followStatus === 'accepted';
        notificationPreference = isFollowingRes[0].notificationPreference;
      }
      const followsMeRes = await db.select().from(follows).where(and(eq(follows.followerId, targetUser.id), eq(follows.followingId, currentUserId))).limit(1);
      if (followsMeRes.length > 0 && followsMeRes[0].status === 'accepted') {
        followsMe = true;
      }
    }

    const latestWeekly = weeklyRankRows[0];
    const activeWeeklyRank =
      latestWeekly && latestWeekly.weekStart && new Date(latestWeekly.weekStart) >= weekCutoff
        ? { rank: Number(latestWeekly.rank), score: Number(latestWeekly.score || 0) }
        : null;

    const isSelf = currentUserId === targetUser.id;
    const isRestrictedPrivate = Boolean(targetUser.isPrivate && !isSelf && !isFollowing);

    // Privacy-safe deduplicated daily profile view tracking (never stores raw IP)
    if (!isSelf) {
      try {
        const dayKey = new Date().toISOString().slice(0, 10);
        const rawIp = String(req.headers["cf-connecting-ip"] || req.ip || "anon");
        const rawUa = String(req.headers["user-agent"] || "").slice(0, 120);
        const viewerSeed = currentUserId ? `u:${currentUserId}` : `anon:${rawIp}|${rawUa}`;
        const viewerHash = crypto
          .createHash("sha256")
          .update(`gs-pv-v1|${targetUser.id}|${dayKey}|${viewerSeed}`)
          .digest("hex");

        await db
          .insert(profileViews)
          .values({
            profileUserId: targetUser.id,
            viewerUserId: currentUserId || null,
            viewerHash,
            dayKey,
          })
          .onConflictDoNothing();
      } catch {
        // Non-blocking: view tracking should never fail profile load
      }
    }

    const allowIndexing =
      targetUser.allowSearchEngineIndexing !== false && !Boolean(targetUser.isMinor);

    let publicAnalyticsSummary: any = null;
    if (
      Boolean(targetUser.publicAnalyticsEnabled) &&
      !Boolean(targetUser.isMinor) &&
      !isRestrictedPrivate
    ) {
      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      const [pv30Res, postViewsSumRes, projLikesRes] = await Promise.all([
        db
          .select({ count: sql<number>`count(*)` })
          .from(profileViews)
          .where(and(eq(profileViews.profileUserId, targetUser.id), gte(profileViews.createdAt, thirtyDaysAgo))),
        db
          .select({ totalViews: sql<number>`coalesce(sum(${posts.viewCount}), 0)` })
          .from(posts)
          .where(and(eq(posts.userId, targetUser.id), eq(posts.moderationStatus, "APPROVED"))),
        db
          .select({ count: sql<number>`count(*)` })
          .from(projectLikes)
          .innerJoin(projects, eq(projectLikes.projectId, projects.id))
          .where(eq(projects.userId, targetUser.id)),
      ]);
      publicAnalyticsSummary = {
        profileViews30d: Number(pv30Res[0]?.count || 0),
        totalPostViews: Number(postViewsSumRes[0]?.totalViews || 0),
        totalLikesReceived: Number(totalLikesRes[0]?.count || 0),
        totalProjectLikes: Number(projLikesRes[0]?.count || 0),
      };
    }

    const responseData: any = {
      ...targetUser,
      accountType: targetUser.accountType || "PERSONAL",
      accountCategory: targetUser.accountCategory || null,
      publicAnalyticsEnabled: Boolean(targetUser.publicAnalyticsEnabled && !targetUser.isMinor),
      publicAnalyticsSummary,
      isPrivate: Boolean(targetUser.isPrivate),
      allowSearchEngineIndexing: allowIndexing,
      allowSearchIndexing: allowIndexing,
      hideFromSearch: !allowIndexing,
      interests: isRestrictedPrivate
        ? []
        : Array.isArray(targetUser.interests)
        ? targetUser.interests
        : [],
      followersCount: Number(followerCountRes[0]?.count || 0),
      followingCount: Number(followingCountRes[0]?.count || 0),
      postsCount: Number(postCountRes[0]?.count || 0),
      projectsCount: Number(projectCountRes[0]?.count || 0),
      totalLikesReceived: Number(totalLikesRes[0]?.count || 0),
      badgesCount: Number(badgesCountRes[0]?.count || 0),
      supportBadge: (await getActiveSupportBadgesMap([targetUser.id])).get(targetUser.id) || null,
      communities: isRestrictedPrivate ? [] : userCommunitiesRows,
      weeklyRank: activeWeeklyRank,
      followStatus,
      isFollowing,
      followsMe,
      notificationPreference,
    };

    // 10 Ekim 2026 Yönetmeliği: Çocuk profillerinde konum ve yabancı erişimi kısıtlamaları
    if (targetUser.isMinor && !isSelf && !isFollowing) {
      responseData.location = null;
      responseData.website = null;
      responseData.communities = [];
      responseData.isScreenshotProtected = true;
      responseData.publicAnalyticsSummary = null;
    }

    // Mutual Followers
    responseData.mutualFollowers = [];
    responseData.mutualFollowersCount = 0;

    if (currentUserId && !isSelf) {
      const myFollowing = await db.select({ followingId: follows.followingId })
        .from(follows)
        .where(and(eq(follows.followerId, currentUserId), eq(follows.status, 'accepted')));

      const myFollowingIds = myFollowing.map((f: any) => f.followingId);

      if (myFollowingIds.length > 0) {
        const mutuals = await db.select({
          id: users.id,
          username: users.username,
          avatarUrl: profiles.avatarUrl,
          displayName: profiles.displayName
        })
        .from(follows)
        .innerJoin(users, eq(users.id, follows.followerId))
        .leftJoin(profiles, eq(profiles.userId, users.id))
        .where(
          and(
            eq(follows.followingId, targetUser.id),
            eq(follows.status, 'accepted'),
            inArray(follows.followerId, myFollowingIds)
          )
        )
        .limit(3);

        const mutualsCountRes = await db.select({ count: sql<number>`count(*)` })
          .from(follows)
          .where(
            and(
              eq(follows.followingId, targetUser.id),
              eq(follows.status, 'accepted'),
              inArray(follows.followerId, myFollowingIds)
            )
          );

        responseData.mutualFollowers = mutuals;
        responseData.mutualFollowersCount = Number(mutualsCountRes[0]?.count || 0);
      }
    }

    res.json({ success: true, data: responseData });
  } catch (error) {
    console.error("usersRouter.get(/:username) error:", error);
    res.status(500).json({ success: false, error: { code: "INTERNAL_SERVER_ERROR", message: "Sunucu hatası." }});
  }
});

const RESERVED_USERNAMES = new Set([
  "admin",
  "root",
  "api",
  "auth",
  "settings",
  "explore",
  "messages",
  "notifications",
  "support",
  "help",
  "gencsosyal",
  "gencone",
  "moderator",
  "system",
]);

usersRouter.patch("/me", requireAuth, async (req, res) => {
  try {
    const currentUserId = requireAuthContext(req);
    const parsed = updateProfileSchema.safeParse(req.body);
    
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: parsed.error.issues[0]?.message || "Geçersiz veri.",
        },
      });
      return;
    }

    const { username: nextUsername, ...profileUpdates } = parsed.data;

    // G-Shield Profile Bio / Display Name protection
    const bioScanText = `${profileUpdates.displayName || ""} ${profileUpdates.bio || ""}`.trim();
    if (bioScanText.length > 0) {
      const gShieldBio = await evaluateWithGShield({
        userId: currentUserId,
        userRole: req.user?.role,
        targetType: "PROFILE_BIO",
        targetId: currentUserId,
        content: bioScanText,
        ipAddress: getClientIp(req),
      });
      if (!gShieldBio.allowed) {
        return res
          .status(gShieldBio.httpStatus)
          .json(buildGShieldHttpErrorBody(gShieldBio));
      }
    }

    // Child Protection Enforcement (10 Ekim 2026 Yönetmeliği)
    const [currentUserRec] = await db
      .select({ isMinor: users.isMinor, username: users.username })
      .from(users)
      .where(eq(users.id, currentUserId))
      .limit(1);

    if (!currentUserRec) {
      return res.status(404).json({
        success: false,
        error: { code: "NOT_FOUND", message: "Kullanıcı bulunamadı." },
      });
    }

    if (currentUserRec.isMinor) {
      if (profileUpdates.isPrivate === false) {
        return res.status(403).json({
          success: false,
          error: { code: "CHILD_PROTECTION_RESTRICTION", message: "10 Ekim 2026 Yönetmeliği gereğince çocuk hesaplarının gizlilik modu kapatılamaz." }
        });
      }
      if (profileUpdates.allowSearchEngineIndexing === true) {
        return res.status(403).json({
          success: false,
          error: { code: "CHILD_PROTECTION_RESTRICTION", message: "10 Ekim 2026 Yönetmeliği gereğince çocuk hesapları arama motoru dizinlerine açılamaz." }
        });
      }
      if (profileUpdates.messagePreference === 'ANYONE') {
        return res.status(403).json({
          success: false,
          error: { code: "CHILD_PROTECTION_RESTRICTION", message: "Çocuk hesapları yabancılardan doğrudan mesaj kabul edecek şekilde ayarlanamaz." }
        });
      }
      if (profileUpdates.defaultPostVisibility === 'PUBLIC') {
        return res.status(403).json({
          success: false,
          error: { code: "CHILD_PROTECTION_RESTRICTION", message: "Çocuk hesaplarının gönderi görünürlüğü herkese açık yapılamaz." }
        });
      }
      if (profileUpdates.accountType === 'COMMUNITY_CLUB' || profileUpdates.accountType === 'TEAM_ORG') {
        return res.status(403).json({
          success: false,
          error: { code: "CHILD_PROTECTION_RESTRICTION", message: "10 Ekim 2026 Yönetmeliği gereğince 15–18 yaş genç hesapları kurumsal/kulüp hesap türüne geçirilemez." }
        });
      }
      if (profileUpdates.publicAnalyticsEnabled === true) {
        return res.status(403).json({
          success: false,
          error: { code: "CHILD_PROTECTION_RESTRICTION", message: "10 Ekim 2026 Yönetmeliği gereğince genç hesaplarında analiz özeti herkese açık paylaşılamaz." }
        });
      }
    }

    if (nextUsername && nextUsername !== currentUserRec.username.toLowerCase()) {
      if (RESERVED_USERNAMES.has(nextUsername)) {
        return res.status(400).json({
          success: false,
          error: { code: "RESERVED_USERNAME", message: "Bu kullanıcı adı sistem tarafından ayrılmıştır." }
        });
      }
      const existingOwner = await db
        .select({ id: users.id })
        .from(users)
        .where(and(sql`LOWER(${users.username}) = LOWER(${nextUsername})`, ne(users.id, currentUserId)))
        .limit(1);
      if (existingOwner.length > 0) {
        return res.status(409).json({
          success: false,
          error: { code: "USERNAME_TAKEN", message: "Bu kullanıcı adı başka bir hesap tarafından kullanılıyor." }
        });
      }
    }

    if (profileUpdates.bio) {
      const modResult = await moderateContent(profileUpdates.bio);
      if (modResult.riskLevel === 'HIGH_RISK' || modResult.riskLevel === 'MEDIUM_RISK') {
        await db.insert(moderationLogs).values({
           entityType: 'PROFILE',
           entityId: currentUserId,
           userId: currentUserId,
           status: 'RESOLVED',
           actionTaken: 'REJECTED',
           riskLevel: modResult.riskLevel,
           category: modResult.category,
           reason: modResult.reason || null
        });
        res.status(403).json({ success: false, error: { code: "POLICY_VIOLATION", message: "Biyografiniz topluluk kurallarına aykırı olduğu için güncellenemedi." }});
        return;
      }
    }

    if (profileUpdates.accountCategory) {
      const modResult = await moderateContent(profileUpdates.accountCategory);
      if (modResult.riskLevel === 'HIGH_RISK' || modResult.riskLevel === 'MEDIUM_RISK') {
        res.status(403).json({ success: false, error: { code: "POLICY_VIOLATION", message: "Uzmanlık/kategori etiketi topluluk kurallarına aykırı olduğu için güncellenemedi." }});
        return;
      }
    }

    let finalUsername = currentUserRec.username;

    await db.transaction(async (tx: typeof db) => {
      if (nextUsername && nextUsername !== currentUserRec.username) {
        await tx
          .update(users)
          .set({ username: nextUsername, updatedAt: new Date() })
          .where(eq(users.id, currentUserId));
        finalUsername = nextUsername;
      }

      if (Object.keys(profileUpdates).length > 0) {
        await tx
          .update(profiles)
          .set({ ...profileUpdates, updatedAt: new Date() })
          .where(eq(profiles.userId, currentUserId));
      }
    });

    res.json({
      success: true,
      data: { message: "Profil güncellendi.", username: finalUsername },
    });
  } catch (error: any) {
    if (error?.code === "23505") {
      res.status(409).json({
        success: false,
        error: { code: "USERNAME_TAKEN", message: "Bu kullanıcı adı zaten kullanımda." },
      });
      return;
    }
    console.error(error);
    res.status(500).json({ success: false, error: { code: "INTERNAL_SERVER_ERROR", message: "Sunucu hatası." }});
  }
});


// Endpoint: PUT /users/me/password
usersRouter.put("/me/password", requireAuth, authRateLimiter, async (req, res) => {
  try {
    const currentUserId = requireAuthContext(req);
    const parsed = changePasswordSchema.safeParse(req.body);
    
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: parsed.error.issues[0]?.message || "Yeni şifre en az 8 karakter olmalı; büyük harf, küçük harf ve rakam içermelidir."
        }
      });
    }

    const { currentPassword, newPassword } = parsed.data;

    const userRecord = await db.select().from(users).where(eq(users.id, currentUserId)).limit(1);
    if (userRecord.length === 0) return res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Kullanıcı bulunamadı." }});

    const isPasswordValid = await argon2.verify(userRecord[0].passwordHash, currentPassword).catch(() => false);
    if (!isPasswordValid) return res.status(400).json({ success: false, error: { code: "BAD_REQUEST", message: "Mevcut şifreniz hatalı." }});

    const newHash = await argon2.hash(newPassword);
    await db.update(users).set({ passwordHash: newHash, updatedAt: new Date() }).where(eq(users.id, currentUserId));

    // Revoke all other sessions while keeping current device session active
    const currentRefreshToken =
      req.cookies?.refreshToken ||
      (typeof req.headers["x-refresh-token"] === "string" ? req.headers["x-refresh-token"] : null);
    if (currentRefreshToken) {
      const currentTokenHash = hashRefreshToken(currentRefreshToken);
      await db
        .update(refreshTokens)
        .set({ revokedAt: new Date() })
        .where(and(eq(refreshTokens.userId, currentUserId), ne(refreshTokens.tokenHash, currentTokenHash)));
    } else {
      await db.update(refreshTokens).set({ revokedAt: new Date() }).where(eq(refreshTokens.userId, currentUserId));
    }

    sendSecurityAlertEmail(userRecord[0].email, userRecord[0].username, "Şifre Değişikliği", new Date().toLocaleString('tr-TR')).catch(console.error);

    res.json({ success: true, data: { message: "Şifre başarıyla güncellendi." }});
  } catch (error) {
    res.status(500).json({ success: false, error: { code: "INTERNAL_SERVER_ERROR", message: "Sunucu hatası." }});
  }
});

// Endpoint: PUT /users/me/email
usersRouter.put("/me/email", requireAuth, authRateLimiter, async (req, res) => {
  try {
    const currentUserId = requireAuthContext(req);
    const parsed = changeEmailSchema.safeParse(req.body);
    
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: parsed.error.issues[0]?.message || "Lütfen geçerli bir e-posta adresi ve mevcut şifrenizi girin."
        }
      });
    }

    const { email, password } = parsed.data;

    const userRecord = await db.select().from(users).where(eq(users.id, currentUserId)).limit(1);
    const isPasswordValid = await argon2.verify(userRecord[0].passwordHash, password).catch(() => false);
    if (!isPasswordValid) return res.status(400).json({ success: false, error: { code: "BAD_REQUEST", message: "Şifre hatalı." }});

    const existingEmail = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (existingEmail.length > 0 && existingEmail[0].id !== currentUserId) {
      return res.status(400).json({ success: false, error: { code: "BAD_REQUEST", message: "Bu e-posta adresi zaten kullanılıyor." }});
    }

    await db.update(users).set({ email, emailVerified: false, updatedAt: new Date() }).where(eq(users.id, currentUserId));
    
    // Generate new email token and send
    const emailToken = generateEmailToken(currentUserId, "verify_email");
    const frontendUrl = process.env.FRONTEND_URL || "http://localhost:3000";
    sendVerificationEmail(email, userRecord[0].username, `${frontendUrl}/verify-email?token=${emailToken}`).catch(console.error);

    res.json({ success: true, data: { message: "E-posta başarıyla güncellendi. Lütfen yeni adresinizi doğrulayın." }});
  } catch (error) {
    res.status(500).json({ success: false, error: { code: "INTERNAL_SERVER_ERROR", message: "Sunucu hatası." }});
  }
});

// Endpoint: POST /users/me/delete
usersRouter.post("/me/delete", requireAuth, authRateLimiter, async (req, res) => {
  try {
    const currentUserId = requireAuthContext(req);
    const parsed = deleteAccountSchema.safeParse(req.body);
    
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: parsed.error.issues[0]?.message || "Hesabınızı silmek için mevcut şifrenizi girin."
        }
      });
    }

    const { password } = parsed.data;
    const userRecord = await db.select().from(users).where(eq(users.id, currentUserId)).limit(1);
    
    const isPasswordValid = await argon2.verify(userRecord[0].passwordHash, password).catch(() => false);
    if (!isPasswordValid) return res.status(400).json({ success: false, error: { code: "BAD_REQUEST", message: "Şifre hatalı." }});

    if (userRecord[0].twoFactorEnabled) {
      const rawCode = typeof req.body.code === "string" ? req.body.code.trim() : "";
      if (!rawCode) {
        return res.status(400).json({
          success: false,
          error: {
            code: "TWO_FACTOR_REQUIRED",
            message: "Hesabınızda 2FA aktif. Lütfen 6 haneli doğrulama kodunu veya kurtarma kodunu girin."
          }
        });
      }
      try {
        let verified2FA = false;
        const cleanDigits = rawCode.replace(/\s+/g, "");
        if (/^\d{6}$/.test(cleanDigits) && userRecord[0].twoFactorSecret) {
          const secret = decryptString(userRecord[0].twoFactorSecret);
          verified2FA = authenticator.verify({ token: cleanDigits, secret });
        }
        if (!verified2FA) {
          const cleanRecovery = rawCode.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
          if (cleanRecovery.length >= 6) {
            const unusedCodes = await db
              .select()
              .from(recoveryCodes)
              .where(and(eq(recoveryCodes.userId, currentUserId), eq(recoveryCodes.used, false)));
            for (const rc of unusedCodes) {
              const match = await argon2.verify(rc.codeHash, cleanRecovery).catch(() => false);
              if (match) {
                verified2FA = true;
                break;
              }
            }
          }
        }
        if (!verified2FA) {
          return res.status(400).json({
            success: false,
            error: { code: "INVALID_CODE", message: "2FA doğrulama kodu veya kurtarma kodu hatalı." }
          });
        }
      } catch (e) {
        return res.status(500).json({ success: false, error: { code: "INTERNAL_SERVER_ERROR", message: "Güvenlik ayarları okunamadı." }});
      }
    }

    // Media cleanup
    const userProfile = await db.select({ avatarUrl: profiles.avatarUrl, coverUrl: profiles.coverUrl }).from(profiles).where(eq(profiles.userId, currentUserId)).limit(1);
    const userPosts = await db.select({ id: posts.id }).from(posts).where(eq(posts.userId, currentUserId));
    const postIds = userPosts.map((p: { id: number }) => p.id);
    
    let allMediaUrls: string[] = [];
    if (userProfile.length > 0) {
      if (userProfile[0].avatarUrl) allMediaUrls.push(userProfile[0].avatarUrl);
      if (userProfile[0].coverUrl) allMediaUrls.push(userProfile[0].coverUrl);
    }
    
    if (postIds.length > 0) {
      const pm = await db.select({ mediaUrl: postMedia.mediaUrl }).from(postMedia).where(inArray(postMedia.postId, postIds));
      allMediaUrls.push(...pm.map((m: { mediaUrl: string }) => m.mediaUrl));
    }
    
    allMediaUrls.forEach(url => {
      try {
        if (!url || !url.startsWith('/uploads/') || url.includes('..')) return;
        const filePath = path.join(process.cwd(), url);
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
      } catch (e) {
        console.error("File deletion failed:", e);
      }
    });

    await db.delete(users).where(eq(users.id, currentUserId));
    
    res.clearCookie("refreshToken");
    res.json({ success: true, data: { message: "Hesabınız başarıyla silindi." }});
  } catch (error) {
    res.status(500).json({ success: false, error: { code: "INTERNAL_SERVER_ERROR", message: "Sunucu hatası." }});
  }
});


// Block user
usersRouter.post("/:id/block", requireAuth, async (req, res) => {
  try {
    const targetUserId = parseInt(req.params.id as string);
    const currentUserId = requireAuthContext(req);
    
    if (isNaN(targetUserId) || targetUserId === currentUserId) {
      return res.status(400).json({ success: false, error: { code: "BAD_REQUEST", message: "Geçersiz kullanıcı." }});
    }

    // Insert block
    await db.insert(blocks).values({
      blockerId: currentUserId,
      blockedId: targetUserId
    }).onConflictDoNothing();

    // Remove any follows in both directions
    await db.delete(follows).where(
      or(
        and(eq(follows.followerId, currentUserId), eq(follows.followingId, targetUserId)),
        and(eq(follows.followerId, targetUserId), eq(follows.followingId, currentUserId))
      )
    );

    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false, error: { code: "INTERNAL_SERVER_ERROR", message: "Sunucu hatası." }});
  }
});

// Unblock user
usersRouter.delete("/:id/block", requireAuth, async (req, res) => {
  try {
    const targetUserId = parseInt(req.params.id as string);
    const currentUserId = requireAuthContext(req);
    
    if (isNaN(targetUserId)) {
      return res.status(400).json({ success: false, error: { code: "BAD_REQUEST", message: "Geçersiz kullanıcı." }});
    }

    await db.delete(blocks).where(
      and(eq(blocks.blockerId, currentUserId), eq(blocks.blockedId, targetUserId))
    );

    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false, error: { code: "INTERNAL_SERVER_ERROR", message: "Sunucu hatası." }});
  }
});


usersRouter.put("/:id/follow-preference", requireAuth, async (req, res) => {
  try {
    const targetUserId = parseInt(req.params.id as string);
    const currentUserId = requireAuthContext(req);
    const { preference } = req.body;
    
    if (isNaN(targetUserId) || !['none', 'standard', 'all'].includes(preference)) {
      return res.status(400).json({ success: false, error: { message: "Geçersiz istek." }});
    }

    const result = await db.update(follows)
      .set({ notificationPreference: preference })
      .where(and(eq(follows.followerId, currentUserId), eq(follows.followingId, targetUserId)));
      
    if (result.rowCount === 0) {
        return res.status(404).json({ success: false, error: { message: "Kullanıcı takip edilmiyor." }});
    }
    
    res.json({ success: true, message: "Bildirim tercihi güncellendi." });
  } catch (error) {
    console.error("Follow preference error:", error);
    res.status(500).json({ success: false, error: { message: "Sunucu hatası." }});
  }
});

// GET /users/me/notification-preferences
usersRouter.get("/me/notification-preferences", requireAuth, async (req, res) => {
  try {
    const currentUserId = requireAuthContext(req);
    const prefs = await db.select().from(notificationPreferences).where(eq(notificationPreferences.userId, currentUserId)).limit(1);
    
    if (prefs.length === 0) {
      // Return defaults if not exists
      return res.json({
        success: true,
        data: {
          pushEnabled: true,
          emailEnabled: true,
          likes: true,
          comments: true,
          mentions: true,
          follows: true,
          messages: true,
          newsletters: false,
        }
      });
    }
    
    res.json({ success: true, data: prefs[0] });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, error: { message: "Sunucu hatası." }});
  }
});

// PUT /users/me/notification-preferences
usersRouter.put("/me/notification-preferences", requireAuth, async (req, res) => {
  try {
    const currentUserId = requireAuthContext(req);
    const { pushEnabled, emailEnabled, likes, comments, mentions, follows, messages, newsletters } = req.body;
    
    const [updated] = await db.insert(notificationPreferences).values({
      userId: currentUserId,
      pushEnabled: pushEnabled ?? true,
      emailEnabled: emailEnabled ?? true,
      likes: likes ?? true,
      comments: comments ?? true,
      mentions: mentions ?? true,
      follows: follows ?? true,
      messages: messages ?? true,
      newsletters: newsletters ?? false,
    }).onConflictDoUpdate({
      target: notificationPreferences.userId,
      set: {
        pushEnabled: pushEnabled ?? true,
        emailEnabled: emailEnabled ?? true,
        likes: likes ?? true,
        comments: comments ?? true,
        mentions: mentions ?? true,
        follows: follows ?? true,
        messages: messages ?? true,
        newsletters: newsletters ?? false,
      }
    }).returning();
    
    res.json({ success: true, data: updated });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, error: { message: "Sunucu hatası." }});
  }
});
