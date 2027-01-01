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
  BarChart2,
  AtSign,
  Download,
  Archive,
  Flag,
  SmilePlus,
} from "lucide-react";
import { Avatar } from "./ui/Avatar";
import { VerifiedBadge } from "./VerifiedBadge";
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
import { ReportDialog } from "./ReportDialog";

// Short-lived in-memory cache for lazy-fetched Story Owner activity/viewers (avoids redundant API hits)
interface CachedStoryViewsEntry {
  viewers: StoryViewerUser[];
  totalViews: number;
  uniqueViewers: number;
  likeCount: number;
  expiresAt: number;
}
const STORY_VIEWS_CACHE_TTL_MS = 45_000;
const STORY_VIEWS_CACHE_MAX = 40;
const storyViewsMemoryCache = new Map<number, CachedStoryViewsEntry>();

function readStoryViewsCache(storyId: number): CachedStoryViewsEntry | null {
  const entry = storyViewsMemoryCache.get(storyId);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    storyViewsMemoryCache.delete(storyId);
    return null;
  }
  return entry;
}

function writeStoryViewsCache(storyId: number, data: Omit<CachedStoryViewsEntry, "expiresAt">): void {
  if (storyViewsMemoryCache.size >= STORY_VIEWS_CACHE_MAX) {
    const oldestKey = storyViewsMemoryCache.keys().next().value;
    if (oldestKey !== undefined) storyViewsMemoryCache.delete(oldestKey);
  }
  storyViewsMemoryCache.set(storyId, {
    ...data,
    expiresAt: Date.now() + STORY_VIEWS_CACHE_TTL_MS,
  });
}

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
    isVerified?: boolean;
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

// Ultra-lightweight GPU-composited slide transitions (transform X + opacity ONLY, zero heavy 3D perspective)
const storyStageVariants = {
  enter: (meta: TransitionMeta) => ({
    x: meta.dir > 0 ? "100%" : "-100%",
    opacity: meta.kind === "cube" ? 0.6 : 0.92,
    zIndex: 20,
  }),
  center: {
    x: "0%",
    opacity: 1,
    zIndex: 20,
  },
  exit: (meta: TransitionMeta) => ({
    x: meta.dir > 0 ? "-24%" : "24%",
    opacity: 0.35,
    zIndex: 10,
  }),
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
  const [ownerTotalViews, setOwnerTotalViews] = useState<number>(0);
  const [ownerUniqueViewers, setOwnerUniqueViewers] = useState<number>(0);
  const [viewersLoading, setViewersLoading] = useState(false);
  const [viewersError, setViewersError] = useState<string | null>(null);
  const [ownerLikeCount, setOwnerLikeCount] = useState(0);
  const [showViewersDrawer, setShowViewersDrawer] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [showOwnerBottomMenu, setShowOwnerBottomMenu] = useState(false);
  const [showReportDialog, setShowReportDialog] = useState(false);
  const [showQuickReactions, setShowQuickReactions] = useState(false);
  const [isTabHidden, setIsTabHidden] = useState<boolean>(() =>
    typeof document !== "undefined" ? document.hidden : false
  );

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

  const replyInputRef = useRef<HTMLInputElement | null>(null);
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

  // Strict numeric session ownership check: compares authenticated user.id against active story & group owner ID
  const resolvedStoryOwnerId = useMemo(() => {
    const rawId =
      currentStory?.user?.id ??
      currentUserStories?.userId ??
      currentUserStories?.user?.id;
    const parsed = Number(rawId);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  }, [currentStory?.user?.id, currentUserStories?.userId, currentUserStories?.user?.id]);

  const isOwner = useMemo(() => {
    if (!isAuthenticated || !currentUser || currentUser.id == null || resolvedStoryOwnerId === null) {
      return false;
    }
    const sessionUserId = Number(currentUser.id);
    if (!Number.isFinite(sessionUserId) || sessionUserId <= 0) {
      return false;
    }
    return sessionUserId === resolvedStoryOwnerId;
  }, [isAuthenticated, currentUser, resolvedStoryOwnerId]);

  const isCurrentStoryExpired = Boolean(
    !isHighlightMode &&
      currentStory?.expiresAt &&
      new Date(currentStory.expiresAt).getTime() <= Date.now()
  );
  const isCurrentStoryLiked = Boolean(currentStory && likedStoryIds.has(currentStory.id));

  const stopAndCleanVideo = useCallback((releaseStreams = false) => {
    const vid = videoRef.current;
    if (vid) {
      try {
        vid.pause();
        vid.currentTime = 0;
        if (releaseStreams) {
          vid.removeAttribute("src");
          vid.load();
        }
      } catch {}
    }
    const audio = getStoryAudioElement();
    if (audio) {
      try {
        audio.pause();
        if (releaseStreams) {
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

  // Network online/offline + Document visibility pause listeners
  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    const onVisibilityChange = () => setIsTabHidden(document.hidden);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      document.removeEventListener("visibilitychange", onVisibilityChange);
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

  const fetchOwnerStoryViews = useCallback(async (storyId: number, forceRefresh = false) => {
    if (!forceRefresh) {
      const cached = readStoryViewsCache(storyId);
      if (cached) {
        setViewers(cached.viewers);
        setOwnerTotalViews(cached.totalViews);
        setOwnerUniqueViewers(cached.uniqueViewers);
        setOwnerLikeCount(cached.likeCount);
        setViewersError(null);
        setViewersLoading(false);
        return;
      }
    }

    setViewersLoading(true);
    setViewersError(null);
    try {
      const res = await fetchApi(`/stories/${storyId}/views`);
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Görüntülenme bilgileri alınamadı.");
      }
      const list = Array.isArray(json.data) ? json.data : [];
      const totalViewsVal =
        typeof json.meta?.totalViews === "number" ? json.meta.totalViews : list.length;
      const uniqueViewersVal =
        typeof json.meta?.uniqueViewers === "number" ? json.meta.uniqueViewers : list.length;
      const likeCountVal =
        typeof json.meta?.likeCount === "number" ? json.meta.likeCount : ownerLikeCount;

      setViewers(list);
      setOwnerTotalViews(totalViewsVal);
      setOwnerUniqueViewers(uniqueViewersVal);
      setOwnerLikeCount(likeCountVal);
      writeStoryViewsCache(storyId, {
        viewers: list,
        totalViews: totalViewsVal,
        uniqueViewers: uniqueViewersVal,
        likeCount: likeCountVal,
      });
    } catch (err: any) {
      setViewersError(err?.message || "Görüntüleyenler yüklenirken bir hata oluştu.");
    } finally {
      setViewersLoading(false);
    }
  }, [ownerLikeCount]);

  // Lazy trigger for Hareketler / İstatistik drawer — ONLY fetches on explicit owner interaction
  const openOwnerActivityDrawer = useCallback(() => {
    if (!isOwner || isHighlightMode || !currentStory) return;
    setShowOwnerBottomMenu(false);
    setShowMoreMenu(false);
    setShowViewersDrawer(true);
    void fetchOwnerStoryViews(currentStory.id, false);
  }, [isOwner, isHighlightMode, currentStory, fetchOwnerStoryViews]);

  // Reset & hydrate when currentStory changes (ZERO automatic /views fetch on mount!)
  useEffect(() => {
    if (!currentStory || !currentUserStories) return;

    setMediaLoading(true);
    setMediaError(null);
    setMediaAspect("portrait");
    setProgress(0);
    setManualPause(false);
    setIsPaused(false);
    setShowMoreMenu(false);
    setShowOwnerBottomMenu(false);
    setShowQuickReactions(false);
    videoDurationMsRef.current = IMAGE_STORY_DURATION_MS;

    if (currentStory.isLiked) {
      setLikedStoryIds((prev) => {
        if (prev.has(currentStory.id)) return prev;
        const next = new Set(prev);
        next.add(currentStory.id);
        return next;
      });
    }

    // Record view only for viewers watching an active 24h story (never for own stories)
    if (!isHighlightMode && isAuthenticated && !isCurrentStoryExpired) {
      if (!isOwner) {
        fetchApi(`/stories/${currentStory.id}/view`, { method: "POST" }).catch(() => {});
      }
      onStoryViewed?.(currentStory.id, currentUserStories.userId);
    }

    if (isOwner && !isHighlightMode) {
      const cached = readStoryViewsCache(currentStory.id);
      if (cached) {
        setViewers(cached.viewers);
        setOwnerTotalViews(cached.totalViews);
        setOwnerUniqueViewers(cached.uniqueViewers);
        setOwnerLikeCount(cached.likeCount);
      } else {
        setViewers([]);
        setOwnerTotalViews(currentStory.viewCount || 0);
        setOwnerUniqueViewers(currentStory.viewCount || 0);
        setOwnerLikeCount(currentStory.likeCount || 0);
      }
      setViewersError(null);
      setViewersLoading(false);
    } else {
      setViewers([]);
      setOwnerTotalViews(0);
      setOwnerUniqueViewers(0);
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
  ]);

  // Lightweight preview prefetch ONLY for the immediate next image story (never preloads video streams)
  useEffect(() => {
    if (!currentUserStories) return;
    const nextStoryInGroup = currentUserStories.stories[currentStoryIndex + 1];
    const nextGroupFirstStory = usersWithStories[currentUserIndex + 1]?.stories?.[0];
    const nextCandidate = nextStoryInGroup || nextGroupFirstStory;
    if (!nextCandidate || nextCandidate.mediaType !== "image" || !nextCandidate.mediaUrl) {
      return;
    }
    const img = new Image();
    img.decoding = "async";
    img.referrerPolicy = "no-referrer";
    img.src = nextCandidate.mediaUrl;
  }, [currentUserIndex, currentStoryIndex, currentUserStories, usersWithStories]);

  const storyInteractionPaused =
    isPaused ||
    manualPause ||
    isTabHidden ||
    isDraggingDismiss ||
    isClosing ||
    Boolean(mediaError) ||
    isCurrentStoryExpired ||
    showViewersDrawer ||
    showMoreMenu ||
    showOwnerBottomMenu ||
    showReportDialog ||
    showQuickReactions ||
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
      if (absY > 14 && absY > absX * 1.15) {
        start.axis = "vertical";
        if (dy > 0) {
          setIsDraggingDismiss(true);
        }
      } else if (absX > 14 && absX > absY * 1.2) {
        start.axis = "horizontal";
      }
    }

    if (start.axis === "vertical") {
      if (dy > 0) {
        setIsDraggingDismiss(true);
        setDragY(dy);
      } else {
        setDragY(0);
      }
    } else if (start.axis === "horizontal") {
      // Subtle horizontal swipe feedback before story group transition triggers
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
      // Swipe-down to dismiss
      if (dy > 110 || (dy > 55 && velocityY > 0.5)) {
        swipedRef.current = true;
        requestClose({ bySwipe: true });
        return;
      }
      // Swipe-up in Owner Mode opens viewers sheet lazily
      if (dy < -55 && isOwner && !isHighlightMode) {
        swipedRef.current = true;
        openOwnerActivityDrawer();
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
        toast.success("Hikâye bağlantısı panoya kopyalandı.");
      }
    } catch {
      try {
        await navigator.clipboard.writeText(shareUrl);
        toast.success("Bağlantı panoya kopyalandı.");
      } catch {}
    }
  };

  const handleDownloadStoryMedia = async () => {
    if (!currentStory?.mediaUrl) return;
    try {
      const a = document.createElement("a");
      a.href = currentStory.mediaUrl;
      a.download = `gencsosyal-hikaye-${currentStory.id}.${
        currentStory.mediaType === "video" ? "mp4" : "jpg"
      }`;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      toast.success("Hikâye indiriliyor.");
    } catch {
      toast.error("Medya indirilemedi.");
    }
  };

  const handleSendOwnerDmShare = async () => {
    if (!currentUserStories) return;
    const shareUrl = `${window.location.origin}/profile/${currentUserStories.user.username}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch {}
    stopAndCleanVideo(true);
    onClose();
    navigate("/messages");
    toast.success("Hikâye bağlantısı kopyalandı — sohbet seçip gönderebilirsin.");
  };

  const handleOwnerMentionShortcut = async () => {
    if (!currentUserStories) return;
    const handleText = `@${currentUserStories.user.username}`;
    try {
      await navigator.clipboard.writeText(handleText);
      toast.success(`${handleText} bahsetme etiketi kopyalandı.`);
    } catch {
      toast.info(`Bahsetme etiketi: ${handleText}`);
    }
  };

  const handleToggleLike = async () => {
    if (!currentStory || isHighlightMode || isOwner) return;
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
    if (!currentStory || !currentUserStories || isOwner) return;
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
    if (!currentStory || !currentUserStories || !isOwner) return;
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
            className="fixed inset-0 z-[9999] bg-black flex items-center justify-center p-6 text-white"
            role="dialog"
            aria-modal="true"
          >
            <div className="max-w-sm w-full rounded-2xl bg-[#121418] border border-white/[0.09] p-6 text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-[#1A1D24] flex items-center justify-center mx-auto">
                <AlertCircle className="w-6 h-6 text-amber-400" />
              </div>
              <h3 className="text-base font-bold text-[#F5F7FA]">Hikâye Bulunamadı</h3>
              <p className="text-xs text-[#8E96A4] leading-relaxed">
                Bu hikâye silinmiş veya 24 saatlik görüntülenme süresi sona ermiş olabilir.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="w-full min-h-[44px] rounded-full bg-white text-black text-xs font-bold cursor-pointer"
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
          className="fixed inset-0 w-screen h-[100dvh] z-[9999] bg-black flex flex-col items-center justify-center select-none overflow-hidden"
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
          {/* Desktop Top Bar — Pure OLED Minimal */}
          <div className="hidden md:flex items-center justify-between w-full px-6 lg:px-10 pt-4 pb-1 shrink-0 pointer-events-none">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#121418] border border-white/[0.09] text-xs font-bold tracking-tight text-[#F5F7FA] pointer-events-auto">
              <span className="w-2 h-2 rounded-full bg-[#1D9BF0]" />
              <span>
                {isHighlightMode
                  ? "Öne Çıkan Hikâyeler"
                  : isOwner
                  ? "Hikâyen"
                  : "Genç Sosyal Hikâyeler"}
              </span>
            </div>
            <button
              type="button"
              onClick={() => requestClose()}
              aria-label="Hikâye ekranını kapat"
              className="w-10 h-10 rounded-full bg-[#121418] hover:bg-[#1A1D24] border border-white/[0.09] text-[#F5F7FA] flex items-center justify-center transition-colors pointer-events-auto cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Responsive Stage Row: Desktop Flanking Previews + Active 9:16 OLED Frame */}
          <div className="flex-1 min-h-0 w-full flex items-center justify-center md:gap-5 lg:gap-7 md:px-6 md:pb-3">
            {/* Desktop Previous Group Card */}
            <div className="hidden md:flex items-center justify-end w-[196px] lg:w-[224px] shrink-0">
              {prevUserGroup && prevUserGroup.stories[0] && (
                <motion.button
                  key={`prev-${prevUserGroup.highlightId || prevUserGroup.userId}`}
                  type="button"
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 0.62, x: 0 }}
                  whileHover={{ opacity: 0.94, scale: 1.02 }}
                  whileTap={{ scale: 0.97 }}
                  transition={{ duration: 0.18 }}
                  onClick={() => jumpToUserGroup(currentUserIndex - 1)}
                  aria-label={`${
                    prevUserGroup.highlightTitle ||
                    prevUserGroup.user.displayName ||
                    prevUserGroup.user.username
                  } hikâyesine geç`}
                  className="group relative w-full aspect-[9/16] max-h-[60dvh] rounded-2xl overflow-hidden bg-[#121418] border border-white/[0.09] cursor-pointer text-left"
                >
                  {prevUserGroup.stories[0].mediaType === "video" ? (
                    <div className="w-full h-full bg-[#121418]" />
                  ) : (
                    <img
                      src={prevUserGroup.highlightCoverUrl || prevUserGroup.stories[0].mediaUrl}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  )}
                  <div className="absolute inset-0 bg-black/55 group-hover:bg-black/40 transition-colors flex flex-col items-center justify-center p-4 text-center gap-2">
                    <Avatar
                      url={prevUserGroup.highlightCoverUrl || prevUserGroup.user.avatarUrl}
                      name={
                        prevUserGroup.highlightTitle ||
                        prevUserGroup.user.displayName ||
                        prevUserGroup.user.username
                      }
                      size="md"
                      className="w-11 h-11 ring-2 ring-[#1D9BF0]"
                    />
                    <div className="min-w-0 w-full">
                      <p className="text-xs font-bold text-[#F5F7FA] truncate">
                        {prevUserGroup.highlightTitle ||
                          prevUserGroup.user.displayName ||
                          prevUserGroup.user.username}
                      </p>
                      <p className="text-[11px] text-[#8E96A4] truncate">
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
              className="hidden md:flex w-10 h-10 rounded-full bg-[#121418] hover:bg-[#1A1D24] border border-white/[0.09] active:scale-95 disabled:opacity-20 disabled:pointer-events-none text-[#F5F7FA] items-center justify-center transition-colors shrink-0 cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            {/* Main 9:16 Pure OLED Stage: Rounded Canvas + Pure Black Bottom Action Bar */}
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
                  ? { duration: 0.2, ease: [0.32, 0, 0.67, 0] }
                  : prefersReducedMotion
                  ? { duration: 0.14 }
                  : { type: "spring", stiffness: 320, damping: 28, mass: 0.8 }
              }
              onClick={(e) => e.stopPropagation()}
              style={{
                transformOrigin: "center center",
              }}
              className="relative w-full h-[100dvh] md:h-[min(88dvh,840px)] md:w-[calc(min(88dvh,840px)*9/16)] md:min-w-[360px] md:max-w-[440px] flex flex-col overflow-hidden bg-black md:rounded-[20px] md:border md:border-white/[0.10] will-change-transform"
            >
              {/* 1. Softly Rounded (18px) Media Canvas */}
              <div
                onPointerDown={handlePointerDownStage}
                onPointerUp={handlePointerUpStage}
                onPointerCancel={handlePointerUpStage}
                onPointerLeave={handlePointerUpStage}
                onTouchStart={handleTouchStartStage}
                onTouchMove={handleTouchMoveStage}
                onTouchEnd={handleTouchEndStage}
                className="relative flex-1 min-h-0 w-full rounded-[18px] overflow-hidden bg-black mt-[env(safe-area-inset-top,0px)] md:mt-0"
              >
              {/* Full-Bleed Center Story Media Canvas with Lightweight Slide Transitions */}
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
                      <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 z-30 bg-black/90">
                        <Loader2 className="w-6 h-6 animate-spin text-[#1D9BF0]" />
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
                            ? { duration: 0.12 }
                            : { duration: 0.22, ease: [0.22, 1, 0.36, 1] }
                        }
                        className="absolute inset-0 w-full h-full flex items-center justify-center bg-black will-change-transform overflow-hidden"
                      >
                        {currentStory.mediaType === "video" ? (
                          <video
                            ref={videoRef}
                            id={`video-${currentStory.id}`}
                            src={currentStory.mediaUrl}
                            preload="metadata"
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
                      className="pointer-events-auto gs-story-glass inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full hover:border-[#3478F6]/60 text-[#F5F7FA] text-xs font-semibold cursor-pointer transition-colors"
                    >
                      <Volume2 className="w-3.5 h-3.5 text-sky-300" />
                      <span>Sesi açmak için dokun</span>
                    </button>
                  </div>
                )}

              {/* Top Subtle Readability Gradient + Progress Bars + Mode-Specific Header */}
              <div className="absolute top-0 inset-x-0 z-30 bg-gradient-to-b from-black/70 via-black/25 to-transparent pb-8 pointer-events-none">
                {!isOnline && (
                  <div className="mx-3 mt-2 px-3 py-1.5 rounded-xl bg-amber-500/95 text-black text-xs font-bold flex items-center justify-center gap-1.5 pointer-events-auto">
                    <WifiOff className="w-3.5 h-3.5 shrink-0" />
                    <span>İnternet bağlantısı kesildi</span>
                  </div>
                )}

                {/* Multi-Segment Ultra-Thin GPU Progress Bars */}
                <div
                  className="px-3 pt-2.5 pointer-events-auto"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(progress)}
                  aria-label={`Hikâye ${currentStoryIndex + 1} / ${currentUserStories.stories.length}`}
                >
                  <div className="flex gap-1">
                    {currentUserStories.stories.map((story, idx) => {
                      const scaleVal =
                        idx < currentStoryIndex
                          ? 1
                          : idx === currentStoryIndex
                          ? Math.max(0, Math.min(1, progress / 100))
                          : 0;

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
                          <div className="h-[2px] w-full bg-white/30 rounded-full overflow-hidden">
                            <div
                              className="h-full w-full rounded-full origin-left will-change-transform bg-white"
                              style={{ transform: `scaleX(${scaleVal})` }}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Mode-Specific Top Identity Bar */}
                <div className="px-3 pt-1 flex items-center justify-between gap-2 pointer-events-auto">
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    {/* Avatar: Owner mode gets (+) quick-add story badge on corner */}
                    <div className="relative shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleNavigateToProfile(currentUserStories.user.username);
                        }}
                        aria-label={`${currentUserStories.user.username} profiline git`}
                        className="block rounded-full cursor-pointer"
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
                          className="w-9 h-9 ring-1 ring-white/25"
                        />
                      </button>

                      {isOwner && !isHighlightMode && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setIsPaused(true);
                            openStoryCreate();
                          }}
                          aria-label="Hızlı yeni hikâye ekle"
                          title="Yeni hikâye ekle"
                          className="absolute -bottom-0.5 -right-0.5 w-[18px] h-[18px] rounded-full bg-[#1D9BF0] text-white border-[2px] border-black flex items-center justify-center cursor-pointer active:scale-90 transition-transform"
                        >
                          <Plus className="w-2.5 h-2.5 stroke-[3]" />
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleNavigateToProfile(currentUserStories.user.username);
                      }}
                      className="min-w-0 flex-1 text-left group cursor-pointer"
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-bold text-white text-[13.5px] tracking-tight truncate group-hover:text-[#1D9BF0] transition-colors">
                          {isHighlightMode && currentUserStories.highlightTitle
                            ? currentUserStories.highlightTitle
                            : currentUserStories.user.username}
                        </span>
                        {currentUserStories.user.isVerified && (
                          <VerifiedBadge
                            iconClassName="w-3.5 h-3.5 text-[#1D9BF0] shrink-0"
                            withModal={false}
                          />
                        )}
                        <span className="text-[12px] text-white/55 font-medium shrink-0">
                          {formatTimeAgo(currentStory.createdAt)}
                        </span>
                      </div>

                      {/* Music or Content Tag Subline */}
                      {(currentStory.musicMeta ||
                        currentStory.musicTitle ||
                        currentStory.isCloseFriends ||
                        (isOwner && !isHighlightMode)) && (
                        <div className="flex items-center gap-1.5 text-[11px] text-white/75 truncate leading-tight mt-0.5">
                          {(currentStory.musicMeta || currentStory.musicTitle) && (
                            <span className="inline-flex items-center gap-1 text-white/90 font-medium truncate">
                              <Music className="w-3 h-3 text-[#1D9BF0] shrink-0" />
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
                          )}
                          {currentStory.isCloseFriends && (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded-full bg-emerald-500/25 text-emerald-300 text-[10px] font-bold shrink-0 leading-none">
                              Yakın Arkadaşlar
                            </span>
                          )}
                          {isOwner &&
                            !isHighlightMode &&
                            !currentStory.musicMeta &&
                            !currentStory.musicTitle &&
                            !currentStory.isCloseFriends && (
                              <span className="text-white/55 shrink-0">{remainingHoursLabel}</span>
                            )}
                        </div>
                      )}
                    </button>
                  </div>

                  {/* Top Right Minimal Controls */}
                  <div className="flex items-center gap-1 shrink-0">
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
                        aria-label={isMuted ? "Sesi Aç" : "Sessize Al"}
                        className="w-8.5 h-8.5 rounded-full hover:bg-white/10 text-white flex items-center justify-center transition-colors cursor-pointer"
                      >
                        {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                      </button>
                    )}

                    {/* Minimal Top Menu (Viewer: Şikâyet Et, Sessize Al, Kapat) */}
                    {!isOwner && (
                      <div className="relative">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setShowMoreMenu((v) => !v);
                          }}
                          aria-label="Hikâye menüsü"
                          aria-expanded={showMoreMenu}
                          className="w-8.5 h-8.5 rounded-full hover:bg-white/10 text-white flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <MoreHorizontal className="w-5 h-5" />
                        </button>

                        <AnimatePresence>
                          {showMoreMenu && (
                            <motion.div
                              initial={{ opacity: 0, scale: 0.96, y: -4 }}
                              animate={{ opacity: 1, scale: 1, y: 0 }}
                              exit={{ opacity: 0, scale: 0.96, y: -4 }}
                              transition={{ duration: 0.12 }}
                              onClick={(e) => e.stopPropagation()}
                              className="absolute right-0 mt-1.5 w-48 rounded-2xl bg-[#121418] border border-white/[0.11] py-1.5 z-50 text-[#F5F7FA]"
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setShowMoreMenu(false);
                                  if (!isAuthenticated) {
                                    openModal();
                                    return;
                                  }
                                  setShowReportDialog(true);
                                }}
                                className="w-full px-3.5 py-2.5 text-left text-xs font-semibold text-[#F4212E] hover:bg-[#F4212E]/12 flex items-center gap-2.5 cursor-pointer"
                              >
                                <Flag className="w-4 h-4" />
                                <span>Şikâyet Et</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  setShowMoreMenu(false);
                                  setAutoplayBlocked(false);
                                  setIsMuted((m) => !m);
                                }}
                                className="w-full px-3.5 py-2.5 text-left text-xs font-semibold hover:bg-white/[0.07] flex items-center gap-2.5 cursor-pointer"
                              >
                                {isMuted ? (
                                  <Volume2 className="w-4 h-4 text-[#1D9BF0]" />
                                ) : (
                                  <VolumeX className="w-4 h-4 text-[#8E96A4]" />
                                )}
                                <span>{isMuted ? "Sesi Aç" : "Sessize Al"}</span>
                              </button>

                              {currentStory.sharedPost && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setShowMoreMenu(false);
                                    stopAndCleanVideo(true);
                                    onClose();
                                    navigate(`/post/${currentStory.sharedPost!.postId}`);
                                  }}
                                  className="w-full px-3.5 py-2.5 text-left text-xs font-semibold hover:bg-white/[0.07] flex items-center gap-2.5 cursor-pointer"
                                >
                                  <ExternalLink className="w-4 h-4 text-[#1D9BF0]" />
                                  <span>Gönderiyi Gör</span>
                                </button>
                              )}

                              <div className="my-1 border-t border-white/[0.08]" />

                              <button
                                type="button"
                                onClick={() => {
                                  setShowMoreMenu(false);
                                  requestClose();
                                }}
                                className="w-full px-3.5 py-2.5 text-left text-xs font-semibold text-[#8E96A4] hover:bg-white/[0.07] hover:text-white flex items-center gap-2.5 cursor-pointer"
                              >
                                <X className="w-4 h-4" />
                                <span>Kapat</span>
                              </button>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setManualPause((p) => !p);
                      }}
                      aria-label={manualPause ? "Devam Ettir" : "Duraklat"}
                      className="w-8.5 h-8.5 rounded-full hover:bg-white/10 text-white flex items-center justify-center transition-colors cursor-pointer"
                    >
                      {manualPause ? <Play className="w-4 h-4 fill-white" /> : <Pause className="w-4 h-4" />}
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        requestClose();
                      }}
                      aria-label="Hikâyeyi Kapat"
                      className="w-8.5 h-8.5 rounded-full hover:bg-white/10 text-white flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Caption & Shared Post Link inside Bottom of Media Canvas */}
              {(visibleCaption || currentStory.sharedPost) && !mediaError && !isCurrentStoryExpired && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="absolute bottom-0 inset-x-0 z-30 bg-gradient-to-t from-black/75 via-black/30 to-transparent pt-10 px-3.5 pb-3.5 flex flex-col gap-2 pointer-events-none"
                >
                  {visibleCaption && (
                    <div className="flex justify-center pointer-events-auto">
                      <p className="max-w-[92%] px-3.5 py-1.5 rounded-2xl bg-black/70 border border-white/[0.10] text-white text-xs sm:text-sm font-medium text-center leading-snug break-words">
                        {visibleCaption}
                      </p>
                    </div>
                  )}

                  {currentStory.sharedPost && (
                    <div className="flex justify-center pointer-events-auto">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          stopAndCleanVideo(true);
                          onClose();
                          navigate(`/post/${currentStory.sharedPost!.postId}`);
                        }}
                        className="bg-black/75 border border-white/[0.14] hover:border-[#1D9BF0]/60 inline-flex items-center gap-2 px-4 min-h-[38px] rounded-full text-white text-xs font-semibold active:scale-95 transition-colors cursor-pointer"
                      >
                        <span>Paylaşılan gönderiyi aç</span>
                        <ExternalLink className="w-3.5 h-3.5 text-[#1D9BF0] shrink-0" />
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Mobile Story Owner Viewers Bottom Sheet (scoped neatly over canvas) */}
              {isOwner && !isHighlightMode && !isDesktop && (
                <StoryOwnerDrawer
                  layout="sheet"
                  isOpen={showViewersDrawer}
                  onClose={() => setShowViewersDrawer(false)}
                  viewers={viewers}
                  totalViews={ownerTotalViews}
                  uniqueViewersCount={ownerUniqueViewers}
                  likeCount={ownerLikeCount}
                  loading={viewersLoading}
                  error={viewersError}
                  onRetry={() => fetchOwnerStoryViews(currentStory.id, true)}
                  storyCreatedAt={currentStory.createdAt}
                  storyExpiresAt={currentStory.expiresAt || currentStory.createdAt}
                  onNavigateProfile={handleNavigateToProfile}
                  onDeleteStory={handleDelete}
                  onShareStory={handleShareStory}
                  onAddStory={() => {
                    setShowViewersDrawer(false);
                    openStoryCreate();
                  }}
                  onAddToHighlight={() => {
                    setShowViewersDrawer(false);
                    setHighlightModalMode("quick-add");
                  }}
                  isDeleting={isDeleting}
                />
              )}
              </div>

              {/* 2. Pure Black (#000000) Bottom Action Bar — Strict Owner vs Viewer Separation */}
              <div
                onClick={(e) => e.stopPropagation()}
                className="relative shrink-0 bg-black px-3 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-white/[0.06]"
              >
                {isOwner ? (
                  /* === OWNER MODE HORIZONTAL ACTION STRIP === */
                  <div data-story-mode="owner" className="relative">
                    {/* Owner "Daha Fazla" Popover Menu (Sil, Arşivle, İndir) */}
                    <AnimatePresence>
                      {showOwnerBottomMenu && (
                        <motion.div
                          initial={{ opacity: 0, y: 6, scale: 0.96 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: 6, scale: 0.96 }}
                          transition={{ duration: 0.12 }}
                          className="absolute right-0 bottom-full mb-2 w-52 rounded-2xl bg-[#121418] border border-white/[0.11] py-1.5 z-50 text-[#F5F7FA]"
                        >
                          {!isHighlightMode && (
                            <button
                              type="button"
                              onClick={() => {
                                setShowOwnerBottomMenu(false);
                                setHighlightModalMode("quick-add");
                              }}
                              className="w-full px-3.5 py-2.5 text-left text-xs font-semibold hover:bg-white/[0.07] flex items-center gap-2.5 cursor-pointer"
                            >
                              <Archive className="w-4 h-4 text-[#1D9BF0]" />
                              <span>Arşivle / Öne Çıkar</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => {
                              setShowOwnerBottomMenu(false);
                              void handleDownloadStoryMedia();
                            }}
                            className="w-full px-3.5 py-2.5 text-left text-xs font-semibold hover:bg-white/[0.07] flex items-center gap-2.5 cursor-pointer"
                          >
                            <Download className="w-4 h-4 text-white/80" />
                            <span>Hikâyeyi İndir</span>
                          </button>

                          {isHighlightMode && (
                            <button
                              type="button"
                              onClick={() => {
                                setShowOwnerBottomMenu(false);
                                setHighlightModalMode("edit");
                              }}
                              className="w-full px-3.5 py-2.5 text-left text-xs font-semibold hover:bg-white/[0.07] flex items-center gap-2.5 cursor-pointer"
                            >
                              <Edit3 className="w-4 h-4 text-[#1D9BF0]" />
                              <span>Öne Çıkanı Düzenle</span>
                            </button>
                          )}

                          <div className="my-1 border-t border-white/[0.08]" />

                          <button
                            type="button"
                            onClick={() => {
                              setShowOwnerBottomMenu(false);
                              void handleDelete();
                            }}
                            disabled={isDeleting}
                            className="w-full px-3.5 py-2.5 text-left text-xs font-semibold text-[#F4212E] hover:bg-[#F4212E]/12 flex items-center gap-2.5 cursor-pointer disabled:opacity-50"
                          >
                            <Trash2 className="w-4 h-4" />
                            <span>{isHighlightMode ? "Öne Çıkandan Kaldır" : "Hikâyeyi Sil"}</span>
                          </button>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    <div className="flex items-center justify-between gap-1 overflow-x-auto no-scrollbar">
                      {/* 1. Hareketler (Stacked 3 small circular avatars + label) */}
                      <button
                        type="button"
                        onClick={() => {
                          if (isHighlightMode) {
                            setHighlightModalMode("edit");
                          } else {
                            openOwnerActivityDrawer();
                          }
                        }}
                        aria-label="Hareketler — Hikâyeyi görenler ve tepki verenler"
                        className="flex flex-col items-center justify-center gap-1 min-w-[54px] px-1 py-0.5 text-white hover:text-[#1D9BF0] active:scale-95 transition-colors cursor-pointer shrink-0"
                      >
                        <div className="h-6 flex items-center justify-center">
                          {viewers.length > 0 ? (
                            <div className="flex items-center -space-x-2">
                              {viewers.slice(0, 3).map((v) => (
                                <Avatar
                                  key={v.id}
                                  url={v.avatarUrl || undefined}
                                  name={v.displayName || v.username}
                                  size="xs"
                                  className="w-5 h-5 ring-[1.5px] ring-black"
                                />
                              ))}
                            </div>
                          ) : (
                            <div className="flex items-center -space-x-1.5">
                              <span className="w-5 h-5 rounded-full bg-[#1A1D24] border border-white/25 flex items-center justify-center">
                                <Eye className="w-2.5 h-2.5 text-[#1D9BF0]" />
                              </span>
                              <span className="w-5 h-5 rounded-full bg-[#121418] border border-white/20 flex items-center justify-center text-[9px] font-bold tabular-nums text-white/90">
                                {ownerTotalViews > 99 ? "99+" : ownerTotalViews}
                              </span>
                              <span className="w-5 h-5 rounded-full bg-[#1A1D24] border border-white/15 flex items-center justify-center">
                                <Heart className="w-2.5 h-2.5 text-white/70" />
                              </span>
                            </div>
                          )}
                        </div>
                        <span className="text-[10px] font-medium leading-none tracking-tight text-white/90 whitespace-nowrap">
                          Hareketler
                        </span>
                      </button>

                      {/* 2. Öne Çıkar */}
                      <button
                        type="button"
                        onClick={() =>
                          setHighlightModalMode(isHighlightMode ? "edit" : "quick-add")
                        }
                        aria-label="Öne Çıkar"
                        className="flex flex-col items-center justify-center gap-1 min-w-[46px] px-1 py-0.5 text-white/90 hover:text-white active:scale-95 transition-colors cursor-pointer shrink-0"
                      >
                        <div className="h-6 flex items-center justify-center">
                          <Sparkles className="w-[19px] h-[19px] stroke-[1.75]" />
                        </div>
                        <span className="text-[10px] font-medium leading-none tracking-tight text-white/80 whitespace-nowrap">
                          Öne Çıkar
                        </span>
                      </button>

                      {/* 3. Paylaş */}
                      <button
                        type="button"
                        onClick={handleShareStory}
                        aria-label="Paylaş"
                        className="flex flex-col items-center justify-center gap-1 min-w-[42px] px-1 py-0.5 text-white/90 hover:text-white active:scale-95 transition-colors cursor-pointer shrink-0"
                      >
                        <div className="h-6 flex items-center justify-center">
                          <Share2 className="w-[19px] h-[19px] stroke-[1.75]" />
                        </div>
                        <span className="text-[10px] font-medium leading-none tracking-tight text-white/80 whitespace-nowrap">
                          Paylaş
                        </span>
                      </button>

                      {/* 4. İstatistik */}
                      <button
                        type="button"
                        onClick={openOwnerActivityDrawer}
                        disabled={isHighlightMode}
                        aria-label="İstatistik"
                        className="flex flex-col items-center justify-center gap-1 min-w-[46px] px-1 py-0.5 text-white/90 hover:text-white active:scale-95 transition-colors cursor-pointer shrink-0 disabled:opacity-40"
                      >
                        <div className="h-6 flex items-center justify-center">
                          <BarChart2 className="w-[19px] h-[19px] stroke-[1.75]" />
                        </div>
                        <span className="text-[10px] font-medium leading-none tracking-tight text-white/80 whitespace-nowrap">
                          İstatistik
                        </span>
                      </button>

                      {/* 5. Gönder (DM) */}
                      <button
                        type="button"
                        onClick={handleSendOwnerDmShare}
                        aria-label="DM ile gönder"
                        className="flex flex-col items-center justify-center gap-1 min-w-[42px] px-1 py-0.5 text-white/90 hover:text-white active:scale-95 transition-colors cursor-pointer shrink-0"
                      >
                        <div className="h-6 flex items-center justify-center">
                          <Send className="w-[18px] h-[18px] stroke-[1.75]" />
                        </div>
                        <span className="text-[10px] font-medium leading-none tracking-tight text-white/80 whitespace-nowrap">
                          Gönder
                        </span>
                      </button>

                      {/* 6. Bahset (@) */}
                      <button
                        type="button"
                        onClick={handleOwnerMentionShortcut}
                        aria-label="Bahset"
                        className="flex flex-col items-center justify-center gap-1 min-w-[42px] px-1 py-0.5 text-white/90 hover:text-white active:scale-95 transition-colors cursor-pointer shrink-0"
                      >
                        <div className="h-6 flex items-center justify-center">
                          <AtSign className="w-[19px] h-[19px] stroke-[1.75]" />
                        </div>
                        <span className="text-[10px] font-medium leading-none tracking-tight text-white/80 whitespace-nowrap">
                          Bahset
                        </span>
                      </button>

                      {/* 7. Daha Fazla */}
                      <button
                        type="button"
                        onClick={() => setShowOwnerBottomMenu((v) => !v)}
                        aria-label="Daha Fazla"
                        aria-expanded={showOwnerBottomMenu}
                        className={cn(
                          "flex flex-col items-center justify-center gap-1 min-w-[48px] px-1 py-0.5 active:scale-95 transition-colors cursor-pointer shrink-0",
                          showOwnerBottomMenu ? "text-[#1D9BF0]" : "text-white/90 hover:text-white"
                        )}
                      >
                        <div className="h-6 flex items-center justify-center">
                          <MoreHorizontal className="w-[20px] h-[20px] stroke-[1.9]" />
                        </div>
                        <span className="text-[10px] font-medium leading-none tracking-tight text-white/80 whitespace-nowrap">
                          Daha Fazla
                        </span>
                      </button>
                    </div>
                  </div>
                ) : (
                  /* === VIEWER MODE PURE BLACK BOTTOM BAR === */
                  <div data-story-mode="viewer" className="flex flex-col gap-2">
                    <AnimatePresence>
                      {(isReplyFocused || showQuickReactions) && (
                        <motion.div
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: 6 }}
                          transition={{ duration: 0.12 }}
                          className="flex items-center justify-center gap-2 pb-1"
                        >
                          {QUICK_REACTIONS.map(({ id, label, reply, Icon, color }) => (
                            <button
                              key={id}
                              type="button"
                              disabled={isSendingReply}
                              onClick={() => {
                                setShowQuickReactions(false);
                                void handleSendReply(reply);
                              }}
                              title={label}
                              aria-label={`${label} tepkisi gönder`}
                              className={cn(
                                "bg-[#121418] border border-white/[0.12] hover:border-[#1D9BF0]/60 w-10 h-10 rounded-full flex items-center justify-center active:scale-90 transition-transform cursor-pointer",
                                color
                              )}
                            >
                              <Icon className={cn("w-4.5 h-4.5", id === "heart" && "fill-current")} />
                            </button>
                          ))}
                        </motion.div>
                      )}
                    </AnimatePresence>

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void handleSendReply();
                      }}
                      className="flex items-center gap-2.5"
                    >
                      {/* Full-width Thin Gray Bordered Rounded "Mesaj gönder" Capsule */}
                      <div className="relative flex-1 min-w-0">
                        <input
                          ref={replyInputRef}
                          type="text"
                          value={replyText}
                          onFocus={() => setIsReplyFocused(true)}
                          onBlur={() => setIsReplyFocused(false)}
                          onChange={(e) => setReplyText(e.target.value)}
                          placeholder="Mesaj gönder"
                          maxLength={500}
                          disabled={isSendingReply || isCurrentStoryExpired}
                          aria-label="Mesaj gönder"
                          className="w-full h-10.5 px-4 rounded-full bg-transparent border border-white/25 text-white text-[13.5px] placeholder:text-white/55 focus:outline-none focus:border-white/60 transition-colors"
                        />
                      </div>

                      {/* 1. Thin-line Beğen (Heart) */}
                      {!isHighlightMode && (
                        <button
                          type="button"
                          onClick={handleToggleLike}
                          disabled={isTogglingLike || isCurrentStoryExpired}
                          aria-label={isCurrentStoryLiked ? "Beğeniyi Kaldır" : "Beğen"}
                          aria-pressed={isCurrentStoryLiked}
                          className={cn(
                            "w-9.5 h-9.5 rounded-full flex items-center justify-center transition-colors active:scale-90 cursor-pointer shrink-0",
                            isCurrentStoryLiked
                              ? "text-[#F4212E]"
                              : "text-white hover:text-white/80"
                          )}
                        >
                          <Heart
                            className={cn(
                              "w-[22px] h-[22px] stroke-[1.75] transition-transform",
                              isCurrentStoryLiked && "fill-[#F4212E] scale-110"
                            )}
                          />
                        </button>
                      )}

                      {/* 2. Thin-line Hızlı Tepki / Yorum */}
                      <button
                        type="button"
                        onClick={() => setShowQuickReactions((v) => !v)}
                        disabled={isSendingReply || isCurrentStoryExpired}
                        aria-label="Hızlı tepki"
                        aria-expanded={showQuickReactions}
                        className={cn(
                          "w-9.5 h-9.5 rounded-full flex items-center justify-center transition-colors active:scale-90 cursor-pointer shrink-0",
                          showQuickReactions
                            ? "text-[#1D9BF0]"
                            : "text-white hover:text-white/80"
                        )}
                      >
                        <SmilePlus className="w-[22px] h-[22px] stroke-[1.75]" />
                      </button>

                      {/* 3. Thin-line Gönder / Paylaş */}
                      <button
                        type={replyText.trim().length > 0 ? "submit" : "button"}
                        onClick={
                          replyText.trim().length > 0
                            ? undefined
                            : () => {
                                void handleShareStory();
                              }
                        }
                        disabled={isSendingReply}
                        aria-label={replyText.trim().length > 0 ? "Mesajı Gönder" : "Paylaş"}
                        className={cn(
                          "w-9.5 h-9.5 rounded-full flex items-center justify-center transition-colors active:scale-90 cursor-pointer shrink-0",
                          replyText.trim().length > 0
                            ? "text-[#1D9BF0]"
                            : "text-white hover:text-white/80"
                        )}
                      >
                        {isSendingReply ? (
                          <Loader2 className="w-5 h-5 animate-spin text-[#1D9BF0]" />
                        ) : (
                          <Send className="w-[21px] h-[21px] stroke-[1.75]" />
                        )}
                      </button>
                    </form>
                  </div>
                )}
              </div>
            </motion.div>

            {/* Desktop Next Button */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleNext();
              }}
              aria-label="Sonraki Hikâye"
              className="hidden md:flex w-10 h-10 rounded-full bg-[#121418] hover:bg-[#1A1D24] border border-white/[0.09] active:scale-95 text-[#F5F7FA] items-center justify-center transition-colors shrink-0 cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" />
            </button>

            {/* Desktop Side Viewers Panel (Owner Mode only — replaces right flanking preview while open) */}
            {isOwner && !isHighlightMode && isDesktop && showViewersDrawer ? (
              <StoryOwnerDrawer
                layout="side"
                isOpen={showViewersDrawer}
                onClose={() => setShowViewersDrawer(false)}
                viewers={viewers}
                totalViews={ownerTotalViews}
                uniqueViewersCount={ownerUniqueViewers}
                likeCount={ownerLikeCount}
                loading={viewersLoading}
                error={viewersError}
                onRetry={() => fetchOwnerStoryViews(currentStory.id, true)}
                storyCreatedAt={currentStory.createdAt}
                storyExpiresAt={currentStory.expiresAt || currentStory.createdAt}
                onNavigateProfile={handleNavigateToProfile}
                onDeleteStory={handleDelete}
                onShareStory={handleShareStory}
                onAddStory={() => {
                  setShowViewersDrawer(false);
                  openStoryCreate();
                }}
                onAddToHighlight={() => {
                  setShowViewersDrawer(false);
                  setHighlightModalMode("quick-add");
                }}
                isDeleting={isDeleting}
              />
            ) : (
            /* Desktop Next Group Card */
            <div className="hidden md:flex items-center justify-start w-[196px] lg:w-[224px] shrink-0">
              {nextUserGroup && nextUserGroup.stories[0] && (
                <motion.button
                  key={`next-${nextUserGroup.highlightId || nextUserGroup.userId}`}
                  type="button"
                  initial={{ opacity: 0, x: 12 }}
                  animate={{ opacity: 0.62, x: 0 }}
                  whileHover={{ opacity: 0.94, scale: 1.02 }}
                  whileTap={{ scale: 0.97 }}
                  transition={{ duration: 0.18 }}
                  onClick={() => jumpToUserGroup(currentUserIndex + 1)}
                  aria-label={`${
                    nextUserGroup.highlightTitle ||
                    nextUserGroup.user.displayName ||
                    nextUserGroup.user.username
                  } hikâyesine geç`}
                  className="group relative w-full aspect-[9/16] max-h-[60dvh] rounded-2xl overflow-hidden bg-[#121418] border border-white/[0.09] cursor-pointer text-left"
                >
                  {nextUserGroup.stories[0].mediaType === "video" ? (
                    <div className="w-full h-full bg-[#121418]" />
                  ) : (
                    <img
                      src={nextUserGroup.highlightCoverUrl || nextUserGroup.stories[0].mediaUrl}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  )}
                  <div className="absolute inset-0 bg-black/55 group-hover:bg-black/40 transition-colors flex flex-col items-center justify-center p-4 text-center gap-2">
                    <Avatar
                      url={nextUserGroup.highlightCoverUrl || nextUserGroup.user.avatarUrl}
                      name={
                        nextUserGroup.highlightTitle ||
                        nextUserGroup.user.displayName ||
                        nextUserGroup.user.username
                      }
                      size="md"
                      className="w-11 h-11 ring-2 ring-[#1D9BF0]"
                    />
                    <div className="min-w-0 w-full">
                      <p className="text-xs font-bold text-[#F5F7FA] truncate">
                        {nextUserGroup.highlightTitle ||
                          nextUserGroup.user.displayName ||
                          nextUserGroup.user.username}
                      </p>
                      <p className="text-[11px] text-[#8E96A4] truncate">
                        @{nextUserGroup.user.username}
                      </p>
                    </div>
                  </div>
                </motion.button>
              )}
            </div>
            )}
          </div>

          {/* Subtle Desktop Keyboard Navigation Legend */}
          <div className="hidden md:flex items-center justify-center gap-3 pb-3 text-[11px] text-white/45 shrink-0 pointer-events-none">
            <span>← / → Geçiş</span>
            <span aria-hidden="true">·</span>
            <span>Boşluk Duraklat</span>
            <span aria-hidden="true">·</span>
            <span>Esc Kapat</span>
          </div>

          {/* Viewer Report Dialog */}
          {!isOwner && (
            <ReportDialog
              isOpen={showReportDialog}
              onClose={() => setShowReportDialog(false)}
              targetType="user"
              targetId={currentUserStories.user.id}
            />
          )}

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
