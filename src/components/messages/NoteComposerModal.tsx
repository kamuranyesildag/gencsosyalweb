import React, { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "motion/react";
import {
  X,
  Music,
  Play,
  Pause,
  Users,
  UserCheck,
  Trash2,
  Loader2,
  Send,
  Camera,
} from "lucide-react";
import { fetchApi } from "../../lib/api";
import { useAuthStore } from "../../context/useAuth";
import { useStoryCreateModalStore } from "../../context/useStoryCreateModal";
import { Avatar } from "../ui/Avatar";
import { toast } from "../ui/Toast";
import { cn } from "../../lib/utils";
import {
  MusicPickerSheet,
  type SelectedMusicTrack,
} from "../stories/MusicPickerSheet";
import type { MessageNoteItem } from "./types";
import { NOTE_MOODS, NoteMoodIcon, resolveNoteMood } from "./noteMoods";

const MAX_NOTE_LENGTH = 60;

interface NoteComposerModalProps {
  isOpen: boolean;
  existingNote: MessageNoteItem | null;
  hasActiveStory: boolean;
  onClose: () => void;
  onSaved: (note: MessageNoteItem) => void;
  onDeleted: () => void;
}

export function NoteComposerModal({
  isOpen,
  existingNote,
  hasActiveStory,
  onClose,
  onSaved,
  onDeleted,
}: NoteComposerModalProps) {
  const { user: currentUser } = useAuthStore();
  const { openStoryCreate } = useStoryCreateModalStore();

  const [content, setContent] = useState("");
  const [emoji, setEmoji] = useState<string | null>(null);
  const [audience, setAudience] = useState<"followers" | "mutuals">("followers");
  const [selectedMusic, setSelectedMusic] = useState<SelectedMusicTrack | null>(null);
  const [showMusicPicker, setShowMusicPicker] = useState(false);

  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [isPlayingPreview, setIsPlayingPreview] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setContent(existingNote?.content || "");
    const resolved = resolveNoteMood(existingNote?.emoji);
    setEmoji(resolved ? resolved.id : null);
    setAudience(existingNote?.audience === "mutuals" ? "mutuals" : "followers");
    if (existingNote?.musicMeta) {
      setSelectedMusic({
        id: existingNote.musicMeta.id,
        title: existingNote.musicMeta.title,
        artist: existingNote.musicMeta.artist,
        album: existingNote.musicMeta.album || undefined,
        artworkUrl: existingNote.musicMeta.artworkUrl || null,
        previewUrl: existingNote.musicMeta.previewUrl || null,
        coverColor: existingNote.musicMeta.coverColor || "#0ea5e9",
        startSeconds: existingNote.musicMeta.startSeconds ?? 0,
      });
    } else {
      setSelectedMusic(null);
    }
    setShowMusicPicker(false);
    setIsPlayingPreview(false);

    const timer = setTimeout(() => {
      textareaRef.current?.focus();
    }, 120);
    return () => clearTimeout(timer);
  }, [isOpen, existingNote]);

  // Stop audio preview on close or music change
  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = "";
        audioRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!isOpen && audioRef.current) {
      audioRef.current.pause();
      setIsPlayingPreview(false);
    }
  }, [isOpen]);

  const stopPreviewAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
    }
    setIsPlayingPreview(false);
  };

  const toggleMusicPreview = () => {
    if (!selectedMusic?.previewUrl) return;
    if (isPlayingPreview && audioRef.current) {
      stopPreviewAudio();
      return;
    }

    if (!audioRef.current) {
      audioRef.current = new Audio();
      audioRef.current.onended = () => setIsPlayingPreview(false);
    }

    const audio = audioRef.current;
    if (audio.src !== selectedMusic.previewUrl) {
      audio.src = selectedMusic.previewUrl;
    }
    audio.currentTime = selectedMusic.startSeconds ?? 0;
    audio
      .play()
      .then(() => setIsPlayingPreview(true))
      .catch(() => {
        setIsPlayingPreview(false);
      });
  };

  const canSubmit = content.trim().length > 0 || Boolean(selectedMusic);

  const handleSave = async () => {
    if (!canSubmit || saving) return;
    setSaving(true);
    stopPreviewAudio();
    try {
      const res = await fetchApi("/messages/notes", {
        method: "POST",
        data: {
          content: content.trim(),
          emoji: emoji || null,
          audience,
          musicMeta: selectedMusic
            ? {
                id: selectedMusic.id,
                title: selectedMusic.title,
                artist: selectedMusic.artist,
                album: selectedMusic.album || null,
                artworkUrl: selectedMusic.artworkUrl || null,
                previewUrl: selectedMusic.previewUrl || null,
                coverColor: selectedMusic.coverColor || "#0ea5e9",
                startSeconds: selectedMusic.startSeconds ?? 0,
              }
            : null,
        },
      });
      const json = await res.json();
      if (res.ok && json.success && json.data) {
        toast.success(existingNote ? "Notun güncellendi." : "Notun 24 saatliğine paylaşıldı.");
        onSaved(json.data);
        onClose();
      } else {
        toast.error(json?.error?.message || "Not paylaşılamadı.");
      }
    } catch {
      toast.error("Bağlantı hatası oluştu.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (deleting) return;
    setDeleting(true);
    stopPreviewAudio();
    try {
      const res = await fetchApi("/messages/notes/me", { method: "DELETE" });
      const json = await res.json();
      if (res.ok && json.success) {
        toast.success("Notun kaldırıldı.");
        onDeleted();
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

  const remaining = MAX_NOTE_LENGTH - content.length;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Yeni Not"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => {
              stopPreviewAudio();
              onClose();
            }}
            className="fixed inset-0 bg-black/55 backdrop-blur-sm"
          />

          {/* Composer Card */}
          <motion.div
            initial={{ opacity: 0, y: 28, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.96 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full sm:max-w-[440px] rounded-t-[30px] sm:rounded-[30px] liquid-glass-strong border border-[var(--lg-border)] shadow-2xl overflow-hidden"
          >
            {/* Mobile Grab Handle */}
            <div className="sm:hidden flex justify-center pt-2.5 pb-1">
              <div className="w-10 h-1 rounded-full bg-[var(--md-sys-color-on-surface-variant)]/30" />
            </div>

            {/* Header */}
            <div className="flex items-center justify-between px-5 pt-3.5 sm:pt-5 pb-3 border-b border-[var(--lg-border)]">
              <button
                type="button"
                onClick={() => {
                  stopPreviewAudio();
                  onClose();
                }}
                aria-label="Kapat"
                className="w-10 h-10 -ml-2 rounded-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container-high)] transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="text-center">
                <h2 className="text-[15px] font-extrabold text-[var(--md-sys-color-on-surface)] tracking-tight">
                  {existingNote ? "Notunu Düzenle" : "Yeni Not"}
                </h2>
                <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                  24 saat sonra otomatik kaybolur
                </p>
              </div>

              <button
                type="button"
                disabled={!canSubmit || saving}
                onClick={handleSave}
                className={cn(
                  "min-h-[38px] px-4 rounded-full text-xs font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer",
                  canSubmit && !saving
                    ? "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] hover:brightness-110 active:scale-95 shadow-sm"
                    : "bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface-variant)]/50 cursor-not-allowed"
                )}
              >
                {saving ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                <span>Paylaş</span>
              </button>
            </div>

            {/* Centerpiece Live Thought Bubble + Avatar */}
            <div className="px-6 pt-7 pb-5 flex flex-col items-center">
              {/* Interactive Thought Bubble */}
              <div className="relative flex flex-col items-center w-full max-w-[270px]">
                <div
                  className={cn(
                    "w-full rounded-[24px] px-4 py-3.5 bg-[var(--md-sys-color-surface-container-lowest)] dark:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--lg-border)] shadow-lg transition-all",
                    "focus-within:border-[var(--md-sys-color-primary)]/60 focus-within:ring-4 focus-within:ring-[var(--md-sys-color-primary)]/10"
                  )}
                >
                  {selectedMusic && (
                    <div className="flex items-center gap-2 pb-2 mb-2 border-b border-[var(--lg-border)]">
                      <button
                        type="button"
                        onClick={toggleMusicPreview}
                        aria-label={isPlayingPreview ? "Müziği duraklat" : "Müziği önizle"}
                        className="w-7 h-7 rounded-full flex items-center justify-center shrink-0 text-white shadow-xs transition-transform active:scale-90 cursor-pointer"
                        style={{ backgroundColor: selectedMusic.coverColor || "#0ea5e9" }}
                      >
                        {isPlayingPreview ? (
                          <Pause className="w-3.5 h-3.5 fill-current" />
                        ) : (
                          <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                        )}
                      </button>
                      <div className="min-w-0 flex-1 text-left">
                        <p className="text-[11.5px] font-bold text-[var(--md-sys-color-on-surface)] truncate leading-tight">
                          {selectedMusic.title}
                        </p>
                        <p className="text-[10.5px] text-[var(--md-sys-color-on-surface-variant)] truncate leading-tight">
                          {selectedMusic.artist}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          stopPreviewAudio();
                          setSelectedMusic(null);
                        }}
                        aria-label="Şarkıyı kaldır"
                        className="w-6 h-6 rounded-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container-highest)] cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  <div className="flex items-start gap-1.5">
                    {emoji && (
                      <button
                        type="button"
                        onClick={() => setEmoji(null)}
                        title="Mod ikonunu kaldır"
                        className="w-7 h-7 rounded-xl bg-[var(--md-sys-color-primary-container)] inline-flex items-center justify-center shrink-0 hover:scale-105 transition-transform cursor-pointer"
                      >
                        <NoteMoodIcon value={emoji} size="md" />
                      </button>
                    )}
                    <textarea
                      ref={textareaRef}
                      rows={2}
                      maxLength={MAX_NOTE_LENGTH}
                      value={content}
                      onChange={(e) => setContent(e.target.value.slice(0, MAX_NOTE_LENGTH))}
                      placeholder="Bir düşünce paylaş..."
                      className="w-full resize-none bg-transparent text-center text-[14.5px] font-semibold leading-snug text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)]/65 outline-none"
                    />
                  </div>
                </div>

                {/* Thought-bubble two-dot tail */}
                <div className="relative w-full h-5 pointer-events-none">
                  <span className="absolute left-[38%] -top-1 w-3.5 h-3.5 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] dark:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--lg-border)] shadow-sm" />
                  <span className="absolute left-[43%] top-2.5 w-2 h-2 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] dark:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--lg-border)] shadow-xs" />
                </div>

                {/* User Avatar with optional Story Ring */}
                <div className="relative -mt-1">
                  <div
                    className={cn(
                      "rounded-full p-[3px]",
                      hasActiveStory
                        ? "bg-gradient-to-tr from-[var(--md-sys-color-primary)] via-[var(--md-sys-color-secondary)] to-[var(--md-sys-color-tertiary)]"
                        : "ring-1 ring-[var(--lg-border)]"
                    )}
                  >
                    <div className="rounded-full p-[2px] bg-[var(--md-sys-color-surface)]">
                      <Avatar
                        url={currentUser?.avatarUrl}
                        name={currentUser?.displayName || currentUser?.username || "Sen"}
                        size="xl"
                        isBordered={false}
                        className="w-[84px] h-[84px]"
                      />
                    </div>
                  </div>
                </div>

                {/* Character Counter */}
                <div className="mt-2.5 flex items-center gap-2 text-xs tabular-nums">
                  <span
                    className={cn(
                      "font-semibold transition-colors",
                      remaining <= 0
                        ? "text-rose-500"
                        : remaining <= 12
                        ? "text-amber-500"
                        : "text-[var(--md-sys-color-on-surface-variant)]"
                    )}
                  >
                    {content.length}/{MAX_NOTE_LENGTH}
                  </span>
                </div>
              </div>

              {/* Mood Icon Strip */}
              <div className="mt-4 w-full">
                <div className="flex items-center justify-center gap-1.5 flex-wrap">
                  {NOTE_MOODS.map((item) => {
                    const active = emoji === item.id;
                    const Icon = item.Icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        title={item.label}
                        aria-label={item.label}
                        onClick={() => setEmoji(active ? null : item.id)}
                        className={cn(
                          "w-10 h-10 rounded-2xl flex items-center justify-center transition-all cursor-pointer active:scale-90",
                          active
                            ? "bg-[var(--md-sys-color-primary-container)] ring-2 ring-[var(--md-sys-color-primary)] scale-105"
                            : "bg-[var(--md-sys-color-surface-container-high)]/70 hover:bg-[var(--md-sys-color-surface-container-high)]"
                        )}
                      >
                        <Icon className={cn("w-4.5 h-4.5", item.colorClass)} />
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Music & Story Quick Attachments */}
              <div className="mt-4 w-full grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    stopPreviewAudio();
                    setShowMusicPicker(true);
                  }}
                  className={cn(
                    "min-h-[44px] px-3.5 rounded-2xl border text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer active:scale-[0.98]",
                    selectedMusic
                      ? "bg-[var(--md-sys-color-primary-container)]/60 border-[var(--md-sys-color-primary)]/40 text-[var(--md-sys-color-primary)]"
                      : "bg-[var(--md-sys-color-surface-container-high)]/75 border-[var(--lg-border)] text-[var(--md-sys-color-on-surface)] hover:border-[var(--md-sys-color-primary)]/40"
                  )}
                >
                  <Music className="w-4 h-4 shrink-0" />
                  <span className="truncate">
                    {selectedMusic ? "Şarkıyı Değiştir" : "Müzik Ekle"}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    stopPreviewAudio();
                    onClose();
                    openStoryCreate();
                  }}
                  className="min-h-[44px] px-3.5 rounded-2xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container-high)]/75 hover:border-[var(--md-sys-color-primary)]/40 text-xs font-semibold text-[var(--md-sys-color-on-surface)] flex items-center justify-center gap-2 transition-all cursor-pointer active:scale-[0.98]"
                >
                  <Camera className="w-4 h-4 shrink-0 text-[var(--md-sys-color-primary)]" />
                  <span className="truncate">Hikaye Ekle</span>
                </button>
              </div>
            </div>

            {/* Footer: Audience Selector + Delete */}
            <div className="px-5 py-3.5 border-t border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container-low)]/60 flex items-center justify-between gap-2">
              <div className="flex items-center p-1 rounded-full bg-[var(--md-sys-color-surface-container-high)]">
                <button
                  type="button"
                  onClick={() => setAudience("followers")}
                  className={cn(
                    "min-h-[34px] px-3 rounded-full text-[11.5px] font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap",
                    audience === "followers"
                      ? "bg-[var(--md-sys-color-surface)] text-[var(--md-sys-color-on-surface)] shadow-xs"
                      : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
                  )}
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>Takipçiler</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAudience("mutuals")}
                  className={cn(
                    "min-h-[34px] px-3 rounded-full text-[11.5px] font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap",
                    audience === "mutuals"
                      ? "bg-[var(--md-sys-color-surface)] text-[var(--md-sys-color-on-surface)] shadow-xs"
                      : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
                  )}
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>Karşılıklı</span>
                </button>
              </div>

              {existingNote && (
                <button
                  type="button"
                  disabled={deleting}
                  onClick={handleDelete}
                  className="min-h-[36px] px-3 rounded-full text-xs font-semibold text-rose-500 hover:bg-rose-500/10 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  {deleting ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="w-3.5 h-3.5" />
                  )}
                  <span>Sil</span>
                </button>
              )}
            </div>
          </motion.div>

          {/* Nested Music Picker Modal */}
          {showMusicPicker && (
            <MusicPickerSheet
              asModal
              hideVideoMuteToggle
              selectedMusic={selectedMusic}
              confirmLabel="Nota Ekle"
              subtitleLabel="Notuna 30 sn önizlemeli şarkı ekle"
              onSelectMusic={(track) => {
                setSelectedMusic(track);
                setShowMusicPicker(false);
              }}
              onRemoveMusic={() => {
                setSelectedMusic(null);
                setShowMusicPicker(false);
              }}
              onClose={() => setShowMusicPicker(false)}
            />
          )}
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
