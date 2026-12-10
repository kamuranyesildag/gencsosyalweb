import { Router } from "express";
import { db } from "../../src/db/index.js";
import {
  notifications,
  users,
  profiles,
  communities,
  emergencyAlerts,
  posts,
  comments,
  projects,
  projectComments,
} from "../../src/db/schema.js";
import { eq, desc, and, lt, or } from "drizzle-orm";
import { decodeCursor, encodeCursor } from "../utils/cursor.js";
import { requireAuth, requireAuthContext } from "../middleware/auth.js";
import { standardLimiter } from "../middleware/rateLimiter.js";
import { paginationSchema } from "../validators/api.js";
import {
  handleRegisterMobilePushToken,
  handleUnregisterMobilePushToken,
} from "./push.js";

export const notificationsRouter = Router();

notificationsRouter.get("/", requireAuth, async (req, res) => {
  try {
    const currentUserId = requireAuthContext(req);
    const parsed = paginationSchema.safeParse(req.query);
    const { page, limit, cursor } = parsed.success
      ? parsed.data
      : { page: 1, limit: 20, cursor: undefined };
    const offset = (page - 1) * limit;
    let cursorCondition: any = undefined;
    if (cursor) {
      const decoded = decodeCursor(cursor);
      if (decoded) {
        cursorCondition = or(
          lt(notifications.createdAt, decoded.createdAt),
          and(eq(notifications.createdAt, decoded.createdAt), lt(notifications.id, decoded.id))
        );
      }
    }

    const rawList = await db
      .select({
        id: notifications.id,
        type: notifications.type,
        content: notifications.content,
        postId: notifications.postId,
        projectId: notifications.projectId,
        commentId: notifications.commentId,
        projectCommentId: notifications.projectCommentId,
        communityId: notifications.communityId,
        emergencyAlertId: notifications.emergencyAlertId,
        isRead: notifications.isRead,
        createdAt: notifications.createdAt,
        actor: {
          id: users.id,
          publicId: users.publicId,
          username: users.username,
          displayName: profiles.displayName,
          avatarUrl: profiles.avatarUrl,
          isVerified: users.isVerified,
        },
        post: {
          id: posts.id,
          publicId: posts.publicId,
          content: posts.content,
        },
        comment: {
          id: comments.id,
          publicId: comments.publicId,
          content: comments.content,
        },
        project: {
          id: projects.id,
          title: projects.title,
        },
        projectComment: {
          id: projectComments.id,
          content: projectComments.content,
        },
        community: {
          id: communities.id,
          name: communities.name,
          slug: communities.slug,
          avatarUrl: communities.avatarUrl,
        },
        emergencyAlert: {
          id: emergencyAlerts.id,
          incidentCode: emergencyAlerts.incidentCode,
          title: emergencyAlerts.title,
          message: emergencyAlerts.message,
          recommendedAction: emergencyAlerts.recommendedAction,
          severity: emergencyAlerts.severity,
          category: emergencyAlerts.category,
          status: emergencyAlerts.status,
          actionLabel: emergencyAlerts.actionLabel,
          actionUrl: emergencyAlerts.actionUrl,
        },
      })
      .from(notifications)
      .leftJoin(users, eq(notifications.actorId, users.id))
      .leftJoin(profiles, eq(users.id, profiles.userId))
      .leftJoin(posts, eq(notifications.postId, posts.id))
      .leftJoin(comments, eq(notifications.commentId, comments.id))
      .leftJoin(projects, eq(notifications.projectId, projects.id))
      .leftJoin(projectComments, eq(notifications.projectCommentId, projectComments.id))
      .leftJoin(communities, eq(notifications.communityId, communities.id))
      .leftJoin(emergencyAlerts, eq(notifications.emergencyAlertId, emergencyAlerts.id))
      .where(
        and(
          eq(notifications.recipientId, currentUserId),
          cursorCondition ? cursorCondition : undefined
        )
      )
      .orderBy(desc(notifications.createdAt), desc(notifications.id))
      .limit(limit)
      .offset(offset);

    // Strip empty LEFT JOIN objects cleanly so frontend sees null instead of { id: null }
    const list = rawList.map((item: any) => ({
      ...item,
      actor: item.actor?.id ? item.actor : null,
      post: item.post?.id ? item.post : null,
      comment: item.comment?.id ? item.comment : null,
      project: item.project?.id ? item.project : null,
      projectComment: item.projectComment?.id ? item.projectComment : null,
      community: item.community?.id ? item.community : null,
      emergencyAlert: item.emergencyAlert?.id ? item.emergencyAlert : null,
    }));

    let nextCursor: string | undefined = undefined;
    if (list.length === limit) {
      const last = list[list.length - 1];
      nextCursor = encodeCursor(last.createdAt, last.id);
    }
    res.json({ success: true, data: list, meta: { nextCursor } });
  } catch (error) {
    console.error("[Notifications] List error:", error);
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_SERVER_ERROR", message: "Sunucu hatası." },
    });
  }
});

notificationsRouter.put("/read", requireAuth, async (req, res) => {
  try {
    const currentUserId = requireAuthContext(req);
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(eq(notifications.recipientId, currentUserId));

    res.json({ success: true, data: { message: "Tümü okundu olarak işaretlendi." } });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_SERVER_ERROR", message: "Sunucu hatası." },
    });
  }
});

notificationsRouter.post("/:id/read", requireAuth, async (req, res) => {
  try {
    const notifId = parseInt(req.params.id as string, 10);
    if (!Number.isFinite(notifId)) {
      res.status(400).json({
        success: false,
        error: { code: "INVALID_ID", message: "Geçersiz bildirim kimliği." },
      });
      return;
    }
    const currentUserId = requireAuthContext(req);

    await db
      .update(notifications)
      .set({ isRead: true })
      .where(and(eq(notifications.id, notifId), eq(notifications.recipientId, currentUserId)));

    res.json({ success: true, data: { message: "Okundu olarak işaretlendi." } });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_SERVER_ERROR", message: "Sunucu hatası." },
    });
  }
});

// Mobile App Device Push Token Aliases (/api/v1/notifications/device-token & /register-device)
notificationsRouter.post(
  "/device-token",
  requireAuth,
  standardLimiter,
  handleRegisterMobilePushToken
);
notificationsRouter.post(
  "/register-device",
  requireAuth,
  standardLimiter,
  handleRegisterMobilePushToken
);
notificationsRouter.delete(
  "/device-token",
  requireAuth,
  standardLimiter,
  handleUnregisterMobilePushToken
);
notificationsRouter.post(
  "/unregister-device",
  requireAuth,
  standardLimiter,
  handleUnregisterMobilePushToken
);
