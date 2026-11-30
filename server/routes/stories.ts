import { Router } from "express";
import fs from "fs";
import path from "path";
import { db } from "../../src/db/index.js";
import { stories, storyViews, follows, users, profiles } from "../../src/db/schema.js";
import { eq, inArray, gt, desc, and, sql } from "drizzle-orm";
import { requireAuth, requireAuthContext, optionalAuth, optionalAuthContext } from "../middleware/auth.js";
import { strictLimiter } from "../middleware/rateLimiter.js";
import { getBlockedIds } from "../utils/blocks.js";
import { getUploadDir } from "../utils/uploadConfig.js";
import { moderateContent } from "../services/moderation/index.js";
import { z } from "zod";

export const storiesRouter = Router();

const MAX_ACTIVE_STORIES_PER_USER = 15;
const SAFE_UPLOAD_URL_REGEX = /^\/uploads\/([a-f0-9]{16,64}(?:_compressed)?)\.(webp|mp4)$/;

const createStorySchema = z.object({
  mediaUrl: z
    .string()
    .trim()
    .min(1, "Medya adresi gereklidir.")
    .max(255)
    .regex(
      SAFE_UPLOAD_URL_REGEX,
      "Yalnızca sunucumuzda doğrulanmış güvenli medya dosyaları hikayede paylaşılabilir."
    ),
  mediaType: z.enum(["image", "video"]),
  caption: z.string().trim().max(280).optional(),
});

function resolveSafeUploadPath(mediaUrl: string): string | null {
  const match = SAFE_UPLOAD_URL_REGEX.exec(mediaUrl);
  if (!match) return null;
  const filename = `${match[1]}.${match[2]}`;
  const uploadRoot = path.resolve(getUploadDir());
  const resolved = path.resolve(uploadRoot, filename);
  if (!resolved.startsWith(uploadRoot + path.sep)) {
    return null;
  }
  return resolved;
}

storiesRouter.post("/", requireAuth, strictLimiter, async (req, res) => {
  try {
    const currentUserId = requireAuthContext(req);
    const parsed = createStorySchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: parsed.error.issues[0]?.message || "Geçersiz hikaye verisi.",
        },
      });
    }

    const { mediaUrl, mediaType, caption } = parsed.data;

    // 1. Verify mediaType matches file extension strictly
    if (
      (mediaType === "image" && !mediaUrl.endsWith(".webp")) ||
      (mediaType === "video" && !mediaUrl.endsWith(".mp4"))
    ) {
      return res.status(400).json({
        success: false,
        error: {
          code: "MEDIA_TYPE_MISMATCH",
          message: "Medya türü ile yüklenen dosya formatı uyuşmuyor.",
        },
      });
    }

    // 2. Verify referenced upload actually exists inside upload directory
    const diskPath = resolveSafeUploadPath(mediaUrl);
    if (!diskPath || !fs.existsSync(diskPath)) {
      return res.status(400).json({
        success: false,
        error: {
          code: "MEDIA_NOT_FOUND",
          message: "Yüklenen medya dosyası doğrulanamadı. Lütfen yeniden yükleyin.",
        },
      });
    }

    // 3. Enforce per-user active story quota (prevents story-bar flooding)
    const now = new Date();
    const activeCountRes = await db
      .select({ count: sql<number>`cast(count(*) as integer)` })
      .from(stories)
      .where(and(eq(stories.userId, currentUserId), gt(stories.expiresAt, now)));

    if ((activeCountRes[0]?.count || 0) >= MAX_ACTIVE_STORIES_PER_USER) {
      return res.status(429).json({
        success: false,
        error: {
          code: "STORY_QUOTA_EXCEEDED",
          message: `24 saat içinde en fazla ${MAX_ACTIVE_STORIES_PER_USER} aktif hikaye paylaşabilirsiniz.`,
        },
      });
    }

    // 4. Automatic content safety check on story text/caption if provided
    if (caption && caption.trim().length > 0) {
      try {
        const modResult = await moderateContent(caption.trim());
        if (modResult && modResult.riskLevel === "HIGH_RISK") {
          return res.status(400).json({
            success: false,
            error: {
              code: "MODERATION_BLOCKED",
              message:
                "Hikaye metni topluluk güvenliği kurallarına aykırı içerik barındırdığı için paylaşılamadı.",
            },
          });
        }
      } catch {
        // Non-fatal fallback if moderation engine is unavailable
      }
    }

    const expiresAt = new Date(now.getTime() + 24 * 60 * 60 * 1000);

    const [story] = await db
      .insert(stories)
      .values({
        userId: currentUserId,
        mediaUrl,
        mediaType,
        expiresAt,
      })
      .returning();

    res.status(201).json({ success: true, data: story });
  } catch (error) {
    console.error("Create story error:", error);
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_SERVER_ERROR", message: "Hikaye oluşturulurken bir sunucu hatası oluştu." },
    });
  }
});

storiesRouter.get("/", optionalAuth, async (req, res) => {
  try {
    const currentUserId = optionalAuthContext(req);
    const now = new Date();
    let targetIds: number[] = [];

    if (currentUserId) {
      const blockedIds = await getBlockedIds(currentUserId);
      const followingRecords = await db
        .select({ followingId: follows.followingId })
        .from(follows)
        .where(and(eq(follows.followerId, currentUserId), eq(follows.status, "accepted")));
      targetIds = followingRecords.map((f: { followingId: number }) => f.followingId);
      targetIds.push(currentUserId);
      targetIds = targetIds.filter((id: number) => !blockedIds.includes(id));
    }

    const queryCondition =
      currentUserId && targetIds.length > 0
        ? and(inArray(stories.userId, targetIds), gt(stories.expiresAt, now), eq(users.isActive, true))
        : and(gt(stories.expiresAt, now), eq(users.isActive, true));

    const activeStories = await db
      .select({
        id: stories.id,
        mediaUrl: stories.mediaUrl,
        mediaType: stories.mediaType,
        createdAt: stories.createdAt,
        expiresAt: stories.expiresAt,
        user: {
          id: users.id,
          username: users.username,
          displayName: profiles.displayName,
          avatarUrl: profiles.avatarUrl,
        },
      })
      .from(stories)
      .innerJoin(users, eq(stories.userId, users.id))
      .leftJoin(profiles, eq(users.id, profiles.userId))
      .where(queryCondition)
      .orderBy(desc(stories.createdAt))
      .limit(40);

    res.json({ success: true, data: activeStories });
  } catch (error) {
    console.error("Get stories error:", error);
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_SERVER_ERROR", message: "Hikayeler alınamadı." },
    });
  }
});

storiesRouter.post("/:id/view", requireAuth, strictLimiter, async (req, res) => {
  try {
    const currentUserId = requireAuthContext(req);
    const storyId = parseInt(req.params.id as string, 10);

    if (!Number.isInteger(storyId) || storyId <= 0) {
      return res.status(400).json({
        success: false,
        error: { code: "INVALID_ID", message: "Geçersiz hikaye kimliği." },
      });
    }

    const [story] = await db
      .select({ id: stories.id, userId: stories.userId, expiresAt: stories.expiresAt })
      .from(stories)
      .where(eq(stories.id, storyId))
      .limit(1);

    if (!story || new Date(story.expiresAt) <= new Date()) {
      return res.status(404).json({
        success: false,
        error: { code: "NOT_FOUND", message: "Hikaye bulunamadı veya süresi doldu." },
      });
    }

    const blockedIds = await getBlockedIds(currentUserId);
    if (blockedIds.includes(story.userId)) {
      return res.status(403).json({
        success: false,
        error: { code: "FORBIDDEN", message: "Bu hikayeyi görüntüleme yetkiniz yok." },
      });
    }

    await db
      .insert(storyViews)
      .values({
        storyId,
        userId: currentUserId,
      })
      .onConflictDoNothing();

    res.json({ success: true, data: { message: "Görüntülendi." } });
  } catch (error) {
    console.error("Story view error:", error);
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_SERVER_ERROR", message: "Sunucu hatası." },
    });
  }
});

storiesRouter.get("/:id/views", requireAuth, async (req, res) => {
  try {
    const currentUserId = requireAuthContext(req);
    const storyId = parseInt(req.params.id as string, 10);

    if (!Number.isInteger(storyId) || storyId <= 0) {
      return res.status(400).json({
        success: false,
        error: { code: "INVALID_ID", message: "Geçersiz hikaye kimliği." },
      });
    }

    const [story] = await db.select().from(stories).where(eq(stories.id, storyId)).limit(1);
    if (!story || story.userId !== currentUserId) {
      return res.status(403).json({
        success: false,
        error: { code: "FORBIDDEN", message: "Yetkiniz yok." },
      });
    }

    const viewers = await db
      .select({
        id: users.id,
        username: users.username,
        displayName: profiles.displayName,
        avatarUrl: profiles.avatarUrl,
        viewedAt: storyViews.viewedAt,
      })
      .from(storyViews)
      .innerJoin(users, eq(storyViews.userId, users.id))
      .leftJoin(profiles, eq(users.id, profiles.userId))
      .where(eq(storyViews.storyId, storyId))
      .orderBy(desc(storyViews.viewedAt));

    res.json({ success: true, data: viewers });
  } catch (error) {
    console.error("Story viewers error:", error);
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_SERVER_ERROR", message: "Sunucu hatası." },
    });
  }
});

storiesRouter.delete("/:id", requireAuth, async (req, res) => {
  try {
    const currentUserId = requireAuthContext(req);
    const storyId = parseInt(req.params.id as string, 10);

    if (!Number.isInteger(storyId) || storyId <= 0) {
      return res.status(400).json({
        success: false,
        error: { code: "INVALID_ID", message: "Geçersiz hikaye kimliği." },
      });
    }

    const [story] = await db.select().from(stories).where(eq(stories.id, storyId)).limit(1);
    if (!story) {
      return res.status(404).json({
        success: false,
        error: { code: "NOT_FOUND", message: "Hikaye bulunamadı." },
      });
    }

    const isAdmin = req.user?.role?.toUpperCase() === "ADMIN";
    if (story.userId !== currentUserId && !isAdmin) {
      return res.status(403).json({
        success: false,
        error: { code: "FORBIDDEN", message: "Bu hikayeyi silme yetkiniz yok." },
      });
    }

    await db.delete(stories).where(eq(stories.id, storyId));

    // Safely clean up orphaned local upload file if no other story references it
    try {
      const remaining = await db
        .select({ count: sql<number>`cast(count(*) as integer)` })
        .from(stories)
        .where(eq(stories.mediaUrl, story.mediaUrl));

      if ((remaining[0]?.count || 0) === 0) {
        const diskPath = resolveSafeUploadPath(story.mediaUrl);
        if (diskPath && fs.existsSync(diskPath)) {
          fs.unlinkSync(diskPath);
        }
      }
    } catch {
      // Non-fatal file cleanup
    }

    res.json({ success: true, data: { message: "Hikaye silindi." } });
  } catch (error) {
    console.error("Delete story error:", error);
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_SERVER_ERROR", message: "Hikaye silinemedi." },
    });
  }
});
