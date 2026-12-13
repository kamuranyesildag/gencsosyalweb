import { Router } from "express";
import { z } from "zod";
import { eq, and, desc, gt, inArray, not } from "drizzle-orm";
import { db } from "../../src/db/index.js";
import {
  messageNotes,
  messageNoteLikes,
  users,
  profiles,
  follows,
  conversations,
  conversationMembers,
  messages,
} from "../../src/db/schema.js";
import { requireAuth, requireAuthContext } from "../middleware/auth.js";
import { standardLimiter } from "../middleware/rateLimiter.js";
import { getBlockedIds } from "../utils/blocks.js";
import { broadcastToUsers, isUserOnline } from "../services/messagesWebSocket.js";
import { isSafeAppleMediaUrl } from "./music.js";

export const messageNotesRouter = Router();

const NOTE_TTL_MS = 24 * 60 * 60 * 1000;

const musicMetaSchema = z
  .object({
    id: z.string().trim().min(1).max(128),
    title: z.string().trim().min(1).max(140),
    artist: z.string().trim().min(1).max(140),
    album: z.string().trim().max(160).optional().nullable(),
    artworkUrl: z
      .string()
      .trim()
      .max(500)
      .refine((v) => !v || isSafeAppleMediaUrl(v), "Geçersiz albüm kapağı adresi.")
      .optional()
      .nullable(),
    previewUrl: z
      .string()
      .trim()
      .max(500)
      .refine((v) => !v || isSafeAppleMediaUrl(v), "Geçersiz müzik önizleme adresi.")
      .optional()
      .nullable(),
    coverColor: z
      .string()
      .trim()
      .regex(/^#[0-9A-Fa-f]{6}$/)
      .optional()
      .nullable(),
    startSeconds: z.coerce.number().min(0).max(25).optional(),
  })
  .optional()
  .nullable();

const upsertNoteSchema = z
  .object({
    content: z.string().trim().max(60, "Not en fazla 60 karakter olabilir.").default(""),
    emoji: z.string().trim().max(16).optional().nullable(),
    musicMeta: musicMetaSchema,
    audience: z.enum(["followers", "mutuals"]).default("followers"),
  })
  .refine(
    (data) => data.content.length > 0 || Boolean(data.musicMeta && data.musicMeta.title),
    {
      message: "Bir not yazın veya şarkı ekleyin.",
    }
  );

const replyNoteSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, "Yanıt boş olamaz.")
    .max(1000, "Yanıt en fazla 1000 karakter olabilir."),
});

async function getAudiencePeerIds(userId: number): Promise<number[]> {
  const [followerRows, myConvRows] = await Promise.all([
    db
      .select({ followerId: follows.followerId })
      .from(follows)
      .where(and(eq(follows.followingId, userId), eq(follows.status, "accepted"))),
    db
      .select({ conversationId: conversationMembers.conversationId })
      .from(conversationMembers)
      .where(eq(conversationMembers.userId, userId)),
  ]);

  const peerSet = new Set<number>();
  for (const r of followerRows as Array<{ followerId: number }>) {
    if (r.followerId !== userId) peerSet.add(r.followerId);
  }

  const convIds = (myConvRows as Array<{ conversationId: number }>).map(
    (c) => c.conversationId
  );
  if (convIds.length > 0) {
    const convPeers = await db
      .select({ userId: conversationMembers.userId })
      .from(conversationMembers)
      .where(
        and(
          inArray(conversationMembers.conversationId, convIds),
          not(eq(conversationMembers.userId, userId))
        )
      );
    for (const p of convPeers as Array<{ userId: number }>) {
      peerSet.add(p.userId);
    }
  }

  return Array.from(peerSet);
}

// GET /api/v1/messages/notes — Active 24h notes from self, followed users, and DM peers
messageNotesRouter.get("/", requireAuth, async (req, res) => {
  try {
    const currentUserId = requireAuthContext(req);
    const now = new Date();

    const [blockedIds, followingRows, followerRows, myConvRows] = await Promise.all([
      getBlockedIds(currentUserId),
      db
        .select({ followingId: follows.followingId })
        .from(follows)
        .where(and(eq(follows.followerId, currentUserId), eq(follows.status, "accepted"))),
      db
        .select({ followerId: follows.followerId })
        .from(follows)
        .where(and(eq(follows.followingId, currentUserId), eq(follows.status, "accepted"))),
      db
        .select({ conversationId: conversationMembers.conversationId })
        .from(conversationMembers)
        .where(eq(conversationMembers.userId, currentUserId)),
    ]);

    const blockedSet = new Set<number>(blockedIds);
    const followingSet = new Set<number>(
      (followingRows as Array<{ followingId: number }>).map((r) => r.followingId)
    );
    const followerSet = new Set<number>(
      (followerRows as Array<{ followerId: number }>).map((r) => r.followerId)
    );

    const candidateIds = new Set<number>([currentUserId]);
    for (const id of followingSet) {
      if (!blockedSet.has(id)) candidateIds.add(id);
    }

    const convIds = (myConvRows as Array<{ conversationId: number }>).map(
      (c) => c.conversationId
    );
    if (convIds.length > 0) {
      const peerRows = await db
        .select({ userId: conversationMembers.userId })
        .from(conversationMembers)
        .where(inArray(conversationMembers.conversationId, convIds));
      for (const row of peerRows as Array<{ userId: number }>) {
        if (!blockedSet.has(row.userId)) candidateIds.add(row.userId);
      }
    }

    const targetIdList = Array.from(candidateIds);
    if (targetIdList.length === 0) {
      return res.json({ success: true, data: [] });
    }

    const noteRows = await db
      .select({
        id: messageNotes.id,
        userId: messageNotes.userId,
        content: messageNotes.content,
        emoji: messageNotes.emoji,
        musicMeta: messageNotes.musicMeta,
        audience: messageNotes.audience,
        createdAt: messageNotes.createdAt,
        expiresAt: messageNotes.expiresAt,
        username: users.username,
        isVerified: users.isVerified,
        displayName: profiles.displayName,
        avatarUrl: profiles.avatarUrl,
      })
      .from(messageNotes)
      .innerJoin(users, eq(messageNotes.userId, users.id))
      .leftJoin(profiles, eq(users.id, profiles.userId))
      .where(
        and(
          inArray(messageNotes.userId, targetIdList),
          gt(messageNotes.expiresAt, now),
          eq(users.isActive, true)
        )
      )
      .orderBy(desc(messageNotes.createdAt));

    const visibleNotes = (noteRows as any[]).filter((row) => {
      if (row.userId === currentUserId) return true;
      if (row.audience === "mutuals") {
        return followingSet.has(row.userId) && followerSet.has(row.userId);
      }
      return true;
    });

    if (visibleNotes.length === 0) {
      return res.json({ success: true, data: [] });
    }

    const noteIds = visibleNotes.map((n) => n.id);
    const likeRows = await db
      .select({
        noteId: messageNoteLikes.noteId,
        userId: messageNoteLikes.userId,
        createdAt: messageNoteLikes.createdAt,
        username: users.username,
        isVerified: users.isVerified,
        displayName: profiles.displayName,
        avatarUrl: profiles.avatarUrl,
      })
      .from(messageNoteLikes)
      .innerJoin(users, eq(messageNoteLikes.userId, users.id))
      .leftJoin(profiles, eq(users.id, profiles.userId))
      .where(inArray(messageNoteLikes.noteId, noteIds))
      .orderBy(desc(messageNoteLikes.createdAt));

    const likesByNote = new Map<
      number,
      Array<{
        id: number;
        username: string;
        displayName: string | null;
        avatarUrl: string | null;
        isVerified: boolean;
      }>
    >();

    for (const lr of likeRows as any[]) {
      const list = likesByNote.get(lr.noteId) || [];
      list.push({
        id: lr.userId,
        username: lr.username,
        displayName: lr.displayName,
        avatarUrl: lr.avatarUrl,
        isVerified: Boolean(lr.isVerified),
      });
      likesByNote.set(lr.noteId, list);
    }

    const formatted = visibleNotes.map((row) => {
      const likers = likesByNote.get(row.id) || [];
      const isMine = row.userId === currentUserId;
      return {
        id: row.id,
        userId: row.userId,
        content: row.content || "",
        emoji: row.emoji || null,
        musicMeta: row.musicMeta || null,
        audience: row.audience === "mutuals" ? "mutuals" : "followers",
        createdAt: row.createdAt,
        expiresAt: row.expiresAt,
        likeCount: likers.length,
        isLikedByMe: likers.some((l) => l.id === currentUserId),
        likedBy: isMine ? likers.slice(0, 30) : undefined,
        user: {
          id: row.userId,
          username: row.username,
          displayName: row.displayName,
          avatarUrl: row.avatarUrl,
          isVerified: Boolean(row.isVerified),
          isOnline: isUserOnline(row.userId),
        },
      };
    });

    formatted.sort((a, b) => {
      if (a.userId === currentUserId) return -1;
      if (b.userId === currentUserId) return 1;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

    res.json({ success: true, data: formatted });
  } catch (error) {
    console.error("[MessageNotes] GET error:", error);
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_SERVER_ERROR", message: "Notlar yüklenemedi." },
    });
  }
});

// POST /api/v1/messages/notes — Create or replace the current user's 24h note
messageNotesRouter.post("/", requireAuth, standardLimiter, async (req, res) => {
  try {
    const currentUserId = requireAuthContext(req);
    const parsed = upsertNoteSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: parsed.error.issues[0]?.message || "Geçersiz not verisi.",
        },
      });
    }

    const { content, emoji, musicMeta, audience } = parsed.data;
    const now = new Date();
    const expiresAt = new Date(now.getTime() + NOTE_TTL_MS);

    // Clear existing note (and cascading likes) so replacing creates a fresh 24h note
    await db.delete(messageNotes).where(eq(messageNotes.userId, currentUserId));

    const [created] = await db
      .insert(messageNotes)
      .values({
        userId: currentUserId,
        content,
        emoji: emoji || null,
        musicMeta: musicMeta || null,
        audience,
        createdAt: now,
        expiresAt,
      })
      .returning();

    const [author] = await db
      .select({
        id: users.id,
        username: users.username,
        isVerified: users.isVerified,
        displayName: profiles.displayName,
        avatarUrl: profiles.avatarUrl,
      })
      .from(users)
      .leftJoin(profiles, eq(users.id, profiles.userId))
      .where(eq(users.id, currentUserId))
      .limit(1);

    const serialized = {
      id: created.id,
      userId: created.userId,
      content: created.content,
      emoji: created.emoji,
      musicMeta: created.musicMeta,
      audience: created.audience,
      createdAt: created.createdAt,
      expiresAt: created.expiresAt,
      likeCount: 0,
      isLikedByMe: false,
      likedBy: [],
      user: author
        ? {
            id: author.id,
            username: author.username,
            displayName: author.displayName,
            avatarUrl: author.avatarUrl,
            isVerified: Boolean(author.isVerified),
            isOnline: true,
          }
        : {
            id: currentUserId,
            username: "kullanici",
            displayName: null,
            avatarUrl: null,
            isVerified: false,
            isOnline: true,
          },
    };

    const peerIds = await getAudiencePeerIds(currentUserId);
    broadcastToUsers(
      peerIds,
      "note:updated",
      { userId: currentUserId, noteId: created.id },
      currentUserId
    );

    res.status(201).json({ success: true, data: serialized });
  } catch (error) {
    console.error("[MessageNotes] POST error:", error);
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_SERVER_ERROR", message: "Not paylaşılamadı." },
    });
  }
});

// DELETE /api/v1/messages/notes/me — Delete the current user's active note
messageNotesRouter.delete("/me", requireAuth, async (req, res) => {
  try {
    const currentUserId = requireAuthContext(req);
    await db.delete(messageNotes).where(eq(messageNotes.userId, currentUserId));

    const peerIds = await getAudiencePeerIds(currentUserId);
    broadcastToUsers(peerIds, "note:deleted", { userId: currentUserId }, currentUserId);

    res.json({ success: true, data: { deleted: true } });
  } catch (error) {
    console.error("[MessageNotes] DELETE error:", error);
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_SERVER_ERROR", message: "Not silinemedi." },
    });
  }
});

// POST /api/v1/messages/notes/:id/like — Toggle heart on a note
messageNotesRouter.post("/:id/like", requireAuth, standardLimiter, async (req, res) => {
  try {
    const currentUserId = requireAuthContext(req);
    const noteId = parseInt(req.params.id as string, 10);
    if (!Number.isInteger(noteId) || noteId <= 0) {
      return res.status(400).json({
        success: false,
        error: { code: "BAD_REQUEST", message: "Geçersiz not." },
      });
    }

    const now = new Date();
    const [note] = await db
      .select()
      .from(messageNotes)
      .where(and(eq(messageNotes.id, noteId), gt(messageNotes.expiresAt, now)))
      .limit(1);

    if (!note) {
      return res.status(404).json({
        success: false,
        error: { code: "NOT_FOUND", message: "Not bulunamadı veya süresi doldu." },
      });
    }

    const blockedIds = await getBlockedIds(currentUserId);
    if (blockedIds.includes(note.userId)) {
      return res.status(403).json({
        success: false,
        error: { code: "FORBIDDEN", message: "Bu nota etkileşimde bulunamazsınız." },
      });
    }

    const existing = await db
      .select()
      .from(messageNoteLikes)
      .where(
        and(eq(messageNoteLikes.noteId, noteId), eq(messageNoteLikes.userId, currentUserId))
      )
      .limit(1);

    let liked: boolean;
    if (existing.length > 0) {
      await db
        .delete(messageNoteLikes)
        .where(
          and(eq(messageNoteLikes.noteId, noteId), eq(messageNoteLikes.userId, currentUserId))
        );
      liked = false;
    } else {
      await db.insert(messageNoteLikes).values({
        noteId,
        userId: currentUserId,
      });
      liked = true;
    }

    const allLikes = await db
      .select({ userId: messageNoteLikes.userId })
      .from(messageNoteLikes)
      .where(eq(messageNoteLikes.noteId, noteId));

    if (note.userId !== currentUserId) {
      broadcastToUsers([note.userId], "note:updated", {
        userId: note.userId,
        noteId: note.id,
      });
    }

    res.json({
      success: true,
      data: {
        liked,
        likeCount: allLikes.length,
      },
    });
  } catch (error) {
    console.error("[MessageNotes] LIKE error:", error);
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_SERVER_ERROR", message: "İşlem tamamlanamadı." },
    });
  }
});

// POST /api/v1/messages/notes/:id/reply — Reply directly to a note via 1-on-1 DM
messageNotesRouter.post("/:id/reply", requireAuth, standardLimiter, async (req, res) => {
  try {
    const currentUserId = requireAuthContext(req);
    const noteId = parseInt(req.params.id as string, 10);
    if (!Number.isInteger(noteId) || noteId <= 0) {
      return res.status(400).json({
        success: false,
        error: { code: "BAD_REQUEST", message: "Geçersiz not." },
      });
    }

    const parsed = replyNoteSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: parsed.error.issues[0]?.message || "Geçersiz yanıt.",
        },
      });
    }

    const now = new Date();
    const [note] = await db
      .select()
      .from(messageNotes)
      .where(and(eq(messageNotes.id, noteId), gt(messageNotes.expiresAt, now)))
      .limit(1);

    if (!note) {
      return res.status(404).json({
        success: false,
        error: { code: "NOT_FOUND", message: "Not bulunamadı veya süresi doldu." },
      });
    }

    const targetUserId = note.userId;
    if (targetUserId === currentUserId) {
      return res.status(400).json({
        success: false,
        error: { code: "BAD_REQUEST", message: "Kendi notunuza yanıt gönderemezsiniz." },
      });
    }

    const blockedIds = await getBlockedIds(currentUserId);
    if (blockedIds.includes(targetUserId)) {
      return res.status(403).json({
        success: false,
        error: { code: "FORBIDDEN", message: "Bu kullanıcıya mesaj gönderilemiyor." },
      });
    }

    const [currentUserRec] = await db
      .select({
        id: users.id,
        isActive: users.isActive,
        isMinor: users.isMinor,
        ageVerificationStatus: users.ageVerificationStatus,
      })
      .from(users)
      .where(eq(users.id, currentUserId))
      .limit(1);

    const [targetUserRec] = await db
      .select({
        id: users.id,
        isActive: users.isActive,
        isMinor: users.isMinor,
        ageVerificationStatus: users.ageVerificationStatus,
      })
      .from(users)
      .where(eq(users.id, targetUserId))
      .limit(1);

    if (!targetUserRec || !targetUserRec.isActive) {
      return res.status(404).json({
        success: false,
        error: { code: "NOT_FOUND", message: "Kullanıcı bulunamadı." },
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
          message: "15 yaş altı hesaplar mesajlaşamaz.",
        },
      });
    }

    if (targetUserRec.isMinor && !currentUserRec.isMinor) {
      const [minorFollowsAdult, adultFollowsMinor] = await Promise.all([
        db
          .select()
          .from(follows)
          .where(
            and(
              eq(follows.followerId, targetUserId),
              eq(follows.followingId, currentUserId),
              eq(follows.status, "accepted")
            )
          )
          .limit(1),
        db
          .select()
          .from(follows)
          .where(
            and(
              eq(follows.followerId, currentUserId),
              eq(follows.followingId, targetUserId),
              eq(follows.status, "accepted")
            )
          )
          .limit(1),
      ]);

      if (minorFollowsAdult.length === 0 || adultFollowsMinor.length === 0) {
        return res.status(403).json({
          success: false,
          error: {
            code: "CHILD_PROTECTION_RESTRICTION",
            message:
              "Çocuk güvenliği yönetmeliği gereği bu kullanıcıya yanıt göndermek için karşılıklı takipleşme gereklidir.",
          },
        });
      }
    }

    const [targetProfile] = await db
      .select({ messagePreference: profiles.messagePreference })
      .from(profiles)
      .where(eq(profiles.userId, targetUserId))
      .limit(1);

    if (targetProfile?.messagePreference === "NONE") {
      return res.status(403).json({
        success: false,
        error: { code: "FORBIDDEN", message: "Bu kullanıcı mesaj kabul etmiyor." },
      });
    }
    if (targetProfile?.messagePreference === "FOLLOWERS") {
      const isFollowedByTarget = await db
        .select()
        .from(follows)
        .where(
          and(eq(follows.followerId, targetUserId), eq(follows.followingId, currentUserId))
        )
        .limit(1);
      if (isFollowedByTarget.length === 0) {
        return res.status(403).json({
          success: false,
          error: {
            code: "FORBIDDEN",
            message: "Kullanıcı sadece takip ettiği kişilerden mesaj kabul ediyor.",
          },
        });
      }
    }

    // Find existing 1v1 conversation or create one
    const userDirectConvs = await db
      .select({ convId: conversations.id })
      .from(conversationMembers)
      .innerJoin(conversations, eq(conversationMembers.conversationId, conversations.id))
      .where(
        and(eq(conversationMembers.userId, currentUserId), eq(conversations.isGroup, false))
      );

    let conversationId: number | null = null;
    if (userDirectConvs.length > 0) {
      const myConvIds = userDirectConvs.map((c: { convId: number }) => c.convId);
      const shared = await db
        .select({ convId: conversationMembers.conversationId })
        .from(conversationMembers)
        .where(
          and(
            inArray(conversationMembers.conversationId, myConvIds),
            eq(conversationMembers.userId, targetUserId)
          )
        )
        .limit(1);
      if (shared.length > 0) {
        conversationId = shared[0].convId;
      }
    }

    if (!conversationId) {
      const [newConv] = await db
        .insert(conversations)
        .values({
          isGroup: false,
          createdBy: currentUserId,
          createdAt: now,
          updatedAt: now,
        })
        .returning();
      conversationId = newConv.id;

      await db.insert(conversationMembers).values([
        { conversationId, userId: currentUserId, role: "MEMBER" },
        { conversationId, userId: targetUserId, role: "MEMBER" },
      ]);
    }

    if (!conversationId) {
      return res.status(500).json({
        success: false,
        error: { code: "INTERNAL_SERVER_ERROR", message: "Sohbet oluşturulamadı." },
      });
    }
    const activeConversationId: number = conversationId;

    const noteMusic = note.musicMeta as { title?: string; artist?: string } | null;
    const noteContext = note.content
      ? `"${note.content.slice(0, 42)}${note.content.length > 42 ? "…" : ""}"`
      : noteMusic?.title
      ? `Şarkı: ${noteMusic.title}`
      : "not";

    const replyMessageText = `Notuna yanıt (${noteContext}): ${parsed.data.content}`;

    const [createdMsg] = await db
      .insert(messages)
      .values({
        conversationId: activeConversationId,
        senderId: currentUserId,
        content: replyMessageText,
        mediaUrl: null,
        messageType: "TEXT",
        isRead: false,
      })
      .returning();

    await db
      .update(conversations)
      .set({ updatedAt: now })
      .where(eq(conversations.id, activeConversationId));

    const [senderRow] = await db
      .select({
        id: users.id,
        username: users.username,
        isVerified: users.isVerified,
        displayName: profiles.displayName,
        avatarUrl: profiles.avatarUrl,
      })
      .from(users)
      .leftJoin(profiles, eq(users.id, profiles.userId))
      .where(eq(users.id, currentUserId))
      .limit(1);

    const populatedMsg = {
      id: createdMsg.id,
      conversationId: activeConversationId,
      content: createdMsg.content,
      mediaUrl: createdMsg.mediaUrl,
      messageType: createdMsg.messageType,
      isRead: createdMsg.isRead,
      createdAt: createdMsg.createdAt,
      sender: senderRow
        ? {
            id: senderRow.id,
            username: senderRow.username,
            displayName: senderRow.displayName,
            avatarUrl: senderRow.avatarUrl,
            isVerified: Boolean(senderRow.isVerified),
          }
        : {
            id: currentUserId,
            username: "kullanici",
            displayName: null,
            avatarUrl: null,
            isVerified: false,
          },
    };

    broadcastToUsers([currentUserId, targetUserId], "message:created", {
      conversationId: activeConversationId,
      message: populatedMsg,
    });

    res.status(201).json({
      success: true,
      data: {
        conversationId: activeConversationId,
        message: populatedMsg,
      },
    });
  } catch (error) {
    console.error("[MessageNotes] REPLY error:", error);
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_SERVER_ERROR", message: "Yanıt gönderilemedi." },
    });
  }
});
