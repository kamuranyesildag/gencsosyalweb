import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import {
  ArrowLeft,
  Bookmark,
  ChevronDown,
  ChevronUp,
  Clapperboard,
  Disc3,
  Heart,
  Link2,
  Loader2,
  MessageCircle,
  Music2,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Send,
  Share2,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { Avatar } from "../components/ui/Avatar";
import { VerifiedBadge } from "../components/VerifiedBadge";
import { ScrollSilhouette } from "../components/ui/Skeleton";
import { RichText } from "../components/RichText";
import {
  Dropdown,
  DropdownTrigger,
  DropdownContent,
  DropdownItem,
} from "../components/ui/Dropdown";
import { toast } from "../components/ui/Toast";
import { fetchApi } from "../lib/api";
import { cn, formatTimeAgo } from "../lib/utils";
import { useAuthStore } from "../context/useAuth";
import { useAuthModalStore } from "../context/useAuthModal";
import { useFollowStore } from "../context/useFollowStore";
import { useStoryCreateModalStore } from "../context/useStoryCreateModal";
import { useStoryViewerStore } from "../context/useStoryViewerStore";
import {
  isSafeAppleMediaClientUrl,
  useFeedMusicPlayer,
} from "../context/useFeedMusicPlayer";
import { videoPlaybackManager } from "../components/media/videoPlaybackManager";
import { useSEO } from "../hooks/useSEO";
import { triggerHaptic } from "../utils/haptics";
import {
  FloatingLikersOverlay,
  type PostLiker,
} from "../components/media/FloatingLikersOverlay";

type ScrollFilter = "all" | "videos" | "music";

interface ScrollMediaItem {
  id?: number;
  mediaUrl?: string;
  url?: string;
  thumbnailUrl?: string | null;
  posterUrl?: string | null;
  mediaType?: string;
  type?: string;
  width?: number | null;
  height?: number | null;
  duration?: number | null;
}

interface ScrollPost {
  id: number;
  content: string | null;
  postType?: string;
  contentWarning?: string | null;
  visibility?: string;
  viewCount?: number;
  createdAt: string;
  userId: number;
  user: {
    id: number;
    username: string;
    displayName?: string | null;
    avatarUrl?: string | null;
    isVerified?: boolean;
    verificationCategory?: string | null;
    isFollowing?: boolean;
  };
  media?: ScrollMediaItem[];
  musicTrackId?: number | null;
  musicStartSec?: number;
  musicSnippetSec?: number;
  musicTrack?: {
    id?: number;
    title: string;
    artist: string;
    album?: string | null;
    artworkUrl?: string | null;
    previewUrl: string;
    durationSec?: number;
    coverColor?: string | null;
  } | null;
  likeCount: number;
  isLiked: boolean;
  myReaction?: string | null;
  recentLikers?: PostLiker[];
  commentCount: number;
  repostCount?: number;
  isReposted?: boolean;
  isSaved: boolean;
}

interface ScrollComment {
  id: number;
  content: string;
  parentId?: number | null;
  createdAt: string;
  user: {
    id: number;
    username: string;
    displayName?: string | null;
    avatarUrl?: string | null;
    isVerified?: boolean;
    verificationCategory?: string | null;
  };
}

function resolveMediaUrl(item: ScrollMediaItem): string {
  return (item.mediaUrl || item.url || "").trim();
}

function isVideoMedia(item: ScrollMediaItem): boolean {
  const mt = (item.mediaType || item.type || "").toLowerCase();
  if (mt === "video") return true;
  const url = resolveMediaUrl(item).toLowerCase();
  return /\.(mp4|webm|mov|m4v)(\?|$)/.test(url);
}

function formatCompactCount(n: number): string {
  const num = Math.max(0, Number(n) || 0);
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1).replace(/\.0$/, "")}B`;
  return String(num);
}

// 60-second in-memory SWR cache per filter for instant Scroll hydration & zero skeleton flash on revisit
const SCROLL_CACHE_TTL_MS = 60_000;
const VIDEO_LOAD_TIMEOUT_MS = 12_000;
const FAST_SCROLL_SETTLE_MS = 120;
const scrollMemoryCache: Partial<
  Record<ScrollFilter, { posts: ScrollPost[]; hasMore: boolean; ts: number }>
> = {};

interface NetworkConnectionLike {
  saveData?: boolean;
  effectiveType?: string;
  addEventListener?: (type: string, listener: () => void) => void;
  removeEventListener?: (type: string, listener: () => void) => void;
}

function getNetworkConnection(): NetworkConnectionLike | null {
  if (typeof navigator === "undefined") return null;
  const nav = navigator as Navigator & {
    connection?: NetworkConnectionLike;
    mozConnection?: NetworkConnectionLike;
    webkitConnection?: NetworkConnectionLike;
  };
  return nav.connection || nav.mozConnection || nav.webkitConnection || null;
}

function readIsConstrainedNetwork(): boolean {
  const conn = getNetworkConnection();
  if (!conn) return false;
  if (conn.saveData) return true;
  return conn.effectiveType === "slow-2g" || conn.effectiveType === "2g";
}

interface ScrollSlideProps {
  post: ScrollPost;
  index: number;
  isActive: boolean;
  isSuspended: boolean;
  isNearActive: boolean;
  isFastScrolling: boolean;
  isOffline: boolean;
  isConstrainedNetwork: boolean;
  networkRecoveryNonce: number;
  isMuted: boolean;
  autoplayBlocked: boolean;
  onUnlockAudio: () => void;
  onToggleMute: () => void;
  onVideoPlaying?: (el: HTMLVideoElement) => void;
  onVideoPlaybackStateChange?: (playing: boolean, blockedByBrowser: boolean) => void;
  onOpenComments: (post: ScrollPost) => void;
  onUpdatePost: (postId: number, patch: Partial<ScrollPost>) => void;
  audioPausedExternal: boolean;
  onToggleExternalPause: () => void;
}

const ScrollSlide = React.memo(function ScrollSlide({
  post,
  index,
  isActive,
  isSuspended,
  isNearActive,
  isFastScrolling,
  isOffline,
  isConstrainedNetwork,
  networkRecoveryNonce,
  isMuted,
  autoplayBlocked,
  onUnlockAudio,
  onToggleMute,
  onVideoPlaying,
  onVideoPlaybackStateChange,
  onOpenComments,
  onUpdatePost,
  audioPausedExternal,
  onToggleExternalPause,
}: ScrollSlideProps) {
  const { user: currentUser, isAuthenticated } = useAuthStore();
  const { openModal } = useAuthModalStore();
  const isFollowedInStore = useFollowStore((s) => s.isFollowing(post.user?.id));

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const lastTapAtRef = useRef<number>(0);
  const singleTapTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [isPaused, setIsPaused] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  const [videoBuffering, setVideoBuffering] = useState(false);
  const [videoError, setVideoError] = useState(false);
  const [videoRetryKey, setVideoRetryKey] = useState(0);
  const [videoNeedsTap, setVideoNeedsTap] = useState(false);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [imageRetryKey, setImageRetryKey] = useState(0);
  const [captionExpanded, setCaptionExpanded] = useState(false);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [heartBurstKey, setHeartBurstKey] = useState<number | null>(null);
  const [isLiking, setIsLiking] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isFollowLoading, setIsFollowLoading] = useState(false);
  const [localFollowOverride, setLocalFollowOverride] = useState<boolean | null>(null);
  const [videoProgress, setVideoProgress] = useState(0);

  const mediaList = useMemo(() => post.media || [], [post.media]);
  const videoItem = useMemo(() => mediaList.find(isVideoMedia) || null, [mediaList]);
  const imageItems = useMemo(
    () => mediaList.filter((m) => !isVideoMedia(m) && !!resolveMediaUrl(m)),
    [mediaList]
  );
  const videoPosterUrl = useMemo(() => {
    if (!videoItem) return null;
    return (
      videoItem.thumbnailUrl ||
      videoItem.posterUrl ||
      (imageItems[0] ? resolveMediaUrl(imageItems[0]) : null) ||
      post.musicTrack?.artworkUrl ||
      null
    );
  }, [videoItem, imageItems, post.musicTrack?.artworkUrl]);

  // Mount <video> ONLY for the active slide + immediate neighbor (never all slides at once).
  // During fast-flinging or constrained/offline networks, avoid allocating decoders for neighbor slides.
  const shouldMountVideo =
    Boolean(videoItem) &&
    (isActive || (!isFastScrolling && !isConstrainedNetwork && !isOffline && isNearActive));

  const videoPreloadMode: "auto" | "metadata" | "none" = !isActive
    ? isConstrainedNetwork || isOffline
      ? "none"
      : "metadata"
    : isFastScrolling || isConstrainedNetwork || isOffline
      ? "metadata"
      : "auto";

  const initialVideoRatio = useMemo(() => {
    if (videoItem?.width && videoItem?.height && videoItem.width > 0 && videoItem.height > 0) {
      return videoItem.width / videoItem.height;
    }
    return null;
  }, [videoItem?.width, videoItem?.height]);
  const [videoRatio, setVideoRatio] = useState<number | null>(initialVideoRatio);

  useEffect(() => {
    setVideoRatio(initialVideoRatio);
  }, [initialVideoRatio, post.id]);

  // Explicitly release MediaCodec / HTMLVideoElement decoder resources whenever a slide leaves the active±1 window
  useEffect(() => {
    if (!shouldMountVideo) {
      setVideoReady(false);
      setVideoBuffering(false);
      return;
    }
    const vid = videoRef.current;
    return () => {
      if (vid) {
        try {
          vid.pause();
          vid.removeAttribute("src");
          vid.load();
        } catch {}
      }
    };
  }, [shouldMountVideo, post.id, videoRetryKey]);

  // Auto-recover errored active video once network connectivity returns
  useEffect(() => {
    if (networkRecoveryNonce > 0 && isActive && !isOffline && videoError) {
      setVideoError(false);
      setVideoReady(false);
      setVideoBuffering(false);
      setVideoRetryKey((k) => k + 1);
    }
  }, [networkRecoveryNonce, isActive, isOffline, videoError]);

  useEffect(() => {
    setImageLoaded(false);
    setImageError(false);
  }, [activeImageIndex, post.id, imageRetryKey]);

  // Watchdog: prevent an active video from staying stuck on a black screen indefinitely
  useEffect(() => {
    if (
      !isActive ||
      !shouldMountVideo ||
      videoReady ||
      videoError ||
      isSuspended ||
      isPaused ||
      isFastScrolling ||
      isOffline
    ) {
      return;
    }
    const timer = window.setTimeout(() => {
      const vid = videoRef.current;
      if (vid && vid.readyState >= 2) {
        setVideoReady(true);
        setVideoBuffering(false);
        return;
      }
      setVideoBuffering(false);
      setVideoError(true);
    }, VIDEO_LOAD_TIMEOUT_MS);
    return () => window.clearTimeout(timer);
  }, [
    isActive,
    shouldMountVideo,
    videoReady,
    videoError,
    isSuspended,
    isPaused,
    isFastScrolling,
    isOffline,
    videoRetryKey,
  ]);

  // Only fill edge-to-edge with object-cover for true vertical videos (e.g. 9:16, 3:4).
  // Landscape (16:9, 4:3) and square (1:1) videos use object-contain so they never look overly zoomed-in or cropped.
  const isPortraitVideo = videoRatio !== null && videoRatio <= 0.8;

  const hasMusic = Boolean(
    post.musicTrack?.previewUrl && isSafeAppleMediaClientUrl(post.musicTrack.previewUrl)
  );

  const postAuthorId = post.user?.id ?? post.userId ?? null;
  const isOwner = Boolean(
    isAuthenticated &&
      currentUser &&
      currentUser.id != null &&
      postAuthorId != null &&
      Number(currentUser.id) === Number(postAuthorId)
  );
  const postPublicId = String((post as any).publicId || post.id);
  const isFollowing =
    localFollowOverride !== null
      ? localFollowOverride
      : Boolean(post.user?.isFollowing || isFollowedInStore);

  // Reset per-slide pause when becoming inactive
  useEffect(() => {
    if (!isActive) {
      setIsPaused(false);
      setVideoNeedsTap(false);
      setCaptionExpanded(false);
      setVideoProgress(0);
    }
  }, [isActive]);

  // Listen to global follow events
  useEffect(() => {
    const handler = (e: CustomEvent) => {
      if (post.user && Number(e.detail?.userId) === Number(post.user.id)) {
        setLocalFollowOverride(Boolean(e.detail.isFollowing));
      }
    };
    window.addEventListener("user_follow_toggled", handler as EventListener);
    return () => window.removeEventListener("user_follow_toggled", handler as EventListener);
  }, [post.user]);

  // Manage `<video>` playback strictly based on active state, fast-scroll settle, network & modal suspension
  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;

    // If suspended behind StoryCreateModal / StoryViewer or post has attached music, mute & pause cleanly
    vid.muted = isMuted || hasMusic || isSuspended;

    if (!isActive || isPaused || isSuspended || videoError || isFastScrolling || isOffline) {
      if (!vid.paused) {
        try {
          vid.pause();
        } catch {}
      }
      if (isActive && !isSuspended && !isFastScrolling) {
        onVideoPlaybackStateChange?.(false, false);
      }
      return;
    }

    let cancelled = false;
    const attemptPlay = async () => {
      onVideoPlaying?.(vid);
      if (vid.readyState >= 2) {
        setVideoReady(true);
      }
      try {
        await vid.play();
        if (!cancelled) {
          setVideoNeedsTap(false);
          setVideoBuffering(false);
          onVideoPlaybackStateChange?.(true, false);
        }
      } catch {
        // Autoplay with sound blocked -> fallback play muted silently and show subtle audio unlock cue
        if (!cancelled && !vid.muted) {
          vid.muted = true;
          try {
            await vid.play();
            if (!cancelled) {
              setVideoNeedsTap(true);
              setVideoBuffering(false);
              onVideoPlaybackStateChange?.(true, true);
            }
          } catch {
            if (!cancelled) {
              setVideoNeedsTap(true);
              onVideoPlaybackStateChange?.(false, true);
            }
          }
        }
      }
    };

    attemptPlay();

    return () => {
      cancelled = true;
    };
  }, [
    isActive,
    isPaused,
    isSuspended,
    isFastScrolling,
    isOffline,
    isMuted,
    hasMusic,
    videoError,
    shouldMountVideo,
    videoRetryKey,
    onVideoPlaying,
    onVideoPlaybackStateChange,
  ]);

  // Clean up tap timer on slide unmount
  useEffect(() => {
    return () => {
      if (singleTapTimeoutRef.current) clearTimeout(singleTapTimeoutRef.current);
    };
  }, []);

  const handleReaction = useCallback(
    async (forceLikeOnly = false) => {
      if (!isAuthenticated) {
        openModal();
        return;
      }
      if (isLiking) return;
      if (forceLikeOnly && post.isLiked) {
        triggerHaptic("light");
        setHeartBurstKey(Date.now());
        return;
      }

      setIsLiking(true);
      triggerHaptic("light");
      const nextLiked = forceLikeOnly ? true : !post.isLiked;
      const prevLiked = post.isLiked;
      const prevCount = post.likeCount;
      const prevLikers = Array.isArray(post.recentLikers) ? post.recentLikers : [];

      let nextLikers = prevLikers;
      if (currentUser?.id && currentUser?.username) {
        const filtered = prevLikers.filter((u) => Number(u.id) !== Number(currentUser.id));
        nextLikers = nextLiked
          ? [
              {
                id: Number(currentUser.id),
                username: currentUser.username,
                displayName: currentUser.displayName || currentUser.username,
                avatarUrl: currentUser.avatarUrl || null,
                isVerified: Boolean(currentUser.isVerified),
                type: "like",
              },
              ...filtered,
            ]
          : filtered;
      }

      onUpdatePost(post.id, {
        isLiked: nextLiked,
        myReaction: nextLiked ? "like" : null,
        likeCount: nextLiked ? prevCount + (prevLiked ? 0 : 1) : Math.max(0, prevCount - 1),
        recentLikers: nextLikers,
      });

      if (nextLiked) {
        setHeartBurstKey(Date.now());
      }

      try {
        const res = await fetchApi(`/posts/${postPublicId}/reaction`, {
          method: nextLiked ? "POST" : "DELETE",
          ...(nextLiked ? { data: { type: "like" } } : {}),
        });
        if (!res.ok) throw new Error("Reaction failed");
      } catch {
        onUpdatePost(post.id, {
          isLiked: prevLiked,
          myReaction: post.myReaction ?? null,
          likeCount: prevCount,
          recentLikers: prevLikers,
        });
      } finally {
        setIsLiking(false);
      }
    },
    [currentUser, isAuthenticated, isLiking, onUpdatePost, openModal, post.id, post.isLiked, post.likeCount, post.myReaction, post.recentLikers, postPublicId]
  );

  const handleBookmark = useCallback(async () => {
    if (!isAuthenticated) {
      openModal();
      return;
    }
    if (isSaving) return;
    setIsSaving(true);
    triggerHaptic("light");

    const prevSaved = post.isSaved;
    const nextSaved = !prevSaved;
    onUpdatePost(post.id, { isSaved: nextSaved });

    try {
      const res = await fetchApi(`/posts/${postPublicId}/bookmark`, {
        method: nextSaved ? "POST" : "DELETE",
      });
      if (!res.ok) throw new Error("Bookmark failed");
      toast.success(nextSaved ? "Gönderi kaydedildi." : "Kaydedilenlerden çıkarıldı.");
    } catch {
      onUpdatePost(post.id, { isSaved: prevSaved });
      toast.error("İşlem tamamlanamadı.");
    } finally {
      setIsSaving(false);
    }
  }, [isAuthenticated, isSaving, onUpdatePost, openModal, post.id, post.isSaved, postPublicId]);

  const handleFollow = useCallback(async () => {
    if (!isAuthenticated) {
      openModal();
      return;
    }
    if (isFollowLoading || !post.user?.id || isOwner || isFollowing) return;

    const targetId = Number(post.user.id);
    setIsFollowLoading(true);
    setLocalFollowOverride(true);
    useFollowStore.getState().setFollowing(targetId, true);

    try {
      const res = await fetchApi(`/users/${targetId}/follow`, { method: "POST" });
      const json = await res.json();
      if (!json.success) {
        setLocalFollowOverride(false);
        useFollowStore.getState().setFollowing(targetId, false);
        toast.error(json.error?.message || "Takip edilemedi.");
      } else {
        triggerHaptic("medium");
        toast.success(`@${post.user.username} takip edildi.`);
        window.dispatchEvent(
          new CustomEvent("user_follow_toggled", {
            detail: { userId: targetId, isFollowing: true },
          })
        );
      }
    } catch {
      setLocalFollowOverride(false);
      useFollowStore.getState().setFollowing(targetId, false);
      toast.error("Bir hata oluştu.");
    } finally {
      setIsFollowLoading(false);
    }
  }, [isAuthenticated, isFollowLoading, isFollowing, isOwner, openModal, post.user]);

  const handleShare = useCallback(async () => {
    const shareUrl = `${window.location.origin}/post/${postPublicId}`;
    const shareTitle = `${post.user?.displayName || post.user?.username} · Genç Sosyal`;
    triggerHaptic("light");

    if (navigator.share) {
      try {
        await navigator.share({
          title: shareTitle,
          text: post.content?.slice(0, 120) || "Genç Sosyal'de bir paylaşım",
          url: shareUrl,
        });
        return;
      } catch (err: any) {
        if (err?.name === "AbortError") return;
      }
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
      toast.success("Gönderi bağlantısı kopyalandı.");
    } catch {
      toast.error("Bağlantı kopyalanamadı.");
    }
  }, [post.content, post.user, postPublicId]);

  const handleShareToStory = useCallback(() => {
    if (!isAuthenticated) {
      openModal();
      return;
    }
    if (post.visibility === "PRIVATE") {
      toast.warning("Gizli gönderiler hikâyede paylaşılamaz.");
      return;
    }

    const primaryMedia = videoItem || imageItems[0] || null;
    const resolvedUrl = primaryMedia ? resolveMediaUrl(primaryMedia) : null;
    const isVid = primaryMedia ? isVideoMedia(primaryMedia) : false;

    // Synchronously mute & pause current slide video before opening Story Studio
    if (videoRef.current) {
      try {
        videoRef.current.muted = true;
        videoRef.current.pause();
      } catch {}
    }

    triggerHaptic("light");
    useStoryCreateModalStore.getState().openStoryCreateWithPost({
      id: Number(post.id),
      content: String(post.content || ""),
      mediaUrl: resolvedUrl || null,
      mediaType: resolvedUrl ? (isVid ? "video" : "image") : null,
      createdAt: post.createdAt,
      likeCount: post.likeCount,
      commentCount: post.commentCount || 0,
      musicTrack: post.musicTrack || null,
      musicStartSec: typeof post.musicStartSec === "number" ? post.musicStartSec : 0,
      user: {
        id: Number(post.user?.id || post.userId || 0),
        username: post.user?.username || "kullanici",
        displayName: post.user?.displayName || post.user?.username || "Kullanıcı",
        avatarUrl: post.user?.avatarUrl || null,
        isVerified: Boolean(post.user?.isVerified),
      },
    });
  }, [imageItems, isAuthenticated, openModal, post, videoItem]);

  const handleStageTap = () => {
    if (isSuspended) return;
    // If browser blocked initial unmuted playback, first tap unlocks sound immediately
    if ((autoplayBlocked || videoNeedsTap) && !isMuted) {
      onUnlockAudio();
      if (videoRef.current && !hasMusic) {
        videoRef.current.muted = false;
        videoRef.current.play().catch(() => {});
        setVideoNeedsTap(false);
      }
      return;
    }

    const now = Date.now();
    const isDoubleTap = now - lastTapAtRef.current < 270;
    lastTapAtRef.current = now;

    if (isDoubleTap) {
      if (singleTapTimeoutRef.current) {
        clearTimeout(singleTapTimeoutRef.current);
        singleTapTimeoutRef.current = null;
      }
      handleReaction(true);
      return;
    }

    if (singleTapTimeoutRef.current) clearTimeout(singleTapTimeoutRef.current);
    singleTapTimeoutRef.current = setTimeout(() => {
      if (videoItem) {
        setIsPaused((prev) => !prev);
      } else if (hasMusic) {
        onToggleExternalPause();
      }
    }, 220);
  };

  const trackColor = post.musicTrack?.coverColor || "#0284c7";
  const effectivePaused = videoItem ? isPaused : hasMusic ? audioPausedExternal : false;
  const activeImage = imageItems[activeImageIndex];

  return (
    <section
      data-scroll-index={index}
      className="snap-start snap-always relative w-full h-[100dvh] shrink-0 flex items-center justify-center bg-slate-950 md:bg-transparent md:py-4 select-none"
    >
      {/* Card Frame: full-bleed 100% on mobile, sleek 9:16 stage on md+ */}
      <div className="relative w-full h-full md:w-auto md:aspect-[9/16] md:h-[calc(100dvh-32px)] md:max-w-[460px] md:max-h-[880px] overflow-hidden md:rounded-[28px] bg-slate-950 md:border md:border-white/15 md:shadow-[0_24px_80px_rgba(2,6,23,0.65)]">
        {/* Thin Theme-Reactive Top Playback Progress Line */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 inset-x-0 z-25 h-[2.5px] bg-white/15 overflow-hidden"
        >
          <div
            className="h-full transition-[width] duration-150 ease-linear"
            style={{
              width: `${videoItem ? videoProgress : isActive ? 100 : 0}%`,
              background: "linear-gradient(90deg, var(--gs-orb-from), var(--gs-orb-to))",
              boxShadow: "0 0 10px var(--gs-orb-shadow)",
            }}
          />
        </div>

        {/* Background & Media Layer */}
        <div
          onClick={handleStageTap}
          className="absolute inset-0 cursor-pointer flex items-center justify-center bg-slate-950"
        >
          {videoItem && !videoError ? (
            <div className="relative w-full h-full flex items-center justify-center bg-[#080A0E]">
              {/* Poster / Ambient Placeholder Layer (visible immediately until first video frame renders) */}
              {!videoReady && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 z-[2] flex items-center justify-center overflow-hidden bg-gradient-to-br from-[#101827] via-[#141922] to-[#080A0E]"
                >
                  {videoPosterUrl && (
                    <img
                      src={videoPosterUrl}
                      alt=""
                      loading="eager"
                      decoding="async"
                      className="absolute inset-0 w-full h-full object-cover opacity-55 scale-105 blur-md"
                    />
                  )}
                  <div className="relative z-10 flex flex-col items-center gap-2">
                    <div className="w-11 h-11 rounded-full bg-black/45 border border-white/15 flex items-center justify-center">
                      <Loader2 className="w-5 h-5 animate-spin text-[#3478F6]" />
                    </div>
                  </div>
                </div>
              )}

              {/* Subtle Buffering Indicator on Active Video After Initial Frame */}
              {videoReady && videoBuffering && isActive && !effectivePaused && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 z-[4] flex items-center justify-center"
                >
                  <div className="w-10 h-10 rounded-full bg-black/45 border border-white/15 flex items-center justify-center">
                    <Loader2 className="w-4 h-4 animate-spin text-white" />
                  </div>
                </div>
              )}

              {!isPortraitVideo && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background:
                      "radial-gradient(ellipse at center, rgba(20,25,34,0.6) 0%, rgba(8,10,14,0.92) 70%, rgba(8,10,14,1) 100%)",
                  }}
                />
              )}

              {/* Strictly windowed <video>: mounted ONLY for active + immediate neighbor slides to protect mobile Android decoders */}
              {shouldMountVideo && (
                <video
                  key={`${post.id}-${videoRetryKey}`}
                  ref={videoRef}
                  src={resolveMediaUrl(videoItem)}
                  poster={videoPosterUrl || undefined}
                  playsInline
                  loop
                  preload={videoPreloadMode}
                  onLoadedMetadata={(e) => {
                    const vw = e.currentTarget.videoWidth;
                    const vh = e.currentTarget.videoHeight;
                    if (vw > 0 && vh > 0) {
                      setVideoRatio(vw / vh);
                    }
                    if (e.currentTarget.readyState >= 2) {
                      setVideoReady(true);
                    }
                  }}
                  onLoadedData={() => {
                    setVideoReady(true);
                    setVideoBuffering(false);
                    setVideoError(false);
                  }}
                  onCanPlay={() => {
                    setVideoReady(true);
                    setVideoBuffering(false);
                  }}
                  onPlaying={() => {
                    setVideoReady(true);
                    setVideoBuffering(false);
                    if (videoRef.current) onVideoPlaying?.(videoRef.current);
                  }}
                  onWaiting={() => {
                    if (isActive) setVideoBuffering(true);
                  }}
                  onStalled={() => {
                    if (isActive) setVideoBuffering(true);
                  }}
                  onTimeUpdate={(e) => {
                    const dur = e.currentTarget.duration;
                    if (dur > 0) {
                      setVideoProgress(
                        Math.min(100, (e.currentTarget.currentTime / dur) * 100)
                      );
                    }
                    if (videoBuffering) setVideoBuffering(false);
                  }}
                  onError={() => {
                    setVideoBuffering(false);
                    setVideoError(true);
                  }}
                  className={cn(
                    "relative z-[1] transition-opacity duration-200",
                    videoReady ? "opacity-100" : "opacity-0",
                    isPortraitVideo
                      ? "w-full h-full object-cover"
                      : "w-full h-full max-w-full max-h-full object-contain"
                  )}
                />
              )}
            </div>
          ) : activeImage ? (
            <div className="relative w-full h-full flex items-center justify-center bg-[#080A0E]">
              {/* Ambient blurred backdrop ONLY for active/adjacent slides to keep mobile GPU cool */}
              {(isActive || isNearActive) && !imageError && (
                <img
                  src={resolveMediaUrl(activeImage)}
                  alt=""
                  aria-hidden="true"
                  loading="lazy"
                  decoding="async"
                  className="absolute inset-0 w-full h-full object-cover scale-110 blur-2xl opacity-40 pointer-events-none"
                />
              )}

              {!imageLoaded && !imageError && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 z-[2] flex items-center justify-center bg-gradient-to-br from-[#101827] via-[#141922] to-[#080A0E]"
                >
                  <div className="w-10 h-10 rounded-full bg-black/45 border border-white/15 flex items-center justify-center">
                    <Loader2 className="w-4 h-4 animate-spin text-[#3478F6]" />
                  </div>
                </div>
              )}

              {imageError ? (
                <div className="relative z-[3] flex flex-col items-center justify-center gap-3 px-6 text-center text-white/85">
                  <Clapperboard className="w-9 h-9 opacity-60 text-[#A3ADBC]" />
                  <p className="text-sm font-medium">Görsel yüklenemedi.</p>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setImageError(false);
                      setImageLoaded(false);
                      setImageRetryKey((k) => k + 1);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#3478F6] hover:brightness-110 text-white text-xs font-semibold cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Tekrar Dene</span>
                  </button>
                </div>
              ) : (
                <img
                  key={`${post.id}-img-${activeImageIndex}-${imageRetryKey}`}
                  src={resolveMediaUrl(activeImage)}
                  alt={post.content ? post.content.slice(0, 80) : `@${post.user?.username} paylaşımı`}
                  loading={isActive || isNearActive ? "eager" : "lazy"}
                  decoding="async"
                  fetchPriority={isActive ? "high" : "auto"}
                  onLoad={() => setImageLoaded(true)}
                  onError={() => {
                    setImageLoaded(true);
                    setImageError(true);
                  }}
                  className={cn(
                    "relative z-[1] w-full h-full object-contain transition-opacity duration-200",
                    imageLoaded ? "opacity-100" : "opacity-0"
                  )}
                />
              )}
              {imageItems.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Önceki görsel"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveImageIndex((i) => Math.max(0, i - 1));
                    }}
                    disabled={activeImageIndex === 0}
                    className="absolute left-2 top-1/2 -translate-y-1/2 z-[4] w-9 h-9 rounded-full bg-black/45 text-white flex items-center justify-center backdrop-blur-sm disabled:opacity-25 cursor-pointer"
                  >
                    <ChevronUp className="w-4 h-4 -rotate-90" />
                  </button>
                  <button
                    type="button"
                    aria-label="Sonraki görsel"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveImageIndex((i) => Math.min(imageItems.length - 1, i + 1));
                    }}
                    disabled={activeImageIndex === imageItems.length - 1}
                    className="absolute right-16 md:right-14 top-1/2 -translate-y-1/2 z-[4] w-9 h-9 rounded-full bg-black/45 text-white flex items-center justify-center backdrop-blur-sm disabled:opacity-25 cursor-pointer"
                  >
                    <ChevronUp className="w-4 h-4 rotate-90" />
                  </button>
                  <div className="absolute top-16 left-1/2 -translate-x-1/2 z-[4] flex items-center gap-1.5">
                    {imageItems.map((_, dotIdx) => (
                      <span
                        key={dotIdx}
                        className={cn(
                          "h-1.5 rounded-full transition-all",
                          dotIdx === activeImageIndex ? "w-5 bg-white" : "w-1.5 bg-white/45"
                        )}
                      />
                    ))}
                  </div>
                </>
              )}
            </div>
          ) : (
            /* Editorial Typography / Music Canvas for text-only posts */
            <div
              className="w-full h-full flex flex-col items-center justify-center px-7 pb-16 text-center relative overflow-hidden"
              style={{
                background: `radial-gradient(circle at 25% 20%, ${trackColor}55, transparent 58%), radial-gradient(circle at 80% 80%, #1d4ed844, transparent 55%), linear-gradient(165deg, #070d1c 0%, #0b162c 60%, #050a14 100%)`,
              }}
            >
              {post.musicTrack?.artworkUrl && (
                <div className="mb-6 relative">
                  <img
                    src={post.musicTrack.artworkUrl}
                    alt={post.musicTrack.title}
                    className="w-28 h-28 rounded-2xl object-cover shadow-2xl ring-1 ring-white/20"
                  />
                  {!effectivePaused && isActive && (
                    <span className="absolute -bottom-2 -right-2 w-8 h-8 rounded-full bg-sky-500 text-white flex items-center justify-center shadow-lg">
                      <Music2 className="w-4 h-4" />
                    </span>
                  )}
                </div>
              )}
              {post.content && (
                <p className="text-white/95 text-[20px] sm:text-[22px] font-semibold leading-snug tracking-tight max-w-[340px] line-clamp-6">
                  {post.content}
                </p>
              )}
            </div>
          )}

          {/* Video playback fallback with Retry when corrupted/unavailable/timed out */}
          {videoItem && videoError && (
            <div className="relative z-[5] flex flex-col items-center justify-center gap-3 px-6 text-center text-white/85">
              <div className="w-12 h-12 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center">
                <Clapperboard className="w-6 h-6 text-[#A3ADBC]" />
              </div>
              <div className="space-y-1 max-w-[260px]">
                <p className="text-sm font-semibold text-white">Video yüklenemedi</p>
                <p className="text-xs text-white/65">
                  Bağlantı yavaşladı veya video akışı zaman aşımına uğradı.
                </p>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setVideoError(false);
                  setVideoReady(false);
                  setVideoBuffering(false);
                  setVideoRetryKey((k) => k + 1);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#3478F6] hover:brightness-110 active:scale-95 text-white text-xs font-semibold transition-all cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Tekrar Dene</span>
              </button>
            </div>
          )}

          {/* Center Paused Indicator */}
          <AnimatePresence>
            {effectivePaused && (
              <div className="pointer-events-none absolute inset-0 z-[5] flex items-center justify-center">
                <motion.div
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.85 }}
                  transition={{ duration: 0.16 }}
                  className="w-16 h-16 rounded-full bg-black/55 backdrop-blur-md text-white flex items-center justify-center ring-1 ring-white/25"
                >
                  <Play className="w-7 h-7 fill-white translate-x-0.5" />
                </motion.div>
              </div>
            )}
          </AnimatePresence>

          {/* Double-Tap Heart Burst */}
          <AnimatePresence>
            {heartBurstKey && (
              <motion.div
                key={heartBurstKey}
                initial={{ opacity: 0, scale: 0.45, rotate: -12 }}
                animate={{ opacity: 1, scale: 1.15, rotate: 0 }}
                exit={{ opacity: 0, scale: 1.45, y: -24 }}
                transition={{ duration: 0.45, ease: "easeOut" }}
                onAnimationComplete={() => setHeartBurstKey(null)}
                className="pointer-events-none absolute inset-0 z-[6] flex items-center justify-center"
              >
                <Heart className="w-24 h-24 text-rose-500 fill-rose-500 drop-shadow-[0_8px_28px_rgba(244,63,94,0.6)]" />
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Measured Top & Bottom Contrast Scrims (pointer-events-none) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-28 z-[3]"
          style={{
            background:
              "linear-gradient(to bottom, rgba(3,7,18,0.72) 0%, rgba(3,7,18,0.28) 55%, rgba(3,7,18,0) 100%)",
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[42%] z-[3]"
          style={{
            background:
              "linear-gradient(to top, rgba(8,10,14,0.92) 0%, rgba(8,10,14,0.68) 46%, rgba(8,10,14,0.22) 78%, rgba(8,10,14,0) 100%)",
          }}
        />

        {/* Transient Unblock Audio Hint if Browser Blocked Initial Unmuted Autoplay */}
        {isActive && (autoplayBlocked || videoNeedsTap) && !isMuted && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onUnlockAudio();
              if (videoRef.current && !hasMusic) {
                videoRef.current.muted = false;
                videoRef.current.play().catch(() => {});
                setVideoNeedsTap(false);
              }
            }}
            className="absolute top-16 right-3 z-20 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/65 backdrop-blur-md text-white text-xs font-semibold border border-white/20 shadow-lg cursor-pointer hover:bg-black/80 transition-colors"
          >
            <Volume2 className="w-3.5 h-3.5 text-sky-400" />
            <span>Sesi aç</span>
          </button>
        )}

        {/* Bottom Overlay Content: Left Info + Right Frosted Glass Action Column (~10px above slim 50px /scroll bar) */}
        <div className="absolute inset-x-0 bottom-0 z-10 flex items-end justify-between gap-3 px-4 pb-[calc(60px+env(safe-area-inset-bottom,0px))] md:pb-5 pointer-events-none">
          {/* Bottom-Left: Floating Likers Bubble + Author, Caption, Music */}
          <div className="min-w-0 flex-1 space-y-2.5 pointer-events-auto">
            <FloatingLikersOverlay
              variant="scroll"
              likers={post.recentLikers}
              likeCount={post.likeCount}
              postId={postPublicId}
            />

            <div className="flex items-center gap-2.5 flex-wrap">
              <Link
                to={`/profile/${post.user?.username}`}
                className="flex items-center gap-2 min-w-0 group"
              >
                <Avatar
                  url={post.user?.avatarUrl}
                  name={post.user?.displayName || post.user?.username}
                  size="sm"
                  className="w-9 h-9 ring-2 ring-white/35 shrink-0"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1">
                    <span className="text-white text-[14px] font-bold tracking-tight truncate group-hover:underline">
                      @{post.user?.username}
                    </span>
                    {post.user?.isVerified && (
                      <VerifiedBadge
                        iconClassName="w-3.5 h-3.5 text-sky-400 shrink-0"
                        targetUser={{
                          username: post.user.username,
                          isVerified: !!post.user.isVerified,
                          verificationCategory: post.user.verificationCategory,
                        }}
                      />
                    )}
                    <span className="text-white/60 text-xs shrink-0">
                      · {formatTimeAgo(post.createdAt)}
                    </span>
                  </div>
                </div>
              </Link>

              {!isOwner && !isFollowing && (
                <button
                  type="button"
                  onClick={handleFollow}
                  disabled={isFollowLoading}
                  className="px-3.5 py-1 rounded-full bg-[#3478F6] hover:brightness-110 text-white text-xs font-bold transition-all active:scale-95 cursor-pointer shrink-0 shadow-sm"
                >
                  {isFollowLoading ? "..." : "Takip Et"}
                </button>
              )}
            </div>

            {/* Caption */}
            {post.content && (
              <div className="text-white/95 text-[13.5px] leading-snug max-w-[92%]">
                <div className={cn(!captionExpanded && "line-clamp-2")}>
                  <RichText text={post.content} />
                </div>
                {post.content.length > 90 && (
                  <button
                    type="button"
                    onClick={() => setCaptionExpanded((v) => !v)}
                    className="text-white/70 hover:text-white text-xs font-semibold mt-0.5 cursor-pointer"
                  >
                    {captionExpanded ? "Küçült" : "Devamını gör"}
                  </button>
                )}
              </div>
            )}

            {/* Music Ticker Pill */}
            {post.musicTrack && (
              <div className="inline-flex items-center gap-2 max-w-[90%] px-2.5 py-1 rounded-full gs-story-glass text-white/95 text-[11.5px] font-medium min-w-0">
                <span className="flex items-center justify-center w-4.5 h-4.5 rounded-full bg-[#3478F6]/25 shrink-0">
                  <Music2 className="w-3 h-3 text-[#6AA4FF]" />
                </span>
                <span className="truncate">
                  {post.musicTrack.title} · {post.musicTrack.artist}
                </span>
              </div>
            )}
          </div>

          {/* Right Selective Liquid Glass Action Rail */}
          <div className="flex flex-col items-center gap-2.5 shrink-0 pointer-events-auto pb-0.5 px-1.5 py-2 rounded-full gs-story-glass">
            {/* Like */}
            <button
              type="button"
              onClick={() => handleReaction(false)}
              aria-label={post.isLiked ? "Beğeniyi kaldır" : "Beğen"}
              className="flex flex-col items-center gap-1 min-w-[44px] cursor-pointer group active:scale-90 transition-transform"
            >
              <span
                className={cn(
                  "w-10 h-10 rounded-full flex items-center justify-center backdrop-blur-md transition-colors",
                  post.isLiked
                    ? "bg-rose-500/28 text-rose-400 ring-1 ring-rose-400/50"
                    : "bg-white/10 text-white hover:bg-white/18 ring-1 ring-white/18"
                )}
              >
                <span
                  key={`scroll-like-${post.isLiked ? "on" : "off"}`}
                  className={cn("inline-flex items-center justify-center", post.isLiked && "icon-anim-heart")}
                >
                  <Heart
                    className={cn(
                      "w-[21px] h-[21px] icon-hover-lift",
                      post.isLiked && "fill-rose-500 text-rose-500"
                    )}
                  />
                </span>
              </span>
              <span className="text-[11px] font-semibold text-white/95 tabular-nums drop-shadow">
                {formatCompactCount(post.likeCount)}
              </span>
            </button>

            {/* Comment */}
            <button
              type="button"
              onClick={() => onOpenComments(post)}
              aria-label="Yorumları aç"
              className="flex flex-col items-center gap-1 min-w-[44px] cursor-pointer group active:scale-90 transition-transform"
            >
              <span className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/18 text-white flex items-center justify-center backdrop-blur-md ring-1 ring-white/18 transition-colors">
                <MessageCircle className="w-[21px] h-[21px] icon-hover-lift" />
              </span>
              <span className="text-[11px] font-semibold text-white/95 tabular-nums drop-shadow">
                {formatCompactCount(post.commentCount)}
              </span>
            </button>

            {/* Bookmark */}
            <button
              type="button"
              onClick={handleBookmark}
              aria-label={post.isSaved ? "Kaydı kaldır" : "Kaydet"}
              className="group flex flex-col items-center gap-1 min-w-[44px] cursor-pointer active:scale-90 transition-transform"
            >
              <span
                className={cn(
                  "w-10 h-10 rounded-full flex items-center justify-center backdrop-blur-md transition-colors",
                  post.isSaved
                    ? "bg-[var(--lg-pill-active-bg)] text-[var(--md-sys-color-primary)] ring-1 ring-[var(--lg-pill-active-border)]"
                    : "bg-white/10 hover:bg-white/18 text-white ring-1 ring-white/18"
                )}
              >
                <span
                  key={`scroll-save-${post.isSaved ? "on" : "off"}`}
                  className={cn("inline-flex items-center justify-center", post.isSaved && "icon-anim-bookmark")}
                >
                  <Bookmark
                    className={cn("w-[20px] h-[20px] icon-hover-lift", post.isSaved && "fill-current")}
                  />
                </span>
              </span>
              <span className="text-[10.5px] font-medium text-white/85 drop-shadow">
                Kaydet
              </span>
            </button>

            {/* Share / Add to Story */}
            <Dropdown>
              <DropdownTrigger>
                <button
                  type="button"
                  aria-label="Paylaş"
                  className="group flex flex-col items-center gap-1 min-w-[44px] cursor-pointer active:scale-90 transition-transform"
                >
                  <span className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/18 text-white flex items-center justify-center backdrop-blur-md ring-1 ring-white/18 transition-colors">
                    <Share2 className="w-[20px] h-[20px] icon-hover-tilt" />
                  </span>
                  <span className="text-[10.5px] font-medium text-white/85 drop-shadow">
                    Paylaş
                  </span>
                </button>
              </DropdownTrigger>
              <DropdownContent align="right" width="w-52">
                <DropdownItem onClick={handleShareToStory}>
                  <div className="flex items-center gap-2 text-[var(--md-sys-color-primary)] font-semibold">
                    <Sparkles className="w-4 h-4 shrink-0" />
                    <span>Hikâyende Paylaş</span>
                  </div>
                </DropdownItem>
                <DropdownItem
                  onClick={() => {
                    navigator.clipboard.writeText(`${window.location.origin}/post/${postPublicId}`);
                    toast.success("Gönderi bağlantısı kopyalandı.");
                  }}
                >
                  <div className="flex items-center gap-2">
                    <Link2 className="w-4 h-4 shrink-0" />
                    <span>Bağlantıyı Kopyala</span>
                  </div>
                </DropdownItem>
                <DropdownItem onClick={handleShare}>
                  <div className="flex items-center gap-2">
                    <Share2 className="w-4 h-4 shrink-0" />
                    <span>Diğer Uygulamalarda Paylaş</span>
                  </div>
                </DropdownItem>
              </DropdownContent>
            </Dropdown>

            {/* Play / Pause & Mute Controls */}
            {(videoItem || hasMusic) && (
              <div className="flex flex-col items-center gap-1.5 pt-0.5 border-t border-white/12">
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic("selection");
                    if (videoItem) setIsPaused((prev) => !prev);
                    else onToggleExternalPause();
                  }}
                  aria-label={effectivePaused ? "Oynat" : "Duraklat"}
                  className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center ring-1 ring-white/15 cursor-pointer active:scale-90 transition-all"
                >
                  {effectivePaused ? (
                    <Play className="w-4 h-4 fill-white translate-x-0.5" />
                  ) : (
                    <Pause className="w-4 h-4 fill-white" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={onToggleMute}
                  aria-label={isMuted ? "Sesi aç" : "Sesi kapat"}
                  className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center ring-1 ring-white/15 cursor-pointer active:scale-90 transition-all"
                >
                  <span key={`mute-${isMuted ? "m" : "u"}`} className="inline-flex items-center justify-center icon-anim-pop">
                    {isMuted ? (
                      <VolumeX className="w-[18px] h-[18px] text-white/85" />
                    ) : (
                      <Volume2 className="w-[18px] h-[18px] text-[#6AA4FF]" />
                    )}
                  </span>
                </button>
              </div>
            )}

            {/* Rotating Music Badge */}
            {post.musicTrack && (
              <Link
                to={`/post/${postPublicId}`}
                aria-label={`${post.musicTrack.title} - Gönderiye git`}
                className="relative w-10 h-10 rounded-full p-1 bg-slate-900/90 ring-2 ring-white/30 flex items-center justify-center overflow-hidden shadow-lg"
                style={{
                  animation:
                    isActive && !effectivePaused && !isMuted
                      ? "spin 6s linear infinite"
                      : "none",
                }}
              >
                {post.musicTrack.artworkUrl ? (
                  <img
                    src={post.musicTrack.artworkUrl}
                    alt={post.musicTrack.title}
                    className="w-full h-full rounded-full object-cover"
                  />
                ) : (
                  <Disc3 className="w-5 h-5 text-sky-300" />
                )}
              </Link>
            )}
          </div>
        </div>
      </div>
    </section>
  );
});

export function ScrollFeed() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialPostIdParam = Number(searchParams.get("postId") || 0) || null;
  const initialJumpDoneRef = useRef(false);
  const { user, isAuthenticated } = useAuthStore();
  const { openModal } = useAuthModalStore();

  useSEO({
    title: "Scroll | Genç Sosyal",
    description:
      "Genç Sosyal'de kısa videoları, müzikli anları ve topluluk paylaşımlarını dikey Scroll akışında keşfedin.",
    canonicalPath: "/scroll",
    allowIndexing: true,
  });

  const initialFilter: ScrollFilter = initialPostIdParam ? "videos" : "all";
  const initialCached = scrollMemoryCache[initialFilter];
  const hasFreshInitialCache = Boolean(
    initialCached &&
      Date.now() - initialCached.ts < SCROLL_CACHE_TTL_MS &&
      initialCached.posts.length > 0
  );

  const [filter, setFilter] = useState<ScrollFilter>(initialFilter);
  const [posts, setPosts] = useState<ScrollPost[]>(() =>
    hasFreshInitialCache && initialCached ? initialCached.posts : []
  );
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(() =>
    hasFreshInitialCache && initialCached ? initialCached.hasMore : true
  );
  const [isLoading, setIsLoading] = useState(!hasFreshInitialCache);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [activeIndex, setActiveIndex] = useState(0);
  const [isMuted, setIsMuted] = useState(false); // Unmuted by default per user preference
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [audioPausedExternal, setAudioPausedExternal] = useState(false);
  const [isDocumentHidden, setIsDocumentHidden] = useState<boolean>(() =>
    typeof document !== "undefined" ? document.hidden : false
  );
  const [isOffline, setIsOffline] = useState<boolean>(() =>
    typeof navigator !== "undefined" ? !navigator.onLine : false
  );
  const [isConstrainedNetwork, setIsConstrainedNetwork] = useState<boolean>(() =>
    readIsConstrainedNetwork()
  );
  const [networkRecoveryNonce, setNetworkRecoveryNonce] = useState(0);
  const [isFastScrolling, setIsFastScrolling] = useState(false);

  const isStoryCreateOpen = useStoryCreateModalStore((s) => s.isOpen);
  const isStoryViewerOpen = useStoryViewerStore((s) => s.isOpen);
  const isBackgroundSuspended = isStoryCreateOpen || isStoryViewerOpen || isDocumentHidden;

  // Comment Drawer state
  const [commentPost, setCommentPost] = useState<ScrollPost | null>(null);
  const [comments, setComments] = useState<ScrollComment[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [commentInput, setCommentInput] = useState("");
  const [submittingComment, setSubmittingComment] = useState(false);

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const scrollAudioRef = useRef<HTMLAudioElement | null>(null);
  const activeVideoRef = useRef<HTMLVideoElement | null>(null);
  const activeAudioPostIdRef = useRef<number | null>(null);
  const snippetBoundsRef = useRef<{ start: number; end: number }>({ start: 0, end: 15 });
  const isLoadingMoreRef = useRef(false);
  const resetAbortRef = useRef<AbortController | null>(null);
  const lastIndexSwitchAtRef = useRef<number>(0);
  const fastScrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Enforce strict single-active-video playback across the entire Scroll viewport
  const handleVideoPlaying = useCallback((el: HTMLVideoElement) => {
    if (activeVideoRef.current && activeVideoRef.current !== el) {
      try {
        activeVideoRef.current.pause();
      } catch {}
    }
    activeVideoRef.current = el;
  }, []);

  const handleToggleExternalPause = useCallback(() => {
    setAudioPausedExternal((p) => !p);
  }, []);

  // Stop any regular Feed post audio/video when entering Scroll, manage lifecycle (visibility, pagehide, network) and clean up on unmount
  useEffect(() => {
    useFeedMusicPlayer.getState().stop();
    videoPlaybackManager.pauseAll();
    const audio = new Audio();
    audio.preload = "metadata";
    audio.loop = true;
    scrollAudioRef.current = audio;

    const pauseActiveMedia = () => {
      if (scrollAudioRef.current) {
        try {
          scrollAudioRef.current.pause();
        } catch {}
      }
      if (activeVideoRef.current) {
        try {
          activeVideoRef.current.pause();
        } catch {}
      }
    };

    const handleTimeUpdate = () => {
      const a = scrollAudioRef.current;
      if (!a || activeAudioPostIdRef.current === null) return;
      const { start, end } = snippetBoundsRef.current;
      if (end > start && a.currentTime >= end) {
        try {
          a.currentTime = start;
        } catch {}
      }
    };

    const handleVisibility = () => {
      const hidden = document.hidden;
      setIsDocumentHidden(hidden);
      if (hidden) pauseActiveMedia();
    };

    const handlePageHide = () => {
      setIsDocumentHidden(true);
      pauseActiveMedia();
    };

    const handlePageShow = () => {
      setIsDocumentHidden(document.hidden);
    };

    const handleOnline = () => {
      setIsOffline(false);
      setIsConstrainedNetwork(readIsConstrainedNetwork());
      setNetworkRecoveryNonce((n) => n + 1);
    };

    const handleOffline = () => {
      setIsOffline(true);
      pauseActiveMedia();
    };

    const handleConnectionChange = () => {
      const constrained = readIsConstrainedNetwork();
      setIsConstrainedNetwork(constrained);
      if (navigator.onLine && !constrained) {
        setNetworkRecoveryNonce((n) => n + 1);
      }
    };

    const conn = getNetworkConnection();
    audio.addEventListener("timeupdate", handleTimeUpdate);
    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("pagehide", handlePageHide);
    window.addEventListener("pageshow", handlePageShow);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    conn?.addEventListener?.("change", handleConnectionChange);

    return () => {
      audio.removeEventListener("timeupdate", handleTimeUpdate);
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("pagehide", handlePageHide);
      window.removeEventListener("pageshow", handlePageShow);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      conn?.removeEventListener?.("change", handleConnectionChange);
      if (fastScrollTimerRef.current) clearTimeout(fastScrollTimerRef.current);
      resetAbortRef.current?.abort();
      if (activeVideoRef.current) {
        try {
          activeVideoRef.current.pause();
          activeVideoRef.current.removeAttribute("src");
          activeVideoRef.current.load();
        } catch {}
        activeVideoRef.current = null;
      }
      try {
        audio.pause();
        audio.removeAttribute("src");
        audio.load();
      } catch {}
      scrollAudioRef.current = null;
      activeAudioPostIdRef.current = null;
      useFeedMusicPlayer.getState().stop();
    };
  }, []);

  const stopScrollAudio = useCallback(() => {
    const audio = scrollAudioRef.current;
    activeAudioPostIdRef.current = null;
    if (!audio) return;
    try {
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
    } catch {}
  }, []);

  const fetchScrollPosts = useCallback(
    async (
      targetPage: number,
      activeFilter: ScrollFilter,
      reset = false,
      silent = false
    ) => {
      if (reset) {
        resetAbortRef.current?.abort();
        const controller = new AbortController();
        resetAbortRef.current = controller;
        if (!silent) {
          setIsLoading(true);
        }
        setLoadError(null);

        try {
          const res = await fetchApi(
            `/feed/scroll?page=${targetPage}&limit=10&filter=${activeFilter}`,
            { signal: controller.signal }
          );
          const json = await res.json();
          if (controller.signal.aborted) return;
          if (!res.ok || !json.success) {
            throw new Error(json.error?.message || "Scroll akışı yüklenemedi.");
          }
          const incoming: ScrollPost[] = json.data?.posts || json.posts || [];
          const more = Boolean(json.data?.hasMore ?? json.hasMore);

          setPosts(incoming);
          setHasMore(more);
          setPage(targetPage);
          scrollMemoryCache[activeFilter] = {
            posts: incoming,
            hasMore: more,
            ts: Date.now(),
          };
        } catch (err: any) {
          if (err?.name === "AbortError") return;
          if (!silent) {
            setLoadError(err?.message || "Akış yüklenirken bir sorun oluştu.");
          }
        } finally {
          if (!controller.signal.aborted) {
            setIsLoading(false);
          }
        }
        return;
      }

      if (isLoadingMoreRef.current) return;
      isLoadingMoreRef.current = true;
      setIsLoadingMore(true);

      try {
        const res = await fetchApi(
          `/feed/scroll?page=${targetPage}&limit=10&filter=${activeFilter}`
        );
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json.error?.message || "Scroll akışı yüklenemedi.");
        }
        const incoming: ScrollPost[] = json.data?.posts || json.posts || [];
        const more = Boolean(json.data?.hasMore ?? json.hasMore);

        setPosts((prev) => {
          const seen = new Set(prev.map((p) => p.id));
          return [...prev, ...incoming.filter((p) => !seen.has(p.id))];
        });
        setHasMore(more);
        setPage(targetPage);
      } catch {
        // Non-fatal load-more failure; preserve loaded slides
      } finally {
        isLoadingMoreRef.current = false;
        setIsLoadingMore(false);
      }
    },
    []
  );

  useEffect(() => {
    setActiveIndex(0);
    setAudioPausedExternal(false);
    setAutoplayBlocked(false);
    stopScrollAudio();
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTo({ top: 0, behavior: "auto" });
    }
    const cached = scrollMemoryCache[filter];
    if (cached && Date.now() - cached.ts < SCROLL_CACHE_TTL_MS && cached.posts.length > 0) {
      setPosts(cached.posts);
      setHasMore(cached.hasMore);
      setIsLoading(false);
      setLoadError(null);
      // Silently revalidate in background without blanking interactive buttons to skeletons
      fetchScrollPosts(1, filter, true, true);
    } else {
      fetchScrollPosts(1, filter, true, false);
    }
  }, [filter, fetchScrollPosts, stopScrollAudio]);

  // If navigated from in-feed RecommendedVideosStrip (?postId=...), jump directly to that video
  useEffect(() => {
    if (!initialPostIdParam || initialJumpDoneRef.current || posts.length === 0) return;
    const matchIdx = posts.findIndex((p) => Number(p.id) === initialPostIdParam);
    if (matchIdx >= 0) {
      initialJumpDoneRef.current = true;
      setActiveIndex(matchIdx);
      const container = scrollContainerRef.current;
      const targetEl = container?.querySelector(
        `[data-scroll-index="${matchIdx}"]`
      ) as HTMLElement | null;
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: "auto", block: "start" });
      }
    }
  }, [initialPostIdParam, posts]);

  // Single IntersectionObserver to select dominant visible slide
  useEffect(() => {
    const root = scrollContainerRef.current;
    if (!root || posts.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        let bestIdx = -1;
        let bestRatio = 0;
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio > bestRatio) {
            const rawIdx = (entry.target as HTMLElement).dataset.scrollIndex;
            const parsed = rawIdx ? parseInt(rawIdx, 10) : NaN;
            if (!Number.isNaN(parsed)) {
              bestRatio = entry.intersectionRatio;
              bestIdx = parsed;
            }
          }
        }
        if (bestIdx !== -1 && bestRatio >= 0.55) {
          setActiveIndex((prev) => {
            if (prev !== bestIdx) {
              const now = Date.now();
              const deltaMs = now - lastIndexSwitchAtRef.current;
              lastIndexSwitchAtRef.current = now;
              if (deltaMs > 0 && deltaMs < 220) {
                setIsFastScrolling(true);
                if (fastScrollTimerRef.current) clearTimeout(fastScrollTimerRef.current);
                fastScrollTimerRef.current = setTimeout(() => {
                  setIsFastScrolling(false);
                }, FAST_SCROLL_SETTLE_MS);
              }
              setAudioPausedExternal(false);
              setAutoplayBlocked(false);
            }
            return bestIdx;
          });
        }
      },
      {
        root,
        threshold: [0.35, 0.55, 0.75, 0.9],
      }
    );

    const nodes = root.querySelectorAll("[data-scroll-index]");
    nodes.forEach((n) => observer.observe(n));

    return () => observer.disconnect();
  }, [posts.length, filter]);

  // Infinite load-more when reaching near the end of slides
  useEffect(() => {
    if (
      !isLoading &&
      !isLoadingMore &&
      hasMore &&
      posts.length > 0 &&
      activeIndex >= posts.length - 3
    ) {
      fetchScrollPosts(page + 1, filter, false);
    }
  }, [activeIndex, filter, fetchScrollPosts, hasMore, isLoading, isLoadingMore, page, posts.length]);

  // Manage central music audio for active slide
  const activePost = posts[activeIndex] || null;
  useEffect(() => {
    const audio = scrollAudioRef.current;
    if (!audio) return;

    if (isBackgroundSuspended || isOffline || isFastScrolling) {
      audio.muted = true;
      if (!audio.paused) {
        try {
          audio.pause();
        } catch {}
      }
      return;
    }

    if (!activePost || !activePost.musicTrack?.previewUrl || !isSafeAppleMediaClientUrl(activePost.musicTrack.previewUrl)) {
      stopScrollAudio();
      return;
    }

    const previewUrl = activePost.musicTrack.previewUrl;
    const safeStart = Math.max(0, Math.min(25, Math.round(activePost.musicStartSec || 0)));
    const safeSnippet = Math.max(5, Math.min(30, Math.round(activePost.musicSnippetSec || 15)));
    snippetBoundsRef.current = {
      start: safeStart,
      end: Math.min(30, safeStart + safeSnippet),
    };

    const isSameTrack = activeAudioPostIdRef.current === activePost.id && audio.src === previewUrl;
    activeAudioPostIdRef.current = activePost.id;

    if (!isSameTrack) {
      audio.src = previewUrl;
      const seek = () => {
        try {
          audio.currentTime = safeStart;
        } catch {}
      };
      if (audio.readyState >= 1) {
        seek();
      } else {
        audio.addEventListener("loadedmetadata", seek, { once: true });
      }
    }

    audio.muted = isMuted;
    audio.volume = 0.78;

    if (audioPausedExternal) {
      if (!audio.paused) {
        try {
          audio.pause();
        } catch {}
      }
      return;
    }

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
  }, [
    activePost,
    audioPausedExternal,
    isBackgroundSuspended,
    isFastScrolling,
    isMuted,
    isOffline,
    stopScrollAudio,
  ]);

  // Auto-retry feed fetch if initial load failed while offline and connection returns
  useEffect(() => {
    if (networkRecoveryNonce > 0 && !isOffline && loadError) {
      fetchScrollPosts(1, filter, true, false);
    }
  }, [networkRecoveryNonce, isOffline, loadError, filter, fetchScrollPosts]);

  const handleUnlockAudio = useCallback(() => {
    const audio = scrollAudioRef.current;
    setAutoplayBlocked(false);
    if (audio && activeAudioPostIdRef.current !== null) {
      audio.muted = false;
      audio.volume = 0.78;
      audio.play().catch(() => {});
    }
  }, []);

  const handleToggleMute = useCallback(() => {
    triggerHaptic("selection");
    setIsMuted((prev) => {
      const nextMuted = !prev;
      const audio = scrollAudioRef.current;
      if (audio && activeAudioPostIdRef.current !== null) {
        audio.muted = nextMuted;
        if (!nextMuted && audio.paused && !audioPausedExternal) {
          audio.play().catch(() => {});
        }
      }
      setAutoplayBlocked(false);
      return nextMuted;
    });
  }, [audioPausedExternal]);

  const scrollToSlide = useCallback(
    (targetIdx: number) => {
      const root = scrollContainerRef.current;
      if (!root) return;
      const bounded = Math.max(0, Math.min(posts.length - 1, targetIdx));
      const el = root.querySelector(`[data-scroll-index="${bounded}"]`) as HTMLElement | null;
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    },
    [posts.length]
  );

  // Keyboard navigation on desktop (`ArrowUp`, `ArrowDown`, `m`)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isBackgroundSuspended) return;
      if (commentPost) {
        if (e.key === "Escape") setCommentPost(null);
        return;
      }
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;

      if (e.key === "ArrowDown" || e.key === "j") {
        e.preventDefault();
        scrollToSlide(activeIndex + 1);
      } else if (e.key === "ArrowUp" || e.key === "k") {
        e.preventDefault();
        scrollToSlide(activeIndex - 1);
      } else if (e.key.toLowerCase() === "m") {
        e.preventDefault();
        handleToggleMute();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeIndex, commentPost, handleToggleMute, isBackgroundSuspended, scrollToSlide]);

  const handleUpdatePost = useCallback((postId: number, patch: Partial<ScrollPost>) => {
    setPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, ...patch } : p)));
    setCommentPost((prev) => (prev && prev.id === postId ? { ...prev, ...patch } : prev));
    // Keep SWR cache in sync so switching filters/routes never shows stale interaction counts
    (Object.keys(scrollMemoryCache) as ScrollFilter[]).forEach((k) => {
      const entry = scrollMemoryCache[k];
      if (entry) {
        entry.posts = entry.posts.map((p) => (p.id === postId ? { ...p, ...patch } : p));
      }
    });
  }, []);

  const openCommentDrawer = useCallback(async (post: ScrollPost) => {
    setCommentPost(post);
    setComments([]);
    setLoadingComments(true);
    try {
      const targetId = (post as any).publicId || post.id;
      const res = await fetchApi(`/posts/${targetId}/comments?limit=30`);
      const json = await res.json();
      if (res.ok && json.success) {
        setComments(Array.isArray(json.data) ? json.data : []);
      }
    } catch {
      toast.error("Yorumlar yüklenemedi.");
    } finally {
      setLoadingComments(false);
    }
  }, []);

  const submitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentPost) return;
    if (!isAuthenticated) {
      openModal();
      return;
    }
    const text = commentInput.trim();
    if (!text || submittingComment) return;

    setSubmittingComment(true);
    try {
      const targetId = (commentPost as any).publicId || commentPost.id;
      const res = await fetchApi(`/posts/${targetId}/comments`, {
        method: "POST",
        data: { content: text },
      });
      const json = await res.json();
      if (res.ok && json.success && json.data) {
        setComments((prev) => [json.data, ...prev]);
        setCommentInput("");
        handleUpdatePost(commentPost.id, {
          commentCount: (commentPost.commentCount || 0) + 1,
        });
        toast.success("Yorumun paylaşıldı.");
      } else {
        toast.error(json.error?.message || "Yorum gönderilemedi.");
      }
    } catch {
      toast.error("Yorum gönderilemedi.");
    } finally {
      setSubmittingComment(false);
    }
  };

  return (
    <div className="relative w-full h-[100dvh] overflow-hidden bg-slate-950 md:bg-transparent">
      {/* Top Floating Selective Liquid Glass Header Overlay */}
      <header className="absolute top-0 inset-x-0 z-30 flex items-center justify-between px-3.5 pt-[calc(10px+env(safe-area-inset-top,0px))] pb-2 pointer-events-none">
        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            type="button"
            onClick={() => navigate(-1)}
            aria-label="Geri dön"
            className="md:hidden w-9 h-9 rounded-full gs-story-glass hover:border-white/30 text-white flex items-center justify-center cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full gs-story-glass text-white text-xs font-bold tracking-tight">
            <Clapperboard className="w-3.5 h-3.5 text-[#3478F6]" />
            <span>Scroll</span>
          </span>
        </div>

        {/* Category Filter Tabs (Tümü · Videolar · Müzik) */}
        <div
          role="tablist"
          aria-label="Scroll akış filtresi"
          className="pointer-events-auto flex items-center gap-1 p-1 rounded-full gs-story-glass"
        >
          {(
            [
              { id: "all", label: "Tümü" },
              { id: "videos", label: "Videolar" },
              { id: "music", label: "Müzik" },
            ] as const
          ).map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => {
                  triggerHaptic("selection");
                  setFilter(tab.id);
                }}
                className={cn(
                  "relative px-3.5 py-1 rounded-full text-[12.5px] font-semibold transition-colors cursor-pointer",
                  active ? "text-white" : "text-white/70 hover:text-white"
                )}
              >
                {active && (
                  <motion.span
                    layoutId="scroll-filter-underline"
                    className="absolute inset-0 rounded-full bg-[#3478F6] shadow-sm"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            type="button"
            onClick={() => (isAuthenticated ? navigate("/create") : openModal())}
            aria-label="Yeni içerik oluştur"
            className="w-9 h-9 rounded-full gs-story-glass hover:border-[#3478F6]/60 text-white flex items-center justify-center cursor-pointer"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Subtle Offline Connectivity Banner */}
      {isOffline && (
        <div
          role="status"
          aria-live="polite"
          className="absolute top-[calc(58px+env(safe-area-inset-top,0px))] left-1/2 -translate-x-1/2 z-30 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-rose-500/90 text-white text-xs font-semibold shadow-lg"
        >
          <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
          <span>İnternet bağlantısı kesildi</span>
        </div>
      )}

      {/* Main Vertical Snap Scroll Viewport */}
      {isLoading ? (
        <ScrollSilhouette showTopBar={false} />
      ) : loadError ? (
        <div className="w-full h-full flex flex-col items-center justify-center gap-4 px-6 text-center">
          <p className="text-sm font-medium text-white md:text-[var(--md-sys-color-on-surface)]">
            {loadError}
          </p>
          <button
            type="button"
            onClick={() => fetchScrollPosts(1, filter, true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-sky-500 hover:bg-sky-600 text-white text-sm font-semibold cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Tekrar Dene</span>
          </button>
        </div>
      ) : posts.length === 0 ? (
        <div className="w-full h-full flex flex-col items-center justify-center gap-4 px-6 text-center">
          <div className="w-14 h-14 rounded-2xl bg-sky-500/15 text-sky-400 flex items-center justify-center border border-sky-400/25">
            <Sparkles className="w-7 h-7" />
          </div>
          <div className="space-y-1 max-w-xs">
            <h2 className="text-base font-bold text-white md:text-[var(--md-sys-color-on-surface)]">
              Bu filtrede henüz içerik yok
            </h2>
            <p className="text-xs text-white/65 md:text-[var(--md-sys-color-on-surface-variant)]">
              İlk videoyu veya müzikli paylaşımı sen yayınlayarak akışı başlatabilirsin.
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            {filter !== "all" && (
              <button
                type="button"
                onClick={() => setFilter("all")}
                className="px-4 py-2 rounded-full border border-white/20 md:border-[var(--lg-border)] text-white md:text-[var(--md-sys-color-on-surface)] text-xs font-semibold cursor-pointer"
              >
                Tümünü Göster
              </button>
            )}
            <button
              type="button"
              onClick={() => (isAuthenticated ? navigate("/create") : openModal())}
              className="px-4 py-2 rounded-full bg-sky-500 hover:bg-sky-600 text-white text-xs font-semibold cursor-pointer"
            >
              Paylaşım Oluştur
            </button>
          </div>
        </div>
      ) : (
        <div
          ref={scrollContainerRef}
          style={{ scrollSnapType: "y mandatory" }}
          className="w-full h-[100dvh] overflow-y-scroll overscroll-y-contain snap-y snap-mandatory no-scrollbar"
        >
          {posts.map((post, idx) => (
            <ScrollSlide
              key={post.id}
              post={post}
              index={idx}
              isActive={idx === activeIndex}
              isSuspended={isBackgroundSuspended}
              isNearActive={Math.abs(idx - activeIndex) <= 1}
              isFastScrolling={isFastScrolling}
              isOffline={isOffline}
              isConstrainedNetwork={isConstrainedNetwork}
              networkRecoveryNonce={networkRecoveryNonce}
              isMuted={isMuted}
              autoplayBlocked={autoplayBlocked}
              onUnlockAudio={handleUnlockAudio}
              onToggleMute={handleToggleMute}
              onVideoPlaying={handleVideoPlaying}
              onOpenComments={openCommentDrawer}
              onUpdatePost={handleUpdatePost}
              audioPausedExternal={audioPausedExternal}
              onToggleExternalPause={handleToggleExternalPause}
            />
          ))}

          {isLoadingMore && (
            <div className="h-24 flex items-center justify-center text-white/70">
              <Loader2 className="w-5 h-5 animate-spin text-sky-400" />
            </div>
          )}
        </div>
      )}

      {/* Desktop Previous / Next Slide Controls */}
      {posts.length > 1 && (
        <div className="hidden md:flex flex-col gap-2.5 fixed right-6 top-1/2 -translate-y-1/2 z-30">
          <button
            type="button"
            disabled={activeIndex <= 0}
            onClick={() => scrollToSlide(activeIndex - 1)}
            aria-label="Önceki içerik"
            className="w-11 h-11 rounded-full liquid-glass-orb flex items-center justify-center disabled:opacity-30 cursor-pointer active:scale-95 transition-transform"
          >
            <ChevronUp className="w-5 h-5" />
          </button>
          <span className="text-[11px] font-semibold text-center text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
            {activeIndex + 1}/{posts.length}
          </span>
          <button
            type="button"
            disabled={activeIndex >= posts.length - 1}
            onClick={() => scrollToSlide(activeIndex + 1)}
            aria-label="Sonraki içerik"
            className="w-11 h-11 rounded-full liquid-glass-orb flex items-center justify-center disabled:opacity-30 cursor-pointer active:scale-95 transition-transform"
          >
            <ChevronDown className="w-5 h-5" />
          </button>
        </div>
      )}

      {/* Inline Comment Drawer / Bottom Sheet */}
      <AnimatePresence>
        {commentPost && (
          <div className="fixed inset-0 z-50 flex items-end md:items-center md:justify-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setCommentPost(null)}
              className="absolute inset-0 bg-black/60 backdrop-blur-[2px]"
            />

            <motion.aside
              initial={{ y: "100%", opacity: 0.5 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: "100%", opacity: 0 }}
              transition={{ type: "spring", stiffness: 360, damping: 34 }}
              aria-label="Yorumlar"
              className="relative z-10 w-full md:w-[400px] h-[72dvh] md:h-full liquid-glass-strong text-[var(--md-sys-color-on-surface)] rounded-t-[28px] md:rounded-none md:border-l border-[var(--lg-border)] flex flex-col"
            >
              <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--lg-border)] shrink-0">
                <div>
                  <h3 className="text-sm font-bold tracking-tight">
                    Yorumlar ({commentPost.commentCount || 0})
                  </h3>
                  <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] truncate max-w-[260px]">
                    @{commentPost.user?.username} paylaşımı
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setCommentPost(null)}
                  aria-label="Yorumları kapat"
                  className="w-9 h-9 rounded-full hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3.5">
                {loadingComments ? (
                  <div className="flex items-center justify-center py-10">
                    <Loader2 className="w-5 h-5 animate-spin text-[var(--md-sys-color-primary)]" />
                  </div>
                ) : comments.length === 0 ? (
                  <div className="text-center py-12 text-xs text-[var(--md-sys-color-on-surface-variant)]">
                    Henüz yorum yok. İlk yorumu sen yaz!
                  </div>
                ) : (
                  comments.map((c) => (
                    <div key={c.id} className="flex items-start gap-2.5">
                      <Link
                        to={`/profile/${c.user?.username}`}
                        onClick={() => setCommentPost(null)}
                        className="shrink-0 pt-0.5"
                      >
                        <Avatar
                          url={c.user?.avatarUrl}
                          name={c.user?.displayName || c.user?.username}
                          size="xs"
                          className="w-8 h-8"
                        />
                      </Link>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <Link
                            to={`/profile/${c.user?.username}`}
                            onClick={() => setCommentPost(null)}
                            className="text-xs font-bold hover:underline inline-flex items-center gap-1"
                          >
                            <span>@{c.user?.username}</span>
                            {c.user?.isVerified && (
                              <VerifiedBadge
                                iconClassName="w-3 h-3 text-[var(--md-sys-color-primary)]"
                                targetUser={{
                                  username: c.user.username,
                                  isVerified: !!c.user.isVerified,
                                  verificationCategory: c.user.verificationCategory,
                                }}
                              />
                            )}
                          </Link>
                          <span className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                            {formatTimeAgo(c.createdAt)}
                          </span>
                        </div>
                        <p className="text-[13px] leading-snug mt-0.5 break-words">
                          <RichText text={c.content} />
                        </p>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <form
                onSubmit={submitComment}
                className="p-3 pb-[calc(12px+env(safe-area-inset-bottom,0px))] border-t border-[var(--lg-border)] flex items-center gap-2 liquid-glass-header shrink-0"
              >
                {isAuthenticated && user && (
                  <Avatar
                    url={user.avatarUrl}
                    name={user.displayName || user.username}
                    size="xs"
                    className="w-8 h-8 shrink-0"
                  />
                )}
                <input
                  type="text"
                  value={commentInput}
                  onChange={(e) => setCommentInput(e.target.value)}
                  placeholder={
                    isAuthenticated ? "Yorum yaz..." : "Yorum yapmak için giriş yap"
                  }
                  onFocus={() => {
                    if (!isAuthenticated) openModal();
                  }}
                  maxLength={500}
                  className="flex-1 min-w-0 h-10 px-3.5 rounded-full liquid-glass-input text-sm outline-none focus:border-[var(--md-sys-color-primary)] focus:ring-2 focus:ring-[var(--md-sys-color-primary)]/20"
                />
                <button
                  type="submit"
                  disabled={!commentInput.trim() || submittingComment}
                  aria-label="Yorumu gönder"
                  className="lg-btn-primary w-10 h-10 rounded-full flex items-center justify-center disabled:opacity-40 cursor-pointer shrink-0"
                >
                  {submittingComment ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                </button>
              </form>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
