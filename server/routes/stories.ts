import { Router } from "express";
import fs from "fs";
import path from "path";
import { db } from "../../src/db/index.js";
import {
  stories,
  storyViews,
  storyHighlights,
  storyHighlightItems,
  posts,
  postMedia,
  follows,
  users,
  profiles,
  conversations,
  conversationMembers,
  messages,
  notifications,
  systemSettings,
} from "../../src/db/schema.js";
import { eq, inArray, gt, desc, asc, and, sql } from "drizzle-orm";
import {
  buildGShieldHttpErrorBody,
  evaluateWithGShield,
} from "../services/gShieldService.js";
import { getClientIp } from "../middleware/securityPolicy.js";
import {
  requireAuth,
  requireAuthContext,
  optionalAuth,
  optionalAuthContext,
} from "../middleware/auth.js";
import { strictLimiter, standardLimiter } from "../middleware/rateLimiter.js";
import { getBlockedIds } from "../utils/blocks.js";
import { getUploadDir } from "../utils/uploadConfig.js";
import { moderateContent } from "../services/moderation/index.js";
import { broadcastToUsers } from "../services/messagesWebSocket.js";
import { isSafeAppleMediaUrl } from "./music.js";
import { z } from "zod";

export const storiesRouter = Router();

const MAX_ACTIVE_STORIES_PER_USER = 15;
const SAFE_UPLOAD_URL_REGEX = /^\/uploads\/([a-f0-9]{16,64}(?:_compressed)?)\.(webp|mp4)$/;
const STORY_METADATA_KEY = "story_metadata_v1";

export interface SharedPostStoryMeta {
  postId: number;
  username: string;
  displayName: string;
  avatarUrl?: string | null;
  isVerified?: boolean;
  contentSnippet: string;
}

export interface StoryMusicMeta {
  title: string;
  artist?: string;
  artworkUrl?: string | null;
  previewUrl?: string | null;
  startSeconds?: number;
}

interface StoryMetadataStore {
  captions: Record<string, string>;
  likes: Record<string, number[]>;
  sharedPosts: Record<string, SharedPostStoryMeta>;
  audiences?: Record<string, "PUBLIC" | "CLOSE_FRIENDS">;
  musicTitles?: Record<string, string>;
  musicMeta?: Record<string, StoryMusicMeta>;
}

async function readStoryMetadataStore(): Promise<StoryMetadataStore> {
  try {
    const [row] = await db
      .select({ value: systemSettings.value })
      .from(systemSettings)
      .where(eq(systemSettings.key, STORY_METADATA_KEY))
      .limit(1);
    if (!row?.value) {
      return { captions: {}, likes: {}, sharedPosts: {}, audiences: {}, musicTitles: {}, musicMeta: {} };
    }
    const parsed = JSON.parse(row.value);
    return {
      captions: parsed && typeof parsed.captions === "object" && parsed.captions ? parsed.captions : {},
      likes: parsed && typeof parsed.likes === "object" && parsed.likes ? parsed.likes : {},
      sharedPosts:
        parsed && typeof parsed.sharedPosts === "object" && parsed.sharedPosts
          ? parsed.sharedPosts
          : {},
      audiences:
        parsed && typeof parsed.audiences === "object" && parsed.audiences
          ? parsed.audiences
          : {},
      musicTitles:
        parsed && typeof parsed.musicTitles === "object" && parsed.musicTitles
          ? parsed.musicTitles
          : {},
      musicMeta:
        parsed && typeof parsed.musicMeta === "object" && parsed.musicMeta
          ? parsed.musicMeta
          : {},
    };
  } catch {
    return { captions: {}, likes: {}, sharedPosts: {}, audiences: {}, musicTitles: {}, musicMeta: {} };
  }
}

async function writeStoryMetadataStore(store: StoryMetadataStore): Promise<void> {
  try {
    const payload = JSON.stringify(store);
    await db
      .insert(systemSettings)
      .values({
        key: STORY_METADATA_KEY,
        value: payload,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: systemSettings.key,
        set: {
          value: payload,
          updatedAt: new Date(),
        },
      });
  } catch (err) {
    console.error("Story metadata store save error:", err);
  }
}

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
  sharedPostId: z.number().int().positive().optional(),
  audience: z.enum(["PUBLIC", "CLOSE_FRIENDS"]).optional(),
  musicTitle: z.string().trim().max(120).optional(),
  musicMeta: z
    .object({
      title: z.string().trim().min(1).max(120),
      artist: z.string().trim().max(120).optional(),
      artworkUrl: z
        .string()
        .trim()
        .max(500)
        .refine((v) => isSafeAppleMediaUrl(v), "Geçersiz albüm kapağı adresi.")
        .nullable()
        .optional(),
      previewUrl: z
        .string()
        .trim()
        .max(500)
        .refine((v) => isSafeAppleMediaUrl(v), "Geçersiz ses önizleme adresi.")
        .nullable()
        .optional(),
      startSeconds: z.number().min(0).max(29).optional(),
    })
    .optional(),
});

const replyStorySchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, "Yanıt metni boş olamaz.")
    .max(1000, "Yanıt en fazla 1000 karakter olabilir."),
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

    const { mediaUrl, mediaType, caption, sharedPostId, audience, musicTitle, musicMeta } = parsed.data;

    if (caption && caption.trim().length > 0) {
      const gShieldStory = await evaluateWithGShield({
        userId: currentUserId,
        userRole: req.user?.role,
        targetType: "STORY",
        content: caption.trim(),
        ipAddress: getClientIp(req),
      });
      if (!gShieldStory.allowed) {
        return res
          .status(gShieldStory.httpStatus)
          .json(buildGShieldHttpErrorBody(gShieldStory));
      }
    }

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

    // 2.5 Verify sharedPostId if provided
    let resolvedSharedPostMeta: SharedPostStoryMeta | undefined;
    let sharedPostOwnerId: number | null = null;
    if (sharedPostId) {
      const blockedIds = await getBlockedIds(currentUserId);
      const [foundPost] = await db
        .select({
          id: posts.id,
          userId: posts.userId,
          content: posts.content,
          visibility: posts.visibility,
          username: users.username,
          isVerified: users.isVerified,
          displayName: profiles.displayName,
          avatarUrl: profiles.avatarUrl,
        })
        .from(posts)
        .innerJoin(users, eq(posts.userId, users.id))
        .leftJoin(profiles, eq(users.id, profiles.userId))
        .where(eq(posts.id, sharedPostId))
        .limit(1);

      if (!foundPost || blockedIds.includes(foundPost.userId)) {
        return res.status(404).json({
          success: false,
          error: {
            code: "SHARED_POST_NOT_FOUND",
            message: "Hikâyeye eklenmek istenen gönderi bulunamadı.",
          },
        });
      }

      if (foundPost.visibility === "PRIVATE" && foundPost.userId !== currentUserId) {
        return res.status(403).json({
          success: false,
          error: {
            code: "SHARED_POST_PRIVATE",
            message: "Gizli gönderiler hikâyede paylaşılamaz.",
          },
        });
      }

      sharedPostOwnerId = foundPost.userId;
      resolvedSharedPostMeta = {
        postId: foundPost.id,
        username: foundPost.username,
        displayName: foundPost.displayName || foundPost.username,
        avatarUrl: foundPost.avatarUrl || null,
        isVerified: Boolean(foundPost.isVerified),
        contentSnippet: (foundPost.content || "").trim().slice(0, 140),
      };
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
    const trimmedCaption = caption?.trim() || "";
    if (trimmedCaption.length > 0) {
      try {
        const modResult = await moderateContent(trimmedCaption);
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

    const resolvedMusicMeta: StoryMusicMeta | undefined = musicMeta
      ? {
          title: musicMeta.title.trim(),
          ...(musicMeta.artist?.trim() ? { artist: musicMeta.artist.trim() } : {}),
          ...(musicMeta.artworkUrl ? { artworkUrl: musicMeta.artworkUrl } : {}),
          ...(musicMeta.previewUrl ? { previewUrl: musicMeta.previewUrl } : {}),
          ...(typeof musicMeta.startSeconds === "number"
            ? { startSeconds: Math.max(0, Math.min(29, Math.round(musicMeta.startSeconds))) }
            : {}),
        }
      : undefined;

    const trimmedMusic =
      musicTitle?.trim() ||
      (resolvedMusicMeta
        ? `${resolvedMusicMeta.title}${resolvedMusicMeta.artist ? ` • ${resolvedMusicMeta.artist}` : ""}`.slice(0, 120)
        : "");

    if (
      (trimmedCaption ||
        resolvedSharedPostMeta ||
        audience === "CLOSE_FRIENDS" ||
        trimmedMusic ||
        resolvedMusicMeta) &&
      story?.id
    ) {
      const store = await readStoryMetadataStore();
      if (trimmedCaption) {
        store.captions[String(story.id)] = trimmedCaption;
      }
      if (resolvedSharedPostMeta) {
        store.sharedPosts[String(story.id)] = resolvedSharedPostMeta;
      }
      if (audience === "CLOSE_FRIENDS") {
        if (!store.audiences) store.audiences = {};
        store.audiences[String(story.id)] = "CLOSE_FRIENDS";
      }
      if (trimmedMusic) {
        if (!store.musicTitles) store.musicTitles = {};
        store.musicTitles[String(story.id)] = trimmedMusic;
      }
      if (resolvedMusicMeta) {
        if (!store.musicMeta) store.musicMeta = {};
        store.musicMeta[String(story.id)] = resolvedMusicMeta;
      }
      await writeStoryMetadataStore(store);
    }

    if (
      resolvedSharedPostMeta &&
      sharedPostOwnerId &&
      sharedPostOwnerId !== currentUserId
    ) {
      try {
        await db.insert(notifications).values({
          userId: sharedPostOwnerId,
          actorId: currentUserId,
          type: "repost",
          targetId: resolvedSharedPostMeta.postId,
          isRead: false,
        });
      } catch {
        // Non-fatal notification insert
      }
    }

    res.status(201).json({
      success: true,
      data: {
        ...story,
        ...(trimmedCaption ? { caption: trimmedCaption } : {}),
        ...(resolvedSharedPostMeta ? { sharedPost: resolvedSharedPostMeta } : {}),
        ...(audience === "CLOSE_FRIENDS" ? { isCloseFriends: true } : {}),
        ...(trimmedMusic ? { musicTitle: trimmedMusic } : {}),
        ...(resolvedMusicMeta ? { musicMeta: resolvedMusicMeta } : {}),
      },
    });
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

    // Deduplicate in case leftJoin on profiles yielded duplicate rows for a story id
    const seenStoryIds = new Set<number>();
    const uniqueStories = activeStories.filter((s: any) => {
      if (seenStoryIds.has(s.id)) return false;
      seenStoryIds.add(s.id);
      return true;
    });

    const storyIds = uniqueStories.map((s: any) => s.id);
    const viewedStoryIdSet = new Set<number>();
    const ownerViewCountMap = new Map<number, number>();

    if (currentUserId && storyIds.length > 0) {
      const myViews = await db
        .select({ storyId: storyViews.storyId })
        .from(storyViews)
        .where(and(eq(storyViews.userId, currentUserId), inArray(storyViews.storyId, storyIds)));
      for (const row of myViews as Array<{ storyId: number }>) {
        viewedStoryIdSet.add(Number(row.storyId));
      }

      const myOwnedStoryIds = uniqueStories
        .filter((s: any) => s.user.id === currentUserId)
        .map((s: any) => s.id);

      if (myOwnedStoryIds.length > 0) {
        const viewCounts = await db
          .select({
            storyId: storyViews.storyId,
            count: sql<number>`cast(count(distinct ${storyViews.userId}) as integer)`,
          })
          .from(storyViews)
          .where(inArray(storyViews.storyId, myOwnedStoryIds))
          .groupBy(storyViews.storyId);

        for (const row of viewCounts as Array<{ storyId: number; count: number }>) {
          ownerViewCountMap.set(Number(row.storyId), Number(row.count) || 0);
        }
      }
    }

    const metaStore =
      storyIds.length > 0
        ? await readStoryMetadataStore()
        : { captions: {}, likes: {}, sharedPosts: {}, audiences: {}, musicTitles: {}, musicMeta: {} };

    const enrichedStories = uniqueStories.map((s: any) => {
      const sidKey = String(s.id);
      const likedUserIds = Array.isArray(metaStore.likes[sidKey]) ? metaStore.likes[sidKey] : [];
      const isOwner = Boolean(currentUserId && s.user.id === currentUserId);
      const isViewed = currentUserId ? viewedStoryIdSet.has(s.id) : false;
      const isLiked = currentUserId ? likedUserIds.includes(currentUserId) : false;
      const caption = metaStore.captions[sidKey] || undefined;
      const sharedPost = metaStore.sharedPosts?.[sidKey] || undefined;
      const isCloseFriends = metaStore.audiences?.[sidKey] === "CLOSE_FRIENDS";
      const musicMeta = metaStore.musicMeta?.[sidKey] || undefined;
      const musicTitle =
        metaStore.musicTitles?.[sidKey] ||
        (musicMeta
          ? `${musicMeta.title}${musicMeta.artist ? ` • ${musicMeta.artist}` : ""}`
          : undefined);

      return {
        ...s,
        ...(caption ? { caption } : {}),
        ...(sharedPost ? { sharedPost } : {}),
        ...(isCloseFriends ? { isCloseFriends: true } : {}),
        ...(musicTitle ? { musicTitle } : {}),
        ...(musicMeta ? { musicMeta } : {}),
        isViewed,
        isLiked,
        ...(isOwner
          ? {
              viewCount: ownerViewCountMap.get(s.id) || 0,
              likeCount: likedUserIds.length,
            }
          : {}),
      };
    });

    res.json({ success: true, data: enrichedStories });
  } catch (error) {
    console.error("Get stories error:", error);
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_SERVER_ERROR", message: "Hikayeler alınamadı." },
    });
  }
});

// --- STORY ARCHIVE & HIGHLIGHTS (ÖNE ÇIKANLAR) ---

const MAX_HIGHLIGHTS_PER_USER = 20;
const MAX_ITEMS_PER_HIGHLIGHT = 30;

const highlightMediaItemSchema = z.object({
  mediaUrl: z
    .string()
    .trim()
    .min(1)
    .max(255)
    .regex(SAFE_UPLOAD_URL_REGEX, "Geçersiz medya dosyası yolu."),
  mediaType: z.enum(["image", "video"]),
  caption: z.string().trim().max(280).optional(),
});

const createHighlightSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Öne çıkan başlığı boş olamaz.")
    .max(40, "Başlık en fazla 40 karakter olabilir."),
  coverUrl: z
    .string()
    .trim()
    .max(255)
    .regex(SAFE_UPLOAD_URL_REGEX, "Geçersiz kapak görseli yolu.")
    .nullable()
    .optional(),
  storyIds: z.array(z.number().int().positive()).max(MAX_ITEMS_PER_HIGHLIGHT).optional(),
  mediaItems: z.array(highlightMediaItemSchema).max(MAX_ITEMS_PER_HIGHLIGHT).optional(),
});

const updateHighlightSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Öne çıkan başlığı boş olamaz.")
    .max(40, "Başlık en fazla 40 karakter olabilir.")
    .optional(),
  coverUrl: z
    .string()
    .trim()
    .max(255)
    .regex(SAFE_UPLOAD_URL_REGEX, "Geçersiz kapak görseli yolu.")
    .nullable()
    .optional(),
  keepItemIds: z.array(z.number().int().positive()).max(MAX_ITEMS_PER_HIGHLIGHT).optional(),
  storyIds: z.array(z.number().int().positive()).max(MAX_ITEMS_PER_HIGHLIGHT).optional(),
  mediaItems: z.array(highlightMediaItemSchema).max(MAX_ITEMS_PER_HIGHLIGHT).optional(),
});

async function hydrateHighlight(highlightRow: typeof storyHighlights.$inferSelect) {
  const items: Array<typeof storyHighlightItems.$inferSelect> = await db
    .select()
    .from(storyHighlightItems)
    .where(eq(storyHighlightItems.highlightId, highlightRow.id))
    .orderBy(asc(storyHighlightItems.sortOrder), asc(storyHighlightItems.storyCreatedAt));

  const fallbackCover =
    items.find((it) => it.mediaType === "image")?.mediaUrl || items[0]?.mediaUrl || null;

  return {
    id: highlightRow.id,
    userId: highlightRow.userId,
    title: highlightRow.title,
    coverUrl: highlightRow.coverUrl || fallbackCover,
    sortOrder: highlightRow.sortOrder,
    createdAt: highlightRow.createdAt,
    updatedAt: highlightRow.updatedAt,
    itemsCount: items.length,
    items: items.map((it) => ({
      id: it.id,
      highlightId: it.highlightId,
      storyId: it.storyId,
      mediaUrl: it.mediaUrl,
      mediaType: it.mediaType,
      caption: it.caption || undefined,
      musicTitle: it.musicTitle || undefined,
      musicMeta: (it.musicMeta as StoryMusicMeta | null) || undefined,
      sharedPost: (it.sharedPost as SharedPostStoryMeta | null) || undefined,
      sortOrder: it.sortOrder,
      createdAt: it.storyCreatedAt,
    })),
  };
}

// GET /api/v1/stories/archive — Authenticated owner's active & past stories archive
storiesRouter.get("/archive", requireAuth, async (req, res) => {
  try {
    const currentUserId = requireAuthContext(req);
    const rows: Array<{
      id: number;
      mediaUrl: string;
      mediaType: string;
      createdAt: Date;
      expiresAt: Date;
    }> = await db
      .select({
        id: stories.id,
        mediaUrl: stories.mediaUrl,
        mediaType: stories.mediaType,
        createdAt: stories.createdAt,
        expiresAt: stories.expiresAt,
      })
      .from(stories)
      .where(eq(stories.userId, currentUserId))
      .orderBy(desc(stories.createdAt))
      .limit(60);

    const metaStore = rows.length > 0 ? await readStoryMetadataStore() : null;
    const nowMs = Date.now();

    const data = rows.map((s) => {
      const sidKey = String(s.id);
      const caption = metaStore?.captions?.[sidKey] || undefined;
      const sharedPost = metaStore?.sharedPosts?.[sidKey] || undefined;
      const isCloseFriends = metaStore?.audiences?.[sidKey] === "CLOSE_FRIENDS";
      const musicMeta = metaStore?.musicMeta?.[sidKey] || undefined;
      const musicTitle =
        metaStore?.musicTitles?.[sidKey] ||
        (musicMeta
          ? `${musicMeta.title}${musicMeta.artist ? ` • ${musicMeta.artist}` : ""}`
          : undefined);

      return {
        ...s,
        isActive: new Date(s.expiresAt).getTime() > nowMs,
        ...(caption ? { caption } : {}),
        ...(sharedPost ? { sharedPost } : {}),
        ...(isCloseFriends ? { isCloseFriends: true } : {}),
        ...(musicTitle ? { musicTitle } : {}),
        ...(musicMeta ? { musicMeta } : {}),
      };
    });

    res.json({ success: true, data });
  } catch (error) {
    console.error("Get story archive error:", error);
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_SERVER_ERROR", message: "Hikaye arşivi yüklenemedi." },
    });
  }
});

// GET /api/v1/stories/highlights/user/:userId — Public/Follower highlights for a profile
storiesRouter.get("/highlights/user/:userId", optionalAuth, async (req, res) => {
  try {
    const targetUserId = parseInt(req.params.userId as string, 10);
    if (!Number.isInteger(targetUserId) || targetUserId <= 0) {
      return res.status(400).json({
        success: false,
        error: { code: "INVALID_ID", message: "Geçersiz kullanıcı kimliği." },
      });
    }

    const currentUserId = optionalAuthContext(req);
    const [targetUser] = await db
      .select({
        id: users.id,
        username: users.username,
        isActive: users.isActive,
        displayName: profiles.displayName,
        avatarUrl: profiles.avatarUrl,
        isPrivate: profiles.isPrivate,
      })
      .from(users)
      .leftJoin(profiles, eq(users.id, profiles.userId))
      .where(eq(users.id, targetUserId))
      .limit(1);

    if (!targetUser || !targetUser.isActive) {
      return res.status(404).json({
        success: false,
        error: { code: "NOT_FOUND", message: "Kullanıcı bulunamadı." },
      });
    }

    const isOwner = Boolean(currentUserId && currentUserId === targetUserId);
    if (currentUserId && !isOwner) {
      const blockedIds = await getBlockedIds(currentUserId);
      if (blockedIds.includes(targetUserId)) {
        return res.json({ success: true, data: [] });
      }
    }

    if (targetUser.isPrivate && !isOwner) {
      if (!currentUserId) {
        return res.json({ success: true, data: [] });
      }
      const [followRec] = await db
        .select({ id: follows.id })
        .from(follows)
        .where(
          and(
            eq(follows.followerId, currentUserId),
            eq(follows.followingId, targetUserId),
            eq(follows.status, "accepted")
          )
        )
        .limit(1);
      if (!followRec) {
        return res.json({ success: true, data: [] });
      }
    }

    const highlightRows: Array<typeof storyHighlights.$inferSelect> = await db
      .select()
      .from(storyHighlights)
      .where(eq(storyHighlights.userId, targetUserId))
      .orderBy(asc(storyHighlights.sortOrder), desc(storyHighlights.createdAt));

    if (highlightRows.length === 0) {
      return res.json({ success: true, data: [] });
    }

    const highlightIds = highlightRows.map((h) => h.id);
    const allItems: Array<typeof storyHighlightItems.$inferSelect> = await db
      .select()
      .from(storyHighlightItems)
      .where(inArray(storyHighlightItems.highlightId, highlightIds))
      .orderBy(asc(storyHighlightItems.sortOrder), asc(storyHighlightItems.storyCreatedAt));

    const itemsByHighlight = new Map<number, Array<typeof storyHighlightItems.$inferSelect>>();
    for (const item of allItems) {
      const list = itemsByHighlight.get(item.highlightId) || [];
      list.push(item);
      itemsByHighlight.set(item.highlightId, list);
    }

    const payload = highlightRows.map((h) => {
      const items = itemsByHighlight.get(h.id) || [];
      const fallbackCover =
        items.find((it) => it.mediaType === "image")?.mediaUrl || items[0]?.mediaUrl || null;
      return {
        id: h.id,
        userId: h.userId,
        title: h.title,
        coverUrl: h.coverUrl || fallbackCover,
        sortOrder: h.sortOrder,
        createdAt: h.createdAt,
        updatedAt: h.updatedAt,
        itemsCount: items.length,
        user: {
          id: targetUser.id,
          username: targetUser.username,
          displayName: targetUser.displayName || targetUser.username,
          avatarUrl: targetUser.avatarUrl || "",
        },
        items: items.map((it) => ({
          id: it.id,
          highlightId: it.highlightId,
          storyId: it.storyId,
          mediaUrl: it.mediaUrl,
          mediaType: it.mediaType,
          caption: it.caption || undefined,
          musicTitle: it.musicTitle || undefined,
          musicMeta: (it.musicMeta as StoryMusicMeta | null) || undefined,
          sharedPost: (it.sharedPost as SharedPostStoryMeta | null) || undefined,
          sortOrder: it.sortOrder,
          createdAt: it.storyCreatedAt,
        })),
      };
    });

    res.json({ success: true, data: payload });
  } catch (error) {
    console.error("Get user highlights error:", error);
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_SERVER_ERROR", message: "Öne çıkanlar yüklenemedi." },
    });
  }
});

// POST /api/v1/stories/highlights — Create a new highlight
storiesRouter.post("/highlights", requireAuth, strictLimiter, async (req, res) => {
  try {
    const currentUserId = requireAuthContext(req);
    const parsed = createHighlightSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: parsed.error.issues[0]?.message || "Geçersiz öne çıkan verisi.",
        },
      });
    }

    const { title, coverUrl, storyIds = [], mediaItems = [] } = parsed.data;
    const totalRequested = storyIds.length + mediaItems.length;
    if (totalRequested === 0) {
      return res.status(400).json({
        success: false,
        error: {
          code: "EMPTY_HIGHLIGHT",
          message: "Öne çıkan oluşturmak için en az bir hikâye veya medya seçmelisiniz.",
        },
      });
    }
    if (totalRequested > MAX_ITEMS_PER_HIGHLIGHT) {
      return res.status(400).json({
        success: false,
        error: {
          code: "TOO_MANY_ITEMS",
          message: `Bir öne çıkanda en fazla ${MAX_ITEMS_PER_HIGHLIGHT} öğe bulunabilir.`,
        },
      });
    }

    const existingCountRes = await db
      .select({ count: sql<number>`cast(count(*) as integer)` })
      .from(storyHighlights)
      .where(eq(storyHighlights.userId, currentUserId));

    if ((existingCountRes[0]?.count || 0) >= MAX_HIGHLIGHTS_PER_USER) {
      return res.status(429).json({
        success: false,
        error: {
          code: "HIGHLIGHT_LIMIT_REACHED",
          message: `Profilinizde en fazla ${MAX_HIGHLIGHTS_PER_USER} öne çıkan oluşturabilirsiniz.`,
        },
      });
    }

    // Moderate title & captions
    const modTexts = [
      title,
      ...mediaItems.map((m) => m.caption).filter((c): c is string => Boolean(c)),
    ].join(" ");
    try {
      const modResult = await moderateContent(modTexts);
      if (modResult && modResult.riskLevel === "HIGH_RISK") {
        return res.status(400).json({
          success: false,
          error: {
            code: "MODERATION_BLOCKED",
            message: "Öne çıkan başlığı veya metni topluluk kurallarına aykırı içerik barındırıyor.",
          },
        });
      }
    } catch {}

    // Validate coverUrl if explicitly provided
    if (coverUrl) {
      const coverDisk = resolveSafeUploadPath(coverUrl);
      if (!coverDisk || !fs.existsSync(coverDisk)) {
        return res.status(400).json({
          success: false,
          error: { code: "INVALID_COVER", message: "Seçilen kapak görseli bulunamadı." },
        });
      }
    }

    // Validate mediaItems files
    for (const item of mediaItems) {
      if (
        (item.mediaType === "image" && !item.mediaUrl.endsWith(".webp")) ||
        (item.mediaType === "video" && !item.mediaUrl.endsWith(".mp4"))
      ) {
        return res.status(400).json({
          success: false,
          error: { code: "MEDIA_TYPE_MISMATCH", message: "Medya türü dosya uzantısıyla uyuşmuyor." },
        });
      }
      const p = resolveSafeUploadPath(item.mediaUrl);
      if (!p || !fs.existsSync(p)) {
        return res.status(400).json({
          success: false,
          error: { code: "MEDIA_NOT_FOUND", message: "Yüklenen medya dosyası doğrulanamadı." },
        });
      }
    }

    // Fetch & verify owned stories from storyIds
    const uniqueStoryIds = Array.from(new Set(storyIds));
    const ownedStories: Array<typeof stories.$inferSelect> =
      uniqueStoryIds.length > 0
        ? await db
            .select()
            .from(stories)
            .where(and(eq(stories.userId, currentUserId), inArray(stories.id, uniqueStoryIds)))
        : [];

    if (ownedStories.length !== uniqueStoryIds.length) {
      return res.status(403).json({
        success: false,
        error: {
          code: "FORBIDDEN",
          message: "Yalnızca kendi hikâyelerinizi öne çıkanlara ekleyebilirsiniz.",
        },
      });
    }

    const storyMap = new Map<number, typeof stories.$inferSelect>(
      ownedStories.map((s) => [s.id, s])
    );
    const metaStore = uniqueStoryIds.length > 0 ? await readStoryMetadataStore() : null;

    const itemsToInsert: Array<{
      storyId: number | null;
      mediaUrl: string;
      mediaType: string;
      caption: string | null;
      musicTitle: string | null;
      musicMeta: StoryMusicMeta | null;
      sharedPost: SharedPostStoryMeta | null;
      sortOrder: number;
      storyCreatedAt: Date;
    }> = [];

    let sortIdx = 0;
    for (const sid of uniqueStoryIds) {
      const st = storyMap.get(sid);
      if (!st) continue;
      const sidKey = String(st.id);
      const musicMeta = metaStore?.musicMeta?.[sidKey] || null;
      const musicTitle =
        metaStore?.musicTitles?.[sidKey] ||
        (musicMeta
          ? `${musicMeta.title}${musicMeta.artist ? ` • ${musicMeta.artist}` : ""}`.slice(0, 120)
          : null);
      itemsToInsert.push({
        storyId: st.id,
        mediaUrl: st.mediaUrl,
        mediaType: st.mediaType,
        caption: metaStore?.captions?.[sidKey] || null,
        musicTitle,
        musicMeta,
        sharedPost: metaStore?.sharedPosts?.[sidKey] || null,
        sortOrder: sortIdx++,
        storyCreatedAt: st.createdAt,
      });
    }

    for (const m of mediaItems) {
      itemsToInsert.push({
        storyId: null,
        mediaUrl: m.mediaUrl,
        mediaType: m.mediaType,
        caption: m.caption?.trim() || null,
        musicTitle: null,
        musicMeta: null,
        sharedPost: null,
        sortOrder: sortIdx++,
        storyCreatedAt: new Date(),
      });
    }

    const resolvedCover =
      coverUrl ||
      itemsToInsert.find((it) => it.mediaType === "image")?.mediaUrl ||
      itemsToInsert[0]?.mediaUrl ||
      null;

    const [createdHighlight] = await db
      .insert(storyHighlights)
      .values({
        userId: currentUserId,
        title,
        coverUrl: resolvedCover,
        sortOrder: 0,
      })
      .returning();

    if (itemsToInsert.length > 0) {
      await db.insert(storyHighlightItems).values(
        itemsToInsert.map((it) => ({
          highlightId: createdHighlight.id,
          ...it,
        }))
      );
    }

    const hydrated = await hydrateHighlight(createdHighlight);
    res.status(201).json({ success: true, data: hydrated });
  } catch (error) {
    console.error("Create highlight error:", error);
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_SERVER_ERROR", message: "Öne çıkan oluşturulamadı." },
    });
  }
});

// POST /api/v1/stories/highlights/:highlightId/add-story — Quick-add active story to an existing highlight
storiesRouter.post(
  "/highlights/:highlightId/add-story",
  requireAuth,
  standardLimiter,
  async (req, res) => {
    try {
      const currentUserId = requireAuthContext(req);
      const highlightId = parseInt(req.params.highlightId as string, 10);
      const storyId = Number(req.body?.storyId);

      if (!Number.isInteger(highlightId) || highlightId <= 0 || !Number.isInteger(storyId) || storyId <= 0) {
        return res.status(400).json({
          success: false,
          error: { code: "INVALID_ID", message: "Geçersiz öne çıkan veya hikâye kimliği." },
        });
      }

      const [highlight] = await db
        .select()
        .from(storyHighlights)
        .where(eq(storyHighlights.id, highlightId))
        .limit(1);

      if (!highlight || highlight.userId !== currentUserId) {
        return res.status(403).json({
          success: false,
          error: { code: "FORBIDDEN", message: "Bu öne çıkana ekleme yetkiniz yok." },
        });
      }

      const [story] = await db
        .select()
        .from(stories)
        .where(and(eq(stories.id, storyId), eq(stories.userId, currentUserId)))
        .limit(1);

      if (!story) {
        return res.status(404).json({
          success: false,
          error: { code: "NOT_FOUND", message: "Hikâye bulunamadı." },
        });
      }

      const existingItems: Array<typeof storyHighlightItems.$inferSelect> = await db
        .select()
        .from(storyHighlightItems)
        .where(eq(storyHighlightItems.highlightId, highlightId));

      if (existingItems.some((it) => it.storyId === storyId)) {
        const hydrated = await hydrateHighlight(highlight);
        return res.json({ success: true, data: hydrated, alreadyExists: true });
      }

      if (existingItems.length >= MAX_ITEMS_PER_HIGHLIGHT) {
        return res.status(400).json({
          success: false,
          error: {
            code: "TOO_MANY_ITEMS",
            message: `Bir öne çıkanda en fazla ${MAX_ITEMS_PER_HIGHLIGHT} öğe bulunabilir.`,
          },
        });
      }

      const metaStore = await readStoryMetadataStore();
      const sidKey = String(story.id);
      const musicMeta = metaStore.musicMeta?.[sidKey] || null;
      const musicTitle =
        metaStore.musicTitles?.[sidKey] ||
        (musicMeta
          ? `${musicMeta.title}${musicMeta.artist ? ` • ${musicMeta.artist}` : ""}`.slice(0, 120)
          : null);

      const nextOrder =
        existingItems.reduce((max, it) => Math.max(max, it.sortOrder), -1) + 1;

      await db.insert(storyHighlightItems).values({
        highlightId,
        storyId: story.id,
        mediaUrl: story.mediaUrl,
        mediaType: story.mediaType,
        caption: metaStore.captions?.[sidKey] || null,
        musicTitle,
        musicMeta,
        sharedPost: metaStore.sharedPosts?.[sidKey] || null,
        sortOrder: nextOrder,
        storyCreatedAt: story.createdAt,
      });

      const [updatedHighlight] = await db
        .update(storyHighlights)
        .set({
          updatedAt: new Date(),
          ...(!highlight.coverUrl && story.mediaType === "image"
            ? { coverUrl: story.mediaUrl }
            : {}),
        })
        .where(eq(storyHighlights.id, highlightId))
        .returning();

      const hydrated = await hydrateHighlight(updatedHighlight || highlight);
      res.json({ success: true, data: hydrated });
    } catch (error) {
      console.error("Add story to highlight error:", error);
      res.status(500).json({
        success: false,
        error: { code: "INTERNAL_SERVER_ERROR", message: "Hikâye öne çıkana eklenemedi." },
      });
    }
  }
);

// PATCH /api/v1/stories/highlights/:highlightId — Update highlight title, cover or items
storiesRouter.patch(
  "/highlights/:highlightId",
  requireAuth,
  standardLimiter,
  async (req, res) => {
    try {
      const currentUserId = requireAuthContext(req);
      const highlightId = parseInt(req.params.highlightId as string, 10);
      if (!Number.isInteger(highlightId) || highlightId <= 0) {
        return res.status(400).json({
          success: false,
          error: { code: "INVALID_ID", message: "Geçersiz öne çıkan kimliği." },
        });
      }

      const [highlight] = await db
        .select()
        .from(storyHighlights)
        .where(eq(storyHighlights.id, highlightId))
        .limit(1);

      if (!highlight || highlight.userId !== currentUserId) {
        return res.status(403).json({
          success: false,
          error: { code: "FORBIDDEN", message: "Bu öne çıkanı düzenleme yetkiniz yok." },
        });
      }

      const parsed = updateHighlightSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          success: false,
          error: {
            code: "VALIDATION_ERROR",
            message: parsed.error.issues[0]?.message || "Geçersiz güncelleme verisi.",
          },
        });
      }

      const { title, coverUrl, keepItemIds, storyIds, mediaItems } = parsed.data;

      if (title) {
        try {
          const modResult = await moderateContent(title);
          if (modResult && modResult.riskLevel === "HIGH_RISK") {
            return res.status(400).json({
              success: false,
              error: {
                code: "MODERATION_BLOCKED",
                message: "Öne çıkan başlığı topluluk kurallarına aykırı içerik barındırıyor.",
              },
            });
          }
        } catch {}
      }

      if (coverUrl) {
        const p = resolveSafeUploadPath(coverUrl);
        if (!p || !fs.existsSync(p)) {
          return res.status(400).json({
            success: false,
            error: { code: "INVALID_COVER", message: "Seçilen kapak görseli bulunamadı." },
          });
        }
      }

      // Optional item updates
      const isEditingItems =
        keepItemIds !== undefined || storyIds !== undefined || mediaItems !== undefined;

      if (isEditingItems) {
        const currentItems: Array<typeof storyHighlightItems.$inferSelect> = await db
          .select()
          .from(storyHighlightItems)
          .where(eq(storyHighlightItems.highlightId, highlightId))
          .orderBy(asc(storyHighlightItems.sortOrder));

        const keptItems =
          keepItemIds !== undefined
            ? currentItems.filter((it) => keepItemIds.includes(it.id))
            : currentItems;

        const existingStoryIdSet = new Set<number>(
          keptItems.map((it) => it.storyId).filter((id): id is number => id !== null)
        );

        const newStoryIds = Array.from(new Set(storyIds || [])).filter(
          (sid) => !existingStoryIdSet.has(sid)
        );

        const extraMedia = mediaItems || [];
        for (const item of extraMedia) {
          if (
            (item.mediaType === "image" && !item.mediaUrl.endsWith(".webp")) ||
            (item.mediaType === "video" && !item.mediaUrl.endsWith(".mp4"))
          ) {
            return res.status(400).json({
              success: false,
              error: { code: "MEDIA_TYPE_MISMATCH", message: "Medya türü dosya uzantısıyla uyuşmuyor." },
            });
          }
          const p = resolveSafeUploadPath(item.mediaUrl);
          if (!p || !fs.existsSync(p)) {
            return res.status(400).json({
              success: false,
              error: { code: "MEDIA_NOT_FOUND", message: "Yüklenen medya dosyası doğrulanamadı." },
            });
          }
        }

        const totalResultCount = keptItems.length + newStoryIds.length + extraMedia.length;
        if (totalResultCount === 0) {
          return res.status(400).json({
            success: false,
            error: {
              code: "EMPTY_HIGHLIGHT",
              message: "Öne çıkanda en az bir öğe kalmalıdır.",
            },
          });
        }
        if (totalResultCount > MAX_ITEMS_PER_HIGHLIGHT) {
          return res.status(400).json({
            success: false,
            error: {
              code: "TOO_MANY_ITEMS",
              message: `Bir öne çıkanda en fazla ${MAX_ITEMS_PER_HIGHLIGHT} öğe bulunabilir.`,
            },
          });
        }

        if (keepItemIds !== undefined) {
          const removeIds = currentItems
            .filter((it) => !keepItemIds.includes(it.id))
            .map((it) => it.id);
          if (removeIds.length > 0) {
            await db
              .delete(storyHighlightItems)
              .where(inArray(storyHighlightItems.id, removeIds));
          }
        }

        let nextSort = keptItems.reduce((m, it) => Math.max(m, it.sortOrder), -1) + 1;

        if (newStoryIds.length > 0) {
          const ownedStories: Array<typeof stories.$inferSelect> = await db
            .select()
            .from(stories)
            .where(and(eq(stories.userId, currentUserId), inArray(stories.id, newStoryIds)));
          if (ownedStories.length !== newStoryIds.length) {
            return res.status(403).json({
              success: false,
              error: { code: "FORBIDDEN", message: "Yalnızca kendi hikâyelerinizi ekleyebilirsiniz." },
            });
          }
          const storyMap = new Map<number, typeof stories.$inferSelect>(
            ownedStories.map((s) => [s.id, s])
          );
          const metaStore = await readStoryMetadataStore();
          const newRows = [];
          for (const sid of newStoryIds) {
            const st = storyMap.get(sid);
            if (!st) continue;
            const sidKey = String(st.id);
            const musicMeta = metaStore.musicMeta?.[sidKey] || null;
            const musicTitle =
              metaStore.musicTitles?.[sidKey] ||
              (musicMeta
                ? `${musicMeta.title}${musicMeta.artist ? ` • ${musicMeta.artist}` : ""}`.slice(0, 120)
                : null);
            newRows.push({
              highlightId,
              storyId: st.id,
              mediaUrl: st.mediaUrl,
              mediaType: st.mediaType,
              caption: metaStore.captions?.[sidKey] || null,
              musicTitle,
              musicMeta,
              sharedPost: metaStore.sharedPosts?.[sidKey] || null,
              sortOrder: nextSort++,
              storyCreatedAt: st.createdAt,
            });
          }
          if (newRows.length > 0) {
            await db.insert(storyHighlightItems).values(newRows);
          }
        }

        if (extraMedia.length > 0) {
          await db.insert(storyHighlightItems).values(
            extraMedia.map((m) => ({
              highlightId,
              storyId: null,
              mediaUrl: m.mediaUrl,
              mediaType: m.mediaType,
              caption: m.caption?.trim() || null,
              musicTitle: null,
              musicMeta: null,
              sharedPost: null,
              sortOrder: nextSort++,
              storyCreatedAt: new Date(),
            }))
          );
        }
      }

      const updateFields: Partial<typeof storyHighlights.$inferInsert> = {
        updatedAt: new Date(),
      };
      if (title !== undefined) updateFields.title = title;
      if (coverUrl !== undefined) updateFields.coverUrl = coverUrl;

      const [updated] = await db
        .update(storyHighlights)
        .set(updateFields)
        .where(eq(storyHighlights.id, highlightId))
        .returning();

      const hydrated = await hydrateHighlight(updated || highlight);
      res.json({ success: true, data: hydrated });
    } catch (error) {
      console.error("Update highlight error:", error);
      res.status(500).json({
        success: false,
        error: { code: "INTERNAL_SERVER_ERROR", message: "Öne çıkan güncellenemedi." },
      });
    }
  }
);

// DELETE /api/v1/stories/highlights/:highlightId — Delete entire highlight
storiesRouter.delete("/highlights/:highlightId", requireAuth, async (req, res) => {
  try {
    const currentUserId = requireAuthContext(req);
    const highlightId = parseInt(req.params.highlightId as string, 10);
    if (!Number.isInteger(highlightId) || highlightId <= 0) {
      return res.status(400).json({
        success: false,
        error: { code: "INVALID_ID", message: "Geçersiz öne çıkan kimliği." },
      });
    }

    const [highlight] = await db
      .select()
      .from(storyHighlights)
      .where(eq(storyHighlights.id, highlightId))
      .limit(1);

    if (!highlight) {
      return res.status(404).json({
        success: false,
        error: { code: "NOT_FOUND", message: "Öne çıkan bulunamadı." },
      });
    }

    const isAdmin = req.user?.role?.toUpperCase() === "ADMIN";
    if (highlight.userId !== currentUserId && !isAdmin) {
      return res.status(403).json({
        success: false,
        error: { code: "FORBIDDEN", message: "Bu öne çıkanı silme yetkiniz yok." },
      });
    }

    await db.delete(storyHighlights).where(eq(storyHighlights.id, highlightId));
    res.json({ success: true, data: { message: "Öne çıkan silindi." } });
  } catch (error) {
    console.error("Delete highlight error:", error);
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_SERVER_ERROR", message: "Öne çıkan silinemedi." },
    });
  }
});

// DELETE /api/v1/stories/highlights/:highlightId/items/:itemId — Remove single item from highlight
storiesRouter.delete("/highlights/:highlightId/items/:itemId", requireAuth, async (req, res) => {
  try {
    const currentUserId = requireAuthContext(req);
    const highlightId = parseInt(req.params.highlightId as string, 10);
    const itemId = parseInt(req.params.itemId as string, 10);

    if (
      !Number.isInteger(highlightId) ||
      highlightId <= 0 ||
      !Number.isInteger(itemId) ||
      itemId <= 0
    ) {
      return res.status(400).json({
        success: false,
        error: { code: "INVALID_ID", message: "Geçersiz kimlik." },
      });
    }

    const [highlight] = await db
      .select()
      .from(storyHighlights)
      .where(eq(storyHighlights.id, highlightId))
      .limit(1);

    if (!highlight || highlight.userId !== currentUserId) {
      return res.status(403).json({
        success: false,
        error: { code: "FORBIDDEN", message: "Bu öne çıkanı düzenleme yetkiniz yok." },
      });
    }

    const [deletedItem] = await db
      .delete(storyHighlightItems)
      .where(
        and(
          eq(storyHighlightItems.id, itemId),
          eq(storyHighlightItems.highlightId, highlightId)
        )
      )
      .returning();

    if (!deletedItem) {
      return res.status(404).json({
        success: false,
        error: { code: "NOT_FOUND", message: "Öğe bulunamadı." },
      });
    }

    const remaining: Array<typeof storyHighlightItems.$inferSelect> = await db
      .select()
      .from(storyHighlightItems)
      .where(eq(storyHighlightItems.highlightId, highlightId))
      .orderBy(asc(storyHighlightItems.sortOrder));

    if (remaining.length === 0) {
      await db.delete(storyHighlights).where(eq(storyHighlights.id, highlightId));
      return res.json({ success: true, data: { deletedHighlight: true, itemsCount: 0 } });
    }

    if (highlight.coverUrl === deletedItem.mediaUrl) {
      const nextCover =
        remaining.find((r) => r.mediaType === "image")?.mediaUrl || remaining[0]?.mediaUrl || null;
      await db
        .update(storyHighlights)
        .set({ coverUrl: nextCover, updatedAt: new Date() })
        .where(eq(storyHighlights.id, highlightId));
    }

    res.json({ success: true, data: { deletedHighlight: false, itemsCount: remaining.length } });
  } catch (error) {
    console.error("Remove highlight item error:", error);
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_SERVER_ERROR", message: "Öğe öne çıkandan kaldırılamadı." },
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

    const rawViewers = await db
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

    const metaStore = await readStoryMetadataStore();
    const likedIds = new Set<number>(
      Array.isArray(metaStore.likes[String(storyId)]) ? metaStore.likes[String(storyId)] : []
    );

    // Deduplicate by user id while preserving descending viewedAt order
    const seenViewerIds = new Set<number>();
    const viewers = [];
    for (const v of rawViewers as any[]) {
      const uid = Number(v.id);
      if (seenViewerIds.has(uid)) continue;
      seenViewerIds.add(uid);
      viewers.push({
        id: uid,
        username: v.username,
        displayName: v.displayName,
        avatarUrl: v.avatarUrl,
        viewedAt: v.viewedAt,
        hasLiked: likedIds.has(uid),
      });
    }

    res.json({
      success: true,
      data: viewers,
      meta: {
        totalViews: viewers.length,
        uniqueViewers: viewers.length,
        likeCount: likedIds.size,
      },
    });
  } catch (error) {
    console.error("Story viewers error:", error);
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_SERVER_ERROR", message: "Sunucu hatası." },
    });
  }
});

storiesRouter.post("/:id/like", requireAuth, standardLimiter, async (req, res) => {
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
        error: { code: "FORBIDDEN", message: "Bu hikaye ile etkileşime geçemezsiniz." },
      });
    }

    const store = await readStoryMetadataStore();
    const sidKey = String(storyId);
    const currentLikes = Array.isArray(store.likes[sidKey]) ? [...store.likes[sidKey]] : [];
    const existingIdx = currentLikes.indexOf(currentUserId);
    let liked = false;

    if (existingIdx >= 0) {
      currentLikes.splice(existingIdx, 1);
      liked = false;
    } else {
      currentLikes.push(currentUserId);
      liked = true;
    }

    store.likes[sidKey] = currentLikes;
    await writeStoryMetadataStore(store);

    if (liked && story.userId !== currentUserId) {
      try {
        await db.insert(notifications).values({
          recipientId: story.userId,
          actorId: currentUserId,
          type: "story_like",
          content: "Paylaştığın hikâyeyi beğendi.",
          isRead: false,
        });
      } catch {
        // Non-fatal notification write
      }
    }

    res.json({
      success: true,
      data: {
        liked,
        likeCount: currentLikes.length,
      },
    });
  } catch (error) {
    console.error("Story like error:", error);
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_SERVER_ERROR", message: "Beğeni işlemi tamamlanamadı." },
    });
  }
});

storiesRouter.post("/:id/reply", requireAuth, standardLimiter, async (req, res) => {
  try {
    const currentUserId = requireAuthContext(req);
    const storyId = parseInt(req.params.id as string, 10);

    if (!Number.isInteger(storyId) || storyId <= 0) {
      return res.status(400).json({
        success: false,
        error: { code: "INVALID_ID", message: "Geçersiz hikaye kimliği." },
      });
    }

    const parsed = replyStorySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: parsed.error.issues[0]?.message || "Geçersiz yanıt metni.",
        },
      });
    }

    const [story] = await db
      .select({
        id: stories.id,
        userId: stories.userId,
        mediaUrl: stories.mediaUrl,
        mediaType: stories.mediaType,
        expiresAt: stories.expiresAt,
      })
      .from(stories)
      .where(eq(stories.id, storyId))
      .limit(1);

    if (!story || new Date(story.expiresAt) <= new Date()) {
      return res.status(404).json({
        success: false,
        error: { code: "NOT_FOUND", message: "Hikaye bulunamadı veya süresi doldu." },
      });
    }

    const targetUserId = story.userId;
    if (targetUserId === currentUserId) {
      return res.status(400).json({
        success: false,
        error: { code: "BAD_REQUEST", message: "Kendi hikayenize yanıt gönderemezsiniz." },
      });
    }

    const blockedIds = await getBlockedIds(currentUserId);
    if (blockedIds.includes(targetUserId)) {
      return res.status(403).json({
        success: false,
        error: { code: "FORBIDDEN", message: "Bu kullanıcıya yanıt gönderilemiyor." },
      });
    }

    const [currentUserRec] = await db
      .select({
        id: users.id,
        username: users.username,
        isVerified: users.isVerified,
        isActive: users.isActive,
        isMinor: users.isMinor,
        ageVerificationStatus: users.ageVerificationStatus,
        displayName: profiles.displayName,
        avatarUrl: profiles.avatarUrl,
      })
      .from(users)
      .leftJoin(profiles, eq(users.id, profiles.userId))
      .where(eq(users.id, currentUserId))
      .limit(1);

    const [targetUserRec] = await db
      .select({
        id: users.id,
        isActive: users.isActive,
        isMinor: users.isMinor,
        ageVerificationStatus: users.ageVerificationStatus,
        messagePreference: profiles.messagePreference,
      })
      .from(users)
      .leftJoin(profiles, eq(users.id, profiles.userId))
      .where(eq(users.id, targetUserId))
      .limit(1);

    if (!targetUserRec || !targetUserRec.isActive) {
      return res.status(404).json({
        success: false,
        error: { code: "NOT_FOUND", message: "Hikaye sahibi bulunamadı." },
      });
    }

    if (
      !currentUserRec ||
      !currentUserRec.isActive ||
      targetUserRec.ageVerificationStatus === "REJECTED_UNDERAGE" ||
      currentUserRec.ageVerificationStatus === "REJECTED_UNDERAGE"
    ) {
      return res.status(403).json({
        success: false,
        error: {
          code: "CHILD_PROTECTION_RESTRICTION",
          message: "15 yaş altı veya kısıtlı hesaplar mesaj gönderemez.",
        },
      });
    }

    // Adult-to-Minor Child Protection Rule
    if (targetUserRec.isMinor && !currentUserRec.isMinor) {
      const minorFollowsAdult = await db
        .select()
        .from(follows)
        .where(
          and(
            eq(follows.followerId, targetUserId),
            eq(follows.followingId, currentUserId),
            eq(follows.status, "accepted")
          )
        )
        .limit(1);
      const adultFollowsMinor = await db
        .select()
        .from(follows)
        .where(
          and(
            eq(follows.followerId, currentUserId),
            eq(follows.followingId, targetUserId),
            eq(follows.status, "accepted")
          )
        )
        .limit(1);

      if (minorFollowsAdult.length === 0 || adultFollowsMinor.length === 0) {
        return res.status(403).json({
          success: false,
          error: {
            code: "CHILD_PROTECTION_RESTRICTION",
            message:
              "Çocuk güvenliği yönetmeliği gereği 15-18 yaş arası kullanıcılara karşılıklı takipleşme olmadan mesaj gönderilemez.",
          },
        });
      }
    }

    // Message Privacy Preference check
    if (targetUserRec.messagePreference === "NONE") {
      return res.status(403).json({
        success: false,
        error: { code: "FORBIDDEN", message: "Bu kullanıcı mesaj alımını kapatmış." },
      });
    } else if (targetUserRec.messagePreference === "FOLLOWERS") {
      const isFollowedByTarget = await db
        .select()
        .from(follows)
        .where(
          and(
            eq(follows.followerId, targetUserId),
            eq(follows.followingId, currentUserId),
            eq(follows.status, "accepted")
          )
        )
        .limit(1);
      if (isFollowedByTarget.length === 0) {
        return res.status(403).json({
          success: false,
          error: {
            code: "FORBIDDEN",
            message: "Kullanıcı yalnızca takip ettiği kişilerden mesaj kabul ediyor.",
          },
        });
      }
    }

    // Content moderation check
    try {
      const modResult = await moderateContent(parsed.data.content);
      if (modResult && modResult.riskLevel === "HIGH_RISK") {
        return res.status(400).json({
          success: false,
          error: {
            code: "MODERATION_BLOCKED",
            message: "Yanıtınız topluluk güvenliği kurallarına aykırı içerik barındırdığı için gönderilemedi.",
          },
        });
      }
    } catch {
      // Non-fatal fallback
    }

    // Find or create 1-on-1 conversation
    let conversationId: number | null = null;
    const userDirectConvs = await db
      .select({ convId: conversations.id })
      .from(conversationMembers)
      .innerJoin(conversations, eq(conversationMembers.conversationId, conversations.id))
      .where(and(eq(conversationMembers.userId, currentUserId), eq(conversations.isGroup, false)));

    const userDirectConvIds = userDirectConvs.map((c: { convId: number }) => c.convId);
    if (userDirectConvIds.length > 0) {
      const targetConvs = await db
        .select({ convId: conversationMembers.conversationId })
        .from(conversationMembers)
        .where(
          and(
            eq(conversationMembers.userId, targetUserId),
            inArray(conversationMembers.conversationId, userDirectConvIds)
          )
        )
        .limit(1);
      if (targetConvs.length > 0) {
        conversationId = targetConvs[0].convId;
      }
    }

    const now = new Date();
    if (!conversationId) {
      const [conv] = await db
        .insert(conversations)
        .values({ isGroup: false, createdBy: currentUserId, updatedAt: now })
        .returning();
      conversationId = conv.id;
      await db.insert(conversationMembers).values([
        { conversationId, userId: currentUserId, role: "MEMBER", lastReadAt: now },
        { conversationId, userId: targetUserId, role: "MEMBER", lastReadAt: null },
      ]);
    }

    const activeConvId: number = conversationId!;
    const replyMessageText = `Hikâyene yanıt: ${parsed.data.content}`;
    const replyMediaUrl = story.mediaType === "image" ? story.mediaUrl : null;

    const [createdMsg] = await db
      .insert(messages)
      .values({
        conversationId: activeConvId,
        senderId: currentUserId,
        content: replyMessageText,
        mediaUrl: replyMediaUrl,
        messageType: "TEXT",
        isRead: false,
      })
      .returning();

    await db
      .update(conversations)
      .set({ updatedAt: now })
      .where(eq(conversations.id, activeConvId));

    await db
      .update(conversationMembers)
      .set({ lastReadAt: now })
      .where(
        and(
          eq(conversationMembers.conversationId, activeConvId),
          eq(conversationMembers.userId, currentUserId)
        )
      );

    const payloadMsg = {
      id: createdMsg.id,
      conversationId: createdMsg.conversationId,
      content: createdMsg.content,
      mediaUrl: createdMsg.mediaUrl,
      messageType: createdMsg.messageType || "TEXT",
      isRead: Boolean(createdMsg.isRead),
      createdAt: createdMsg.createdAt,
      sender: {
        id: currentUserRec.id,
        username: currentUserRec.username,
        displayName: currentUserRec.displayName,
        avatarUrl: currentUserRec.avatarUrl,
        isVerified: Boolean(currentUserRec.isVerified),
      },
    };

    broadcastToUsers([currentUserId, targetUserId], "message:created", {
      conversationId,
      message: payloadMsg,
    });
    broadcastToUsers([currentUserId, targetUserId], "conversation:updated", {
      conversationId,
    });

    res.status(201).json({
      success: true,
      data: {
        conversationId,
        message: payloadMsg,
      },
    });
  } catch (error) {
    console.error("Story reply error:", error);
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_SERVER_ERROR", message: "Yanıt gönderilirken bir hata oluştu." },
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

    // Clean up story metadata entry
    try {
      const store = await readStoryMetadataStore();
      const sidKey = String(storyId);
      if (
        sidKey in store.captions ||
        sidKey in store.likes ||
        (store.sharedPosts && sidKey in store.sharedPosts) ||
        (store.audiences && sidKey in store.audiences) ||
        (store.musicTitles && sidKey in store.musicTitles) ||
        (store.musicMeta && sidKey in store.musicMeta)
      ) {
        delete store.captions[sidKey];
        delete store.likes[sidKey];
        if (store.sharedPosts) delete store.sharedPosts[sidKey];
        if (store.audiences) delete store.audiences[sidKey];
        if (store.musicTitles) delete store.musicTitles[sidKey];
        if (store.musicMeta) delete store.musicMeta[sidKey];
        await writeStoryMetadataStore(store);
      }
    } catch {
      // Non-fatal metadata cleanup
    }

    // Safely clean up orphaned local upload file if no other story, post or highlight references it
    try {
      const [remainingStories, remainingPostMedia, remainingHighlightItems, remainingHighlightCovers] =
        await Promise.all([
          db
            .select({ count: sql<number>`cast(count(*) as integer)` })
            .from(stories)
            .where(eq(stories.mediaUrl, story.mediaUrl)),
          db
            .select({ count: sql<number>`cast(count(*) as integer)` })
            .from(postMedia)
            .where(eq(postMedia.mediaUrl, story.mediaUrl)),
          db
            .select({ count: sql<number>`cast(count(*) as integer)` })
            .from(storyHighlightItems)
            .where(eq(storyHighlightItems.mediaUrl, story.mediaUrl)),
          db
            .select({ count: sql<number>`cast(count(*) as integer)` })
            .from(storyHighlights)
            .where(eq(storyHighlights.coverUrl, story.mediaUrl)),
        ]);

      if (
        (remainingStories[0]?.count || 0) === 0 &&
        (remainingPostMedia[0]?.count || 0) === 0 &&
        (remainingHighlightItems[0]?.count || 0) === 0 &&
        (remainingHighlightCovers[0]?.count || 0) === 0
      ) {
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
