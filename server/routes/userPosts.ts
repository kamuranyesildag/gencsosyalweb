import { sql, eq, desc, isNull, inArray, and, or, lt, exists } from 'drizzle-orm';
import { Router } from "express";
import { db } from "../../src/db/index.js";
import { posts, postMedia, users, profiles, follows, reposts, postCollaborators, reactions } from "../../src/db/schema.js";
import { decodeCursor, encodeCursor } from "../utils/cursor.js";
import { requireAuth, requireAuthContext, optionalAuthContext, optionalAuth } from "../middleware/auth.js";
import { populatePostStats } from "../utils/postStats.js";
import { paginationSchema } from "../validators/api.js";
import { getBlockedIds } from "../utils/blocks.js";
import { resolveUserInternalId } from "../utils/publicId.js";

export const userPostsRouter = Router();

userPostsRouter.get("/:id/posts", optionalAuth, async (req, res) => {
  try {
    const targetUserId = await resolveUserInternalId(req.params.id as string);
    if (!targetUserId) {
      return res.status(400).json({ success: false, error: { code: "BAD_REQUEST", message: "Geçersiz kullanıcı ID'si." } });
    }
    const currentUserId = optionalAuthContext(req);
    const parsed = paginationSchema.safeParse(req.query);
    const { page, limit, cursor } = parsed.success ? parsed.data : { page: 1, limit: 20, cursor: undefined };
    const offset = (page - 1) * limit;
    let cursorCondition: any = undefined;
    if (cursor) {
      const decoded = decodeCursor(cursor);
      if (decoded) {
        cursorCondition = or(lt(posts.createdAt, decoded.createdAt), and(eq(posts.createdAt, decoded.createdAt), lt(posts.id, decoded.id)));
      }
    }

    const moderationCondition = currentUserId
      ? or(eq(posts.moderationStatus, 'APPROVED'), eq(posts.userId, currentUserId))
      : eq(posts.moderationStatus, 'APPROVED');

    const rawFilter = typeof req.query.filter === "string" ? req.query.filter.toLowerCase() : "all";
    const mediaFilterCondition =
      rawFilter === "videos"
        ? exists(
            db
              .select({ id: postMedia.id })
              .from(postMedia)
              .where(and(eq(postMedia.postId, posts.id), eq(postMedia.mediaType, "video")))
          )
        : rawFilter === "photos"
        ? exists(
            db
              .select({ id: postMedia.id })
              .from(postMedia)
              .where(and(eq(postMedia.postId, posts.id), eq(postMedia.mediaType, "image")))
          )
        : rawFilter === "media"
        ? exists(
            db
              .select({ id: postMedia.id })
              .from(postMedia)
              .where(eq(postMedia.postId, posts.id))
          )
        : undefined;

    const p1 = db.select({
      id: posts.id,
      content: posts.content,
      postType: posts.postType,
      contentWarning: posts.contentWarning,
      visibility: posts.visibility,
      viewCount: posts.viewCount,
      createdAt: posts.createdAt,
      quotedPostId: posts.quotedPostId,
      userId: posts.userId,
      user: {
        id: users.id,
        username: users.username,
        displayName: profiles.displayName,
        avatarUrl: profiles.avatarUrl,
        isVerified: users.isVerified,
        verificationCategory: users.verificationCategory,
      },
      __repostCreatedAt: sql<Date>`NULL`,
      __repostUserId: sql<number>`NULL`,
    })
    .from(posts)
    .innerJoin(users, eq(posts.userId, users.id))
    .leftJoin(profiles, eq(users.id, profiles.userId))
    .where(and(eq(posts.userId, targetUserId), isNull(posts.communityId), moderationCondition, mediaFilterCondition, cursorCondition ? cursorCondition : undefined))
    .orderBy(desc(posts.createdAt), desc(posts.id))
    .limit(limit);

    let repostCursorCondition: any = undefined;
    if (cursor) {
      const decoded = decodeCursor(cursor);
      if (decoded) {
        repostCursorCondition = or(lt(reposts.createdAt, decoded.createdAt), and(eq(reposts.createdAt, decoded.createdAt), lt(reposts.id, decoded.id)));
      }
    }

    const p2 = db.select({
      id: posts.id,
      content: posts.content,
      postType: posts.postType,
      contentWarning: posts.contentWarning,
      visibility: posts.visibility,
      viewCount: posts.viewCount,
      createdAt: posts.createdAt,
      quotedPostId: posts.quotedPostId,
      userId: posts.userId,
      user: {
        id: users.id,
        username: users.username,
        displayName: profiles.displayName,
        avatarUrl: profiles.avatarUrl,
        isVerified: users.isVerified,
        verificationCategory: users.verificationCategory,
      },
      __repostCreatedAt: reposts.createdAt,
      __repostUserId: reposts.userId,
    })
    .from(reposts)
    .innerJoin(posts, eq(reposts.postId, posts.id))
    .innerJoin(users, eq(posts.userId, users.id))
    .leftJoin(profiles, eq(users.id, profiles.userId))
    .where(and(eq(reposts.userId, targetUserId), isNull(posts.communityId), moderationCondition, mediaFilterCondition, repostCursorCondition ? repostCursorCondition : undefined))
    .orderBy(desc(reposts.createdAt), desc(reposts.id))
    .limit(limit);

    let collabCursorCondition: any = undefined;
    if (cursor) {
      const decoded = decodeCursor(cursor);
      if (decoded) {
        collabCursorCondition = or(lt(posts.createdAt, decoded.createdAt), and(eq(posts.createdAt, decoded.createdAt), lt(posts.id, decoded.id)));
      }
    }

    const p3 = db.select({
      id: posts.id,
      content: posts.content,
      postType: posts.postType,
      contentWarning: posts.contentWarning,
      visibility: posts.visibility,
      viewCount: posts.viewCount,
      createdAt: posts.createdAt,
      quotedPostId: posts.quotedPostId,
      userId: posts.userId,
      user: {
        id: users.id,
        username: users.username,
        displayName: profiles.displayName,
        avatarUrl: profiles.avatarUrl,
        isVerified: users.isVerified,
        verificationCategory: users.verificationCategory,
      },
      __repostCreatedAt: sql<Date>`NULL`,
      __repostUserId: sql<number>`NULL`,
    })
    .from(postCollaborators)
    .innerJoin(posts, eq(postCollaborators.postId, posts.id))
    .innerJoin(users, eq(posts.userId, users.id))
    .leftJoin(profiles, eq(users.id, profiles.userId))
    .where(and(
      eq(postCollaborators.userId, targetUserId),
      eq(postCollaborators.status, 'accepted'),
      isNull(posts.communityId),
      moderationCondition,
      mediaFilterCondition,
      collabCursorCondition ? collabCursorCondition : undefined
    ))
    .orderBy(desc(posts.createdAt), desc(posts.id))
    .limit(limit);

    const [authoredPosts, repostedPosts, collabPosts] = await Promise.all([p1, p2, p3]);

    // Make sure we deduplicate since a user could potentially be in both but shouldn't be
    const uniqueIds = new Set();
    let allPosts = [];
    
    for (const p of [...authoredPosts, ...repostedPosts, ...collabPosts]) {
      const uniqueKey = p.__repostUserId ? `repost-${p.id}` : `post-${p.id}`;
      if (!uniqueIds.has(uniqueKey)) {
        uniqueIds.add(uniqueKey);
        allPosts.push(p);
      }
    }

    let userPosts = allPosts.sort((a, b) => {
      const timeA = (a.__repostCreatedAt || a.createdAt).getTime();
      const timeB = (b.__repostCreatedAt || b.createdAt).getTime();
      return timeB - timeA;
    }).slice(0, limit);
  

    // Profile privacy check
    const targetProfile = await db.select({ isPrivate: profiles.isPrivate }).from(profiles).where(eq(profiles.userId, targetUserId)).limit(1);
    const isPrivate = targetProfile.length > 0 ? targetProfile[0].isPrivate : false;

    let isFollowing = false;
    if (currentUserId) {
      const followRecord = await db.select().from(follows).where(and(eq(follows.followerId, currentUserId), eq(follows.followingId, targetUserId))).limit(1);
      isFollowing = followRecord.length > 0 && followRecord[0].status === 'accepted';
    }
    const isSelf = currentUserId ? currentUserId === targetUserId : false;

    if (isPrivate && !isSelf && !isFollowing) {
      return res.json({ success: true, data: [] });
    }

    if (currentUserId) {
      const blockedIds = await getBlockedIds(currentUserId);
      if (blockedIds.includes(targetUserId)) {
        return res.status(403).json({ success: false, error: { code: "FORBIDDEN", message: "Kullanıcıya erişiminiz yok." } });
      }
    }

    const targetUserInfo = await db.select({
      username: users.username,
      displayName: profiles.displayName
    }).from(users).leftJoin(profiles, eq(users.id, profiles.userId)).where(eq(users.id, targetUserId)).limit(1);

    const visiblePosts = userPosts.filter((p: any) => {
        if (p.visibility === 'PUBLIC') return true;
        if (isSelf) return true;
        if (p.visibility === 'FOLLOWERS' && isFollowing) return true;
        return false;
    });

    const populatedPosts = await populatePostStats(visiblePosts, currentUserId ?? undefined);
    const formattedPosts = populatedPosts.map((p: any) => {
      if (p.__repostUserId === targetUserId && targetUserInfo.length > 0) {
        p.repostedBy = targetUserInfo[0];
      }
      return p;
    });

    let nextCursor: string | undefined = undefined;
    if (visiblePosts.length === limit) {
      const last = visiblePosts[visiblePosts.length - 1];
      nextCursor = encodeCursor(last.createdAt, last.id);
    }
    res.json({ success: true, data: formattedPosts, meta: { nextCursor } });
  } catch (error) {
    console.error("userPostsRouter error:", error);
    res.status(500).json({ success: false, error: { code: "INTERNAL_SERVER_ERROR", message: "Sunucu hatası." }});
  }
});

// GET /api/v1/users/:id/likes — Profile owner's liked posts
userPostsRouter.get("/:id/likes", requireAuth, async (req, res) => {
  try {
    const targetUserId = parseInt(req.params.id as string);
    if (isNaN(targetUserId)) {
      return res.status(400).json({ success: false, error: { code: "BAD_REQUEST", message: "Geçersiz kullanıcı ID'si." } });
    }
    const currentUserId = requireAuthContext(req);
    if (currentUserId !== targetUserId) {
      return res.status(403).json({
        success: false,
        error: { code: "FORBIDDEN", message: "Yalnızca kendi beğendiğiniz gönderileri görüntüleyebilirsiniz." },
      });
    }

    const parsed = paginationSchema.safeParse(req.query);
    const { page, limit } = parsed.success ? parsed.data : { page: 1, limit: 20 };
    const offset = (page - 1) * limit;

    const likedRows = await db
      .select({
        id: posts.id,
        content: posts.content,
        postType: posts.postType,
        contentWarning: posts.contentWarning,
        visibility: posts.visibility,
        viewCount: posts.viewCount,
        createdAt: posts.createdAt,
        quotedPostId: posts.quotedPostId,
        userId: posts.userId,
        user: {
          id: users.id,
          username: users.username,
          displayName: profiles.displayName,
          avatarUrl: profiles.avatarUrl,
          isVerified: users.isVerified,
          verificationCategory: users.verificationCategory,
        },
      })
      .from(reactions)
      .innerJoin(posts, eq(reactions.postId, posts.id))
      .innerJoin(users, eq(posts.userId, users.id))
      .leftJoin(profiles, eq(users.id, profiles.userId))
      .where(and(eq(reactions.userId, targetUserId), eq(posts.moderationStatus, "APPROVED")))
      .orderBy(desc(reactions.createdAt), desc(reactions.id))
      .limit(limit)
      .offset(offset);

    const populated = await populatePostStats(likedRows, currentUserId);
    res.json({ success: true, data: populated });
  } catch (error) {
    console.error("userPostsRouter /likes error:", error);
    res.status(500).json({ success: false, error: { code: "INTERNAL_SERVER_ERROR", message: "Sunucu hatası." } });
  }
});
