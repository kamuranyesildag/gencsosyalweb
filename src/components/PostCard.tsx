import React, { Suspense, lazy, useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router";
import { VerifiedBadge } from "./VerifiedBadge";
import { CoffeeSupportBadge } from "./CoffeeSupportBadge";
import {
  Image as ImageIcon,
  ShieldAlert,
  Heart,
  MessageCircle,
  Repeat2,
  Bookmark,
  MoreHorizontal,
  Edit2,
  Trash2,
  AlertTriangle,
  Share2,
  Eye,
  Link2,
  Users,
  Lock,
  Globe,
  Sparkles,
  ThumbsUp,
  Laugh,
  Frown,
  Flame,
  Play,
} from "lucide-react";
import { Avatar } from "./ui/Avatar";
import { Button } from "./ui/Button";
import { RichText } from "./RichText";

const ReportDialog = lazy(() =>
  import("./ReportDialog").then((m) => ({ default: m.ReportDialog }))
);
import {
  Dropdown,
  DropdownTrigger,
  DropdownContent,
  DropdownItem,
  DropdownDivider,
} from "./ui/Dropdown";
import { formatTimeAgo, cn } from "../lib/utils";
import { fetchApi } from "../lib/api";
import { useAuthStore } from "../context/useAuth";
import { useAuthModalStore } from "../context/useAuthModal";
import { useFollowStore } from "../context/useFollowStore";
import { useStoryCreateModalStore } from "../context/useStoryCreateModal";
import { motion, AnimatePresence } from "motion/react";
import { toast } from "./ui/Toast";
import { confirmDialog } from "./ui/ConfirmDialog";
import { PostMediaGallery } from "./media/PostMediaGallery";
import { FloatingLikersOverlay, type PostLiker } from "./media/FloatingLikersOverlay";
import { PostMusicPlayer } from "./posts/PostMusicPlayer";
import { triggerHaptic } from "../utils/haptics";

function formatCompactCount(value: number): string {
  const n = Number(value || 0);
  if (!Number.isFinite(n) || n <= 0) return "0";
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, "")}B`;
  return String(n);
}

interface PostCardProps {
  post: any;
  key?: React.Key;
  className?: string;
  index?: number;
  isKeyboardFocused?: boolean;
  onPostDeleted?: (id: number) => void;
  onBookmarkToggled?: (id: number, isSaved: boolean) => void;
}

export const PostCard = React.memo(function PostCard({
  post,
  className,
  index,
  isKeyboardFocused,
  onPostDeleted,
  onBookmarkToggled,
}: PostCardProps) {
  const navigate = useNavigate();
  const [, setLiked] = useState(post.isLiked || false);
  const [reactionType, setReactionType] = useState<string | null>(post.myReaction || null);
  const [showReactionPicker, setShowReactionPicker] = useState(false);
  const reactionPickerTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const [likeCount, setLikeCount] = useState(post.likeCount || 0);
  const [recentLikers, setRecentLikers] = useState<PostLiker[]>(
    Array.isArray(post.recentLikers) ? post.recentLikers : []
  );
  const [saved, setSaved] = useState(post.isSaved || false);
  const [reposted, setReposted] = useState(post.isReposted || false);
  const [repostCount, setRepostCount] = useState(post.repostCount || 0);
  const [isLiking, setIsLiking] = useState(false);
  const [isReposting, setIsReposting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isRevealed, setIsRevealed] = useState(false);
  const [pollData, setPollData] = useState(post.pollData);
  const [isVoting, setIsVoting] = useState(false);
  const [localFollowOverride, setLocalFollowOverride] = useState<boolean | null>(null);
  const [isFollowLoading, setIsFollowLoading] = useState(false);
  const { user: currentUser, isAuthenticated } = useAuthStore();
  const { openModal } = useAuthModalStore();

  const isFollowedInStore = useFollowStore((state) => state.isFollowing(post.user?.id));
  const isFollowingUser =
    localFollowOverride !== null
      ? localFollowOverride
      : Boolean(post.user?.isFollowing || isFollowedInStore);

  useEffect(() => {
    if (Array.isArray(post.recentLikers)) {
      setRecentLikers(post.recentLikers);
    }
  }, [post.recentLikers]);

  useEffect(() => {
    if (post.user?.id && post.user?.isFollowing) {
      useFollowStore.getState().syncFromUser(post.user.id, true);
    }
  }, [post.user?.id, post.user?.isFollowing]);

  const [isEditing, setIsEditing] = useState(false);
  const [editContent, setEditContent] = useState(post.content);
  const [currentContent, setCurrentContent] = useState(post.content);
  const [, setIsDeleting] = useState(false);
  const [isSubmittingEdit, setIsSubmittingEdit] = useState(false);
  const [showReportDialog, setShowReportDialog] = useState(false);

  const postPublicId = post?.publicId || post?.id;
  const postAuthorId = post?.userId ?? post?.user?.id;
  const currentUserId = currentUser?.id;
  const isCurrentUserAdmin = Boolean(
    isAuthenticated &&
      currentUser &&
      currentUserId != null &&
      (String(currentUser.role || "").toLowerCase() === "admin" ||
        String(currentUser.role || "").toLowerCase() === "super_admin")
  );
  const isOwner = Boolean(
    isAuthenticated &&
      currentUser &&
      currentUserId != null &&
      postAuthorId != null &&
      Number(currentUserId) === Number(postAuthorId)
  );
  const canManagePost = Boolean(isOwner || isCurrentUserAdmin);

  const validCollaborators = (post.collaborators || []).filter((c: any) => {
    if (!c) return false;
    const authorId = post.user?.id || post.userId;
    const authorUsername = (post.user?.username || "").toLowerCase();
    const cUsername = (c.username || "").toLowerCase();
    if (c.userId && authorId && c.userId === authorId) return false;
    if (cUsername && authorUsername && cUsername === authorUsername) return false;
    return true;
  });
  const hasCollab = validCollaborators.length > 0;
  const firstCollab = hasCollab ? validCollaborators[0] : null;

  const articleRef = useRef<HTMLElement>(null);
  const hasViewed = useRef(false);

  useEffect(() => {
    if (!articleRef.current || hasViewed.current) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && !hasViewed.current) {
          hasViewed.current = true;
          fetchApi("/feed/view", {
            method: "POST",
            data: { postId: postPublicId },
          }).catch((err) => {
            console.error("View tracking failed", err);
          });
          observer.disconnect();
        }
      },
      { threshold: 0.5 }
    );

    observer.observe(articleRef.current);
    return () => observer.disconnect();
  }, [postPublicId]);

  const handleVote = async (e: React.MouseEvent, optionId: number) => {
    e.stopPropagation();
    if (!isAuthenticated) return openModal();
    if (isVoting || pollData?.userVotedOptionId) return;

    setIsVoting(true);
    try {
      const res = await fetchApi(`/posts/${postPublicId}/poll/vote`, {
        method: "POST",
        data: { optionId },
      });
      if (res.ok) {
        setPollData((prev: any) => {
          if (!prev) return prev;
          const newOptions = prev.options.map((o: any) =>
            o.id === optionId ? { ...o, voteCount: (o.voteCount || 0) + 1 } : o
          );
          return {
            ...prev,
            options: newOptions,
            totalVotes: (prev.totalVotes || 0) + 1,
            userVotedOptionId: optionId,
          };
        });
        toast.success("Oyunuz kaydedildi!");
      } else {
        toast.error("Oy verme başarısız.");
      }
    } catch (err) {
      console.error(err);
      toast.error("Oy verme başarısız.");
    } finally {
      setIsVoting(false);
    }
  };

  useEffect(() => {
    const handleUserFollowToggled = (e: CustomEvent) => {
      if (post.user && Number(e.detail?.userId) === Number(post.user.id)) {
        setLocalFollowOverride(Boolean(e.detail.isFollowing));
        useFollowStore.getState().setFollowing(
          Number(post.user.id),
          Boolean(e.detail.isFollowing)
        );
      }
    };
    window.addEventListener("user_follow_toggled", handleUserFollowToggled as EventListener);
    return () =>
      window.removeEventListener(
        "user_follow_toggled",
        handleUserFollowToggled as EventListener
      );
  }, [post.user]);

  const handleFollow = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isAuthenticated) return openModal();
    if (isFollowLoading || !post.user?.id) return;

    const targetUserId = Number(post.user.id);
    setIsFollowLoading(true);
    setLocalFollowOverride(true);
    useFollowStore.getState().setFollowing(targetUserId, true);

    try {
      const res = await fetchApi(`/users/${targetUserId}/follow`, { method: "POST" });
      const json = await res.json();
      if (!json.success) {
        setLocalFollowOverride(false);
        useFollowStore.getState().setFollowing(targetUserId, false);
        toast.error(json.error?.message || "Takip edilemedi");
      } else {
        toast.success("Takip edildi");
        triggerHaptic("medium");
        window.dispatchEvent(
          new CustomEvent("user_follow_toggled", {
            detail: { userId: targetUserId, isFollowing: true },
          })
        );
      }
    } catch {
      setLocalFollowOverride(false);
      useFollowStore.getState().setFollowing(targetUserId, false);
      toast.error("Bir hata oluştu");
    } finally {
      setIsFollowLoading(false);
    }
  };

  const handleReaction = async (e: React.MouseEvent, type: string = "like") => {
    e.stopPropagation();
    if (!isAuthenticated) return openModal();
    if (isLiking) return;
    setIsLiking(true);
    setShowReactionPicker(false);
    triggerHaptic("light");

    const isRemoving = reactionType === type;
    const oldReaction = reactionType;
    const currentLikeCount = likeCount;
    const prevLikers = recentLikers;

    try {
      if (isRemoving) {
        setReactionType(null);
        setLiked(false);
        setLikeCount(Math.max(0, currentLikeCount - 1));
        if (currentUser?.id) {
          setRecentLikers((prev) => prev.filter((u) => Number(u.id) !== Number(currentUser.id)));
        }
        const res = await fetchApi(`/posts/${postPublicId}/reaction`, { method: "DELETE" });
        if (!res.ok) throw new Error("Failed");
      } else {
        const wasEmpty = !reactionType;
        setReactionType(type);
        setLiked(true);
        if (wasEmpty) setLikeCount(currentLikeCount + 1);
        if (currentUser?.id && currentUser?.username) {
          setRecentLikers((prev) => [
            {
              id: Number(currentUser.id),
              username: currentUser.username,
              displayName: currentUser.displayName || currentUser.username,
              avatarUrl: currentUser.avatarUrl || null,
              isVerified: Boolean(currentUser.isVerified),
              type,
            },
            ...prev.filter((u) => Number(u.id) !== Number(currentUser.id)),
          ]);
        }
        const res = await fetchApi(`/posts/${postPublicId}/reaction`, {
          method: "POST",
          data: { type },
        });
        if (!res.ok) throw new Error("Failed");
      }
    } catch (err) {
      console.error(err);
      setReactionType(oldReaction);
      setLiked(!!oldReaction);
      setLikeCount(currentLikeCount);
      setRecentLikers(prevLikers);
    } finally {
      setIsLiking(false);
    }
  };

  const handleMouseEnterPicker = () => {
    if (reactionPickerTimeoutRef.current) clearTimeout(reactionPickerTimeoutRef.current);
    setShowReactionPicker(true);
  };

  const handleMouseLeavePicker = () => {
    reactionPickerTimeoutRef.current = setTimeout(() => {
      setShowReactionPicker(false);
    }, 300);
  };

  const handleRepost = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isAuthenticated) return openModal();
    if (isReposting) return;
    setIsReposting(true);
    triggerHaptic("medium");

    const isCurrentlyReposted = reposted;
    const currentRepostCount = repostCount;

    try {
      if (isCurrentlyReposted) {
        setReposted(false);
        setRepostCount(Math.max(0, currentRepostCount - 1));
        const res = await fetchApi(`/posts/${postPublicId}/repost`, { method: "DELETE" });
        if (!res.ok) throw new Error("Failed");
      } else {
        setReposted(true);
        setRepostCount(currentRepostCount + 1);
        const res = await fetchApi(`/posts/${postPublicId}/repost`, { method: "POST" });
        if (!res.ok) throw new Error("Failed");
      }
    } catch (err) {
      console.error(err);
      setReposted(isCurrentlyReposted);
      setRepostCount(currentRepostCount);
    } finally {
      setIsReposting(false);
    }
  };

  const handleBookmark = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isAuthenticated) return openModal();
    if (isSaving) return;
    setIsSaving(true);
    triggerHaptic("light");

    const isCurrentlySaved = saved;

    try {
      if (isCurrentlySaved) {
        setSaved(false);
        onBookmarkToggled?.(post.id, false);
        const res = await fetchApi(`/posts/${postPublicId}/bookmark`, { method: "DELETE" });
        if (!res.ok) throw new Error("Failed");
        toast.info("Gönderi kaydedilenlerden çıkarıldı.");
      } else {
        setSaved(true);
        onBookmarkToggled?.(post.id, true);
        const res = await fetchApi(`/posts/${postPublicId}/bookmark`, { method: "POST" });
        if (!res.ok) throw new Error("Failed");
        toast.success("Gönderi kaydedildi!");
      }
    } catch (err) {
      console.error(err);
      setSaved(isCurrentlySaved);
      onBookmarkToggled?.(post.id, isCurrentlySaved);
      toast.error("İşlem sırasında bir hata oluştu.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleShareToStory = (e: React.MouseEvent) => {
    e.stopPropagation();
    triggerHaptic("medium");
    if (!isAuthenticated) {
      openModal();
      return;
    }
    if (post.visibility === "PRIVATE") {
      toast.warning("Gizli gönderiler hikâyede paylaşılamaz.");
      return;
    }
    const mediaArr = Array.isArray(post.media) ? post.media : [];
    const checkIsVideoItem = (m: any) => {
      if (!m) return false;
      const u = typeof m === "string" ? m : m?.url || m?.mediaUrl || "";
      const t = typeof m === "object" ? (m?.type || m?.mediaType || "") : "";
      return (
        t === "video" ||
        (typeof u === "string" && /\.(mp4|webm|mov|m4v)(\?|$)/i.test(u))
      );
    };
    const firstMedia = mediaArr.find(checkIsVideoItem) || mediaArr[0] || null;
    const mediaUrl =
      typeof firstMedia === "string"
        ? firstMedia
        : firstMedia?.url || firstMedia?.mediaUrl || null;
    const isVideo = checkIsVideoItem(firstMedia);

    useStoryCreateModalStore.getState().openStoryCreateWithPost({
      id: Number(post.id),
      content: String(currentContent || post.content || ""),
      mediaUrl: mediaUrl || null,
      mediaType: mediaUrl ? (isVideo ? "video" : "image") : null,
      createdAt: post.createdAt,
      likeCount,
      commentCount: post.commentCount || 0,
      communityName: post.community?.name || null,
      projectTitle: post.project?.title || null,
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
  };

  const handleShare = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const url = `${window.location.origin}/post/${postPublicId}`;
    const title = `${post.user?.displayName || post.user?.username} - Genç Sosyal`;

    if (navigator.share) {
      try {
        await navigator.share({
          title,
          text: currentContent?.slice(0, 100),
          url,
        });
        return;
      } catch {
        // Fallback to clipboard
      }
    }

    try {
      await navigator.clipboard.writeText(url);
      toast.success("Gönderi bağlantısı panoya kopyalandı!");
    } catch {
      toast.error("Bağlantı kopyalanamadı.");
    }
  };

  const handleDelete = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!canManagePost) return;
    const confirmed = await confirmDialog(
      "Gönderiyi Sil",
      "Bu gönderiyi silmek istediğinize emin misiniz? Bu işlem geri alınamaz."
    );
    if (!confirmed) return;

    setIsDeleting(true);
    try {
      const res = await fetchApi(`/posts/${postPublicId}`, { method: "DELETE" });
      if (res.ok) {
        toast.success("Gönderi silindi.");
        if (onPostDeleted) onPostDeleted(post.id);
      } else {
        toast.error("Gönderi silinemedi.");
      }
    } catch (err) {
      console.error(err);
      toast.error("Silme işleminde hata oluştu.");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleEditSubmit = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!canManagePost || !editContent.trim()) return;
    setIsSubmittingEdit(true);
    try {
      const res = await fetchApi(`/posts/${postPublicId}`, {
        method: "PATCH",
        data: { content: editContent },
      });
      if (res.ok) {
        setCurrentContent(editContent);
        setIsEditing(false);
        toast.success("Gönderi güncellendi.");
      } else {
        toast.error("Güncelleme başarısız.");
      }
    } catch (err) {
      console.error(err);
      toast.error("Güncelleme başarısız.");
    } finally {
      setIsSubmittingEdit(false);
    }
  };

  const staggerMs = Math.min(index ?? 0, 6) * 35;

  return (
    <div
      className="w-full gs-feed-item gs-card-enter"
      style={{ ["--gs-stagger" as string]: `${staggerMs}ms` }}
    >
      <article
        ref={articleRef}
        id={index !== undefined ? `post-index-${index}` : `post-${postPublicId}`}
        onClick={(e) => {
          const target = e.target as HTMLElement;
          if (!target.closest("button") && !target.closest("a") && !target.closest("textarea")) {
            navigate(`/post/${postPublicId}`);
          }
        }}
        className={cn(
          "group relative flex flex-col w-full gs-post-card px-4 py-3.5 sm:px-5 sm:py-4 cursor-pointer",
          isKeyboardFocused &&
            "ring-1 ring-[#1D9BF0]/70 bg-[#1D9BF0]/[0.04]",
          post.postType === "SENSITIVE" && !isRevealed && "opacity-95",
          className
        )}
      >
        {/* Integrated Context Ribbon (Repost / Quote / Collab / Community / Project) */}
        {(post.repostedBy ||
          (!post.repostedBy && post.quotedPost) ||
          (!post.repostedBy && hasCollab && firstCollab) ||
          post.community ||
          post.project) && (
          <div className="flex flex-wrap items-center gap-2 pb-2.5 mb-3 border-b border-[var(--lg-border)]/60 text-[12px]">
            {post.repostedBy && (
              <div className="inline-flex items-center gap-1.5 font-semibold text-emerald-600 dark:text-emerald-400">
                <Repeat2 className="w-3.5 h-3.5 shrink-0" />
                <Link
                  to={`/profile/${post.repostedBy?.username}`}
                  onClick={(e) => e.stopPropagation()}
                  className="hover:underline"
                >
                  {post.repostedBy?.displayName || post.repostedBy?.username}
                </Link>
                <span className="text-[var(--md-sys-color-on-surface-variant)] font-normal">
                  yeniden paylaştı
                </span>
              </div>
            )}

            {!post.repostedBy && post.quotedPost && (
              <div className="inline-flex items-center gap-1.5 font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="13"
                  height="13"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
                  <path d="m15 5 4 4" />
                </svg>
                <span>
                  {post.user?.displayName || post.user?.username} alıntıladı
                </span>
              </div>
            )}

            {!post.repostedBy && hasCollab && firstCollab && (
              <div className="inline-flex items-center gap-1.5 font-medium text-[var(--md-sys-color-primary)]">
                <Users className="w-3.5 h-3.5 shrink-0" />
                <span className="font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                  Ortak Yayın:
                </span>
                <Link
                  to={`/profile/${post.user?.username}`}
                  onClick={(e) => e.stopPropagation()}
                  className="hover:underline font-semibold"
                >
                  {post.user?.displayName || post.user?.username}
                </Link>
                <span className="text-[var(--md-sys-color-on-surface-variant)]">ve</span>
                <Link
                  to={`/profile/${firstCollab.username}`}
                  onClick={(e) => e.stopPropagation()}
                  className="hover:underline font-semibold"
                >
                  {firstCollab.displayName || firstCollab.username}
                </Link>
              </div>
            )}

            {post.community && (
              <Link
                to={`/communities/${post.community.slug}`}
                onClick={(e) => e.stopPropagation()}
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[var(--md-sys-color-primary)]/12 text-[var(--md-sys-color-primary)] border border-[var(--md-sys-color-primary)]/20 font-semibold text-[11px] hover:bg-[var(--md-sys-color-primary)]/18 transition-colors ml-auto"
              >
                <Users className="w-3 h-3" />
                <span className="truncate max-w-[160px]">{post.community.name}</span>
              </Link>
            )}

            {post.project && (
              <Link
                to={`/projects/${post.project.id}`}
                onClick={(e) => e.stopPropagation()}
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-teal-500/12 text-teal-600 dark:text-teal-300 border border-teal-500/20 font-semibold text-[11px] hover:bg-teal-500/18 transition-colors ml-auto"
              >
                <Sparkles className="w-3 h-3" />
                <span className="truncate max-w-[160px]">{post.project.title}</span>
              </Link>
            )}
          </div>
        )}

        {/* Modern Unified Author Header */}
        <div className="flex items-start justify-between gap-2.5 mb-3">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            {/* Avatar */}
            <div className="shrink-0 relative">
              {hasCollab && firstCollab ? (
                <div className="relative w-11 h-11">
                  <Link
                    to={`/profile/${post.user?.username}`}
                    onClick={(e) => e.stopPropagation()}
                    aria-label={`${post.user?.displayName || post.user?.username} profili`}
                    className="absolute top-0 left-0 z-10 transition-transform duration-200 hover:scale-105"
                    title={post.user?.displayName || post.user?.username}
                  >
                    <Avatar
                      url={post.user?.avatarUrl}
                      name={post.user?.displayName || post.user?.username}
                      size="sm"
                      className="w-7.5 h-7.5 rounded-full ring-2 ring-[var(--md-sys-color-surface-container-low)]"
                    />
                  </Link>
                  <Link
                    to={`/profile/${firstCollab.username}`}
                    onClick={(e) => e.stopPropagation()}
                    aria-label={`${firstCollab.displayName || firstCollab.username} profili`}
                    className="absolute bottom-0 right-0 z-20 transition-transform duration-200 hover:scale-105"
                    title={firstCollab.displayName || firstCollab.username}
                  >
                    <Avatar
                      url={firstCollab.avatarUrl}
                      name={firstCollab.displayName || firstCollab.username}
                      size="sm"
                      className="w-7.5 h-7.5 rounded-full ring-2 ring-[var(--md-sys-color-surface-container-low)]"
                    />
                  </Link>
                </div>
              ) : (
                <Link
                  to={`/profile/${post.user?.username}`}
                  onClick={(e) => e.stopPropagation()}
                  aria-label={`${post.user?.displayName || post.user?.username} profili`}
                  className="block rounded-full ring-2 ring-transparent hover:ring-[var(--md-sys-color-primary)]/45 transition-all duration-200 hover:scale-[1.04] active:scale-95 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[var(--md-sys-color-primary)]"
                >
                  <Avatar
                    url={post.user?.avatarUrl}
                    name={post.user?.displayName || post.user?.username}
                    size="md"
                    className="w-10 h-10 sm:w-11 sm:h-11"
                  />
                </Link>
              )}
            </div>

            {/* Name + Badges + Meta */}
            <div className="min-w-0 flex-1 flex flex-col">
              <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                <Link
                  to={`/profile/${post.user?.username}`}
                  onClick={(e) => e.stopPropagation()}
                  className="flex items-center gap-1 min-w-0 group/author"
                >
                  <span className="font-bold text-[var(--md-sys-color-on-surface)] text-[14.5px] sm:text-[15px] tracking-tight group-hover/author:text-[var(--md-sys-color-primary)] transition-colors truncate leading-snug">
                    {post.user?.displayName || post.user?.username}
                  </span>
                  {post.user?.isVerified && (
                    <VerifiedBadge
                      iconClassName="w-3.5 h-3.5 text-[var(--md-sys-color-primary)] shrink-0"
                      targetUser={{
                        username: post.user.username,
                        displayName: post.user.displayName,
                        avatarUrl: post.user.avatarUrl,
                        isVerified: !!post.user.isVerified,
                        verificationCategory: post.user.verificationCategory,
                      }}
                    />
                  )}
                  {post.user?.supportBadge && (
                    <CoffeeSupportBadge
                      badge={post.user.supportBadge}
                      holderUsername={post.user.username}
                      compact
                    />
                  )}
                </Link>

                {hasCollab && firstCollab && (
                  <div className="flex items-center gap-1 min-w-0">
                    <span className="text-[var(--md-sys-color-on-surface-variant)] text-xs">
                      &amp;
                    </span>
                    <Link
                      to={`/profile/${firstCollab.username}`}
                      onClick={(e) => e.stopPropagation()}
                      className="flex items-center gap-1 min-w-0 group/collab"
                    >
                      <span className="font-bold text-[var(--md-sys-color-on-surface)] text-[14px] sm:text-[15px] group-hover/collab:text-[var(--md-sys-color-primary)] transition-colors truncate leading-snug">
                        {firstCollab.displayName || firstCollab.username}
                      </span>
                      {firstCollab.isVerified && (
                        <VerifiedBadge
                          iconClassName="w-3.5 h-3.5 text-[var(--md-sys-color-primary)] shrink-0"
                          targetUser={{
                            username: firstCollab.username,
                            displayName: firstCollab.displayName,
                            avatarUrl: firstCollab.avatarUrl,
                            isVerified: !!firstCollab.isVerified,
                            verificationCategory: firstCollab.verificationCategory,
                          }}
                        />
                      )}
                    </Link>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-1.5 text-[var(--md-sys-color-on-surface-variant)] text-[12px] font-medium mt-0.5">
                <span className="truncate max-w-[130px] sm:max-w-[200px]">
                  @{post.user?.username}
                </span>
                <span className="opacity-45">·</span>
                <time dateTime={post.createdAt} className="hover:underline shrink-0">
                  {formatTimeAgo(post.createdAt)}
                </time>
                {post.visibility && (
                  <span
                    className="inline-flex items-center gap-1 opacity-75 select-none"
                    title={
                      post.visibility === "PUBLIC"
                        ? "Herkese Açık"
                        : post.visibility === "FOLLOWERS"
                        ? "Sadece Takipçiler"
                        : "Yalnızca Ben"
                    }
                  >
                    <span className="opacity-45">·</span>
                    {post.visibility === "PUBLIC" && <Globe className="w-3 h-3" />}
                    {post.visibility === "FOLLOWERS" && <Users className="w-3 h-3" />}
                    {post.visibility === "PRIVATE" && <Lock className="w-3 h-3" />}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Right Header Controls: Follow Pill + Options */}
          <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
            {currentUser?.id !== post.user?.id && !isFollowingUser && !hasCollab && (
              <button
                type="button"
                onClick={handleFollow}
                disabled={isFollowLoading}
                className="lg-btn-primary h-7 px-3 rounded-full text-[11.5px] font-bold cursor-pointer disabled:opacity-50 shrink-0"
              >
                {post.user?.followsMe ? "Sen de Takip Et" : "Takip Et"}
              </button>
            )}

            <Dropdown>
              <DropdownTrigger>
                <button
                  type="button"
                  aria-label="Gönderi seçenekleri"
                  className="w-8 h-8 flex items-center justify-center rounded-full text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--glass-tint-hover)] active:scale-90 transition-all cursor-pointer"
                >
                  <MoreHorizontal className="w-4 h-4" />
                </button>
              </DropdownTrigger>
              <DropdownContent align="right" className="w-52">
                <DropdownItem onClick={handleShareToStory}>
                  <Sparkles className="w-4 h-4 mr-2 text-[var(--md-sys-color-primary)]" /> Hikâyeye Ekle
                </DropdownItem>
                <DropdownItem
                  onClick={() => {
                    navigator.clipboard.writeText(`${window.location.origin}/post/${postPublicId}`);
                    toast.success("Bağlantı kopyalandı");
                  }}
                >
                  <Link2 className="w-4 h-4 mr-2 text-[var(--md-sys-color-on-surface-variant)]" /> Bağlantıyı Kopyala
                </DropdownItem>
                {canManagePost ? (
                  <>
                    <DropdownItem onClick={() => setIsEditing(true)}>
                      <Edit2 className="w-4 h-4 mr-2 text-[var(--md-sys-color-on-surface-variant)]" /> Düzenle
                    </DropdownItem>
                    <DropdownDivider />
                    <DropdownItem
                      onClick={handleDelete}
                      className="text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                    >
                      <Trash2 className="w-4 h-4 mr-2" /> Sil
                    </DropdownItem>
                  </>
                ) : (
                  <DropdownItem
                    onClick={() => setShowReportDialog(true)}
                    className="text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                  >
                    <AlertTriangle className="w-4 h-4 mr-2" /> Bildir
                  </DropdownItem>
                )}
              </DropdownContent>
            </Dropdown>
          </div>
        </div>

        {/* Main Content Column */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Content Body */}
          {isEditing && canManagePost ? (
            <div className="mt-1 mb-3" onClick={(e) => e.stopPropagation()}>
              <textarea
                autoFocus
                className="w-full bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] rounded-2xl p-3.5 text-[15px] text-[var(--md-sys-color-on-surface)] focus:outline-hidden focus:ring-2 focus:ring-[var(--md-sys-color-primary)]/40 focus:border-[var(--md-sys-color-primary)] transition-all resize-none min-h-[100px] leading-relaxed"
                value={editContent}
                onChange={(e) => setEditContent(e.target.value)}
              />
              <div className="flex justify-end gap-2 mt-2.5">
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setIsEditing(false);
                    setEditContent(currentContent);
                  }}
                >
                  İptal
                </Button>
                <Button
                  size="sm"
                  variant="primary"
                  isLoading={isSubmittingEdit}
                  onClick={handleEditSubmit}
                >
                  Kaydet
                </Button>
              </div>
            </div>
          ) : (
            <div className="text-[15px] leading-[1.62] tracking-[-0.005em] text-[var(--md-sys-color-on-surface)] break-words">
              {post.postType === "SENSITIVE" && !isRevealed ? (
                <div className="p-5 my-2 bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] rounded-2xl text-center">
                  <ShieldAlert className="w-6 h-6 text-amber-500 mx-auto mb-2" />
                  <p className="text-sm font-semibold text-[var(--md-sys-color-on-surface)] mb-1">
                    {post.contentWarning || "Hassas İçerik"}
                  </p>
                  <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mb-3">
                    Bu gönderi içerik uyarısı nedeniyle gizlenmiştir.
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsRevealed(true);
                    }}
                    className="rounded-full"
                  >
                    Yine de Göster
                  </Button>
                </div>
              ) : (
                <>
                  {currentContent && (
                    <div className="mb-3 text-[14.5px] sm:text-[15px] text-[var(--md-sys-color-on-surface)] leading-[1.62] break-words [overflow-wrap:anywhere] [word-break:break-word] select-text">
                      <RichText text={currentContent} />
                    </div>
                  )}

                  {pollData && (
                    <div
                      className="mt-2.5 mb-3 border border-[var(--lg-border)] rounded-2xl overflow-hidden bg-[var(--md-sys-color-surface-container)]/75"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {pollData.options.map((opt: any, i: number) => {
                        const totalVotes =
                          pollData.options.reduce(
                            (acc: number, curr: any) =>
                              acc + (curr.votes || curr.voteCount || 0),
                            0
                          ) || 0;
                        const optVotes = opt.votes || opt.voteCount || 0;
                        const percent =
                          totalVotes === 0 ? 0 : Math.round((optVotes / totalVotes) * 100);
                        const hasVoted =
                          pollData.userVotedIndex !== undefined ||
                          !!pollData.userVotedOptionId;
                        const isVotedByMe =
                          pollData.userVotedIndex === i ||
                          pollData.userVotedOptionId === opt.id;

                        return (
                          <button
                            key={opt.id || i}
                            type="button"
                            disabled={isVoting || hasVoted}
                            onClick={(e) => handleVote(e, opt.id || i)}
                            className={cn(
                              "relative w-full flex items-center justify-between px-3.5 py-3 border-b border-[var(--lg-border)]/60 last:border-0 transition-all active:scale-[0.99] text-left overflow-hidden",
                              !hasVoted
                                ? "hover:bg-[var(--glass-tint-hover)] cursor-pointer"
                                : "cursor-default"
                            )}
                          >
                            <div
                              className={cn(
                                "absolute inset-0 origin-left transition-transform duration-500 ease-out",
                                isVotedByMe
                                  ? "bg-[var(--md-sys-color-primary)]/18"
                                  : "bg-[var(--md-sys-color-on-surface)]/[0.06]"
                              )}
                              style={{
                                transform: `scaleX(${hasVoted ? percent / 100 : 0})`,
                              }}
                            />
                            <span
                              className={cn(
                                "relative z-10 text-[13.5px] font-medium",
                                isVotedByMe
                                  ? "text-[var(--md-sys-color-primary)] font-bold"
                                  : "text-[var(--md-sys-color-on-surface)]"
                              )}
                            >
                              {opt.text}
                            </span>
                            <span className="relative z-10 text-xs font-bold tabular-nums text-[var(--md-sys-color-on-surface-variant)] shrink-0 ml-2">
                              {hasVoted ? `%${percent}` : ""}
                            </span>
                          </button>
                        );
                      })}
                      <div className="px-3.5 py-2 text-[11.5px] text-[var(--md-sys-color-on-surface-variant)] border-t border-[var(--lg-border)]/60 bg-[var(--md-sys-color-surface-container-low)]/70 font-semibold">
                        Toplam{" "}
                        {pollData.options.reduce(
                          (acc: number, curr: any) =>
                            acc + (curr.votes || curr.voteCount || 0),
                          0
                        )}{" "}
                        oy
                      </div>
                    </div>
                  )}

                  {post.quotedPost && (() => {
                    const qp = post.quotedPost;
                    const isRestrictedQuote =
                      !qp.user ||
                      Boolean(qp.deletedAt) ||
                      Boolean(qp.isHidden) ||
                      qp.moderationStatus === "REJECTED" ||
                      qp.moderationStatus === "PENDING";

                    if (isRestrictedQuote) {
                      return (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="mt-2.5 mb-2 border border-[var(--lg-border)] rounded-2xl px-3.5 py-3 bg-[var(--md-sys-color-surface-container)]/45 flex items-center gap-2 text-xs text-[var(--md-sys-color-on-surface-variant)]"
                        >
                          <Lock className="w-3.5 h-3.5 shrink-0 opacity-75" />
                          <span>Bu alıntılanan gönderi şu anda görüntülenemiyor.</span>
                        </div>
                      );
                    }

                    const firstQuoteMedia =
                      Array.isArray(qp.media) && qp.media.length > 0 ? qp.media[0] : null;
                    const quoteMediaUrl =
                      typeof firstQuoteMedia === "string"
                        ? firstQuoteMedia
                        : firstQuoteMedia?.url || firstQuoteMedia?.mediaUrl || null;
                    const quoteMediaType =
                      typeof firstQuoteMedia === "object"
                        ? String(firstQuoteMedia?.type || firstQuoteMedia?.mediaType || "").toLowerCase()
                        : "";
                    const isQuoteVideo =
                      quoteMediaType.includes("video") ||
                      (typeof quoteMediaUrl === "string" &&
                        /\.(mp4|webm|mov|m4v)(\?|$)/i.test(quoteMediaUrl));
                    const quoteThumbUrl =
                      (typeof firstQuoteMedia === "object" &&
                        (firstQuoteMedia?.thumbnailUrl || firstQuoteMedia?.posterUrl)) ||
                      (!isQuoteVideo ? quoteMediaUrl : null);

                    return (
                      <div
                        role="link"
                        tabIndex={0}
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/post/${qp.publicId || qp.id}`);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            e.stopPropagation();
                            navigate(`/post/${qp.publicId || qp.id}`);
                          }
                        }}
                        className="mt-2.5 mb-2.5 border border-[var(--lg-border-outer)]/75 rounded-2xl p-3 bg-[var(--md-sys-color-surface-container)]/55 hover:bg-[var(--md-sys-color-surface-container)]/90 hover:border-[var(--md-sys-color-primary)]/35 cursor-pointer transition-all duration-150 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3478F6]"
                      >
                        <div className="flex items-center gap-2 mb-1.5 min-w-0">
                          <Avatar
                            url={qp.user?.avatarUrl}
                            name={qp.user?.displayName || qp.user?.username}
                            size="xs"
                            className="w-5 h-5 shrink-0"
                          />
                          <div className="flex items-center gap-1.5 text-[12px] min-w-0 flex-1">
                            <span className="font-bold text-[var(--md-sys-color-on-surface)] truncate">
                              {qp.user?.displayName || qp.user?.username}
                            </span>
                            {qp.user?.isVerified && (
                              <VerifiedBadge
                                iconClassName="w-3 h-3 text-[var(--md-sys-color-primary)] shrink-0"
                                withModal={false}
                              />
                            )}
                            <span className="text-[var(--md-sys-color-on-surface-variant)] truncate">
                              @{qp.user?.username}
                            </span>
                            {qp.createdAt && (
                              <span className="text-[var(--md-sys-color-on-surface-variant)] opacity-65 shrink-0">
                                · {formatTimeAgo(qp.createdAt)}
                              </span>
                            )}
                          </div>
                        </div>

                        {qp.content && (
                          <p className="text-[13.5px] text-[var(--md-sys-color-on-surface)]/92 line-clamp-3 leading-relaxed break-words">
                            {qp.content}
                          </p>
                        )}

                        {quoteThumbUrl ? (
                          <div className="mt-2 relative rounded-xl overflow-hidden bg-[var(--md-sys-color-surface-container-high)] border border-[var(--lg-border)] aspect-[16/9] max-h-[168px] w-full">
                            <img
                              src={quoteThumbUrl}
                              alt={qp.content?.slice(0, 60) || "Alıntılanan gönderi medyası"}
                              loading="lazy"
                              decoding="async"
                              className="w-full h-full object-cover"
                            />
                            {isQuoteVideo && (
                              <span className="absolute bottom-2 right-2 w-7 h-7 rounded-full bg-black/60 text-white flex items-center justify-center">
                                <Play className="w-3.5 h-3.5 fill-white ml-0.5" />
                              </span>
                            )}
                          </div>
                        ) : quoteMediaUrl ? (
                          <div className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--md-sys-color-primary-container)] text-[11.5px] font-semibold text-[var(--md-sys-color-primary)]">
                            {isQuoteVideo ? (
                              <Play className="w-3 h-3 fill-current" />
                            ) : (
                              <ImageIcon className="w-3 h-3" />
                            )}
                            <span>{isQuoteVideo ? "Video eklentisi" : "Medya eklentisi"}</span>
                          </div>
                        ) : null}
                      </div>
                    );
                  })()}

                  {post.media && post.media.length > 0 && (
                    <div className="mt-1 rounded-[18px] overflow-hidden ring-1 ring-black/5 dark:ring-white/[0.06]">
                      <PostMediaGallery
                        media={post.media}
                        user={post.user}
                        createdAt={post.createdAt}
                        recentLikers={recentLikers}
                        likeCount={likeCount}
                        postId={postPublicId}
                      />
                    </div>
                  )}

                  {(!post.media || post.media.length === 0) && recentLikers.length > 0 && (
                    <FloatingLikersOverlay
                      variant="compact"
                      likers={recentLikers}
                      likeCount={likeCount}
                      postId={postPublicId}
                    />
                  )}

                  {post.musicTrack && (
                    <div className="mt-2.5">
                      <PostMusicPlayer
                        postId={Number(post.id)}
                        musicTrack={post.musicTrack}
                        musicStartSec={post.musicStartSec}
                        musicSnippetSec={post.musicSnippetSec}
                      />
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* Balanced Single-Row 6-Action Bar: Yorum · Yeniden Paylaşım · Beğeni · Görüntülenme · Kaydetme · Paylaşma */}
          <div className="flex items-center justify-between gap-1 text-[var(--md-sys-color-on-surface-variant)] pt-2.5 mt-3 border-t border-[var(--lg-border)]/70 select-none">
            {/* 1. Yorum */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                navigate(`/post/${postPublicId}`);
              }}
              aria-label={`${post.commentCount || 0} yorum. Yorum yap.`}
              className="group/btn inline-flex items-center justify-center gap-1 min-h-[36px] px-2 sm:px-2.5 rounded-full text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)]/10 transition-colors duration-100 cursor-pointer"
            >
              <MessageCircle className="w-[17px] h-[17px] stroke-[1.85] shrink-0" />
              <span className="text-[11.5px] sm:text-[12px] font-semibold tabular-nums">
                {formatCompactCount(post.commentCount || 0)}
              </span>
            </button>

            {/* 2. Yeniden Paylaşım */}
            <div onClick={(e) => e.stopPropagation()}>
              <Dropdown>
                <DropdownTrigger>
                  <button
                    type="button"
                    aria-label={`${repostCount} yeniden paylaşım.`}
                    className={cn(
                      "group/btn inline-flex items-center justify-center gap-1 min-h-[36px] px-2 sm:px-2.5 rounded-full transition-colors duration-100 cursor-pointer",
                      reposted
                        ? "text-[#35C6D8] bg-[#35C6D8]/12 ring-1 ring-[#35C6D8]/25 font-semibold"
                        : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[#35C6D8] hover:bg-[#35C6D8]/10"
                    )}
                  >
                    <span
                      key={`repost-${reposted ? "on" : "off"}`}
                      className={cn("inline-flex items-center justify-center", reposted && "icon-anim-repost")}
                    >
                      <Repeat2
                        className={cn(
                          "w-[17px] h-[17px] shrink-0",
                          reposted ? "stroke-[2.2]" : "stroke-[1.85]"
                        )}
                      />
                    </span>
                    <span className="text-[11.5px] sm:text-[12px] font-semibold tabular-nums">
                      {formatCompactCount(repostCount)}
                    </span>
                  </button>
                </DropdownTrigger>
                <DropdownContent align="left" className="w-48 rounded-2xl p-1">
                  <DropdownItem
                    onClick={(e) => {
                      e.stopPropagation();
                      handleRepost(e);
                    }}
                  >
                    <div className="flex items-center gap-2">
                      <Repeat2 className="w-4 h-4" />
                      <span>{reposted ? "Repost'u Geri Al" : "Repost"}</span>
                    </div>
                  </DropdownItem>
                  <DropdownItem
                    onClick={(e) => {
                      e.stopPropagation();
                      navigate(`/create?quoteId=${post.id}`);
                    }}
                  >
                    <div className="flex items-center gap-2">
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
                        <path d="m15 5 4 4" />
                      </svg>
                      <span>Alıntıla</span>
                    </div>
                  </DropdownItem>
                  <DropdownItem onClick={handleShareToStory}>
                    <div className="flex items-center gap-2 text-[var(--md-sys-color-primary)] font-semibold">
                      <Sparkles className="w-4 h-4" />
                      <span>Hikâyeye Ekle</span>
                    </div>
                  </DropdownItem>
                </DropdownContent>
              </Dropdown>
            </div>

            {/* 3. Beğeni (Nova Blue Active Highlight + Micro Scale Animation) */}
            <div
              className="relative"
              onMouseEnter={handleMouseEnterPicker}
              onMouseLeave={handleMouseLeavePicker}
            >
              <AnimatePresence>
                {showReactionPicker && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.92 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.94 }}
                    transition={{ duration: 0.14 }}
                    className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 flex items-center gap-1 p-1.5 liquid-glass-strong border border-[var(--lg-border-outer)] shadow-xl rounded-full z-50"
                  >
                    {[
                      { type: "like", label: "Beğen", Icon: ThumbsUp, color: "text-[#3478F6] hover:bg-[#3478F6]/15" },
                      { type: "love", label: "Sevgi", Icon: Heart, color: "text-rose-500 hover:bg-rose-500/15" },
                      { type: "haha", label: "Güldürdü", Icon: Laugh, color: "text-amber-500 hover:bg-amber-500/15" },
                      { type: "wow", label: "Harika", Icon: Sparkles, color: "text-violet-500 hover:bg-violet-500/15" },
                      { type: "sad", label: "Üzücü", Icon: Frown, color: "text-indigo-400 hover:bg-indigo-500/15" },
                      { type: "angry", label: "Ateşli", Icon: Flame, color: "text-orange-500 hover:bg-orange-500/15" },
                    ].map(({ type, label, Icon, color }) => (
                      <button
                        key={type}
                        type="button"
                        onClick={(e) => handleReaction(e, type)}
                        className={cn(
                          "w-8 h-8 rounded-full inline-flex items-center justify-center hover:scale-120 transition-transform duration-150 origin-bottom active:scale-90 cursor-pointer",
                          color,
                          reactionType === type && "bg-[var(--md-sys-color-primary-container)] ring-1 ring-[var(--md-sys-color-primary)]/40"
                        )}
                        title={label}
                        aria-label={label}
                      >
                        <Icon className={cn("w-4 h-4", type === "love" && "fill-current")} />
                      </button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>

              <button
                type="button"
                onClick={(e) => handleReaction(e, reactionType || "like")}
                aria-label={`${likeCount} beğeni.`}
                aria-pressed={Boolean(reactionType)}
                className={cn(
                  "group/btn inline-flex items-center justify-center gap-1 min-h-[36px] px-2 sm:px-2.5 rounded-full transition-colors duration-100 cursor-pointer",
                  reactionType
                    ? "text-[#1D9BF0] bg-[#1D9BF0]/14 ring-1 ring-[#1D9BF0]/30 font-semibold"
                    : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[#1D9BF0] hover:bg-[#1D9BF0]/10"
                )}
              >
                <span
                  key={`reaction-${reactionType || "none"}`}
                  className={cn(
                    "inline-flex items-center justify-center",
                    reactionType && "icon-anim-heart"
                  )}
                >
                  {reactionType === "love" ? (
                    <Heart className="w-[17px] h-[17px] fill-[#1D9BF0] stroke-[#1D9BF0] shrink-0" />
                  ) : reactionType === "haha" ? (
                    <Laugh className="w-[17px] h-[17px] text-amber-500 shrink-0" />
                  ) : reactionType === "wow" ? (
                    <Sparkles className="w-[17px] h-[17px] text-violet-500 shrink-0" />
                  ) : reactionType === "sad" ? (
                    <Frown className="w-[17px] h-[17px] text-indigo-400 shrink-0" />
                  ) : reactionType === "angry" ? (
                    <Flame className="w-[17px] h-[17px] text-orange-500 fill-orange-500/30 shrink-0" />
                  ) : reactionType === "like" ? (
                    <Heart className="w-[17px] h-[17px] fill-[#1D9BF0] stroke-[#1D9BF0] shrink-0" />
                  ) : (
                    <Heart className="w-[17px] h-[17px] stroke-[1.85] shrink-0" />
                  )}
                </span>
                <span className="text-[11.5px] sm:text-[12px] font-semibold tabular-nums">
                  {formatCompactCount(likeCount)}
                </span>
              </button>
            </div>

            {/* 4. Görüntülenme */}
            <div
              className="inline-flex items-center justify-center gap-1 min-h-[36px] px-1.5 sm:px-2 text-[var(--md-sys-color-on-surface-variant)] text-[11.5px] sm:text-[12px] font-medium tabular-nums"
              title={`${post.viewCount || 0} görüntülenme`}
              aria-label={`${post.viewCount || 0} görüntülenme`}
            >
              <Eye className="w-[16px] h-[16px] stroke-[1.85] shrink-0 opacity-85" />
              <span>{formatCompactCount(post.viewCount || 0)}</span>
            </div>

            {/* 5. Kaydetme */}
            <button
              type="button"
              onClick={handleBookmark}
              aria-label={saved ? "Kaydedilenlerden kaldır" : "Kaydet"}
              aria-pressed={saved}
              className={cn(
                "group/btn min-w-[36px] min-h-[36px] rounded-full transition-colors duration-100 inline-flex items-center justify-center cursor-pointer",
                saved
                  ? "text-[var(--md-sys-color-primary)] bg-[var(--md-sys-color-primary)]/14 ring-1 ring-[var(--md-sys-color-primary)]/30"
                  : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)]/10"
              )}
            >
              <span
                key={`bookmark-${saved ? "on" : "off"}`}
                className={cn("inline-flex items-center justify-center", saved && "icon-anim-bookmark")}
              >
                <Bookmark
                  className={cn(
                    "w-[17px] h-[17px] shrink-0",
                    saved
                      ? "fill-[var(--md-sys-color-primary)] stroke-[var(--md-sys-color-primary)]"
                      : "stroke-[1.85]"
                  )}
                />
              </span>
            </button>

            {/* 6. Paylaşma */}
            <div onClick={(e) => e.stopPropagation()}>
              <Dropdown>
                <DropdownTrigger>
                  <button
                    type="button"
                    aria-label="Paylaş"
                    className="group/btn min-w-[36px] min-h-[36px] rounded-full text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)]/10 transition-colors duration-100 inline-flex items-center justify-center cursor-pointer"
                  >
                    <Share2 className="w-[17px] h-[17px] stroke-[1.85] shrink-0" />
                  </button>
                </DropdownTrigger>
                <DropdownContent align="right" className="w-52 rounded-2xl p-1">
                  <DropdownItem onClick={handleShareToStory}>
                    <div className="flex items-center gap-2 text-[var(--md-sys-color-primary)] font-semibold">
                      <Sparkles className="w-4 h-4" />
                      <span>Hikâyende Paylaş</span>
                    </div>
                  </DropdownItem>
                  <DropdownItem
                    onClick={(e) => {
                      e.stopPropagation();
                      navigator.clipboard.writeText(`${window.location.origin}/post/${postPublicId}`);
                      toast.success("Gönderi bağlantısı panoya kopyalandı!");
                    }}
                  >
                    <div className="flex items-center gap-2">
                      <Link2 className="w-4 h-4" />
                      <span>Bağlantıyı Kopyala</span>
                    </div>
                  </DropdownItem>
                  <DropdownItem onClick={handleShare}>
                    <div className="flex items-center gap-2">
                      <Share2 className="w-4 h-4" />
                      <span>Diğer Uygulamalarda Paylaş</span>
                    </div>
                  </DropdownItem>
                </DropdownContent>
              </Dropdown>
            </div>
          </div>
        </div>

        {showReportDialog && (
          <Suspense fallback={null}>
            <ReportDialog
              isOpen={showReportDialog}
              onClose={() => setShowReportDialog(false)}
              targetType="post"
              targetId={post.id}
            />
          </Suspense>
        )}
      </article>
    </div>
  );
});
