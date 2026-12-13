import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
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
  Sparkles,
  Edit3,
  ThumbsUp,
  Flame,
  Rocket,
} from "lucide-react";
import { Avatar } from "./ui/Avatar";
import { fetchApi } from "../lib/api";
import { useAuthStore } from "../context/useAuth";
import { useAuthModalStore } from "../context/useAuthModal";
import { useStoryCreateModalStore } from "../context/useStoryCreateModal";
import { useStoryViewerStore } from "../context/useStoryViewerStore";
import { useFeedMusicPlayer } from "../context/useFeedMusicPlayer";
import { videoPlaybackManager } from "./media/videoPlaybackManager";
import { getStoryAudioElement, stopStoryAudio } from "../lib/storyAudio";
import { toast } from "./ui/Toast";
import { confirmDialog, useConfirmStore } from "./ui/ConfirmDialog";
import { formatTimeAgo, cn } from "../lib/utils";
import { StoryOwnerDrawer, type StoryViewerUser } from "./stories/StoryOwnerDrawer";
import { HighlightModal, type StoryHighlight } from "./stories/HighlightModal";

export interface StoryOriginRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface Story {
  id: number;
  mediaUrl: string;
  mediaType: string;
  caption?: string;
  isCloseFriends?: boolean;
  isHighlight?: boolean;
  highlightId?: number;
  highlightItemId?: number;
  highlightTitle?: string;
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
  expiresAt?: string;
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
  highlightId?: number;
  highlightTitle?: string;
  highlightCoverUrl?: string | null;
  isHighlightGroup?: boolean;
  highlightData?: StoryHighlight;
}

interface StoryViewerProps {
  usersWithStories: UserStories[];
  initialUserIndex: number;
  initialStoryIndex?: number;
  originRect?: StoryOriginRect | null;
  onClose: () => void;
  onStoryDeleted?: () => void;
  onStoryViewed?: (storyId: number, ownerUserId: number) => void;
  onHighlightUpdated?: () => void;
}

type TransitionMeta = {
  dir: 1 | -1;
  kind: "slide" | "cube";
  seq: number;
};

const IMAGE_STORY_DURATION_MS = 6000;
const QUICK_REACTIONS = [
  { id: "clap", label: "Harika", reply: "Harika!", Icon: ThumbsUp, color: "text-amber-300" },
  { id: "fire", label: "Efsane", reply: "Efsane!", Icon: Flame, color: "text-orange-400" },
  { id: "heart", label: "Bayıldım", reply: "Bayıldım!", Icon: Heart, color: "text-rose-400" },
  { id: "wow", label: "Çok iyi", reply: "Çok iyi!", Icon: Sparkles, color: "text-sky-300" },
  { id: "rocket", label: "Başarılar", reply: "Başarılar!", Icon: Rocket, color: "text-violet-300" },
] as const;

const storyStageVariants = {
  enter: (meta: TransitionMeta) => {
    if (meta.kind === "cube") {
      return {
        transformPerspective: 1100,
        rotateY: meta.dir > 0 ? 78 : -78,
        x: meta.dir > 0 ? "54%" : "-54%",
        scale: 0.9,
        opacity: 0.45,
        zIndex: 20,
      };
    }
    return {
      transformPerspective: 1100,
      rotateY: 0,
      x: meta.dir > 0 ? "100%" : "-100%",
      scale: 1,
      opacity: 0.95,
      zIndex: 20,
    };
  },
  center: {
    transformPerspective: 1100,
    rotateY: 0,
    x: "0%",
    scale: 1,
    opacity: 1,
    zIndex: 20,
  },
  exit: (meta: TransitionMeta) => {
    if (meta.kind === "cube") {
      return {
        transformPerspective: 1100,
        rotateY: meta.dir > 0 ? -78 : 78,
        x: meta.dir > 0 ? "-54%" : "54%",
        scale: 0.9,
        opacity: 0.4,
        zIndex: 10,
      };
    }
    return {
      transformPerspective: 1100,
      rotateY: 0,
      x: meta.dir > 0 ? "-32%" : "32%",
      scale: 0.94,
      opacity: 0.45,
      zIndex: 10,
    };
  },
};

export function StoryViewer({
  usersWithStories,
  initialUserIndex,
  initialStoryIndex = 0,
  originRect,
  onClose,
  onStoryDeleted,
  onStoryViewed,
  onHighlightUpdated,
}: StoryViewerProps) {
  const navigate = useNavigate();
  const { user: currentUser, isAuthenticated } = useAuthStore();
  const { openModal } = useAuthModalStore();
  const { openStoryCreate } = useStoryCreateModalStore();
  const isConfirmOpen = useConfirmStore((s) => s.isOpen);

  const [currentUserIndex, setCurrentUserIndex] = useState(initialUserIndex);
  const [currentStoryIndex, setCurrentStoryIndex] = useState(initialStoryIndex);
  const [transitionMeta, setTransitionMeta] = useState<TransitionMeta>({
    dir: 1,
    kind: "slide",
    seq: 0,
  });

  // Entry / Exit / Drag-Dismiss state
  const [isClosing, setIsClosing] = useState(false);
  const [closeMode, setCloseMode] = useState<"origin" | "swipe">("origin");
  const [dragY, setDragY] = useState(0);
  const [dragX, setDragX] = useState(0);
  const [isDraggingDismiss, setIsDraggingDismiss] = useState(false);

  const [progress, setProgress] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [manualPause, setManualPause] = useState(false);
  const [mediaLoading, setMediaLoading] = useState(true);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [mediaRetryKey, setMediaRetryKey] = useState(0);
  const [mediaAspect, setMediaAspect] = useState<"portrait" | "landscape">("portrait");
  const [isMuted, setIsMuted] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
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

  // Highlight quick-add / edit modal state inside viewer
  const [highlightModalMode, setHighlightModalMode] = useState<"quick-add" | "edit" | null>(null);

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
  const pointerDownTimeRef = useRef<number>(0);
  const isHoldingRef = useRef<boolean>(false);
  const swipedRef = useRef<boolean>(false);
  const closeTimerRef = useRef<number | null>(null);
  const touchStartRef = useRef<{
    x: number;
    y: number;
    time: number;
    axis: "none" | "horizontal" | "vertical";
  } | null>(null);
  const videoDurationMsRef = useRef<number>(IMAGE_STORY_DURATION_MS);

  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== "undefined" ? window.innerWidth >= 768 : false
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mql = window.matchMedia("(min-width: 768px)");
    const onChange = () => setIsDesktop(mql.matches);
    onChange();
    mql.addEventListener?.("change", onChange);
    return () => mql.removeEventListener?.("change", onChange);
  }, []);

  const prefersReducedMotion = useMemo(() => {
    if (typeof window === "undefined") return false;
    return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  }, []);

  const targetBorderRadius = isDesktop ? 28 : 0;

  const originTransform = useMemo(() => {
    if (prefersReducedMotion || !originRect || typeof window === "undefined") {
      return {
        x: 0,
        y: 24,
        scale: 0.92,
        opacity: 0,
        borderRadius: isDesktop ? 28 : 18,
      };
    }
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const originCx = originRect.left + originRect.width / 2;
    const originCy = originRect.top + originRect.height / 2;
    const frameH = isDesktop ? Math.min(vh * 0.86, 820) : vh;
    const frameW = isDesktop ? Math.max(350, Math.min(460, (frameH * 9) / 16)) : vw;
    const scaleX = originRect.width / Math.max(200, frameW);
    const scaleY = originRect.height / Math.max(320, frameH);
    const scale = Math.max(0.14, Math.min(0.42, Math.max(scaleX, scaleY)));
    return {
      x: originCx - vw / 2,
      y: originCy - vh / 2,
      scale,
      opacity: 0.35,
      borderRadius: Math.round(Math.min(180, originRect.width / 2 / scale)),
    };
  }, [originRect, prefersReducedMotion, isDesktop]);

  const currentUserStories = usersWithStories[currentUserIndex];
  const currentStory = currentUserStories?.stories[currentStoryIndex];
  const isHighlightMode = Boolean(
    currentUserStories?.isHighlightGroup || currentStory?.isHighlight
  );
  const isOwner = Boolean(
    currentUser && currentUserStories && currentUser.id === currentUserStories.userId
  );
  const isCurrentStoryExpired = Boolean(
    !isHighlightMode &&
      currentStory?.expiresAt &&
      new Date(currentStory.expiresAt).getTime() <= Date.now()
  );
  const isCurrentStoryLiked = Boolean(currentStory && likedStoryIds.has(currentStory.id));

  const stopAndCleanVideo = useCallback((clearAudioSrc = false) => {
    const vid = videoRef.current;
    if (vid) {
      try {
        vid.pause();
        vid.currentTime = 0;
      } catch {}
    }
    const audio = getStoryAudioElement();
    if (audio) {
      try {
        audio.pause();
        if (clearAudioSrc) {
          stopStoryAudio();
        }
      } catch {}
    }
  }, []);

  const requestClose = useCallback(
    (opts?: { bySwipe?: boolean; immediate?: boolean }) => {
      if (isClosing) return;
      stopAndCleanVideo(true);
      if (opts?.immediate || prefersReducedMotion) {
        onClose();
        return;
      }
      setCloseMode(opts?.bySwipe ? "swipe" : "origin");
      setIsClosing(true);
      if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = window.setTimeout(() => {
        onClose();
      }, 220);
    },
    [isClosing, stopAndCleanVideo, prefersReducedMotion, onClose]
  );

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    };
  }, []);

  // Notify global store that story viewer is active & pause any playing feed post music/videos
  useEffect(() => {
    useFeedMusicPlayer.getState().stop();
    videoPlaybackManager.pauseAll();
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

  // Keep indices valid if stories/highlights list shrinks after deletion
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

  const handleNext = useCallback(() => {
    if (!currentUserStories) return;
    stopAndCleanVideo();
    setShowMoreMenu(false);
    if (currentStoryIndex < currentUserStories.stories.length - 1) {
      setTransitionMeta((prev) => ({ dir: 1, kind: "slide", seq: prev.seq + 1 }));
      setCurrentStoryIndex((c) => c + 1);
    } else if (currentUserIndex < usersWithStories.length - 1) {
      setTransitionMeta((prev) => ({ dir: 1, kind: "cube", seq: prev.seq + 1 }));
      setCurrentUserIndex((c) => c + 1);
      setCurrentStoryIndex(0);
    } else {
      requestClose();
    }
  }, [
    currentUserStories,
    currentStoryIndex,
    currentUserIndex,
    usersWithStories.length,
    requestClose,
    stopAndCleanVideo,
  ]);

  const handlePrev = useCallback(() => {
    stopAndCleanVideo();
    setShowMoreMenu(false);
    if (currentStoryIndex > 0) {
      setTransitionMeta((prev) => ({ dir: -1, kind: "slide", seq: prev.seq + 1 }));
      setCurrentStoryIndex((c) => c - 1);
    } else if (currentUserIndex > 0) {
      const prevIdx = currentUserIndex - 1;
      const prevGroup = usersWithStories[prevIdx];
      setTransitionMeta((prev) => ({ dir: -1, kind: "cube", seq: prev.seq + 1 }));
      setCurrentUserIndex(prevIdx);
      setCurrentStoryIndex(prevGroup ? Math.max(0, prevGroup.stories.length - 1) : 0);
    } else {
      setProgress(0);
    }
  }, [currentStoryIndex, currentUserIndex, usersWithStories, stopAndCleanVideo]);

  const handleNextGroup = useCallback(() => {
    stopAndCleanVideo();
    setShowMoreMenu(false);
    if (currentUserIndex < usersWithStories.length - 1) {
      setTransitionMeta((prev) => ({ dir: 1, kind: "cube", seq: prev.seq + 1 }));
      setCurrentUserIndex((c) => c + 1);
      setCurrentStoryIndex(0);
    } else if (usersWithStories.length === 1) {
      handleNext();
    } else {
      requestClose();
    }
  }, [currentUserIndex, usersWithStories.length, stopAndCleanVideo, handleNext, requestClose]);

  const handlePrevGroup = useCallback(() => {
    stopAndCleanVideo();
    setShowMoreMenu(false);
    if (currentUserIndex > 0) {
      setTransitionMeta((prev) => ({ dir: -1, kind: "cube", seq: prev.seq + 1 }));
      setCurrentUserIndex((c) => c - 1);
      setCurrentStoryIndex(0);
    } else if (usersWithStories.length === 1) {
      handlePrev();
    } else {
      setProgress(0);
    }
  }, [currentUserIndex, usersWithStories.length, stopAndCleanVideo, handlePrev]);

  const jumpToUserGroup = useCallback(
    (targetIdx: number) => {
      if (targetIdx === currentUserIndex || targetIdx < 0 || targetIdx >= usersWithStories.length) {
        return;
      }
      stopAndCleanVideo();
      setShowMoreMenu(false);
      const dir: 1 | -1 = targetIdx > currentUserIndex ? 1 : -1;
      setTransitionMeta((prev) => ({ dir, kind: "cube", seq: prev.seq + 1 }));
      setCurrentUserIndex(targetIdx);
      setCurrentStoryIndex(0);
    },
    [currentUserIndex, usersWithStories.length, stopAndCleanVideo]
  );

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (useConfirmStore.getState().isOpen || highlightModalMode) return;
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
          requestClose();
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
  }, [
    isReplyFocused,
    showViewersDrawer,
    showMoreMenu,
    highlightModalMode,
    requestClose,
    handleNext,
    handlePrev,
  ]);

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
    setMediaAspect("portrait");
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

    // Record view & load owner analytics only for active 24h stories (not Highlights)
    if (!isHighlightMode && isAuthenticated && !isCurrentStoryExpired) {
      if (!isOwner) {
        fetchApi(`/stories/${currentStory.id}/view`, { method: "POST" }).catch(() => {});
      }
      onStoryViewed?.(currentStory.id, currentUserStories.userId);
    }

    if (isOwner && !isHighlightMode) {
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
    isHighlightMode,
    isOwner,
    isAuthenticated,
    isCurrentStoryExpired,
    fetchOwnerStoryViews,
  ]);

  const storyInteractionPaused =
    isPaused ||
    manualPause ||
    isDraggingDismiss ||
    isClosing ||
    Boolean(mediaError) ||
    isCurrentStoryExpired ||
    showViewersDrawer ||
    showMoreMenu ||
    Boolean(highlightModalMode) ||
    isReplyFocused ||
    isSendingReply ||
    isDeleting ||
    isConfirmOpen;

  const effectivePaused = mediaLoading || storyInteractionPaused;

  // Sync HTML5 video playback
  useEffect(() => {
    const vid = videoRef.current;
    if (!vid || currentStory?.mediaType !== "video") return;
    const hasStoryMusic = Boolean(currentStory?.musicMeta?.previewUrl);
    vid.muted = isMuted || autoplayBlocked || hasStoryMusic;
    if (effectivePaused) {
      vid.pause();
    } else {
      vid
        .play()
        .then(() => {
          if (!isMuted && !vid.muted) {
            setAutoplayBlocked(false);
          }
        })
        .catch(() => {
          if (!vid.muted) {
            setAutoplayBlocked(true);
            vid.muted = true;
            vid.play().catch(() => {});
          }
        });
    }
  }, [effectivePaused, isMuted, autoplayBlocked, currentStory?.id, currentStory?.mediaType]);

  // Sync story background music preview audio
  useEffect(() => {
    const audio = getStoryAudioElement();
    if (!audio) return;

    const previewUrl = currentStory?.musicMeta?.previewUrl;
    if (!previewUrl || isClosing) {
      try {
        audio.pause();
        audio.removeAttribute("src");
      } catch {}
      return;
    }

    const startSec = Math.max(0, Math.min(29, currentStory?.musicMeta?.startSeconds ?? 0));
    if (audio.src !== previewUrl) {
      audio.src = previewUrl;
      const seekToStart = () => {
        try {
          audio.currentTime = startSec;
        } catch {}
      };
      if (audio.readyState >= 1) {
        seekToStart();
      } else {
        audio.addEventListener("loadedmetadata", seekToStart, { once: true });
      }
    }

    audio.volume = 0.78;
    audio.muted = isMuted;

    if (storyInteractionPaused) {
      audio.pause();
    } else {
      audio
        .play()
        .then(() => {
          setAutoplayBlocked(false);
        })
        .catch(() => {
          if (!isMuted) {
            setAutoplayBlocked(true);
          }
        });
    }
  }, [
    storyInteractionPaused,
    isClosing,
    isMuted,
    currentStory?.id,
    currentStory?.musicMeta?.previewUrl,
    currentStory?.musicMeta?.startSeconds,
  ]);

  const attemptUnlockBlockedAudio = useCallback(() => {
    if (!autoplayBlocked || isMuted) return;
    const vid = videoRef.current;
    if (vid && currentStory?.mediaType === "video") {
      vid.muted = false;
      vid.play().catch(() => {});
    }
    const audio = getStoryAudioElement();
    if (audio && currentStory?.musicMeta?.previewUrl) {
      audio.muted = false;
      audio.volume = 0.78;
      audio
        .play()
        .then(() => setAutoplayBlocked(false))
        .catch(() => {});
      return;
    }
    setAutoplayBlocked(false);
  }, [autoplayBlocked, isMuted, currentStory?.mediaType, currentStory?.musicMeta?.previewUrl]);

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

  // Cleanup video and story music completely on unmount
  useEffect(() => {
    return () => {
      stopAndCleanVideo(true);
    };
  }, [stopAndCleanVideo]);

  const handlePointerDownStage = () => {
    if (isReplyFocused || showViewersDrawer || showMoreMenu || highlightModalMode) return;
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
    if (swipedRef.current) {
      swipedRef.current = false;
      return;
    }
    if (isReplyFocused) {
      (document.activeElement as HTMLElement)?.blur?.();
      setIsReplyFocused(false);
      return;
    }
    const heldMs = Date.now() - pointerDownTimeRef.current;
    if (heldMs >= 220) return;
    if (direction === "prev") handlePrev();
    else handleNext();
  };

  const handleTouchStartStage = (e: React.TouchEvent) => {
    if (
      e.touches.length !== 1 ||
      isReplyFocused ||
      showViewersDrawer ||
      showMoreMenu ||
      highlightModalMode
    ) {
      touchStartRef.current = null;
      return;
    }
    swipedRef.current = false;
    touchStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
      time: Date.now(),
      axis: "none",
    };
  };

  const handleTouchMoveStage = (e: React.TouchEvent) => {
    const start = touchStartRef.current;
    if (!start || e.touches.length !== 1) return;

    const dx = e.touches[0].clientX - start.x;
    const dy = e.touches[0].clientY - start.y;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);

    if (start.axis === "none") {
      if (dy > 12 && absY > absX * 1.15) {
        start.axis = "vertical";
        setIsDraggingDismiss(true);
      } else if (absX > 14 && absX > absY * 1.2) {
        start.axis = "horizontal";
      }
    }

    if (start.axis === "vertical") {
      setDragY(Math.max(0, dy));
    } else if (start.axis === "horizontal") {
      // Tight horizontal swipe feedback before cube transition triggers
      setDragX(Math.max(-44, Math.min(44, dx * 0.18)));
    }
  };

  const handleTouchEndStage = (e: React.TouchEvent) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    setIsDraggingDismiss(false);

    if (!start || e.changedTouches.length === 0) {
      setDragY(0);
      setDragX(0);
      return;
    }

    const dx = e.changedTouches[0].clientX - start.x;
    const dy = e.changedTouches[0].clientY - start.y;
    const dt = Math.max(1, Date.now() - start.time);
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);

    if (start.axis === "vertical") {
      const velocityY = dy / dt;
      setDragY(0);
      if (dy > 110 || (dy > 55 && velocityY > 0.5)) {
        swipedRef.current = true;
        requestClose({ bySwipe: true });
        return;
      }
      return;
    }

    setDragX(0);
    if (absX > 48 && absX > absY * 1.15) {
      swipedRef.current = true;
      if (dx < 0) handleNextGroup();
      else handlePrevGroup();
    }
  };

  const handleNavigateToProfile = (username: string) => {
    stopAndCleanVideo(true);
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
    if (!currentStory || isHighlightMode) return;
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
      if (isHighlightMode && !currentStory.expiresAt) {
        // Send as direct message to highlight owner
        const convRes = await fetchApi("/messages/conversations", {
          method: "POST",
          data: { targetUserId: currentUserStories.user.id },
        });
        const convJson = await convRes.json();
        if (!convRes.ok || !convJson.success || !convJson.data?.id) {
          throw new Error("Sohbet başlatılamadı.");
        }
        const msgRes = await fetchApi(`/messages/conversations/${convJson.data.id}`, {
          method: "POST",
          data: {
            content: `"${currentUserStories.highlightTitle || "Öne Çıkan"}" hikâyesine yanıt: ${textToSend}`,
          },
        });
        const msgJson = await msgRes.json();
        if (!msgRes.ok || !msgJson.success) {
          throw new Error(msgJson?.error?.message || "Yanıt gönderilemedi.");
        }
      } else {
        const targetStoryId =
          currentStory.highlightItemId && currentUserStories.highlightData
            ? currentUserStories.highlightData.items.find(
                (it) => it.id === currentStory.highlightItemId
              )?.storyId || currentStory.id
            : currentStory.id;

        const res = await fetchApi(`/stories/${targetStoryId}/reply`, {
          method: "POST",
          data: { content: textToSend },
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json?.error?.message || "Yanıt gönderilemedi.");
        }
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
      toast.error(err?.message || "Yanıt gönderilirken bir hata oluştu.");
    } finally {
      setIsSendingReply(false);
    }
  };

  const handleDelete = async () => {
    if (!currentStory || !currentUserStories) return;
    setIsPaused(true);

    if (isHighlightMode && currentUserStories.highlightId && currentStory.highlightItemId) {
      const confirmed = await confirmDialog({
        title: "Öne Çıkandan Kaldır",
        message: "Bu öğeyi öne çıkan koleksiyonundan kaldırmak istediğine emin misin?",
        confirmLabel: "Kaldır",
        cancelLabel: "Vazgeç",
        variant: "danger",
      });
      if (!confirmed) {
        setIsPaused(false);
        return;
      }
      setIsDeleting(true);
      try {
        const res = await fetchApi(
          `/stories/highlights/${currentUserStories.highlightId}/items/${currentStory.highlightItemId}`,
          { method: "DELETE" }
        );
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json?.error?.message || "Öğe kaldırılamadı.");
        }
        toast.success(
          json.data?.deletedHighlight
            ? "Son öğe kaldırıldığı için öne çıkan silindi."
            : "Öğe öne çıkandan kaldırıldı."
        );
        onHighlightUpdated?.();
        if (json.data?.deletedHighlight || currentUserStories.stories.length <= 1) {
          requestClose({ immediate: true });
        } else if (currentStoryIndex >= currentUserStories.stories.length - 1) {
          setCurrentStoryIndex((c) => Math.max(0, c - 1));
        }
      } catch (err: any) {
        toast.error(err?.message || "İşlem başarısız oldu.");
      } finally {
        setIsDeleting(false);
        setIsPaused(false);
      }
      return;
    }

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
          requestClose({ immediate: true });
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
    if (isHighlightMode || !currentStory.expiresAt) return "Öne Çıkan";
    const diff = new Date(currentStory.expiresAt).getTime() - Date.now();
    if (diff <= 0) return "Süresi doldu";
    const hrs = Math.floor(diff / 3600000);
    const mins = Math.floor((diff % 3600000) / 60000);
    return hrs > 0 ? `${hrs} sa kaldı` : `${Math.max(1, mins)} dk kaldı`;
  })();

  const prevUserGroup = currentUserIndex > 0 ? usersWithStories[currentUserIndex - 1] : null;
  const nextUserGroup =
    currentUserIndex < usersWithStories.length - 1
      ? usersWithStories[currentUserIndex + 1]
      : null;

  const isRedundantSharedCaption = Boolean(
    currentStory.sharedPost &&
      currentStory.caption &&
      currentStory.caption.trim() ===
        `@${currentStory.sharedPost.username} gönderisini paylaştı`
  );
  const visibleCaption =
    currentStory.caption &&
    !currentStory.caption.startsWith("🎵 ") &&
    !isRedundantSharedCaption
      ? currentStory.caption
      : null;

  const backdropOpacity = isClosing ? 0 : Math.max(0.18, 1 - dragY / 460);
  const dragScale = isDraggingDismiss ? Math.max(0.84, 1 - dragY / 1150) : 1;
  const dragRadius = isDraggingDismiss
    ? Math.max(targetBorderRadius, Math.min(36, dragY / 4))
    : targetBorderRadius;

  const frameExitTarget =
    closeMode === "swipe"
      ? {
          x: 0,
          y: typeof window !== "undefined" ? window.innerHeight * 0.72 : 560,
          scale: 0.82,
          opacity: 0,
          borderRadius: 32,
        }
      : originTransform;

  const slideKey = `${currentUserStories.userId}-${currentUserStories.highlightId || "story"}-${currentStory.id}-${mediaRetryKey}`;

  return typeof document !== "undefined"
    ? createPortal(
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: backdropOpacity }}
          transition={{ duration: isDraggingDismiss ? 0 : 0.22, ease: [0.16, 1, 0.3, 1] }}
          onClick={(e) => {
            attemptUnlockBlockedAudio();
            if (e.target === e.currentTarget) {
              requestClose();
            }
          }}
          onPointerDownCapture={attemptUnlockBlockedAudio}
          className="fixed inset-0 w-screen h-[100dvh] z-[9999] bg-[#07090f]/96 backdrop-blur-xl flex flex-col items-center justify-center select-none overflow-hidden"
          role="dialog"
          aria-modal="true"
          aria-label={
            isHighlightMode
              ? "Öne Çıkan Hikâye Görüntüleyici"
              : isOwner
              ? "Hikâye Sahibi Yönetim Ekranı"
              : "Hikâye Görüntüleyici"
          }
        >
          {/* Desktop Top Bar */}
          <div className="hidden md:flex items-center justify-between w-full px-6 lg:px-10 pt-4 pb-1 shrink-0 pointer-events-none">
            <div className="text-sm font-bold tracking-tight text-white/90 pointer-events-auto">
              {isHighlightMode ? "Öne Çıkan Hikâyeler" : "Genç Sosyal Hikâyeler"}
            </div>
            <button
              type="button"
              onClick={() => requestClose()}
              aria-label="Hikâye ekranını kapat"
              className="w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-white flex items-center justify-center transition-colors pointer-events-auto cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Responsive Stage Row: Desktop Flanking Previews + Active 9:16 Hero Frame */}
          <div className="flex-1 min-h-0 w-full flex items-center justify-center md:gap-5 lg:gap-7 md:px-6 md:pb-3">
            {/* Desktop Previous Group Card */}
            <div className="hidden md:flex items-center justify-end w-[200px] lg:w-[230px] shrink-0">
              {prevUserGroup && prevUserGroup.stories[0] && (
                <motion.button
                  key={`prev-${prevUserGroup.highlightId || prevUserGroup.userId}`}
                  type="button"
                  initial={{ opacity: 0, x: -16 }}
                  animate={{ opacity: 0.65, x: 0 }}
                  whileHover={{ opacity: 0.95, scale: 1.02 }}
                  whileTap={{ scale: 0.96 }}
                  transition={{ duration: 0.22 }}
                  onClick={() => jumpToUserGroup(currentUserIndex - 1)}
                  aria-label={`${
                    prevUserGroup.highlightTitle ||
                    prevUserGroup.user.displayName ||
                    prevUserGroup.user.username
                  } hikâyesine geç`}
                  className="group relative w-full aspect-[9/16] max-h-[62dvh] rounded-3xl overflow-hidden bg-slate-900 border border-white/12 cursor-pointer shadow-2xl text-left"
                >
                  {prevUserGroup.stories[0].mediaType === "video" ? (
                    <div className="w-full h-full bg-gradient-to-br from-slate-800 to-slate-950" />
                  ) : (
                    <img
                      src={prevUserGroup.highlightCoverUrl || prevUserGroup.stories[0].mediaUrl}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  )}
                  <div className="absolute inset-0 bg-black/50 group-hover:bg-black/35 transition-colors flex flex-col items-center justify-center p-4 text-center gap-2.5">
                    <Avatar
                      url={prevUserGroup.highlightCoverUrl || prevUserGroup.user.avatarUrl}
                      name={
                        prevUserGroup.highlightTitle ||
                        prevUserGroup.user.displayName ||
                        prevUserGroup.user.username
                      }
                      size="md"
                      className="w-12 h-12 ring-2 ring-sky-400 shadow-lg"
                    />
                    <div className="min-w-0 w-full">
                      <p className="text-xs font-bold text-white truncate">
                        {prevUserGroup.highlightTitle ||
                          prevUserGroup.user.displayName ||
                          prevUserGroup.user.username}
                      </p>
                      <p className="text-[11px] text-white/70 truncate">
                        @{prevUserGroup.user.username}
                      </p>
                    </div>
                  </div>
                </motion.button>
              )}
            </div>

            {/* Desktop Previous Button */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handlePrev();
              }}
              disabled={currentUserIndex === 0 && currentStoryIndex === 0}
              aria-label="Önceki Hikâye"
              className="hidden md:flex w-11 h-11 rounded-full bg-white/12 hover:bg-white/22 active:scale-95 disabled:opacity-20 disabled:pointer-events-none text-white border border-white/15 items-center justify-center transition-all shrink-0 cursor-pointer shadow-lg"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            {/* Main 9:16 Full-Bleed Story Frame with Entry/Exit Spring & Interactive Drag */}
            <motion.div
              initial={originTransform}
              animate={
                isClosing
                  ? frameExitTarget
                  : {
                      x: dragX,
                      y: dragY,
                      scale: dragScale,
                      opacity: 1,
                      borderRadius: dragRadius,
                    }
              }
              transition={
                isDraggingDismiss
                  ? { duration: 0 }
                  : isClosing
                  ? { duration: 0.23, ease: [0.32, 0, 0.67, 0] }
                  : prefersReducedMotion
                  ? { duration: 0.16 }
                  : { type: "spring", stiffness: 290, damping: 26, mass: 0.85 }
              }
              onClick={(e) => e.stopPropagation()}
              onPointerDown={handlePointerDownStage}
              onPointerUp={handlePointerUpStage}
              onPointerCancel={handlePointerUpStage}
              onPointerLeave={handlePointerUpStage}
              onTouchStart={handleTouchStartStage}
              onTouchMove={handleTouchMoveStage}
              onTouchEnd={handleTouchEndStage}
              style={{
                transformOrigin: "center center",
              }}
              className="relative w-full h-[100dvh] md:h-[min(86dvh,820px)] md:w-[calc(min(86dvh,820px)*9/16)] md:min-w-[350px] md:max-w-[460px] overflow-hidden bg-black md:border md:border-white/15 shadow-[0_24px_80px_rgba(0,0,0,0.75)] will-change-transform"
            >
              {/* Full-Bleed Center Story Media Canvas with Instagram 3D Cube / Slide Transitions */}
              <div className="absolute inset-0 overflow-hidden z-10">
                {isCurrentStoryExpired ? (
                  <div className="w-full h-full flex items-center justify-center">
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
                  </div>
                ) : mediaError ? (
                  <div className="w-full h-full flex items-center justify-center">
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
                  </div>
                ) : (
                  <>
                    {mediaLoading && (
                      <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 z-30 bg-black/45">
                        <Loader2 className="w-8 h-8 animate-spin text-white/90" />
                        <span className="text-xs text-white/75 font-medium">
                          Hikâye yükleniyor...
                        </span>
                      </div>
                    )}

                    <AnimatePresence initial={false} mode="sync" custom={transitionMeta}>
                      <motion.div
                        key={slideKey}
                        custom={transitionMeta}
                        variants={storyStageVariants}
                        initial="enter"
                        animate="center"
                        exit="exit"
                        transition={
                          prefersReducedMotion
                            ? { duration: 0.14 }
                            : transitionMeta.kind === "cube"
                            ? { duration: 0.36, ease: [0.22, 1, 0.36, 1] }
                            : { duration: 0.24, ease: [0.22, 1, 0.36, 1] }
                        }
                        style={{
                          backfaceVisibility: "hidden",
                        }}
                        className="absolute inset-0 w-full h-full flex items-center justify-center bg-black will-change-transform overflow-hidden"
                      >
                        {currentStory.mediaType === "image" && (
                          <img
                            src={currentStory.mediaUrl}
                            alt=""
                            aria-hidden="true"
                            referrerPolicy="no-referrer"
                            className="absolute inset-0 w-full h-full object-cover scale-110 blur-2xl opacity-40 pointer-events-none"
                          />
                        )}
                        {currentStory.mediaType === "video" ? (
                          <video
                            ref={videoRef}
                            id={`video-${currentStory.id}`}
                            src={currentStory.mediaUrl}
                            className={cn(
                              "relative z-10 w-full h-full",
                              mediaAspect === "portrait" ? "object-cover" : "object-contain"
                            )}
                            autoPlay
                            playsInline
                            muted={
                              isMuted ||
                              autoplayBlocked ||
                              Boolean(currentStory?.musicMeta?.previewUrl)
                            }
                            onLoadedMetadata={(e) => {
                              const vid = e.currentTarget;
                              if (vid.videoWidth && vid.videoHeight) {
                                setMediaAspect(
                                  vid.videoWidth > vid.videoHeight ? "landscape" : "portrait"
                                );
                              }
                              const dur = vid.duration;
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
                            className={cn(
                              "relative z-10 w-full h-full",
                              mediaAspect === "portrait" ? "object-cover" : "object-contain"
                            )}
                            onLoad={(e) => {
                              const img = e.currentTarget;
                              if (img.naturalWidth && img.naturalHeight) {
                                setMediaAspect(
                                  img.naturalWidth > img.naturalHeight ? "landscape" : "portrait"
                                );
                              }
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
              </div>

              {/* Touch / Click Navigation Zones */}
              {!mediaError && !isCurrentStoryExpired && !showViewersDrawer && (
                <>
                  <div
                    className="absolute inset-y-20 left-0 w-[30%] z-20 cursor-pointer"
                    onClick={(e) => handleZoneTap("prev", e)}
                    role="button"
                    aria-label="Önceki hikâye"
                  />
                  <div
                    className="absolute inset-y-20 right-0 w-[70%] z-20 cursor-pointer"
                    onClick={(e) => handleZoneTap("next", e)}
                    role="button"
                    aria-label="Sonraki hikâye"
                  />
                </>
              )}

              {/* Subtle Tap-to-Unmute Fallback */}
              {autoplayBlocked &&
                !isMuted &&
                (currentStory.mediaType === "video" ||
                  Boolean(currentStory.musicMeta?.previewUrl)) && (
                  <div className="absolute top-[max(5rem,calc(env(safe-area-inset-top)+4.5rem))] inset-x-0 z-30 flex justify-center pointer-events-none">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        attemptUnlockBlockedAudio();
                      }}
                      className="pointer-events-auto inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-black/70 hover:bg-black/85 backdrop-blur-md border border-white/20 text-white text-xs font-semibold shadow-lg cursor-pointer transition-colors"
                    >
                      <Volume2 className="w-3.5 h-3.5 text-sky-300" />
                      <span>Sesi açmak için dokun</span>
                    </button>
                  </div>
                )}

              {/* Top Measured Contrast Scrim + Overlaid Progress & Identity Header */}
              <div className="absolute top-0 inset-x-0 z-30 bg-gradient-to-b from-black/80 via-black/38 to-transparent pb-8 pointer-events-none">
                {!isOnline && (
                  <div className="mx-3.5 mt-[max(0.5rem,env(safe-area-inset-top))] px-3 py-1.5 rounded-xl bg-amber-500/95 text-slate-950 text-xs font-bold flex items-center justify-center gap-1.5 shadow-md pointer-events-auto">
                    <WifiOff className="w-3.5 h-3.5 shrink-0" />
                    <span>İnternet bağlantısı kesildi</span>
                  </div>
                )}

                {/* Multi-Segment Story Progress Bar */}
                <div
                  className="px-3.5 pt-[max(0.65rem,env(safe-area-inset-top))] flex gap-1.5 pointer-events-auto"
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
                          if (idx === currentStoryIndex) return;
                          stopAndCleanVideo();
                          setTransitionMeta((prev) => ({
                            dir: idx > currentStoryIndex ? 1 : -1,
                            kind: "slide",
                            seq: prev.seq + 1,
                          }));
                          setCurrentStoryIndex(idx);
                        }}
                        aria-label={`${idx + 1}. hikâyeye geç`}
                        className="flex-1 py-1.5 group cursor-pointer focus:outline-none"
                      >
                        <div className="h-[3px] w-full bg-white/30 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-white rounded-full transition-[width] duration-75 ease-linear"
                            style={{ width: segWidth }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Overlaid Identity & Top Controls */}
                <div className="px-3.5 pt-0.5 flex items-center justify-between gap-2 pointer-events-auto">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleNavigateToProfile(currentUserStories.user.username);
                    }}
                    className="flex items-center gap-2.5 min-w-0 flex-1 text-left group cursor-pointer py-1 pr-2 rounded-2xl hover:bg-white/10 transition-colors"
                  >
                    <Avatar
                      url={
                        isHighlightMode && currentUserStories.highlightCoverUrl
                          ? currentUserStories.highlightCoverUrl
                          : currentUserStories.user.avatarUrl
                      }
                      name={
                        currentUserStories.highlightTitle ||
                        currentUserStories.user.displayName ||
                        currentUserStories.user.username
                      }
                      size="sm"
                      className="w-9 h-9 ring-2 ring-white/80 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-bold text-white text-sm tracking-tight truncate group-hover:underline">
                          {isHighlightMode && currentUserStories.highlightTitle
                            ? currentUserStories.highlightTitle
                            : isOwner
                            ? "Hikâyen"
                            : currentUserStories.user.displayName ||
                              currentUserStories.user.username}
                        </span>
                        {currentStory.isCloseFriends && (
                          <span
                            title="Yakın Arkadaşlar"
                            className="inline-flex items-center gap-0.5 text-[#4ade80] text-[11px] font-bold shrink-0"
                          >
                            · Yakın Arkadaşlar
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px] text-white/80 truncate">
                        <span className="truncate">@{currentUserStories.user.username}</span>
                        <span aria-hidden="true">·</span>
                        <span className="shrink-0">{formatTimeAgo(currentStory.createdAt)}</span>
                        {(currentStory.musicMeta || currentStory.musicTitle) ? (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 text-sky-300 font-semibold truncate">
                              <Music className="w-3 h-3 shrink-0" />
                              <span className="truncate">
                                {currentStory.musicMeta
                                  ? currentStory.musicMeta.title
                                  : currentStory.musicTitle}
                              </span>
                            </span>
                          </>
                        ) : isOwner && !isHighlightMode ? (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-white/70 shrink-0">{remainingHoursLabel}</span>
                          </>
                        ) : null}
                      </div>
                    </div>
                  </button>

                  {/* Top Right Action Controls */}
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setManualPause((p) => !p);
                      }}
                      aria-label={manualPause ? "Devam Ettir" : "Duraklat"}
                      className="w-10 h-10 rounded-full bg-black/30 hover:bg-black/55 backdrop-blur-sm text-white flex items-center justify-center transition-colors cursor-pointer"
                    >
                      {manualPause ? <Play className="w-4 h-4 fill-white" /> : <Pause className="w-4 h-4" />}
                    </button>

                    {(currentStory.mediaType === "video" ||
                      Boolean(currentStory.musicMeta?.previewUrl)) && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (autoplayBlocked && !isMuted) {
                            attemptUnlockBlockedAudio();
                            return;
                          }
                          setAutoplayBlocked(false);
                          setIsMuted((m) => !m);
                        }}
                        aria-label={isMuted ? "Sesi Aç" : "Sesi Kapat"}
                        className="w-10 h-10 rounded-full bg-black/30 hover:bg-black/55 backdrop-blur-sm text-white flex items-center justify-center transition-colors cursor-pointer"
                      >
                        {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                      </button>
                    )}

                    <div className="relative">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setShowMoreMenu((v) => !v);
                        }}
                        aria-label="Diğer Seçenekler"
                        aria-expanded={showMoreMenu}
                        className="w-10 h-10 rounded-full bg-black/30 hover:bg-black/55 backdrop-blur-sm text-white flex items-center justify-center transition-colors cursor-pointer"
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
                                  stopAndCleanVideo(true);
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

                            {isOwner && !isHighlightMode && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setShowMoreMenu(false);
                                    setHighlightModalMode("quick-add");
                                  }}
                                  className="w-full px-4 py-2.5 text-left text-xs font-semibold hover:bg-white/10 flex items-center gap-2.5 cursor-pointer"
                                >
                                  <Sparkles className="w-4 h-4 text-amber-400" />
                                  <span>Öne Çıkanlara Ekle</span>
                                </button>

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

                            {isOwner && isHighlightMode && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setShowMoreMenu(false);
                                    setHighlightModalMode("edit");
                                  }}
                                  className="w-full px-4 py-2.5 text-left text-xs font-semibold hover:bg-white/10 flex items-center gap-2.5 cursor-pointer"
                                >
                                  <Edit3 className="w-4 h-4 text-sky-400" />
                                  <span>Öne Çıkanı Düzenle</span>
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
                                  <span>Öne Çıkandan Kaldır</span>
                                </button>
                              </>
                            )}
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        requestClose();
                      }}
                      aria-label="Hikâyeyi Kapat"
                      className="md:hidden w-10 h-10 rounded-full bg-black/30 hover:bg-black/55 backdrop-blur-sm text-white flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Bottom Overlaid Gradient Scrim + Interactive Footer Dock */}
              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute bottom-0 inset-x-0 z-30 bg-gradient-to-t from-black/88 via-black/48 to-transparent pt-14 px-3.5 sm:px-4 pb-[max(0.85rem,calc(env(safe-area-inset-bottom)+0.35rem))] flex flex-col gap-2.5 pointer-events-none"
              >
                {visibleCaption && !mediaError && !isCurrentStoryExpired && (
                  <div className="flex justify-center pointer-events-auto">
                    <p className="max-w-[92%] px-3.5 py-1.5 rounded-2xl bg-black/55 backdrop-blur-md border border-white/15 text-white text-xs sm:text-sm font-medium text-center leading-snug shadow-lg">
                      {visibleCaption}
                    </p>
                  </div>
                )}

                {currentStory.sharedPost && !mediaError && !isCurrentStoryExpired && (
                  <div className="flex justify-center pointer-events-auto">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        stopAndCleanVideo(true);
                        onClose();
                        navigate(`/post/${currentStory.sharedPost!.postId}`);
                      }}
                      className="inline-flex items-center gap-2 px-4 min-h-[40px] rounded-full bg-white/16 hover:bg-white/25 backdrop-blur-md border border-white/20 text-white text-xs font-semibold shadow-lg active:scale-95 transition-all cursor-pointer"
                    >
                      <span>Paylaşılan gönderiyi aç</span>
                      <ExternalLink className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                    </button>
                  </div>
                )}

                {isOwner ? (
                  /* Owner Controls Dock */
                  <div className="flex flex-col gap-2 pointer-events-auto">
                    {currentUserStories.stories.length > 1 && (
                      <div className="flex items-center justify-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
                        {currentUserStories.stories.map((st, idx) => {
                          const active = idx === currentStoryIndex;
                          return (
                            <button
                              key={st.id}
                              type="button"
                              onClick={() => {
                                if (idx === currentStoryIndex) return;
                                stopAndCleanVideo();
                                setTransitionMeta((prev) => ({
                                  dir: idx > currentStoryIndex ? 1 : -1,
                                  kind: "slide",
                                  seq: prev.seq + 1,
                                }));
                                setCurrentStoryIndex(idx);
                              }}
                              aria-label={`${idx + 1}. hikâyeni seç`}
                              className={cn(
                                "relative w-8 h-11 rounded-lg overflow-hidden border-2 transition-all shrink-0 cursor-pointer",
                                active
                                  ? "border-white scale-105 shadow"
                                  : "border-white/30 opacity-60 hover:opacity-100"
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

                    <div className="flex items-center justify-between gap-2">
                      {isHighlightMode ? (
                        <button
                          type="button"
                          onClick={() => setHighlightModalMode("edit")}
                          className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-full bg-black/45 hover:bg-black/65 backdrop-blur-md border border-white/15 text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4 text-sky-300 shrink-0" />
                          <span>Öne Çıkanı Düzenle</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setShowViewersDrawer(true)}
                          className="inline-flex items-center gap-2.5 min-h-[44px] px-3.5 rounded-full bg-black/45 hover:bg-black/65 backdrop-blur-md border border-white/15 text-white transition-colors cursor-pointer min-w-0"
                        >
                          <Eye className="w-4 h-4 text-sky-300 shrink-0" />
                          <span className="text-xs sm:text-sm font-semibold tabular-nums whitespace-nowrap">
                            {viewersLoading
                              ? "Yükleniyor..."
                              : viewers.length > 0
                              ? `${viewers.length} Görüntüleyen`
                              : "Görüntüleyen yok"}
                          </span>
                          {ownerLikeCount > 0 && (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-400 tabular-nums shrink-0">
                              <Heart className="w-3 h-3 fill-rose-400" />
                              {ownerLikeCount}
                            </span>
                          )}
                        </button>
                      )}

                      <div className="flex items-center gap-1.5 shrink-0">
                        {!isHighlightMode && (
                          <button
                            type="button"
                            onClick={() => setHighlightModalMode("quick-add")}
                            aria-label="Öne Çıkar"
                            title="Öne Çıkanlara Ekle"
                            className="min-w-[44px] min-h-[44px] px-3.5 rounded-full bg-black/45 hover:bg-black/65 backdrop-blur-md border border-white/15 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <Sparkles className="w-4 h-4 text-amber-300" />
                            <span>Öne Çıkar</span>
                          </button>
                        )}

                        {!isHighlightMode && (
                          <button
                            type="button"
                            onClick={() => {
                              setIsPaused(true);
                              openStoryCreate();
                            }}
                            aria-label="Yeni Hikâye Ekle"
                            title="Yeni Hikâye Ekle"
                            className="min-w-[44px] min-h-[44px] px-3.5 rounded-full bg-black/45 hover:bg-black/65 backdrop-blur-md border border-white/15 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <Plus className="w-4 h-4" />
                            <span className="hidden sm:inline">Yeni Ekle</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={handleDelete}
                          disabled={isDeleting}
                          aria-label={isHighlightMode ? "Öne Çıkandan Kaldır" : "Hikâyeyi Sil"}
                          title={isHighlightMode ? "Öne Çıkandan Kaldır" : "Hikâyeyi Sil"}
                          className="w-11 h-11 rounded-full bg-black/45 hover:bg-rose-500/30 backdrop-blur-md border border-white/15 text-rose-300 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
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
                  /* Viewer Bottom Bar */
                  <div className="flex flex-col gap-2 pointer-events-auto">
                    <AnimatePresence>
                      {isReplyFocused && (
                        <motion.div
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: 8 }}
                          transition={{ duration: 0.14 }}
                          className="flex items-center justify-center gap-2 py-1"
                        >
                          {QUICK_REACTIONS.map(({ id, label, reply, Icon, color }) => (
                            <button
                              key={id}
                              type="button"
                              disabled={isSendingReply}
                              onClick={() => handleSendReply(reply)}
                              title={label}
                              aria-label={`${label} tepkisi gönder`}
                              className={cn(
                                "w-11 h-11 rounded-2xl bg-black/65 hover:bg-black/80 backdrop-blur-md border border-white/20 flex items-center justify-center active:scale-90 transition-transform cursor-pointer shadow-md",
                                color
                              )}
                            >
                              <Icon className={cn("w-5 h-5", id === "heart" && "fill-current")} />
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
                          className="w-full h-11 pl-4 pr-11 rounded-full bg-black/45 backdrop-blur-md border border-white/25 text-white text-xs sm:text-sm placeholder:text-white/65 focus:outline-none focus:border-white/55 focus:ring-2 focus:ring-white/20 transition-all"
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

                      {!isHighlightMode && (
                        <button
                          type="button"
                          onClick={handleToggleLike}
                          disabled={isTogglingLike || isCurrentStoryExpired}
                          aria-label={isCurrentStoryLiked ? "Beğeniyi Kaldır" : "Hikâyeyi Beğen"}
                          aria-pressed={isCurrentStoryLiked}
                          className={cn(
                            "w-11 h-11 rounded-full backdrop-blur-md border flex items-center justify-center transition-all active:scale-90 cursor-pointer shrink-0",
                            isCurrentStoryLiked
                              ? "bg-rose-500/25 border-rose-400/60 text-rose-400"
                              : "bg-black/45 border-white/20 text-white hover:bg-black/65"
                          )}
                        >
                          <Heart
                            className={cn(
                              "w-5 h-5 transition-transform",
                              isCurrentStoryLiked && "fill-rose-500 scale-110"
                            )}
                          />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={handleShareStory}
                        aria-label="Hikâyeyi Paylaş"
                        className="w-11 h-11 rounded-full bg-black/45 hover:bg-black/65 backdrop-blur-md border border-white/20 text-white flex items-center justify-center transition-all active:scale-90 cursor-pointer shrink-0"
                      >
                        <Share2 className="w-4.5 h-4.5" />
                      </button>
                    </form>
                  </div>
                )}
              </div>

              {/* Dedicated Story Owner Viewers & Analytics Drawer */}
              {isOwner && !isHighlightMode && (
                <StoryOwnerDrawer
                  isOpen={showViewersDrawer}
                  onClose={() => setShowViewersDrawer(false)}
                  viewers={viewers}
                  likeCount={ownerLikeCount}
                  loading={viewersLoading}
                  error={viewersError}
                  onRetry={() => fetchOwnerStoryViews(currentStory.id)}
                  storyCreatedAt={currentStory.createdAt}
                  storyExpiresAt={currentStory.expiresAt || currentStory.createdAt}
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
            </motion.div>

            {/* Desktop Next Button */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleNext();
              }}
              aria-label="Sonraki Hikâye"
              className="hidden md:flex w-11 h-11 rounded-full bg-white/12 hover:bg-white/22 active:scale-95 text-white border border-white/15 items-center justify-center transition-all shrink-0 cursor-pointer shadow-lg"
            >
              <ChevronRight className="w-5 h-5" />
            </button>

            {/* Desktop Next Group Card */}
            <div className="hidden md:flex items-center justify-start w-[200px] lg:w-[230px] shrink-0">
              {nextUserGroup && nextUserGroup.stories[0] && (
                <motion.button
                  key={`next-${nextUserGroup.highlightId || nextUserGroup.userId}`}
                  type="button"
                  initial={{ opacity: 0, x: 16 }}
                  animate={{ opacity: 0.65, x: 0 }}
                  whileHover={{ opacity: 0.95, scale: 1.02 }}
                  whileTap={{ scale: 0.96 }}
                  transition={{ duration: 0.22 }}
                  onClick={() => jumpToUserGroup(currentUserIndex + 1)}
                  aria-label={`${
                    nextUserGroup.highlightTitle ||
                    nextUserGroup.user.displayName ||
                    nextUserGroup.user.username
                  } hikâyesine geç`}
                  className="group relative w-full aspect-[9/16] max-h-[62dvh] rounded-3xl overflow-hidden bg-slate-900 border border-white/12 cursor-pointer shadow-2xl text-left"
                >
                  {nextUserGroup.stories[0].mediaType === "video" ? (
                    <div className="w-full h-full bg-gradient-to-br from-slate-800 to-slate-950" />
                  ) : (
                    <img
                      src={nextUserGroup.highlightCoverUrl || nextUserGroup.stories[0].mediaUrl}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  )}
                  <div className="absolute inset-0 bg-black/50 group-hover:bg-black/35 transition-colors flex flex-col items-center justify-center p-4 text-center gap-2.5">
                    <Avatar
                      url={nextUserGroup.highlightCoverUrl || nextUserGroup.user.avatarUrl}
                      name={
                        nextUserGroup.highlightTitle ||
                        nextUserGroup.user.displayName ||
                        nextUserGroup.user.username
                      }
                      size="md"
                      className="w-12 h-12 ring-2 ring-sky-400 shadow-lg"
                    />
                    <div className="min-w-0 w-full">
                      <p className="text-xs font-bold text-white truncate">
                        {nextUserGroup.highlightTitle ||
                          nextUserGroup.user.displayName ||
                          nextUserGroup.user.username}
                      </p>
                      <p className="text-[11px] text-white/70 truncate">
                        @{nextUserGroup.user.username}
                      </p>
                    </div>
                  </div>
                </motion.button>
              )}
            </div>
          </div>

          {/* Subtle Desktop Keyboard Navigation Legend */}
          <div className="hidden md:flex items-center justify-center gap-3 pb-3 text-[11px] text-white/45 shrink-0 pointer-events-none">
            <span>← / → Geçiş</span>
            <span aria-hidden="true">·</span>
            <span>Boşluk Duraklat</span>
            <span aria-hidden="true">·</span>
            <span>Esc Kapat</span>
          </div>

          {/* Quick-Add or Edit Highlight Modal inside StoryViewer */}
          {isOwner && (
            <HighlightModal
              isOpen={Boolean(highlightModalMode)}
              onClose={() => setHighlightModalMode(null)}
              mode={highlightModalMode === "edit" ? "edit" : "quick-add"}
              initialStoryId={highlightModalMode === "quick-add" ? currentStory.id : null}
              existingHighlight={
                highlightModalMode === "edit" ? currentUserStories.highlightData || null : null
              }
              userId={currentUser?.id}
              onSaved={() => {
                onHighlightUpdated?.();
              }}
            />
          )}
        </motion.div>,
        document.body
      )
    : null;
}
