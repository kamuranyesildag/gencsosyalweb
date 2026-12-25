import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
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

interface ScrollSlideProps {
  post: ScrollPost;
  index: number;
  isActive: boolean;
  isSuspended: boolean;
  isNearActive: boolean;
  isMuted: boolean;
  autoplayBlocked: boolean;
  onUnlockAudio: () => void;
  onToggleMute: () => void;
  onVideoPlaybackStateChange?: (playing: boolean, blockedByBrowser: boolean) => void;
  onOpenComments: (post: ScrollPost) => void;
  onUpdatePost: (postId: number, patch: Partial<ScrollPost>) => void;
  audioPausedExternal: boolean;
  onToggleExternalPause: () => void;
}

function ScrollSlide({
  post,
  index,
  isActive,
  isSuspended,
  isNearActive,
  isMuted,
  autoplayBlocked,
  onUnlockAudio,
  onToggleMute,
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
  const [videoError, setVideoError] = useState(false);
  const [videoNeedsTap, setVideoNeedsTap] = useState(false);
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

  // Only fill edge-to-edge with object-cover for true vertical videos (e.g. 9:16, 3:4).
  // Landscape (16:9, 4:3) and square (1:1) videos use object-contain so they never look overly zoomed-in or cropped.
  const isPortraitVideo = videoRatio !== null && videoRatio <= 0.8;
  const isLandscapeVideo = videoRatio !== null && videoRatio >= 1.15;

  const imageItems = useMemo(
    () => mediaList.filter((m) => !isVideoMedia(m) && !!resolveMediaUrl(m)),
    [mediaList]
  );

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

  // Manage `<video>` playback strictly based on active state & modal suspension
  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;

    // If suspended behind StoryCreateModal / StoryViewer or post has attached music, mute & pause cleanly
    vid.muted = isMuted || hasMusic || isSuspended;

    if (!isActive || isPaused || isSuspended || videoError) {
      if (!vid.paused) {
        try {
          vid.pause();
        } catch {}
      }
      if (isActive && !isSuspended) {
        onVideoPlaybackStateChange?.(false, false);
      }
      return;
    }

    let cancelled = false;
    const attemptPlay = async () => {
      try {
        await vid.play();
        if (!cancelled) {
          setVideoNeedsTap(false);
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
  }, [isActive, isPaused, isSuspended, isMuted, hasMusic, videoError, onVideoPlaybackStateChange]);

  // Clean up video element on unmount
  useEffect(() => {
    const vid = videoRef.current;
    return () => {
      if (singleTapTimeoutRef.current) clearTimeout(singleTapTimeoutRef.current);
      if (vid) {
        try {
          vid.pause();
          vid.removeAttribute("src");
          vid.load();
        } catch {}
      }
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
            <div
              className={cn(
                "relative w-full h-full flex items-center justify-center bg-black",
                isLandscapeVideo && "pb-16 md:pb-10"
              )}
            >
              {!isPortraitVideo && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background:
                      "radial-gradient(ellipse at center, rgba(30,41,59,0.55) 0%, rgba(2,6,23,0.92) 70%, rgba(0,0,0,1) 100%)",
                  }}
                />
              )}
              <video
                ref={videoRef}
                src={resolveMediaUrl(videoItem)}
                playsInline
                loop
                preload={isNearActive ? "auto" : "metadata"}
                onLoadedMetadata={(e) => {
                  const vw = e.currentTarget.videoWidth;
                  const vh = e.currentTarget.videoHeight;
                  if (vw > 0 && vh > 0) {
                    setVideoRatio(vw / vh);
                  }
                }}
                onTimeUpdate={(e) => {
                  const dur = e.currentTarget.duration;
                  if (dur > 0) {
                    setVideoProgress(
                      Math.min(100, (e.currentTarget.currentTime / dur) * 100)
                    );
                  }
                }}
                onError={() => setVideoError(true)}
                className={cn(
                  "relative z-[1] transition-[object-fit] duration-150",
                  isPortraitVideo
                    ? "w-full h-full object-cover"
                    : "w-full h-full max-w-full max-h-full object-contain"
                )}
              />
            </div>
          ) : activeImage ? (
            <>
              {/* Ambient blurred backdrop for non-9:16 photos */}
              <img
                src={resolveMediaUrl(activeImage)}
                alt=""
                aria-hidden="true"
                className="absolute inset-0 w-full h-full object-cover scale-110 blur-2xl opacity-45"
              />
              <img
                src={resolveMediaUrl(activeImage)}
                alt={post.content ? post.content.slice(0, 80) : `@${post.user?.username} paylaşımı`}
                loading={isNearActive ? "eager" : "lazy"}
                className="relative z-[1] w-full h-full object-contain"
              />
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
            </>
          ) : (
            /* Editorial Typography / Music Canvas for text-only posts */
            <div
              className="w-full h-full flex flex-col items-center justify-center px-7 pb-24 text-center relative overflow-hidden"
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

          {/* Video playback fallback when corrupted/unavailable */}
          {videoItem && videoError && (
            <div className="flex flex-col items-center justify-center gap-2 px-6 text-center text-white/75">
              <Clapperboard className="w-9 h-9 opacity-60" />
              <p className="text-sm font-medium">Video şu anda oynatılamıyor.</p>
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
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[44%] z-[3]"
          style={{
            background:
              "linear-gradient(to top, rgba(3,7,18,0.94) 0%, rgba(3,7,18,0.72) 48%, rgba(3,7,18,0.24) 78%, rgba(3,7,18,0) 100%)",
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

        {/* Bottom Overlay Content: Left Info + Right Frosted Glass Action Column (Safely cleared above gs-dock) */}
        <div className="absolute inset-x-0 bottom-0 z-10 flex items-end justify-between gap-3 px-4 pb-[calc(98px+env(safe-area-inset-bottom,0px))] md:pb-5 pointer-events-none">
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
                  className="px-3 py-1 rounded-full border border-white/45 bg-white/15 hover:bg-white/25 text-white text-xs font-semibold backdrop-blur-sm transition-colors cursor-pointer shrink-0"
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

            {/* Music Ticker Line */}
            {post.musicTrack && (
              <div className="flex items-center gap-2 text-white/95 text-xs font-medium min-w-0 pt-0.5">
                <span className="flex items-center justify-center w-5 h-5 rounded-full bg-white/15 shrink-0">
                  <Music2 className="w-3 h-3 text-sky-300" />
                </span>
                <span className="truncate">
                  {post.musicTrack.title} - {post.musicTrack.artist}
                </span>
              </div>
            )}
          </div>

          {/* Right Clean Frosted Glass Action Rail */}
          <div className="flex flex-col items-center gap-3 shrink-0 pointer-events-auto pb-0.5 p-1.5 rounded-full bg-white/[0.06] backdrop-blur-xl border border-white/15 shadow-[0_14px_34px_rgba(0,0,0,0.42),inset_0_1px_0_rgba(255,255,255,0.2)]">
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

            {/* Mute / Unmute */}
            {(videoItem || hasMusic) && (
              <button
                type="button"
                onClick={onToggleMute}
                aria-label={isMuted ? "Sesi aç" : "Sesi kapat"}
                className="w-11 h-11 rounded-full bg-black/45 hover:bg-black/65 text-white flex items-center justify-center backdrop-blur-md ring-1 ring-white/20 cursor-pointer active:scale-90 transition-all"
              >
                <span key={`mute-${isMuted ? "m" : "u"}`} className="inline-flex items-center justify-center icon-anim-pop">
                  {isMuted ? (
                    <VolumeX className="w-[20px] h-[20px] text-white/85" />
                  ) : (
                    <Volume2 className="w-[20px] h-[20px] text-sky-300" />
                  )}
                </span>
              </button>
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
}

export function ScrollFeed() {
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuthStore();
  const { openModal } = useAuthModalStore();

  useSEO({
    title: "Scroll | Genç Sosyal",
    description:
      "Genç Sosyal'de kısa videoları, müzikli anları ve topluluk paylaşımlarını dikey Scroll akışında keşfedin.",
    canonicalPath: "/scroll",
    allowIndexing: true,
  });

  const [filter, setFilter] = useState<ScrollFilter>("all");
  const [posts, setPosts] = useState<ScrollPost[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [activeIndex, setActiveIndex] = useState(0);
  const [isMuted, setIsMuted] = useState(false); // Unmuted by default per user preference
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [audioPausedExternal, setAudioPausedExternal] = useState(false);
  const isStoryCreateOpen = useStoryCreateModalStore((s) => s.isOpen);
  const isStoryViewerOpen = useStoryViewerStore((s) => s.isOpen);
  const isBackgroundSuspended = isStoryCreateOpen || isStoryViewerOpen;

  // Comment Drawer state
  const [commentPost, setCommentPost] = useState<ScrollPost | null>(null);
  const [comments, setComments] = useState<ScrollComment[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [commentInput, setCommentInput] = useState("");
  const [submittingComment, setSubmittingComment] = useState(false);

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const scrollAudioRef = useRef<HTMLAudioElement | null>(null);
  const activeAudioPostIdRef = useRef<number | null>(null);
  const snippetBoundsRef = useRef<{ start: number; end: number }>({ start: 0, end: 15 });
  const isFetchingRef = useRef(false);

  // Stop any regular Feed post audio when entering Scroll, and clean up Scroll audio on unmount
  useEffect(() => {
    useFeedMusicPlayer.getState().stop();
    const audio = new Audio();
    audio.preload = "auto";
    audio.loop = true;
    scrollAudioRef.current = audio;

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
      if (document.hidden && scrollAudioRef.current) {
        try {
          scrollAudioRef.current.pause();
        } catch {}
      }
    };

    audio.addEventListener("timeupdate", handleTimeUpdate);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      audio.removeEventListener("timeupdate", handleTimeUpdate);
      document.removeEventListener("visibilitychange", handleVisibility);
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
    async (targetPage: number, activeFilter: ScrollFilter, reset = false) => {
      if (isFetchingRef.current) return;
      isFetchingRef.current = true;
      if (reset) {
        setIsLoading(true);
        setLoadError(null);
      } else {
        setIsLoadingMore(true);
      }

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
          if (reset) return incoming;
          const seen = new Set(prev.map((p) => p.id));
          return [...prev, ...incoming.filter((p) => !seen.has(p.id))];
        });
        setHasMore(more);
        setPage(targetPage);
      } catch (err: any) {
        if (reset) {
          setLoadError(err?.message || "Akış yüklenirken bir sorun oluştu.");
        }
      } finally {
        isFetchingRef.current = false;
        setIsLoading(false);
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
    fetchScrollPosts(1, filter, true);
  }, [filter, fetchScrollPosts, stopScrollAudio]);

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

    if (isBackgroundSuspended) {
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
  }, [activePost, audioPausedExternal, isBackgroundSuspended, isMuted, stopScrollAudio]);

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
      {/* Top Floating Header Overlay */}
      <header className="absolute top-0 inset-x-0 z-30 flex items-center justify-between px-3.5 pt-[calc(10px+env(safe-area-inset-top,0px))] pb-2 pointer-events-none">
        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            type="button"
            onClick={() => navigate(-1)}
            aria-label="Geri dön"
            className="md:hidden w-9 h-9 rounded-full bg-black/45 hover:bg-black/65 backdrop-blur-md text-white flex items-center justify-center border border-white/15 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/45 md:bg-[var(--lg-surface-bg)] backdrop-blur-md text-white md:text-[var(--md-sys-color-on-surface)] text-xs font-bold tracking-tight border border-white/15 md:border-[var(--lg-border)]">
            <Clapperboard className="w-3.5 h-3.5 text-sky-400" />
            <span>Scroll</span>
          </span>
        </div>

        {/* Filter Tabs (Frosted glass gs-tabs with theme accent) */}
        <div
          role="tablist"
          aria-label="Scroll akış filtresi"
          className="pointer-events-auto flex items-center gap-1 p-1 rounded-full bg-black/45 backdrop-blur-xl border border-white/18 shadow-lg"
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
                  active ? "text-white" : "text-white/65 hover:text-white"
                )}
              >
                {active && (
                  <motion.span
                    layoutId="scroll-filter-underline"
                    className="absolute inset-0 rounded-full bg-white/16 border border-white/25"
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
            className="w-9 h-9 rounded-full bg-black/45 md:bg-slate-900/75 hover:bg-black/70 backdrop-blur-md text-white flex items-center justify-center border border-white/15 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
      </header>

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
              isMuted={isMuted}
              autoplayBlocked={autoplayBlocked}
              onUnlockAudio={handleUnlockAudio}
              onToggleMute={handleToggleMute}
              onOpenComments={openCommentDrawer}
              onUpdatePost={handleUpdatePost}
              audioPausedExternal={audioPausedExternal}
              onToggleExternalPause={() => setAudioPausedExternal((p) => !p)}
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
