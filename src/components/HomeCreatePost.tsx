import React, { useState, useRef } from "react";
import { useNavigate } from "react-router";
import { useAuthStore } from "../context/useAuth";
import { useAuthModalStore } from "../context/useAuthModal";
import { Avatar } from "./ui/Avatar";
import { MentionAutocomplete } from "./MentionAutocomplete";
import { VerifiedBadge } from "./VerifiedBadge";
import { fetchApi } from "../lib/api";
import { toast } from "./ui/Toast";
import {
  Image as ImageIcon,
  X,
  ListOrdered,
  ShieldAlert,
  Plus,
  Trash2,
  Globe,
  Users,
  Lock,
  ChevronDown,
  Code2,
  Hash,
  Send,
  Layers,
  MapPin,
  Music,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { cn } from "../lib/utils";
import { useMediaUploadPipeline } from "../hooks/useMediaUploadPipeline";
import { MediaUploadItem } from "./media/MediaUploadItem";
import { MusicPickerSheet, type SelectedMusicTrack } from "./stories/MusicPickerSheet";
import { SelectedPostMusicCard } from "./posts/SelectedPostMusicCard";
import { toPostMusicPayload } from "../context/useFeedMusicPlayer";
import {
  GencAiInlineAssistant,
  GencAiTriggerButton,
} from "./genai/GencAiInlineAssistant";

export type PostType = "NORMAL" | "POLL" | "SENSITIVE";
export type PostVisibility = "PUBLIC" | "FOLLOWERS" | "PRIVATE";

interface HomeCreatePostProps {
  onPostCreated?: (post: any) => void;
  className?: string;
}

const VISIBILITY_OPTIONS: {
  id: PostVisibility;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: "PUBLIC",
    label: "Herkese Açık",
    desc: "Platformdaki herkes görebilir",
    icon: Globe,
  },
  {
    id: "FOLLOWERS",
    label: "Takipçilerim",
    desc: "Sadece seni takip edenler görebilir",
    icon: Users,
  },
  {
    id: "PRIVATE",
    label: "Yalnızca Ben",
    desc: "Sadece sen görebilirsin",
    icon: Lock,
  },
];

export function HomeCreatePost({ onPostCreated, className }: HomeCreatePostProps) {
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuthStore();
  const { openModal } = useAuthModalStore();

  const [isExpanded, setIsExpanded] = useState(false);
  const [content, setContent] = useState("");
  const [loading, setLoading] = useState(false);

  const {
    items: mediaItems,
    addFiles: addMediaFiles,
    removeItem: removeMediaItem,
    cancelItem: cancelMediaItem,
    retryItem: retryMediaItem,
    clearAll: clearAllMedia,
    isUploading: isMediaUploading,
    completedMedia,
  } = useMediaUploadPipeline(4);

  const [postType, setPostType] = useState<PostType>("NORMAL");
  const [contentWarning, setContentWarning] = useState("");
  const [pollOptions, setPollOptions] = useState<string[]>(["", ""]);
  const [visibility, setVisibility] = useState<PostVisibility>("PUBLIC");
  const [showVisibilityMenu, setShowVisibilityMenu] = useState(false);
  const [selectedMusic, setSelectedMusic] = useState<SelectedMusicTrack | null>(null);
  const [showMusicPicker, setShowMusicPicker] = useState(false);
  const [showAiAssistant, setShowAiAssistant] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const firstName = (user?.displayName || user?.username || "").split(" ")[0];

  const handleOpenComposer = (initialPostType: PostType = "NORMAL") => {
    if (!isAuthenticated) {
      openModal();
      return;
    }
    setPostType(initialPostType);
    setIsExpanded(true);
    setTimeout(() => {
      textareaRef.current?.focus();
    }, 80);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;

    addMediaFiles(files);
    setIsExpanded(true);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleAddPollOption = () => {
    if (pollOptions.length < 6) {
      setPollOptions([...pollOptions, ""]);
    }
  };

  const handleRemovePollOption = (index: number) => {
    if (pollOptions.length > 2) {
      setPollOptions(pollOptions.filter((_, i) => i !== index));
    }
  };

  const handlePollOptionChange = (index: number, val: string) => {
    const next = [...pollOptions];
    next[index] = val;
    setPollOptions(next);
  };

  const resetForm = () => {
    setContent("");
    clearAllMedia();
    setPostType("NORMAL");
    setContentWarning("");
    setPollOptions(["", ""]);
    setVisibility("PUBLIC");
    setShowVisibilityMenu(false);
    setSelectedMusic(null);
    setShowMusicPicker(false);
    setIsExpanded(false);
  };

  const isFormValid = () => {
    if (loading || isMediaUploading) return false;
    if (content.length > 2000) return false;
    if (mediaItems.length > 0 && completedMedia.length !== mediaItems.length) return false;
    if (postType === "POLL") {
      const validOpts = pollOptions.map((o) => o.trim()).filter(Boolean);
      if (validOpts.length < 2) return false;
      return content.trim().length > 0;
    }
    if (postType === "SENSITIVE" && !contentWarning.trim()) return false;
    return content.trim().length > 0 || completedMedia.length > 0 || Boolean(selectedMusic);
  };

  const handleSubmit = async () => {
    if (!isAuthenticated) return openModal();
    if (isMediaUploading) {
      toast.error("Lütfen medyanın yüklenmesini ve işlenmesini bekleyin.");
      return;
    }
    if (mediaItems.length > 0 && completedMedia.length !== mediaItems.length) {
      toast.error("Bazı medya dosyaları henüz yüklenemedi veya hata verdi.");
      return;
    }
    if (!isFormValid()) return;

    setLoading(true);

    try {
      const filteredOptions =
        postType === "POLL" ? pollOptions.map((o) => o.trim()).filter(Boolean) : undefined;

      const res = await fetchApi("/posts", {
        method: "POST",
        data: {
          content,
          visibility,
          media: completedMedia,
          postType,
          contentWarning: postType === "SENSITIVE" ? contentWarning : undefined,
          pollOptions: filteredOptions,
          ...(selectedMusic ? toPostMusicPayload(selectedMusic) : {}),
        },
      });

      const json = await res.json();

      if (json.success && json.data) {
        toast.success("Gönderiniz paylaşıldı.");
        resetForm();
        if (onPostCreated) {
          onPostCreated(json.data);
        }
      } else {
        toast.error(json.error?.message || "Gönderi paylaşılamadı.");
      }
    } catch (err: any) {
      console.error("Home post creation error:", err);
      toast.error(err.message || "Gönderi oluşturulurken bir hata oluştu.");
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && isFormValid()) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const activeVisibility =
    VISIBILITY_OPTIONS.find((v) => v.id === visibility) || VISIBILITY_OPTIONS[0];
  const ActiveIcon = activeVisibility.icon;
  const charactersRemaining = 2000 - content.length;

  return (
    <div
      id="home-create-post"
      ref={containerRef}
      className={cn(
        "w-full m3-card transition-all overflow-hidden",
        isExpanded && "ring-2 ring-[var(--md-sys-color-primary)]/40 shadow-[var(--md-elevation-2)]",
        className
      )}
    >
      <input
        type="file"
        ref={fileInputRef}
        hidden
        multiple
        accept="image/*,video/*"
        onChange={handleFileSelect}
      />

      {!isExpanded ? (
        <div className="p-3 sm:p-4.5">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <Avatar
              url={user?.avatarUrl}
              name={user?.displayName || user?.username || "Kullanıcı"}
              size="sm"
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-full shrink-0"
            />

            <button
              type="button"
              onClick={() => handleOpenComposer("NORMAL")}
              aria-label="Gönderi yazmaya başla"
              className="flex-1 text-left px-3.5 sm:px-4 min-h-[40px] sm:min-h-[46px] rounded-full bg-[var(--md-sys-color-surface-container-low)] dark:bg-[var(--md-sys-color-surface-container-high)] hover:bg-[var(--md-sys-color-surface-container)] dark:hover:bg-[var(--md-sys-color-surface-container-highest)] text-[var(--md-sys-color-on-surface-variant)] text-xs sm:text-sm font-normal transition-colors cursor-pointer select-none truncate"
            >
              {firstName
                ? `Bugün ne üretiyorsun, ${firstName}?`
                : "Fikrini, projeni veya soruyu paylaş..."}
            </button>
          </div>

          <div className="flex items-center justify-between gap-1.5 sm:gap-2 pt-2.5 sm:pt-3 mt-2.5 sm:mt-3 border-t border-[var(--md-sys-color-outline-variant)]/35">
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
              <button
                type="button"
                onClick={() => {
                  if (!isAuthenticated) openModal();
                  else fileInputRef.current?.click();
                }}
                className="inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-full text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-on-surface)]/8 transition-colors cursor-pointer shrink-0"
              >
                <ImageIcon className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>Medya</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (!isAuthenticated) openModal();
                  else {
                    handleOpenComposer("NORMAL");
                    if (!content.includes("#proje")) {
                      setContent((prev) =>
                        prev ? `${prev} #proje ` : "Yeni proje güncellemesi: "
                      );
                    }
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-full text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-on-surface)]/8 transition-colors cursor-pointer shrink-0"
              >
                <Code2 className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
                <span>Proje</span>
              </button>

              <button
                type="button"
                onClick={() => handleOpenComposer("POLL")}
                className="inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-full text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-on-surface)]/8 transition-colors cursor-pointer shrink-0"
              >
                <ListOrdered className="w-4 h-4 text-[var(--md-sys-color-tertiary)]" />
                <span>Anket</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (!isAuthenticated) {
                    openModal();
                    return;
                  }
                  handleOpenComposer("NORMAL");
                  setShowMusicPicker(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-full text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-on-surface)]/8 transition-colors cursor-pointer shrink-0"
              >
                <Music className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                <span>Müzik</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (!isAuthenticated) openModal();
                  else {
                    handleOpenComposer("NORMAL");
                    setContent((prev) => (prev.endsWith("#") ? prev : `${prev}${prev ? " " : ""}#`));
                  }
                }}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-full text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-on-surface)]/8 transition-colors cursor-pointer shrink-0"
              >
                <Hash className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                <span>Etiket</span>
              </button>

              <GencAiTriggerButton
                onClick={() => {
                  handleOpenComposer("NORMAL");
                  setShowAiAssistant(true);
                }}
                label="Genç AI"
                variant="compact"
                className="rounded-full shrink-0"
              />
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  if (!isAuthenticated) openModal();
                  else navigate("/create");
                }}
                className="inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-full bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--lg-border)] text-xs font-semibold text-[var(--md-sys-color-on-surface)] transition-colors cursor-pointer"
              >
                <Layers className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
                <span className="hidden sm:inline">Stüdyo</span>
              </button>

              <button
                type="button"
                onClick={() => handleOpenComposer("NORMAL")}
                className="inline-flex items-center justify-center px-4 min-h-[36px] rounded-full liquid-glass-orb hover:brightness-105 text-xs font-semibold transition-all active:scale-[0.98] cursor-pointer shrink-0"
              >
                Paylaş
              </button>
            </div>
          </div>
        </div>
      ) : (
        <motion.div
          initial={{ opacity: 0.7 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.16 }}
          className="p-4 sm:p-5"
        >
          {/* Top Bar */}
          <div className="flex items-center justify-between gap-2 mb-3 pb-3 border-b border-[var(--md-sys-color-outline-variant)]/35">
            <div className="flex items-center gap-2.5 min-w-0">
              <Avatar
                url={user?.avatarUrl}
                name={user?.displayName || user?.username || "?"}
                size="sm"
                className="w-8 h-8 rounded-full"
              />
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="font-semibold text-[var(--md-sys-color-on-surface)] text-xs sm:text-sm truncate">
                  {user?.displayName || user?.username}
                </span>
                {user?.isVerified && (
                  <VerifiedBadge iconClassName="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" withModal={false} />
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowVisibilityMenu(!showVisibilityMenu)}
                  aria-label={`Görünürlük: ${activeVisibility.label}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold text-[var(--md-sys-color-primary)] liquid-glass-pill hover:bg-white/75 dark:hover:bg-white/[0.14] transition-all cursor-pointer select-none"
                >
                  <ActiveIcon className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden sm:inline">{activeVisibility.label}</span>
                  <ChevronDown
                    className={cn(
                      "w-3 h-3 transition-transform duration-150",
                      showVisibilityMenu && "rotate-180"
                    )}
                  />
                </button>

                <AnimatePresence>
                  {showVisibilityMenu && (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.96, y: 4 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.96, y: 4 }}
                      transition={{ duration: 0.14 }}
                      className="absolute right-0 top-full mt-1.5 w-56 liquid-glass-strong rounded-[22px] p-1.5 z-30 overflow-hidden space-y-0.5"
                    >
                      {VISIBILITY_OPTIONS.map((opt) => {
                        const Icon = opt.icon;
                        const isSelected = opt.id === visibility;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              setVisibility(opt.id);
                              setShowVisibilityMenu(false);
                            }}
                            className={cn(
                              "w-full flex items-start gap-2.5 px-3 py-2.5 rounded-2xl text-left transition-colors cursor-pointer",
                              isSelected
                                ? "liquid-glass-pill text-[var(--md-sys-color-primary)] font-semibold"
                                : "text-[var(--md-sys-color-on-surface)] hover:bg-white/45 dark:hover:bg-white/[0.08]"
                            )}
                          >
                            <Icon className="w-4 h-4 shrink-0 mt-0.5" />
                            <div className="min-w-0">
                              <p className="text-xs font-semibold leading-tight">{opt.label}</p>
                              <p className="text-[11px] opacity-75 line-clamp-1">{opt.desc}</p>
                            </div>
                          </button>
                        );
                      })}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <button
                type="button"
                onClick={resetForm}
                aria-label="Vazgeç"
                className="w-8 h-8 flex items-center justify-center rounded-full text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-on-surface)]/8 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {postType === "SENSITIVE" && (
            <div className="mb-3 p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/25 border border-amber-300/60 dark:border-amber-700/40">
              <div className="flex items-center gap-2 mb-1.5 text-xs font-semibold text-amber-900 dark:text-amber-300">
                <ShieldAlert className="w-4 h-4" />
                <span>Hassas İçerik Uyarısı</span>
              </div>
              <input
                type="text"
                placeholder="İçerik uyarısı başlığı (ör. Spoiler, teknik uyarı)..."
                value={contentWarning}
                onChange={(e) => setContentWarning(e.target.value)}
                className="w-full bg-[var(--md-sys-color-surface-container-lowest)] dark:bg-[var(--md-sys-color-surface-container-high)] border border-amber-300/80 dark:border-amber-800/60 rounded-xl px-3.5 py-2 text-xs text-[var(--md-sys-color-on-surface)] focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
          )}

          {/* Main Textarea */}
          <div className="relative mb-3">
            <textarea
              ref={textareaRef}
              rows={3}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Yeni bir proje güncellemesi, düşünce veya soru paylaş..."
              className="w-full bg-transparent border-0 p-0 text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-outline)] text-sm sm:text-[15px] focus:ring-0 focus:outline-none resize-none leading-relaxed min-h-[84px]"
            />
            <MentionAutocomplete
              text={content}
              inputRef={textareaRef}
              onSelect={(inserted) => setContent(inserted)}
            />
          </div>

          {/* Poll Options */}
          {postType === "POLL" && (
            <div className="mb-3 p-4 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] dark:bg-[var(--md-sys-color-surface-container-high)] space-y-2.5">
              <p className="text-xs font-semibold text-[var(--md-sys-color-on-surface)] mb-1">
                Anket Seçenekleri
              </p>
              {pollOptions.map((opt, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="text"
                    placeholder={`Seçenek ${idx + 1}`}
                    value={opt}
                    onChange={(e) => handlePollOptionChange(idx, e.target.value)}
                    maxLength={50}
                    className="flex-1 bg-[var(--md-sys-color-surface-container-lowest)] dark:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] rounded-xl px-3.5 py-2 text-xs text-[var(--md-sys-color-on-surface)] focus:outline-none focus:ring-2 focus:ring-[var(--md-sys-color-primary)]"
                  />
                  {pollOptions.length > 2 && (
                    <button
                      type="button"
                      onClick={() => handleRemovePollOption(idx)}
                      aria-label="Seçeneği kaldır"
                      className="w-8 h-8 rounded-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-error)] hover:bg-[var(--md-sys-color-error-container)] transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
              {pollOptions.length < 6 && (
                <button
                  type="button"
                  onClick={handleAddPollOption}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold text-[var(--md-sys-color-on-secondary-container)] bg-[var(--md-sys-color-secondary-container)] hover:brightness-95 transition-all cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Seçenek Ekle</span>
                </button>
              )}
            </div>
          )}

          {/* Selected Media Previews */}
          {mediaItems.length > 0 && (
            <div className="space-y-2.5 mb-3.5">
              {mediaItems.map((item) => (
                <MediaUploadItem
                  key={item.id}
                  item={item}
                  onRemove={removeMediaItem}
                  onRetry={retryMediaItem}
                  onCancel={cancelMediaItem}
                />
              ))}
            </div>
          )}

          {/* Selected Music Summary */}
          {selectedMusic && (
            <SelectedPostMusicCard
              track={selectedMusic}
              onEdit={() => setShowMusicPicker(true)}
              onRemove={() => setSelectedMusic(null)}
              className="mb-3.5"
            />
          )}

          {/* Bottom Bar */}
          <div className="flex items-center justify-between gap-2 pt-3 border-t border-[var(--md-sys-color-outline-variant)]/35">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={mediaItems.length >= 4 || isMediaUploading}
                title="Görsel veya Video Ekle"
                aria-label="Medya ekle"
                className="w-9 h-9 rounded-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-[var(--md-sys-color-on-surface)]/8 disabled:opacity-40 transition-colors cursor-pointer"
              >
                <ImageIcon className="w-4 h-4 stroke-[1.8]" />
              </button>

              <button
                type="button"
                onClick={() => setPostType(postType === "POLL" ? "NORMAL" : "POLL")}
                title="Anket"
                aria-label="Anket ekle"
                className={cn(
                  "w-9 h-9 rounded-full flex items-center justify-center transition-colors cursor-pointer",
                  postType === "POLL"
                    ? "bg-[var(--md-sys-color-tertiary-container)] text-[var(--md-sys-color-on-tertiary-container)]"
                    : "text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-on-surface)]/8"
                )}
              >
                <ListOrdered className="w-4 h-4 stroke-[1.8]" />
              </button>

              <button
                type="button"
                onClick={() => setPostType(postType === "SENSITIVE" ? "NORMAL" : "SENSITIVE")}
                title="Hassas İçerik"
                aria-label="Hassas içerik uyarısı ekle"
                className={cn(
                  "w-9 h-9 rounded-full flex items-center justify-center transition-colors cursor-pointer",
                  postType === "SENSITIVE"
                    ? "bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300"
                    : "text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-on-surface)]/8"
                )}
              >
                <ShieldAlert className="w-4 h-4 stroke-[1.8]" />
              </button>

              <button
                type="button"
                onClick={() => setShowMusicPicker(true)}
                title="Müzik Ekle"
                aria-label="Müzik Ekle"
                className={cn(
                  "inline-flex items-center gap-1.5 px-2.5 h-9 rounded-full text-xs font-semibold transition-colors cursor-pointer",
                  selectedMusic
                    ? "bg-sky-500/15 text-sky-700 dark:text-sky-300"
                    : "text-[var(--md-sys-color-on-surface-variant)] hover:text-sky-600 dark:hover:text-sky-400 hover:bg-[var(--md-sys-color-on-surface)]/8"
                )}
              >
                <Music className="w-4 h-4 stroke-[1.8]" />
                <span className="hidden sm:inline">
                  {selectedMusic ? "Müzik Değiştir" : "Müzik Ekle"}
                </span>
              </button>

              <GencAiTriggerButton
                onClick={() => setShowAiAssistant(true)}
                label="Genç AI ile Yaz"
                variant="compact"
                className="rounded-full shrink-0"
              />
            </div>

            <div className="flex items-center gap-3">
              <span className="hidden sm:inline text-[11px] text-[var(--md-sys-color-outline)] select-none">
                Ctrl + Enter
              </span>

              {content.length > 0 && (
                <span
                  className={cn(
                    "text-xs font-mono tabular-nums select-none",
                    charactersRemaining < 0
                      ? "text-[var(--md-sys-color-error)] font-bold"
                      : charactersRemaining < 100
                      ? "text-amber-600 dark:text-amber-400 font-semibold"
                      : "text-[var(--md-sys-color-outline)]"
                  )}
                  title={`${charactersRemaining} karakter kaldı`}
                >
                  {charactersRemaining}
                </span>
              )}

              <button
                type="button"
                disabled={!isFormValid()}
                onClick={handleSubmit}
                className={cn(
                  "px-5 min-h-[38px] rounded-full font-semibold text-xs transition-all active:scale-[0.98] flex items-center gap-1.5 cursor-pointer",
                  isFormValid()
                    ? "liquid-glass-orb hover:brightness-105"
                    : "bg-white/40 dark:bg-white/[0.06] border border-[var(--lg-border)] text-[var(--md-sys-color-outline)] cursor-not-allowed"
                )}
              >
                <Send className="w-3.5 h-3.5" />
                <span>{isMediaUploading ? "İşleniyor..." : loading ? "Paylaşılıyor..." : "Paylaş"}</span>
              </button>
            </div>
          </div>
        </motion.div>
      )}

      <AnimatePresence>
        {showMusicPicker && (
          <MusicPickerSheet
            asModal
            hideVideoMuteToggle
            confirmLabel="Gönderiye Ekle"
            subtitleLabel="Gönderin için iTunes kataloğundan parça ve kesit seç"
            selectedMusic={selectedMusic}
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
      </AnimatePresence>

      <GencAiInlineAssistant
        open={showAiAssistant}
        onClose={() => setShowAiAssistant(false)}
        context="post"
        currentText={content}
        maxLength={2000}
        onApplyText={(next) => setContent(next.slice(0, 2000))}
        onAppendText={(next) =>
          setContent((prev) => (prev.trim() ? `${prev.trim()}\n\n${next}` : next).slice(0, 2000))
        }
      />
    </div>
  );
}
