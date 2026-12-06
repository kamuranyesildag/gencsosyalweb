import React, { useState, useEffect, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router";
import { motion, AnimatePresence } from "motion/react";
import {
  X,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Volume2,
  VolumeX,
  Trash2,
  Eye,
  Plus,
  Heart,
  Send,
  Share2,
  Pause,
  Play,
  MoreHorizontal,
  ExternalLink,
  AlertCircle,
  RefreshCw,
  WifiOff,
  Clock,
  Music,
} from "lucide-react";
import { Avatar } from "./ui/Avatar";
import { fetchApi } from "../lib/api";
import { useAuthStore } from "../context/useAuth";
import { useAuthModalStore } from "../context/useAuthModal";
import { useStoryCreateModalStore } from "../context/useStoryCreateModal";
import { useStoryViewerStore } from "../context/useStoryViewerStore";
import { useFeedMusicPlayer } from "../context/useFeedMusicPlayer";
import { toast } from "./ui/Toast";
import { confirmDialog, useConfirmStore } from "./ui/ConfirmDialog";
import { formatTimeAgo, cn } from "../lib/utils";
import { StoryOwnerDrawer, type StoryViewerUser } from "./stories/StoryOwnerDrawer";

export interface Story {
  id: number;
  mediaUrl: string;
  mediaType: string;
  caption?: string;
  isCloseFriends?: boolean;
  musicTitle?: string;
  musicMeta?: {
    title: string;
    artist?: string;
    artworkUrl?: string | null;
    previewUrl?: string | null;
    startSeconds?: number;
  };
  sharedPost?: {
    postId: number;
    username: string;
    displayName: string;
    avatarUrl?: string | null;
    isVerified?: boolean;
    contentSnippet: string;
  };
  createdAt: string;
  expiresAt: string;
  isViewed?: boolean;
  isLiked?: boolean;
  viewCount?: number;
  likeCount?: number;
  user: {
    id: number;
    username: string;
    displayName: string;
    avatarUrl: string;
  };
}

export interface UserStories {
  userId: number;
  user: Story["user"];
  stories: Story[];
}

interface StoryViewerProps {
  usersWithStories: UserStories[];
  initialUserIndex: number;
  initialStoryIndex?: number;
  onClose: () => void;
  onStoryDeleted?: () => void;
  onStoryViewed?: (storyId: number, ownerUserId: number) => void;
}

const IMAGE_STORY_DURATION_MS = 6000;
const QUICK_REACTIONS = ["👏", "🔥", "❤️", "🙌", "🚀"];

export function StoryViewer({
  usersWithStories,
  initialUserIndex,
  initialStoryIndex = 0,
  onClose,
  onStoryDeleted,
  onStoryViewed,
}: StoryViewerProps) {
  const navigate = useNavigate();
  const { user: currentUser, isAuthenticated } = useAuthStore();
  const { openModal } = useAuthModalStore();
  const { openStoryCreate } = useStoryCreateModalStore();
  const isConfirmOpen = useConfirmStore((s) => s.isOpen);

  const [currentUserIndex, setCurrentUserIndex] = useState(initialUserIndex);
  const [currentStoryIndex, setCurrentStoryIndex] = useState(initialStoryIndex);
  const [progress, setProgress] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [manualPause, setManualPause] = useState(false);
  const [mediaLoading, setMediaLoading] = useState(true);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [mediaRetryKey, setMediaRetryKey] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true
  );

  // Owner statistics & management state
  const [viewers, setViewers] = useState<StoryViewerUser[]>([]);
  const [viewersLoading, setViewersLoading] = useState(false);
  const [viewersError, setViewersError] = useState<string | null>(null);
  const [ownerLikeCount, setOwnerLikeCount] = useState(0);
  const [showViewersDrawer, setShowViewersDrawer] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);

  // Viewer interaction state (Reply & Like)
  const [replyText, setReplyText] = useState("");
  const [isReplyFocused, setIsReplyFocused] = useState(false);
  const [isSendingReply, setIsSendingReply] = useState(false);
  const [likedStoryIds, setLikedStoryIds] = useState<Set<number>>(() => {
    const initialSet = new Set<number>();
    for (const group of usersWithStories) {
      for (const s of group.stories) {
        if (s.isLiked) initialSet.add(s.id);
      }
    }
    return initialSet;
  });
  const [isTogglingLike, setIsTogglingLike] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const musicAudioRef = useRef<HTMLAudioElement | null>(null);
  const pointerDownTimeRef = useRef<number>(0);
  const isHoldingRef = useRef<boolean>(false);
  const videoDurationMsRef = useRef<number>(IMAGE_STORY_DURATION_MS);

  const currentUserStories = usersWithStories[currentUserIndex];
  const currentStory = currentUserStories?.stories[currentStoryIndex];
  const isOwner = Boolean(
    currentUser && currentUserStories && currentUser.id === currentUserStories.userId
  );
  const isCurrentStoryExpired = Boolean(
    currentStory && new Date(currentStory.expiresAt).getTime() <= Date.now()
  );
  const isCurrentStoryLiked = Boolean(currentStory && likedStoryIds.has(currentStory.id));

  // Notify global store that story viewer is active & pause any playing feed post music
  useEffect(() => {
    useFeedMusicPlayer.getState().stop();
    useStoryViewerStore.getState().setIsOpen(true);
    return () => {
      useStoryViewerStore.getState().setIsOpen(false);
    };
  }, []);

  // Body scroll locking
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow || "";
    };
  }, []);

  // Network online/offline listeners
  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  // Keep indices valid if stories list shrinks after deletion
  useEffect(() => {
    if (usersWithStories.length === 0) {
      onClose();
      return;
    }
    if (currentUserIndex >= usersWithStories.length) {
      setCurrentUserIndex(Math.max(0, usersWithStories.length - 1));
      setCurrentStoryIndex(0);
      return;
    }
    const group = usersWithStories[currentUserIndex];
    if (group && currentStoryIndex >= group.stories.length) {
      setCurrentStoryIndex(Math.max(0, group.stories.length - 1));
    }
  }, [usersWithStories, currentUserIndex, currentStoryIndex, onClose]);

  const stopAndCleanVideo = useCallback(() => {
    const vid = videoRef.current;
    if (vid) {
      try {
        vid.pause();
        vid.currentTime = 0;
      } catch {}
    }
    const audio = musicAudioRef.current;
    if (audio) {
      try {
        audio.pause();
        audio.removeAttribute("src");
        audio.load();
      } catch {}
    }
  }, []);

  const handleNext = useCallback(() => {
    if (!currentUserStories) return;
    stopAndCleanVideo();
    setShowMoreMenu(false);
    if (currentStoryIndex < currentUserStories.stories.length - 1) {
      setCurrentStoryIndex((c) => c + 1);
    } else if (currentUserIndex < usersWithStories.length - 1) {
      setCurrentUserIndex((c) => c + 1);
      setCurrentStoryIndex(0);
    } else {
      onClose();
    }
  }, [
    currentUserStories,
    currentStoryIndex,
    currentUserIndex,
    usersWithStories.length,
    onClose,
    stopAndCleanVideo,
  ]);

  const handlePrev = useCallback(() => {
    stopAndCleanVideo();
    setShowMoreMenu(false);
    if (currentStoryIndex > 0) {
      setCurrentStoryIndex((c) => c - 1);
    } else if (currentUserIndex > 0) {
      const prevIdx = currentUserIndex - 1;
      const prevGroup = usersWithStories[prevIdx];
      setCurrentUserIndex(prevIdx);
      setCurrentStoryIndex(prevGroup ? Math.max(0, prevGroup.stories.length - 1) : 0);
    } else {
      setProgress(0);
    }
  }, [currentStoryIndex, currentUserIndex, usersWithStories, stopAndCleanVideo]);

  // Keyboard navigation (disabled when typing in reply input or confirm dialog is open)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (useConfirmStore.getState().isOpen) return;
      if (isReplyFocused) {
        if (e.key === "Escape") {
          (document.activeElement as HTMLElement)?.blur?.();
          setIsReplyFocused(false);
        }
        return;
      }
      if (e.key === "Escape") {
        if (showViewersDrawer) {
          setShowViewersDrawer(false);
        } else if (showMoreMenu) {
          setShowMoreMenu(false);
        } else {
          onClose();
        }
      } else if (e.key === "ArrowRight" && !showViewersDrawer) {
        handleNext();
      } else if (e.key === "ArrowLeft" && !showViewersDrawer) {
        handlePrev();
      } else if (e.key === " " && !showViewersDrawer) {
        e.preventDefault();
        setManualPause((p) => !p);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isReplyFocused, showViewersDrawer, showMoreMenu, onClose, handleNext, handlePrev]);

  const fetchOwnerStoryViews = useCallback(async (storyId: number) => {
    setViewersLoading(true);
    setViewersError(null);
    try {
      const res = await fetchApi(`/stories/${storyId}/views`);
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Görüntülenme bilgileri alınamadı.");
      }
      setViewers(Array.isArray(json.data) ? json.data : []);
      if (typeof json.meta?.likeCount === "number") {
        setOwnerLikeCount(json.meta.likeCount);
      }
    } catch (err: any) {
      setViewersError(err?.message || "Görüntüleyenler yüklenirken bir hata oluştu.");
    } finally {
      setViewersLoading(false);
    }
  }, []);

  // Reset & load when currentStory changes
  useEffect(() => {
    if (!currentStory || !currentUserStories) return;

    setMediaLoading(true);
    setMediaError(null);
    setProgress(0);
    setManualPause(false);
    setIsPaused(false);
    setShowMoreMenu(false);
    videoDurationMsRef.current = IMAGE_STORY_DURATION_MS;

    if (currentStory.isLiked) {
      setLikedStoryIds((prev) => {
        if (prev.has(currentStory.id)) return prev;
        const next = new Set(prev);
        next.add(currentStory.id);
        return next;
      });
    }

    // Record view on server if authenticated and not expired
    if (isAuthenticated && !isCurrentStoryExpired) {
      if (!isOwner) {
        fetchApi(`/stories/${currentStory.id}/view`, { method: "POST" }).catch(() => {});
      }
      onStoryViewed?.(currentStory.id, currentUserStories.userId);
    }

    // If owner, load real viewers & stats
    if (isOwner) {
      setOwnerLikeCount(currentStory.likeCount || 0);
      fetchOwnerStoryViews(currentStory.id);
    } else {
      setViewers([]);
      setViewersError(null);
      setShowViewersDrawer(false);
    }
  }, [
    currentStory?.id,
    currentUserStories?.userId,
    isOwner,
    isAuthenticated,
    isCurrentStoryExpired,
    fetchOwnerStoryViews,
  ]);

  const effectivePaused =
    isPaused ||
    manualPause ||
    mediaLoading ||
    Boolean(mediaError) ||
    isCurrentStoryExpired ||
    showViewersDrawer ||
    showMoreMenu ||
    isReplyFocused ||
    isSendingReply ||
    isDeleting ||
    isConfirmOpen;

  // Sync HTML5 video playback with effectivePaused and mute state
  useEffect(() => {
    const vid = videoRef.current;
    if (!vid || currentStory?.mediaType !== "video") return;
    vid.muted = isMuted;
    if (effectivePaused) {
      vid.pause();
    } else {
      vid.play().catch(() => {
        // Fallback if unmuted autoplay was blocked by browser policy
        if (!vid.muted) {
          vid.muted = true;
          setIsMuted(true);
          vid.play().catch(() => {});
        }
      });
    }
  }, [effectivePaused, isMuted, currentStory?.id, currentStory?.mediaType]);

  // Sync story background music preview audio with current story, pause, and mute state
  useEffect(() => {
    const previewUrl = currentStory?.musicMeta?.previewUrl;
    if (!previewUrl) {
      const existing = musicAudioRef.current;
      if (existing) {
        try {
          existing.pause();
          existing.removeAttribute("src");
        } catch {}
      }
      return;
    }

    let audio = musicAudioRef.current;
    if (!audio) {
      audio = new Audio();
      audio.preload = "auto";
      audio.loop = true;
      musicAudioRef.current = audio;
    }

    const startSec = Math.max(0, Math.min(29, currentStory?.musicMeta?.startSeconds ?? 0));
    if (audio.src !== previewUrl) {
      audio.src = previewUrl;
      const seekToStart = () => {
        try {
          audio!.currentTime = startSec;
        } catch {}
      };
      if (audio.readyState >= 1) {
        seekToStart();
      } else {
        audio.addEventListener("loadedmetadata", seekToStart, { once: true });
      }
    }

    audio.volume = 0.72;
    audio.muted = isMuted;

    if (effectivePaused) {
      audio.pause();
    } else {
      audio.play().catch(() => {
        if (!audio!.muted) {
          audio!.muted = true;
          setIsMuted(true);
          audio!.play().catch(() => {});
        }
      });
    }
  }, [
    effectivePaused,
    isMuted,
    currentStory?.id,
    currentStory?.musicMeta?.previewUrl,
    currentStory?.musicMeta?.startSeconds,
  ]);

  // High-precision story timer
  useEffect(() => {
    if (!currentStory || effectivePaused) return;

    const tickMs = 40;
    const timer = window.setInterval(() => {
      if (currentStory.mediaType === "video" && videoRef.current) {
        const vid = videoRef.current;
        if (vid.duration && Number.isFinite(vid.duration) && vid.duration > 0) {
          const pct = Math.min(100, (vid.currentTime / vid.duration) * 100);
          setProgress(pct);
          if (pct >= 99.5 || vid.ended) {
            handleNext();
          }
          return;
        }
      }

      const duration = videoDurationMsRef.current || IMAGE_STORY_DURATION_MS;
      const step = (tickMs / duration) * 100;
      setProgress((prev) => {
        const next = prev + step;
        if (next >= 100) {
          window.setTimeout(() => handleNext(), 0);
          return 100;
        }
        return next;
      });
    }, tickMs);

    return () => window.clearInterval(timer);
  }, [currentStory?.id, currentStory?.mediaType, effectivePaused, handleNext]);

  // Cleanup video on unmount
  useEffect(() => {
    return () => {
      stopAndCleanVideo();
    };
  }, [stopAndCleanVideo]);

  const handlePointerDownStage = () => {
    if (isReplyFocused || showViewersDrawer || showMoreMenu) return;
    pointerDownTimeRef.current = Date.now();
    isHoldingRef.current = true;
    setIsPaused(true);
  };

  const handlePointerUpStage = () => {
    if (!isHoldingRef.current) return;
    isHoldingRef.current = false;
    setIsPaused(false);
  };

  const handleZoneTap = (direction: "prev" | "next", e: React.MouseEvent) => {
    e.stopPropagation();
    if (isReplyFocused) {
      (document.activeElement as HTMLElement)?.blur?.();
      setIsReplyFocused(false);
      return;
    }
    const heldMs = Date.now() - pointerDownTimeRef.current;
    // If user held down >= 220ms to pause & inspect, releasing should not skip stories
    if (heldMs >= 220) return;
    if (direction === "prev") handlePrev();
    else handleNext();
  };

  const handleNavigateToProfile = (username: string) => {
    stopAndCleanVideo();
    onClose();
    navigate(`/profile/${username}`);
  };

  const handleShareStory = async () => {
    if (!currentUserStories) return;
    const shareUrl = `${window.location.origin}/profile/${currentUserStories.user.username}`;
    const shareTitle = `${currentUserStories.user.displayName || currentUserStories.user.username} • Genç Sosyal Hikâyesi`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: shareTitle,
          text: `${currentUserStories.user.displayName || currentUserStories.user.username} kullanıcısının Genç Sosyal hikâyesine göz at!`,
          url: shareUrl,
        });
      } else {
        await navigator.clipboard.writeText(shareUrl);
        toast.success("Hikâye profil bağlantısı panoya kopyalandı.");
      }
    } catch {
      try {
        await navigator.clipboard.writeText(shareUrl);
        toast.success("Bağlantı panoya kopyalandı.");
      } catch {}
    }
  };

  const handleToggleLike = async () => {
    if (!currentStory) return;
    if (!isAuthenticated) {
      openModal();
      return;
    }
    if (isTogglingLike) return;
    setIsTogglingLike(true);

    const wasLiked = likedStoryIds.has(currentStory.id);
    setLikedStoryIds((prev) => {
      const next = new Set(prev);
      if (wasLiked) next.delete(currentStory.id);
      else next.add(currentStory.id);
      return next;
    });

    try {
      const res = await fetchApi(`/stories/${currentStory.id}/like`, { method: "POST" });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Beğeni kaydedilemedi.");
      }
      setLikedStoryIds((prev) => {
        const next = new Set(prev);
        if (json.data?.liked) next.add(currentStory.id);
        else next.delete(currentStory.id);
        return next;
      });
    } catch (err: any) {
      // Revert optimistic state on error
      setLikedStoryIds((prev) => {
        const next = new Set(prev);
        if (wasLiked) next.add(currentStory.id);
        else next.delete(currentStory.id);
        return next;
      });
      toast.error(err?.message || "Beğeni işlemi başarısız oldu.");
    } finally {
      setIsTogglingLike(false);
    }
  };

  const handleSendReply = async (customText?: string) => {
    if (!currentStory || !currentUserStories) return;
    if (!isAuthenticated) {
      openModal();
      return;
    }
    const textToSend = (customText ?? replyText).trim();
    if (!textToSend || isSendingReply) return;

    setIsSendingReply(true);
    try {
      const res = await fetchApi(`/stories/${currentStory.id}/reply`, {
        method: "POST",
        data: { content: textToSend },
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Yanıt gönderilemedi.");
      }
      if (!customText) {
        setReplyText("");
        setIsReplyFocused(false);
      }
      toast.success(
        customText
          ? `${customText} tepkisi @${currentUserStories.user.username} kullanıcısına iletildi.`
          : "Yanıtın mesaj olarak gönderildi."
      );
    } catch (err: any) {
      // Preserve replyText so the user does not lose their typed message
      toast.error(err?.message || "Yanıt gönderilirken bir hata oluştu.");
    } finally {
      setIsSendingReply(false);
    }
  };

  const handleDelete = async () => {
    if (!currentStory || !currentUserStories) return;
    setIsPaused(true);
    const confirmed = await confirmDialog({
      title: "Hikâyeyi Kalıcı Olarak Sil",
      message:
        "Bu hikâyeyi ve görüntülenme istatistiklerini kalıcı olarak silmek istediğinize emin misiniz? Bu işlem geri alınamaz.",
      confirmLabel: "Hikâyeyi Sil",
      cancelLabel: "Vazgeç",
      variant: "danger",
    });
    if (!confirmed) {
      setIsPaused(false);
      return;
    }

    setIsDeleting(true);
    try {
      const res = await fetchApi(`/stories/${currentStory.id}`, { method: "DELETE" });
      const json = await res.json();
      if (json.success) {
        toast.success("Hikâyen silindi.");
        setShowViewersDrawer(false);
        if (currentUserStories.stories.length > 1) {
          if (currentStoryIndex >= currentUserStories.stories.length - 1) {
            setCurrentStoryIndex((c) => Math.max(0, c - 1));
          }
          onStoryDeleted?.();
        } else {
          onStoryDeleted?.();
          onClose();
        }
      } else {
        toast.error(json?.error?.message || "Hikâye silinemedi.");
      }
    } catch {
      toast.error("Hikâye silinirken bir sunucu hatası oluştu.");
    } finally {
      setIsDeleting(false);
      setIsPaused(false);
    }
  };

  if (!currentStory || !currentUserStories) {
    return typeof document !== "undefined"
      ? createPortal(
          <div
            className="fixed inset-0 z-[9999] bg-black/95 flex items-center justify-center p-6 text-white"
            role="dialog"
            aria-modal="true"
          >
            <div className="max-w-sm w-full rounded-3xl bg-slate-900 border border-white/15 p-6 text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-white/10 flex items-center justify-center mx-auto">
                <AlertCircle className="w-6 h-6 text-amber-400" />
              </div>
              <h3 className="text-base font-bold">Hikâye Bulunamadı</h3>
              <p className="text-xs text-white/70 leading-relaxed">
                Bu hikâye silinmiş veya 24 saatlik görüntülenme süresi sona ermiş olabilir.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="w-full min-h-[44px] rounded-xl bg-white text-slate-950 text-xs font-bold cursor-pointer"
              >
                Kapat
              </button>
            </div>
          </div>,
          document.body
        )
      : null;
  }

  const remainingHoursLabel = (() => {
    const diff = new Date(currentStory.expiresAt).getTime() - Date.now();
    if (diff <= 0) return "Süresi doldu";
    const hrs = Math.floor(diff / 3600000);
    const mins = Math.floor((diff % 3600000) / 60000);
    return hrs > 0 ? `${hrs} sa kaldı` : `${Math.max(1, mins)} dk kaldı`;
  })();

  return typeof document !== "undefined"
    ? createPortal(
        <AnimatePresence>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 w-screen h-[100dvh] z-[9999] bg-slate-950/95 backdrop-blur-md flex items-center justify-center select-none"
            role="dialog"
            aria-modal="true"
            aria-label={isOwner ? "Hikâye Sahibi Yönetim Ekranı" : "Hikâye Görüntüleyici"}
          >
            {/* Desktop Previous / Next Floating Controls */}
            <div className="hidden md:flex items-center justify-between absolute inset-x-6 lg:inset-x-12 top-1/2 -translate-y-1/2 z-30 pointer-events-none max-w-5xl mx-auto">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handlePrev();
                }}
                disabled={currentUserIndex === 0 && currentStoryIndex === 0}
                aria-label="Önceki Hikâye"
                className="w-12 h-12 rounded-full bg-white/12 hover:bg-white/22 active:scale-95 disabled:opacity-20 text-white border border-white/15 flex items-center justify-center pointer-events-auto transition-all cursor-pointer shadow-lg"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleNext();
                }}
                aria-label="Sonraki Hikâye"
                className="w-12 h-12 rounded-full bg-white/12 hover:bg-white/22 active:scale-95 text-white border border-white/15 flex items-center justify-center pointer-events-auto transition-all cursor-pointer shadow-lg"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            </div>

            {/* Main 9:16 Story Viewport Frame */}
            <div
              className="relative w-full h-[100dvh] sm:w-[440px] md:w-[460px] sm:h-[90dvh] sm:max-h-[860px] sm:rounded-[30px] overflow-hidden bg-black sm:border sm:border-white/15 shadow-2xl flex flex-col"
              onPointerDown={handlePointerDownStage}
              onPointerUp={handlePointerUpStage}
              onPointerCancel={handlePointerUpStage}
              onPointerLeave={handlePointerUpStage}
            >
              {/* Subtle Ambient Media Background for non-9:16 aspect ratios */}
              {currentStory.mediaType === "image" && !mediaError && (
                <img
                  src={currentStory.mediaUrl}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover scale-110 blur-2xl opacity-35 pointer-events-none"
                />
              )}

              {/* Top Measured Contrast Scrim */}
              <div className="absolute top-0 inset-x-0 h-36 bg-gradient-to-b from-black/85 via-black/45 to-transparent z-20 pointer-events-none" />

              {/* Offline Warning Banner */}
              {!isOnline && (
                <div className="absolute top-[max(0.5rem,env(safe-area-inset-top))] inset-x-4 z-50 px-3 py-1.5 rounded-xl bg-amber-500/95 text-slate-950 text-xs font-bold flex items-center justify-center gap-1.5 shadow-md">
                  <WifiOff className="w-3.5 h-3.5 shrink-0" />
                  <span>İnternet bağlantısı kesildi</span>
                </div>
              )}

              {/* Multi-Segment Story Progress Bar */}
              <div
                className="relative z-30 px-3.5 pt-[max(0.75rem,env(safe-area-inset-top))] flex gap-1.5"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(progress)}
                aria-label={`Hikâye ${currentStoryIndex + 1} / ${currentUserStories.stories.length}`}
              >
                {currentUserStories.stories.map((story, idx) => {
                  const segWidth =
                    idx < currentStoryIndex
                      ? "100%"
                      : idx === currentStoryIndex
                      ? `${progress}%`
                      : "0%";

                  return (
                    <button
                      key={story.id}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        stopAndCleanVideo();
                        setCurrentStoryIndex(idx);
                      }}
                      aria-label={`${idx + 1}. hikâyeye geç`}
                      className="flex-1 py-1.5 group cursor-pointer focus:outline-none"
                    >
                      <div className="h-1 w-full bg-white/30 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-white rounded-full transition-[width] duration-75 ease-linear"
                          style={{ width: segWidth }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Top Identity & Control Header */}
              <div className="relative z-30 px-3.5 pt-1 pb-2 flex items-center justify-between gap-2">
                {/* User Identity + Profile Link */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleNavigateToProfile(currentUserStories.user.username);
                  }}
                  className="flex items-center gap-2.5 min-w-0 text-left group cursor-pointer py-1 pr-2 rounded-2xl hover:bg-white/10 transition-colors"
                >
                  <Avatar
                    url={currentUserStories.user.avatarUrl}
                    name={currentUserStories.user.displayName || currentUserStories.user.username}
                    size="sm"
                    className="w-10 h-10 ring-2 ring-white/75 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-white text-sm tracking-tight truncate max-w-[150px] sm:max-w-[190px] group-hover:underline">
                        {isOwner
                          ? "Hikâyen"
                          : currentUserStories.user.displayName || currentUserStories.user.username}
                      </span>
                      {currentStory.isCloseFriends && (
                        <span
                          title="Yakın Arkadaşlar"
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-[#22c55e] text-white text-[10px] font-extrabold shadow shrink-0"
                        >
                          ★ Yakın Arkadaşlar
                        </span>
                      )}
                      {currentUserStories.stories.length > 1 && (
                        <span className="text-[11px] text-white/75 font-mono tabular-nums shrink-0">
                          · {currentStoryIndex + 1}/{currentUserStories.stories.length}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] text-white/75 truncate">
                      <span>@{currentUserStories.user.username}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatTimeAgo(currentStory.createdAt)}</span>
                      {(currentStory.musicMeta || currentStory.musicTitle) && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1.5 text-sky-300 font-semibold truncate max-w-[175px]">
                            {currentStory.musicMeta?.artworkUrl ? (
                              <img
                                src={currentStory.musicMeta.artworkUrl}
                                alt=""
                                referrerPolicy="no-referrer"
                                className="w-4 h-4 rounded object-cover shrink-0"
                              />
                            ) : (
                              <Music className="w-3 h-3 shrink-0" />
                            )}
                            <span className="truncate">
                              {currentStory.musicMeta
                                ? `${currentStory.musicMeta.title}${
                                    currentStory.musicMeta.artist
                                      ? ` · ${currentStory.musicMeta.artist}`
                                      : ""
                                  }`
                                : currentStory.musicTitle}
                            </span>
                          </span>
                        </>
                      )}
                      {isOwner && !currentStory.musicTitle && !currentStory.musicMeta && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-sky-300 font-medium">{remainingHoursLabel}</span>
                        </>
                      )}
                    </div>
                  </div>
                </button>

                {/* Top Right Action Controls (All >= 40x40px touch targets) */}
                <div className="flex items-center gap-1 shrink-0">
                  {/* Pause / Play Button */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setManualPause((p) => !p);
                    }}
                    aria-label={manualPause ? "Devam Ettir" : "Duraklat"}
                    className="w-10 h-10 rounded-full bg-black/40 hover:bg-black/65 text-white flex items-center justify-center transition-colors cursor-pointer"
                  >
                    {manualPause ? <Play className="w-4 h-4 fill-white" /> : <Pause className="w-4 h-4" />}
                  </button>

                  {/* Mute / Unmute Button (for video or music stories) */}
                  {(currentStory.mediaType === "video" ||
                    Boolean(currentStory.musicMeta?.previewUrl)) && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setIsMuted((m) => !m);
                      }}
                      aria-label={isMuted ? "Sesi Aç" : "Sesi Kapat"}
                      className="w-10 h-10 rounded-full bg-black/40 hover:bg-black/65 text-white flex items-center justify-center transition-colors cursor-pointer"
                    >
                      {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                    </button>
                  )}

                  {/* More Options Menu Trigger */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setShowMoreMenu((v) => !v);
                      }}
                      aria-label="Diğer Seçenekler"
                      aria-expanded={showMoreMenu}
                      className="w-10 h-10 rounded-full bg-black/40 hover:bg-black/65 text-white flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <MoreHorizontal className="w-5 h-5" />
                    </button>

                    <AnimatePresence>
                      {showMoreMenu && (
                        <motion.div
                          initial={{ opacity: 0, scale: 0.95, y: -6 }}
                          animate={{ opacity: 1, scale: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.95, y: -6 }}
                          transition={{ duration: 0.14 }}
                          onClick={(e) => e.stopPropagation()}
                          className="absolute right-0 mt-2 w-56 rounded-2xl bg-slate-900/95 backdrop-blur-xl border border-white/15 shadow-2xl py-1.5 z-50 text-white"
                        >
                          {currentStory.sharedPost && (
                            <button
                              type="button"
                              onClick={() => {
                                setShowMoreMenu(false);
                                stopAndCleanVideo();
                                onClose();
                                navigate(`/post/${currentStory.sharedPost!.postId}`);
                              }}
                              className="w-full px-4 py-2.5 text-left text-xs font-semibold hover:bg-white/10 flex items-center gap-2.5 cursor-pointer"
                            >
                              <ExternalLink className="w-4 h-4 text-emerald-400" />
                              <span>Paylaşılan Gönderiyi Gör</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => {
                              setShowMoreMenu(false);
                              handleNavigateToProfile(currentUserStories.user.username);
                            }}
                            className="w-full px-4 py-2.5 text-left text-xs font-semibold hover:bg-white/10 flex items-center gap-2.5 cursor-pointer"
                          >
                            <ExternalLink className="w-4 h-4 text-sky-400" />
                            <span>Profili Görüntüle</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setShowMoreMenu(false);
                              handleShareStory();
                            }}
                            className="w-full px-4 py-2.5 text-left text-xs font-semibold hover:bg-white/10 flex items-center gap-2.5 cursor-pointer"
                          >
                            <Share2 className="w-4 h-4 text-sky-400" />
                            <span>Bağlantıyı Paylaş</span>
                          </button>

                          {isOwner && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setShowMoreMenu(false);
                                  setShowViewersDrawer(true);
                                }}
                                className="w-full px-4 py-2.5 text-left text-xs font-semibold hover:bg-white/10 flex items-center gap-2.5 cursor-pointer"
                              >
                                <Eye className="w-4 h-4 text-sky-400" />
                                <span>İstatistikler ve Görüntüleyenler</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  setShowMoreMenu(false);
                                  openStoryCreate();
                                }}
                                className="w-full px-4 py-2.5 text-left text-xs font-semibold hover:bg-white/10 flex items-center gap-2.5 cursor-pointer"
                              >
                                <Plus className="w-4 h-4 text-emerald-400" />
                                <span>Yeni Hikâye Ekle</span>
                              </button>

                              <div className="my-1 border-t border-white/10" />

                              <button
                                type="button"
                                onClick={() => {
                                  setShowMoreMenu(false);
                                  handleDelete();
                                }}
                                disabled={isDeleting}
                                className="w-full px-4 py-2.5 text-left text-xs font-semibold text-rose-400 hover:bg-rose-500/15 flex items-center gap-2.5 cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                                <span>Hikâyeyi Kalıcı Olarak Sil</span>
                              </button>
                            </>
                          )}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  {/* Close Button */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onClose();
                    }}
                    aria-label="Hikâyeyi Kapat"
                    className="w-10 h-10 rounded-full bg-black/40 hover:bg-black/65 text-white flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Center Story Media Canvas */}
              <div className="relative flex-1 min-h-0 flex items-center justify-center overflow-hidden z-10">
                {isCurrentStoryExpired ? (
                  <div className="p-6 max-w-xs text-center space-y-3 text-white z-30">
                    <div className="w-12 h-12 rounded-2xl bg-white/10 flex items-center justify-center mx-auto">
                      <Clock className="w-6 h-6 text-amber-400" />
                    </div>
                    <h4 className="text-base font-bold">Hikâye Süresi Sona Erdi</h4>
                    <p className="text-xs text-white/70 leading-relaxed">
                      Bu hikâyenin 24 saatlik paylaşım süresi tamamlanmış.
                    </p>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleNext();
                      }}
                      className="min-h-[44px] px-5 py-2 rounded-xl bg-white text-slate-950 text-xs font-bold cursor-pointer"
                    >
                      Sonraki Hikâyeye Geç
                    </button>
                  </div>
                ) : mediaError ? (
                  <div className="p-6 max-w-xs text-center space-y-3.5 text-white z-30">
                    <div className="w-12 h-12 rounded-2xl bg-rose-500/20 text-rose-400 flex items-center justify-center mx-auto">
                      <AlertCircle className="w-6 h-6" />
                    </div>
                    <div className="space-y-1">
                      <h4 className="text-base font-bold">Medya Yüklenemedi</h4>
                      <p className="text-xs text-white/70 leading-relaxed">{mediaError}</p>
                    </div>
                    <div className="flex items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setMediaError(null);
                          setMediaLoading(true);
                          setMediaRetryKey((k) => k + 1);
                        }}
                        className="min-h-[44px] px-4 py-2 rounded-xl bg-white text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>Tekrar Dene</span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleNext();
                        }}
                        className="min-h-[44px] px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold cursor-pointer"
                      >
                        Atla
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    {mediaLoading && (
                      <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 z-20 bg-black/50">
                        <Loader2 className="w-8 h-8 animate-spin text-white/90" />
                        <span className="text-xs text-white/75 font-medium">
                          Hikâye yükleniyor...
                        </span>
                      </div>
                    )}

                    <AnimatePresence mode="wait">
                      <motion.div
                        key={`${currentStory.id}-${mediaRetryKey}`}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.15 }}
                        className="w-full h-full flex items-center justify-center"
                      >
                        {currentStory.mediaType === "video" ? (
                          <video
                            ref={videoRef}
                            id={`video-${currentStory.id}`}
                            src={currentStory.mediaUrl}
                            className="w-full h-full object-contain"
                            autoPlay
                            playsInline
                            muted={isMuted}
                            onLoadedMetadata={(e) => {
                              const dur = e.currentTarget.duration;
                              if (dur && Number.isFinite(dur) && dur > 0) {
                                videoDurationMsRef.current = dur * 1000;
                              }
                            }}
                            onLoadedData={() => {
                              setMediaLoading(false);
                              setMediaError(null);
                            }}
                            onError={() => {
                              setMediaLoading(false);
                              setMediaError(
                                "Video dosyası oynatılamadı veya bağlantı zaman aşımına uğradı."
                              );
                            }}
                            onEnded={handleNext}
                          />
                        ) : (
                          <img
                            src={currentStory.mediaUrl}
                            alt={`${currentUserStories.user.displayName || currentUserStories.user.username} hikâyesi`}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-contain"
                            onLoad={() => {
                              setMediaLoading(false);
                              setMediaError(null);
                            }}
                            onError={() => {
                              setMediaLoading(false);
                              setMediaError("Görsel yüklenemedi. Lütfen bağlantınızı kontrol edin.");
                            }}
                          />
                        )}
                      </motion.div>
                    </AnimatePresence>
                  </>
                )}

                {/* Touch / Click Navigation Zones (Active when no error/modal) */}
                {!mediaError && !isCurrentStoryExpired && !showViewersDrawer && (
                  <>
                    <div
                      className="absolute inset-y-16 left-0 w-[32%] z-20 cursor-pointer"
                      onClick={(e) => handleZoneTap("prev", e)}
                      role="button"
                      aria-label="Önceki hikâye"
                    />
                    <div
                      className="absolute inset-y-16 right-0 w-[68%] z-20 cursor-pointer"
                      onClick={(e) => handleZoneTap("next", e)}
                      role="button"
                      aria-label="Sonraki hikâye"
                    />
                  </>
                )}
                {/* Interactive Shared Post Sticker / Link Pill */}
                {currentStory.sharedPost && !mediaError && !isCurrentStoryExpired && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="absolute bottom-3 inset-x-4 z-30 flex justify-center pointer-events-none"
                  >
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        stopAndCleanVideo();
                        onClose();
                        navigate(`/post/${currentStory.sharedPost!.postId}`);
                      }}
                      className="pointer-events-auto max-w-full inline-flex items-center gap-2.5 pl-2.5 pr-3.5 py-2 rounded-full bg-slate-900/90 hover:bg-slate-900 backdrop-blur-xl border border-white/25 text-white shadow-2xl active:scale-95 transition-all cursor-pointer group"
                    >
                      <Avatar
                        url={currentStory.sharedPost.avatarUrl || undefined}
                        name={
                          currentStory.sharedPost.displayName ||
                          currentStory.sharedPost.username
                        }
                        size="xs"
                        className="w-6 h-6 ring-1 ring-white/40 shrink-0"
                      />
                      <div className="min-w-0 text-left">
                        <span className="block text-[11.5px] font-bold leading-tight truncate max-w-[190px]">
                          @{currentStory.sharedPost.username} gönderisi
                        </span>
                        <span className="block text-[10px] text-sky-300 font-semibold leading-tight">
                          Gönderiyi İncele &rarr;
                        </span>
                      </div>
                      <ExternalLink className="w-3.5 h-3.5 text-sky-400 group-hover:translate-x-0.5 transition-transform shrink-0" />
                    </button>
                  </div>
                )}
                {/* Story Caption Overlay (if present and distinct from music title) */}
                {currentStory.caption &&
                  !mediaError &&
                  !isCurrentStoryExpired &&
                  !currentStory.caption.startsWith("🎵 ") && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className={cn(
                        "absolute inset-x-4 z-30 flex justify-center pointer-events-none",
                        currentStory.sharedPost ? "bottom-16" : "bottom-3"
                      )}
                    >
                      <p className="max-w-[92%] px-3.5 py-2 rounded-2xl bg-black/65 backdrop-blur-md border border-white/15 text-white text-xs sm:text-sm font-medium text-center leading-snug shadow-xl">
                        {currentStory.caption}
                      </p>
                    </div>
                  )}
              </div>

              {/* Bottom Contrast Scrim */}
              <div className="absolute bottom-0 inset-x-0 h-36 bg-gradient-to-t from-black/90 via-black/50 to-transparent z-20 pointer-events-none" />

              {/* =================================================================
                  BOTTOM BAR: SEPARATE OWNER MANAGEMENT DOCK VS VIEWER REPLY BAR
                  ================================================================= */}
              {isOwner ? (
                /* SECTION 5: HİKÂYE SAHİBİ YÖNETİM ALANI */
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="relative z-30 px-4 pt-2 pb-[max(1rem,calc(env(safe-area-inset-bottom)+0.5rem))] flex flex-col gap-2.5"
                >
                  {/* Multi-story thumbnail strip when owner has > 1 active story */}
                  {currentUserStories.stories.length > 1 && (
                    <div className="flex items-center justify-center gap-2 overflow-x-auto no-scrollbar py-0.5">
                      {currentUserStories.stories.map((st, idx) => {
                        const active = idx === currentStoryIndex;
                        return (
                          <button
                            key={st.id}
                            type="button"
                            onClick={() => {
                              stopAndCleanVideo();
                              setCurrentStoryIndex(idx);
                            }}
                            aria-label={`${idx + 1}. hikâyeni seç`}
                            className={cn(
                              "relative w-10 h-14 rounded-xl overflow-hidden border-2 transition-all shrink-0 cursor-pointer",
                              active
                                ? "border-white scale-105 shadow-md"
                                : "border-white/30 opacity-65 hover:opacity-100"
                            )}
                          >
                            {st.mediaType === "video" ? (
                              <div className="w-full h-full bg-slate-800 flex items-center justify-center text-white text-[10px] font-bold">
                                #{idx + 1}
                              </div>
                            ) : (
                              <img
                                src={st.mediaUrl}
                                alt=""
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Owner Statistics & Controls Bar */}
                  <div className="flex items-center justify-between gap-2 p-2 rounded-2xl bg-slate-900/85 backdrop-blur-xl border border-white/15 shadow-xl">
                    {/* Open Viewers Drawer Button */}
                    <button
                      type="button"
                      onClick={() => setShowViewersDrawer(true)}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-white/10 transition-colors cursor-pointer min-h-[44px] flex-1 min-w-0 text-left"
                    >
                      <div className="w-9 h-9 rounded-xl bg-blue-500/20 text-sky-400 flex items-center justify-center shrink-0">
                        <Eye className="w-4.5 h-4.5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-xs sm:text-sm font-bold text-white tabular-nums truncate">
                            {viewersLoading
                              ? "Yükleniyor..."
                              : `${viewers.length} Görüntüleyen`}
                          </span>
                          {ownerLikeCount > 0 && (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-400 tabular-nums shrink-0">
                              <Heart className="w-3 h-3 fill-rose-400" />
                              {ownerLikeCount}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-white/65 truncate">
                          {viewers.length > 0
                            ? "Görüntüleyen listesini ve istatistikleri aç"
                            : "Henüz görüntüleyen yok · İstatistikleri incele"}
                        </p>
                      </div>
                    </button>

                    {/* Owner Quick Action Buttons */}
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setIsPaused(true);
                          openStoryCreate();
                        }}
                        aria-label="Yeni Hikâye Ekle"
                        title="Yeni Hikâye Ekle"
                        className="min-w-[44px] min-h-[44px] px-3 rounded-xl bg-white/12 hover:bg-white/20 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        <span className="hidden sm:inline">Yeni Ekle</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleDelete}
                        disabled={isDeleting}
                        aria-label="Hikâyeyi Sil"
                        title="Hikâyeyi Sil"
                        className="w-11 h-11 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
                      >
                        {isDeleting ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Trash2 className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                /* SECTION 4.6: İZLEYİCİ ALT ETKİLEŞİM ALANI (REPLY, REACTION, LIKE, SHARE) */
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="relative z-30 px-3.5 pt-2 pb-[max(1rem,calc(env(safe-area-inset-bottom)+0.5rem))] flex flex-col gap-2"
                >
                  {/* Quick Reaction Row when reply input is focused */}
                  <AnimatePresence>
                    {isReplyFocused && (
                      <motion.div
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 8 }}
                        transition={{ duration: 0.14 }}
                        className="flex items-center justify-center gap-2 py-1"
                      >
                        {QUICK_REACTIONS.map((emoji) => (
                          <button
                            key={emoji}
                            type="button"
                            disabled={isSendingReply}
                            onClick={() => handleSendReply(emoji)}
                            aria-label={`${emoji} tepkisi gönder`}
                            className="w-11 h-11 rounded-2xl bg-slate-900/90 hover:bg-slate-800 border border-white/15 text-lg flex items-center justify-center active:scale-90 transition-transform cursor-pointer shadow-md"
                          >
                            {emoji}
                          </button>
                        ))}
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleSendReply();
                    }}
                    className="flex items-center gap-2"
                  >
                    <div className="relative flex-1 min-w-0">
                      <input
                        type="text"
                        value={replyText}
                        onFocus={() => setIsReplyFocused(true)}
                        onBlur={() => setIsReplyFocused(false)}
                        onChange={(e) => setReplyText(e.target.value)}
                        placeholder={`@${currentUserStories.user.username} kullanıcısına yanıt yaz...`}
                        maxLength={500}
                        disabled={isSendingReply || isCurrentStoryExpired}
                        aria-label="Hikâyeye yanıt yaz"
                        className="w-full h-11 pl-4 pr-11 rounded-full bg-slate-900/85 backdrop-blur-xl border border-white/20 text-white text-xs sm:text-sm placeholder:text-white/60 focus:outline-none focus:border-white/50 focus:ring-2 focus:ring-white/20 transition-all"
                      />
                      {replyText.trim().length > 0 && (
                        <button
                          type="submit"
                          disabled={isSendingReply}
                          aria-label="Yanıtı Gönder"
                          className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-[var(--md-sys-color-primary)] text-white flex items-center justify-center hover:opacity-95 transition-opacity cursor-pointer disabled:opacity-50"
                        >
                          {isSendingReply ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Send className="w-3.5 h-3.5" />
                          )}
                        </button>
                      )}
                    </div>

                    {/* Like Story Button */}
                    <button
                      type="button"
                      onClick={handleToggleLike}
                      disabled={isTogglingLike || isCurrentStoryExpired}
                      aria-label={isCurrentStoryLiked ? "Beğeniyi Kaldır" : "Hikâyeyi Beğen"}
                      aria-pressed={isCurrentStoryLiked}
                      className={cn(
                        "w-11 h-11 rounded-full backdrop-blur-xl border flex items-center justify-center transition-all active:scale-90 cursor-pointer shrink-0",
                        isCurrentStoryLiked
                          ? "bg-rose-500/20 border-rose-500/50 text-rose-500"
                          : "bg-slate-900/85 border-white/20 text-white hover:bg-white/15"
                      )}
                    >
                      <Heart
                        className={cn(
                          "w-5 h-5 transition-transform",
                          isCurrentStoryLiked && "fill-rose-500 scale-110"
                        )}
                      />
                    </button>

                    {/* Share Story Button */}
                    <button
                      type="button"
                      onClick={handleShareStory}
                      aria-label="Hikâyeyi Paylaş"
                      className="w-11 h-11 rounded-full bg-slate-900/85 hover:bg-white/15 backdrop-blur-xl border border-white/20 text-white flex items-center justify-center transition-all active:scale-90 cursor-pointer shrink-0"
                    >
                      <Share2 className="w-4.5 h-4.5" />
                    </button>
                  </form>
                </div>
              )}

              {/* Dedicated Story Owner Viewers & Analytics Drawer */}
              {isOwner && (
                <StoryOwnerDrawer
                  isOpen={showViewersDrawer}
                  onClose={() => setShowViewersDrawer(false)}
                  viewers={viewers}
                  likeCount={ownerLikeCount}
                  loading={viewersLoading}
                  error={viewersError}
                  onRetry={() => fetchOwnerStoryViews(currentStory.id)}
                  storyCreatedAt={currentStory.createdAt}
                  storyExpiresAt={currentStory.expiresAt}
                  onNavigateProfile={handleNavigateToProfile}
                  onDeleteStory={handleDelete}
                  onShareStory={handleShareStory}
                  onAddStory={() => {
                    setShowViewersDrawer(false);
                    openStoryCreate();
                  }}
                  isDeleting={isDeleting}
                />
              )}
            </div>
          </motion.div>
        </AnimatePresence>,
        document.body
      )
    : null;
}
