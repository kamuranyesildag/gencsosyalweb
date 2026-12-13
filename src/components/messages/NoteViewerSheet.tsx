import React, { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "motion/react";
import {
  X,
  Heart,
  Play,
  Pause,
  Send,
  Pencil,
  Trash2,
  Loader2,
  Sparkles,
  Users,
  UserCheck,
  Music2,
  Camera,
  Flame,
  Laugh,
  ThumbsUp,
  Rocket,
} from "lucide-react";
import { fetchApi } from "../../lib/api";
import { useAuthStore } from "../../context/useAuth";
import { Avatar } from "../ui/Avatar";
import { VerifiedBadge } from "../VerifiedBadge";
import { toast } from "../ui/Toast";
import { cn, formatTimeAgo } from "../../lib/utils";
import type { ChatMessage, MessageNoteItem } from "./types";
import { NoteMoodIcon, resolveNoteMood } from "./noteMoods";

const QUICK_REACTIONS = [
  { id: "heart", label: "Bayıldım", reply: "Bayıldım!", Icon: Heart, color: "text-rose-500" },
  { id: "fire", label: "Efsane", reply: "Efsane!", Icon: Flame, color: "text-orange-500" },
  { id: "laugh", label: "Çok iyi", reply: "Çok iyi!", Icon: Laugh, color: "text-amber-500" },
  { id: "wow", label: "Harika", reply: "Harika!", Icon: Sparkles, color: "text-violet-500" },
  { id: "like", label: "Süper", reply: "Süper!", Icon: ThumbsUp, color: "text-sky-500" },
  { id: "rocket", label: "Başarılar", reply: "Başarılar!", Icon: Rocket, color: "text-emerald-500" },
] as const;

function formatRemainingHours(expiresAt: string): string {
  const diffMs = new Date(expiresAt).getTime() - Date.now();
  if (diffMs <= 0) return "Süresi doldu";
  const hours = Math.floor(diffMs / (60 * 60 * 1000));
  if (hours >= 1) return `${hours} sa kaldı`;
  const mins = Math.max(1, Math.floor(diffMs / (60 * 1000)));
  return `${mins} dk kaldı`;
}

interface NoteViewerSheetProps {
  note: MessageNoteItem | null;
  hasActiveStory: boolean;
  onClose: () => void;
  onEditOwnNote: () => void;
  onDeleteOwnNote: () => void;
  onOpenStory: (originRect: DOMRect | null) => void;
  onCreateStory?: () => void;
  onLikeToggled: (noteId: number, liked: boolean, likeCount: number) => void;
  onReplySent: (conversationId: number, message: ChatMessage) => void;
}

export function NoteViewerSheet({
  note,
  hasActiveStory,
  onClose,
  onEditOwnNote,
  onDeleteOwnNote,
  onOpenStory,
  onCreateStory,
  onLikeToggled,
  onReplySent,
}: NoteViewerSheetProps) {
  const { user: currentUser } = useAuthStore();
  const [replyText, setReplyText] = useState("");
  const [sendingReply, setSendingReply] = useState(false);
  const [liking, setLiking] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const avatarBtnRef = useRef<HTMLButtonElement>(null);

  const isMine = Boolean(note && currentUser && note.userId === currentUser.id);

  useEffect(() => {
    setReplyText("");
    setIsPlaying(false);
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = "";
    }
  }, [note?.id]);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = "";
        audioRef.current = null;
      }
    };
  }, []);

  const stopAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
    }
    setIsPlaying(false);
  };

  const toggleMusic = () => {
    const previewUrl = note?.musicMeta?.previewUrl;
    if (!previewUrl) return;

    if (isPlaying && audioRef.current) {
      stopAudio();
      return;
    }

    if (!audioRef.current) {
      audioRef.current = new Audio();
      audioRef.current.onended = () => setIsPlaying(false);
    }

    const audio = audioRef.current;
    if (audio.src !== previewUrl) {
      audio.src = previewUrl;
    }
    audio.currentTime = note?.musicMeta?.startSeconds ?? 0;
    audio
      .play()
      .then(() => setIsPlaying(true))
      .catch(() => setIsPlaying(false));
  };

  const handleToggleLike = async () => {
    if (!note || liking) return;
    setLiking(true);
    const optimisticLiked = !note.isLikedByMe;
    const optimisticCount = Math.max(0, note.likeCount + (optimisticLiked ? 1 : -1));
    onLikeToggled(note.id, optimisticLiked, optimisticCount);

    try {
      const res = await fetchApi(`/messages/notes/${note.id}/like`, {
        method: "POST",
      });
      const json = await res.json();
      if (res.ok && json.success && json.data) {
        onLikeToggled(note.id, Boolean(json.data.liked), Number(json.data.likeCount) || 0);
      } else {
        onLikeToggled(note.id, note.isLikedByMe, note.likeCount);
        toast.error(json?.error?.message || "Beğeni güncellenemedi.");
      }
    } catch {
      onLikeToggled(note.id, note.isLikedByMe, note.likeCount);
    } finally {
      setLiking(false);
    }
  };

  const handleSendReply = async (customText?: string) => {
    if (!note || sendingReply) return;
    const payloadText = (customText ?? replyText).trim();
    if (!payloadText) return;

    setSendingReply(true);
    try {
      const res = await fetchApi(`/messages/notes/${note.id}/reply`, {
        method: "POST",
        data: { content: payloadText },
      });
      const json = await res.json();
      if (res.ok && json.success && json.data?.conversationId && json.data?.message) {
        stopAudio();
        setReplyText("");
        toast.success(
          `${note.user.displayName || note.user.username} kullanıcısına yanıt gönderildi.`
        );
        onReplySent(json.data.conversationId, json.data.message);
        onClose();
      } else {
        toast.error(json?.error?.message || "Yanıt gönderilemedi.");
      }
    } catch {
      toast.error("Bağlantı hatası oluştu.");
    } finally {
      setSendingReply(false);
    }
  };

  const handleDeleteOwn = async () => {
    if (deleting) return;
    setDeleting(true);
    stopAudio();
    try {
      const res = await fetchApi("/messages/notes/me", { method: "DELETE" });
      const json = await res.json();
      if (res.ok && json.success) {
        toast.success("Notun silindi.");
        onDeleteOwnNote();
        onClose();
      } else {
        toast.error(json?.error?.message || "Not silinemedi.");
      }
    } catch {
      toast.error("Bağlantı hatası oluştu.");
    } finally {
      setDeleting(false);
    }
  };

  return createPortal(
    <AnimatePresence>
      {note && (
        <div
          className="fixed inset-0 z-[115] flex items-end sm:items-center justify-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`${note.user.displayName || note.user.username} notu`}
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => {
              stopAudio();
              onClose();
            }}
            className="fixed inset-0 bg-black/55 backdrop-blur-sm"
          />

          {/* Viewer Card */}
          <motion.div
            initial={{ opacity: 0, y: 28, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.96 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full sm:max-w-[430px] rounded-t-[30px] sm:rounded-[30px] liquid-glass-strong border border-[var(--lg-border)] shadow-2xl overflow-hidden"
          >
            {/* Mobile Grab Handle */}
            <div className="sm:hidden flex justify-center pt-2.5 pb-0.5">
              <div className="w-10 h-1 rounded-full bg-[var(--md-sys-color-on-surface-variant)]/30" />
            </div>

            {/* Header */}
            <div className="flex items-center justify-between gap-3 px-5 pt-4 pb-3 border-b border-[var(--lg-border)]">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  ref={avatarBtnRef}
                  type="button"
                  onClick={() => {
                    if (hasActiveStory) {
                      stopAudio();
                      const rect = avatarBtnRef.current?.getBoundingClientRect() || null;
                      onClose();
                      onOpenStory(rect);
                    }
                  }}
                  className={cn(
                    "relative shrink-0 rounded-full p-[2.5px] transition-transform",
                    hasActiveStory
                      ? "bg-gradient-to-tr from-[var(--md-sys-color-primary)] via-[var(--md-sys-color-secondary)] to-[var(--md-sys-color-tertiary)] cursor-pointer hover:scale-105 active:scale-95"
                      : "ring-1 ring-[var(--lg-border)] cursor-default"
                  )}
                  aria-label={hasActiveStory ? "Hikayeyi görüntüle" : undefined}
                >
                  <div className="rounded-full p-[1.5px] bg-[var(--md-sys-color-surface)]">
                    <Avatar
                      url={note.user.avatarUrl}
                      name={note.user.displayName || note.user.username}
                      size="md"
                      isBordered={false}
                      className="w-11 h-11"
                    />
                  </div>
                </button>

                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-extrabold text-[var(--md-sys-color-on-surface)] truncate">
                      {isMine
                        ? "Notun"
                        : note.user.displayName || note.user.username}
                    </span>
                    {note.user.isVerified && (
                      <VerifiedBadge iconClassName="w-3.5 h-3.5" withModal={false} />
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 text-[11.5px] text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                    <span className="truncate">@{note.user.username}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatTimeAgo(note.createdAt)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatRemainingHours(note.expiresAt)}</span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  stopAudio();
                  onClose();
                }}
                aria-label="Kapat"
                className="w-10 h-10 -mr-1.5 rounded-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container-high)] transition-colors cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Note Content Body */}
            <div className="px-6 py-6 flex flex-col items-center">
              {/* Large Thought Cloud */}
              <div className="w-full max-w-[320px] rounded-[26px] px-5 py-5 bg-[var(--md-sys-color-surface-container-lowest)] dark:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--lg-border)] shadow-lg text-center space-y-3.5">
                {note.emoji && resolveNoteMood(note.emoji) && (
                  <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-[var(--md-sys-color-primary-container)]/75 border border-[var(--lg-border)] mx-auto shadow-xs">
                    <NoteMoodIcon value={note.emoji} size="lg" />
                  </div>
                )}

                {note.content && (
                  <p className="text-[17px] font-bold text-[var(--md-sys-color-on-surface)] leading-snug break-words">
                    {note.content}
                  </p>
                )}

                {note.musicMeta && (
                  <div className="flex items-center gap-3 p-2.5 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] dark:bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] text-left">
                    <div
                      className="relative w-11 h-11 rounded-xl overflow-hidden shrink-0 flex items-center justify-center text-white"
                      style={{
                        backgroundColor: note.musicMeta.coverColor || "#0ea5e9",
                      }}
                    >
                      {note.musicMeta.artworkUrl ? (
                        <img
                          src={note.musicMeta.artworkUrl}
                          alt={note.musicMeta.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Music2 className="w-5 h-5" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-[var(--md-sys-color-on-surface)] truncate">
                        {note.musicMeta.title}
                      </p>
                      <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] truncate">
                        {note.musicMeta.artist}
                      </p>
                    </div>

                    {note.musicMeta.previewUrl && (
                      <button
                        type="button"
                        onClick={toggleMusic}
                        aria-label={isPlaying ? "Duraklat" : "Dinle"}
                        className="w-10 h-10 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] flex items-center justify-center shrink-0 hover:brightness-110 active:scale-90 transition-all cursor-pointer shadow-sm"
                      >
                        {isPlaying ? (
                          <Pause className="w-4 h-4 fill-current" />
                        ) : (
                          <Play className="w-4 h-4 fill-current ml-0.5" />
                        )}
                      </button>
                    )}
                  </div>
                )}

                <div className="flex items-center justify-center gap-2 pt-1 text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                  {note.audience === "mutuals" ? (
                    <>
                      <UserCheck className="w-3.5 h-3.5" />
                      <span>Karşılıklı takipleşilenlerle paylaşıldı</span>
                    </>
                  ) : (
                    <>
                      <Users className="w-3.5 h-3.5" />
                      <span>Takipçilerle paylaşıldı</span>
                    </>
                  )}
                </div>
              </div>

              {/* Story Shortcut if user has active story */}
              {hasActiveStory && (
                <button
                  type="button"
                  onClick={() => {
                    stopAudio();
                    const rect = avatarBtnRef.current?.getBoundingClientRect() || null;
                    onClose();
                    onOpenStory(rect);
                  }}
                  className="mt-4 inline-flex items-center gap-2 min-h-[38px] px-4 rounded-full bg-gradient-to-r from-[var(--md-sys-color-primary)]/14 via-[var(--md-sys-color-secondary)]/14 to-[var(--md-sys-color-tertiary)]/14 border border-[var(--md-sys-color-primary)]/25 text-xs font-bold text-[var(--md-sys-color-primary)] hover:brightness-105 active:scale-95 transition-all cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{isMine ? "Hikayeni Gör" : "Hikayesini Gör"}</span>
                </button>
              )}

              {/* Owner Likers List */}
              {isMine && note.likedBy && note.likedBy.length > 0 && (
                <div className="mt-5 w-full">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                      Beğenenler
                    </span>
                    <span className="text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                      {note.likeCount}
                    </span>
                  </div>
                  <div className="max-h-32 overflow-y-auto space-y-1.5 pr-1">
                    {note.likedBy.map((liker) => (
                      <div
                        key={liker.id}
                        className="flex items-center gap-2.5 py-1.5 px-2.5 rounded-2xl bg-[var(--md-sys-color-surface-container-low)]/70"
                      >
                        <Avatar
                          url={liker.avatarUrl}
                          name={liker.displayName || liker.username}
                          size="sm"
                          isBordered={false}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold text-[var(--md-sys-color-on-surface)] truncate">
                            {liker.displayName || liker.username}
                          </p>
                          <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] truncate">
                            @{liker.username}
                          </p>
                        </div>
                        <Heart className="w-3.5 h-3.5 text-rose-500 fill-rose-500 shrink-0" />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Bottom Controls */}
            {isMine ? (
              <div className="px-5 py-4 border-t border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container-low)]/60 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    stopAudio();
                    onClose();
                    onEditOwnNote();
                  }}
                  className="flex-1 min-h-[44px] px-4 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:brightness-110 active:scale-[0.98] transition-all cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Yeni Not Bırak</span>
                </button>

                {!hasActiveStory && onCreateStory && (
                  <button
                    type="button"
                    onClick={() => {
                      stopAudio();
                      onClose();
                      onCreateStory();
                    }}
                    className="min-h-[44px] px-4 rounded-full bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)] text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:brightness-95 dark:hover:brightness-110 active:scale-[0.98] transition-all cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>Hikaye</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={deleting}
                  onClick={handleDeleteOwn}
                  aria-label="Notu sil"
                  className="w-11 h-11 rounded-full bg-rose-500/10 text-rose-500 hover:bg-rose-500/18 flex items-center justify-center active:scale-95 transition-all cursor-pointer shrink-0"
                >
                  {deleting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Trash2 className="w-4 h-4" />
                  )}
                </button>
              </div>
            ) : (
              <div className="px-5 pt-3 pb-4 border-t border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container-low)]/60 space-y-3">
                {/* Quick Reactions */}
                <div className="flex items-center justify-between gap-1.5">
                  {QUICK_REACTIONS.map(({ id, label, reply, Icon, color }) => (
                    <button
                      key={id}
                      type="button"
                      disabled={sendingReply}
                      onClick={() => handleSendReply(reply)}
                      title={label}
                      aria-label={`${label} yanıtı gönder`}
                      className={cn(
                        "flex-1 min-h-[40px] rounded-2xl flex items-center justify-center bg-[var(--md-sys-color-surface-container-high)]/75 hover:bg-[var(--md-sys-color-surface-container-high)] hover:scale-105 active:scale-90 transition-all cursor-pointer",
                        color
                      )}
                    >
                      <Icon className={cn("w-4.5 h-4.5", id === "heart" && "fill-current")} />
                    </button>
                  ))}
                </div>

                {/* Direct DM Reply Input + Heart Button */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSendReply();
                  }}
                  className="flex items-center gap-2"
                >
                  <button
                    type="button"
                    onClick={handleToggleLike}
                    aria-label={note.isLikedByMe ? "Beğeniyi kaldır" : "Notu beğen"}
                    className={cn(
                      "min-w-[44px] h-[44px] px-2.5 rounded-full flex items-center justify-center gap-1 border transition-all active:scale-90 cursor-pointer shrink-0",
                      note.isLikedByMe
                        ? "bg-rose-500/14 border-rose-500/35 text-rose-500"
                        : "bg-[var(--md-sys-color-surface-container-high)] border-transparent text-[var(--md-sys-color-on-surface-variant)] hover:text-rose-500"
                    )}
                  >
                    <Heart
                      className={cn(
                        "w-4.5 h-4.5 transition-transform",
                        note.isLikedByMe && "fill-rose-500 scale-110"
                      )}
                    />
                    {note.likeCount > 0 && (
                      <span className="text-xs font-bold tabular-nums">
                        {note.likeCount}
                      </span>
                    )}
                  </button>

                  <div className="flex-1 flex items-center gap-1.5 bg-[var(--md-sys-color-surface-container-high)] rounded-full pl-4 pr-1.5 py-1 border border-transparent focus-within:border-[var(--md-sys-color-primary)]/60 transition-colors">
                    <input
                      type="text"
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Mesajla yanıtla..."
                      maxLength={1000}
                      className="flex-1 min-w-0 bg-transparent text-sm text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)] outline-none py-1.5"
                    />
                    <button
                      type="submit"
                      disabled={!replyText.trim() || sendingReply}
                      aria-label="Yanıt gönder"
                      className={cn(
                        "w-9 h-9 rounded-full flex items-center justify-center transition-all shrink-0 cursor-pointer",
                        replyText.trim() && !sendingReply
                          ? "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] hover:brightness-110 active:scale-90"
                          : "text-[var(--md-sys-color-on-surface-variant)]/40 cursor-not-allowed"
                      )}
                    >
                      {sendingReply ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Send className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </form>
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
