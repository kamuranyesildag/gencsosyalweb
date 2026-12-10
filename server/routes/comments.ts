import { Router } from "express";
import { db } from "../../src/db/index.js";
import { comments, users, profiles } from "../../src/db/schema.js";
import { eq, desc, lt, or, and } from "drizzle-orm";
import { decodeCursor, encodeCursor } from "../utils/cursor.js";
import { optionalAuthContext, optionalAuth } from "../middleware/auth.js";
import { paginationSchema } from "../validators/api.js";
import { verifyPostAccess } from "../utils/visibility.js";
import { resolvePostInternalId } from "../utils/publicId.js";

export const commentsRouter = Router();

// GET /posts/:id/comments
commentsRouter.get("/:id/comments", optionalAuth, async (req, res) => {
  try {
    const postId = await resolvePostInternalId(req.params.id as string);
    if (!postId || postId <= 0) {
      return res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Gönderi bulunamadı." } });
    }
    const currentUserId = optionalAuthContext(req);
    if (!(await verifyPostAccess(postId, currentUserId))) return res.status(403).json({ success: false, error: { code: "FORBIDDEN", message: "Bu gönderiye erişiminiz yok." }});
    const parsed = paginationSchema.safeParse(req.query);
    const { limit, cursor } = parsed.success ? parsed.data : { limit: 20, cursor: undefined };

    let cursorCondition: any = undefined;
    if (cursor) {
      const decoded = decodeCursor(cursor);
      if (decoded) {
        cursorCondition = or(lt(comments.createdAt, decoded.createdAt), and(eq(comments.createdAt, decoded.createdAt), lt(comments.id, decoded.id)));
      }
    }

    const list = await db.select({
      id: comments.id,
      publicId: comments.publicId,
      postId: comments.postId,
      userId: comments.userId,
      content: comments.content,
      parentId: comments.parentId,
      createdAt: comments.createdAt,
      updatedAt: comments.updatedAt,
      user: {
        id: users.id,
        publicId: users.publicId,
        username: users.username,
        displayName: profiles.displayName,
        avatarUrl: profiles.avatarUrl,
        isVerified: users.isVerified,
        verificationCategory: users.verificationCategory,
      }
    })
    .from(comments)
    .innerJoin(users, eq(comments.userId, users.id))
    .leftJoin(profiles, eq(users.id, profiles.userId))
    .where(and(eq(comments.postId, postId), eq(comments.moderationStatus, 'APPROVED'), cursorCondition ? cursorCondition : undefined))
    .orderBy(desc(comments.createdAt), desc(comments.id))
    .limit(limit);

    let nextCursor: string | undefined = undefined;
    if (list.length === limit) {
      const last = list[list.length - 1];
      nextCursor = encodeCursor(last.createdAt, last.id);
    }
    res.json({ success: true, data: list, meta: { nextCursor } });
  } catch (error) {
    res.status(500).json({ success: false, error: { code: "INTERNAL_SERVER_ERROR", message: "Sunucu hatası." }});
  }
});
