import React, { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router";
import { VerifiedBadge } from "./VerifiedBadge";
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
} from "lucide-react";
import { Avatar } from "./ui/Avatar";
import { Button } from "./ui/Button";
import { RichText } from "./RichText";
import { ReportDialog } from "./ReportDialog";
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
import { motion } from "motion/react";
import { toast } from "./ui/Toast";
import { confirmDialog } from "./ui/ConfirmDialog";
import { PostMediaGallery } from "./media/PostMediaGallery";
import { PostMusicPlayer } from "./posts/PostMusicPlayer";
import { triggerHaptic } from "../utils/haptics";

interface PostCardProps {
  post: any;
  key?: React.Key;
  className?: string;
  index?: number;
  isKeyboardFocused?: boolean;
  onPostDeleted?: (id: number) => void;
  onBookmarkToggled?: (id: number, isSaved: boolean) => void;
}

export function PostCard({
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

    try {
      if (isRemoving) {
        setReactionType(null);
        setLiked(false);
        setLikeCount(Math.max(0, currentLikeCount - 1));
        const res = await fetchApi(`/posts/${postPublicId}/reaction`, { method: "DELETE" });
        if (!res.ok) throw new Error("Failed");
      } else {
        const wasEmpty = !reactionType;
        setReactionType(type);
        setLiked(true);
        if (wasEmpty) setLikeCount(currentLikeCount + 1);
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

  return (
    <div className="w-full">
      {post.repostedBy && (
        <div className="flex items-center gap-2 px-4 sm:px-5 pt-2.5 pb-1 text-[13px] font-semibold text-emerald-600 dark:text-emerald-400">
          <Repeat2 className="w-3.5 h-3.5" />
          <Link
            to={`/profile/${post.repostedBy?.username}`}
            onClick={(e) => e.stopPropagation()}
            className="hover:underline"
          >
            {post.repostedBy?.displayName || post.repostedBy?.username}
          </Link>
          <span className="text-slate-400 dark:text-slate-500 font-normal">
            yeniden paylaştı
          </span>
        </div>
      )}

      {!post.repostedBy && post.quotedPost && (
        <div className="flex items-center gap-2 px-4 sm:px-5 pt-2.5 pb-1 text-[13px] font-semibold text-slate-500 dark:text-slate-400">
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
        <div className="flex items-center gap-1.5 px-4 sm:px-5 pt-2.5 pb-1 text-[12px] font-medium text-[var(--md-sys-color-primary)]">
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
          <span className="text-[var(--md-sys-color-outline)]">ve</span>
          <Link
            to={`/profile/${firstCollab.username}`}
            onClick={(e) => e.stopPropagation()}
            className="hover:underline font-semibold"
          >
            {firstCollab.displayName || firstCollab.username}
          </Link>
        </div>
      )}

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
          "group relative flex flex-col sm:flex-row gap-2.5 sm:gap-4 p-3 sm:p-5 w-full",
          "m3-card transition-all duration-200",
          "hover:shadow-[var(--md-elevation-2)] dark:hover:bg-[var(--md-sys-color-surface-container-high)]/75",
          "cursor-pointer",
          isKeyboardFocused &&
            "ring-2 ring-[var(--md-sys-color-primary)] bg-[var(--md-sys-color-primary-container)]/20",
          post.postType === "SENSITIVE" && !isRevealed && "opacity-95",
          className
        )}
      >
        {/* Desktop Avatar */}
        <div className="hidden sm:block shrink-0 relative">
          {hasCollab && firstCollab ? (
            <div className="relative w-11 h-11">
              <Link
                to={`/profile/${post.user?.username}`}
                onClick={(e) => e.stopPropagation()}
                aria-label={`${post.user?.displayName || post.user?.username} profili`}
                className="absolute top-0 left-0 z-10 transition-transform duration-150 hover:scale-105"
                title={post.user?.displayName || post.user?.username}
              >
                <Avatar
                  url={post.user?.avatarUrl}
                  name={post.user?.displayName || post.user?.username}
                  size="sm"
                  className="w-7.5 h-7.5 rounded-full ring-2 ring-white dark:ring-[#0D121D] shadow-xs"
                />
              </Link>
              <Link
                to={`/profile/${firstCollab.username}`}
                onClick={(e) => e.stopPropagation()}
                aria-label={`${firstCollab.displayName || firstCollab.username} profili`}
                className="absolute bottom-0 right-0 z-20 transition-transform duration-150 hover:scale-105"
                title={firstCollab.displayName || firstCollab.username}
              >
                <Avatar
                  url={firstCollab.avatarUrl}
                  name={firstCollab.displayName || firstCollab.username}
                  size="sm"
                  className="w-7.5 h-7.5 rounded-full ring-2 ring-white dark:ring-[#0D121D] shadow-xs"
                />
              </Link>
            </div>
          ) : (
              <Link
                to={`/profile/${post.user?.username}`}
                onClick={(e) => e.stopPropagation()}
                aria-label={`${post.user?.displayName || post.user?.username} profili`}
                className="block rounded-full focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[var(--md-sys-color-primary)] relative z-0 transition-transform duration-150 hover:scale-105"
              >
                <Avatar
                  url={post.user?.avatarUrl}
                  name={post.user?.displayName || post.user?.username}
                  size="md"
                  className="hover:opacity-95 transition-opacity"
                />
              </Link>
          )}
        </div>

        {/* Main Column */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Header Row */}
          <div className="flex items-start justify-between gap-2 mb-2">
            <div className="flex items-start sm:items-center gap-2.5 min-w-0 flex-1">
              {/* Mobile Avatar */}
              <div className="sm:hidden shrink-0 pt-0.5 relative">
                {hasCollab && firstCollab ? (
                  <div className="relative w-9 h-9">
                    <Link
                      to={`/profile/${post.user?.username}`}
                      onClick={(e) => e.stopPropagation()}
                      className="absolute top-0 left-0 z-10"
                      title={post.user?.displayName || post.user?.username}
                    >
                      <Avatar
                        url={post.user?.avatarUrl}
                        name={post.user?.displayName || post.user?.username}
                        size="xs"
                        className="w-6 h-6 rounded-full ring-1.5 ring-white dark:ring-[#0D121D]"
                      />
                    </Link>
                    <Link
                      to={`/profile/${firstCollab.username}`}
                      onClick={(e) => e.stopPropagation()}
                      className="absolute bottom-0 right-0 z-20"
                      title={firstCollab.displayName || firstCollab.username}
                    >
                      <Avatar
                        url={firstCollab.avatarUrl}
                        name={firstCollab.displayName || firstCollab.username}
                        size="xs"
                        className="w-6 h-6 rounded-full ring-1.5 ring-white dark:ring-[#0D121D]"
                      />
                    </Link>
                  </div>
                ) : (
                  <Link
                    to={`/profile/${post.user?.username}`}
                    onClick={(e) => e.stopPropagation()}
                    aria-label={`${post.user?.displayName || post.user?.username} profili`}
                    className="relative z-0 block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-full"
                  >
                    <Avatar
                      url={post.user?.avatarUrl}
                      name={post.user?.displayName || post.user?.username}
                      size="sm"
                      className="w-9 h-9"
                    />
                  </Link>
                )}
              </div>

              <div className="min-w-0 flex-1 flex flex-col sm:flex-row sm:items-center sm:gap-2">
                <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                  <Link
                    to={`/profile/${post.user?.username}`}
                    onClick={(e) => e.stopPropagation()}
                    className="flex items-center gap-1 min-w-0 group/author"
                  >
                    <span className="font-bold text-[var(--md-sys-color-on-surface)] text-[14px] sm:text-[15px] group-hover/author:underline truncate leading-snug">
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
                  </Link>

                  {hasCollab && firstCollab && (
                    <div className="flex items-center gap-1 min-w-0">
                      <span className="text-slate-400 dark:text-slate-500 text-xs font-normal">
                        ile
                      </span>
                      <Link
                        to={`/profile/${firstCollab.username}`}
                        onClick={(e) => e.stopPropagation()}
                        className="flex items-center gap-1 min-w-0 group/collab"
                      >
                        <span className="font-bold text-slate-900 dark:text-slate-100 text-[14px] sm:text-[15px] group-hover/collab:underline truncate leading-snug">
                          {firstCollab.displayName || firstCollab.username}
                        </span>
                        {firstCollab.isVerified && (
                          <VerifiedBadge
                            iconClassName="w-3.5 h-3.5 text-blue-500 shrink-0"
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
                      <span className="text-slate-400 dark:text-slate-500 text-xs font-normal">
                        · ortak
                      </span>
                    </div>
                  )}

                  {currentUser?.id !== post.user?.id && !isFollowingUser && !hasCollab && (
                    <button
                      type="button"
                      onClick={handleFollow}
                      disabled={isFollowLoading}
                      className="px-3 py-1 rounded-full bg-[var(--md-sys-color-on-surface)] text-[var(--md-sys-color-surface)] hover:opacity-85 font-semibold text-[11.5px] active:scale-95 transition-all cursor-pointer disabled:opacity-50 shrink-0 ml-1"
                    >
                      {post.user?.followsMe ? "Sen de Takip Et" : "Takip Et"}
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-1 text-slate-500 dark:text-slate-400 text-xs font-normal shrink-0">
                  <span className="truncate max-w-[110px] sm:max-w-none font-medium">
                    @{post.user?.username}
                  </span>
                  <span className="opacity-40">·</span>
                  <time dateTime={post.createdAt} className="hover:underline shrink-0">
                    {formatTimeAgo(post.createdAt)}
                  </time>
                  {post.visibility && (
                    <span
                      className="inline-flex items-center gap-0.5 text-slate-400 dark:text-slate-500 select-none ml-0.5"
                      title={
                        post.visibility === "PUBLIC"
                          ? "Herkese Açık"
                          : post.visibility === "FOLLOWERS"
                          ? "Sadece Takipçiler"
                          : "Yalnızca Ben"
                      }
                    >
                      <span className="opacity-40">·</span>
                      {post.visibility === "PUBLIC" && <Globe className="w-3 h-3 opacity-70" />}
                      {post.visibility === "FOLLOWERS" && <Users className="w-3 h-3 opacity-70" />}
                      {post.visibility === "PRIVATE" && <Lock className="w-3 h-3 opacity-70" />}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Options Menu */}
            <div className="shrink-0 -mr-1" onClick={(e) => e.stopPropagation()}>
              <Dropdown>
                <DropdownTrigger>
                  <button
                    type="button"
                    aria-label="Gönderi seçenekleri"
                    className="w-8 h-8 flex items-center justify-center rounded-full text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.08] active:scale-90 transition-all cursor-pointer"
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
                    <Link2 className="w-4 h-4 mr-2 text-slate-500" /> Bağlantıyı Kopyala
                  </DropdownItem>
                  {canManagePost ? (
                    <>
                      <DropdownItem onClick={() => setIsEditing(true)}>
                        <Edit2 className="w-4 h-4 mr-2 text-slate-500" /> Düzenle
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

          {/* Content Body */}
          {isEditing && canManagePost ? (
            <div className="mt-2 mb-3" onClick={(e) => e.stopPropagation()}>
              <textarea
                autoFocus
                className="w-full bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] rounded-xl p-3 text-[15px] text-[var(--md-sys-color-on-surface)] focus:outline-hidden focus:ring-2 focus:ring-[var(--md-sys-color-primary)]/40 focus:border-[var(--md-sys-color-primary)] transition-all resize-none min-h-[100px] leading-relaxed"
                value={editContent}
                onChange={(e) => setEditContent(e.target.value)}
              />
              <div className="flex justify-end gap-2 mt-2">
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
            <div className="text-[15px] leading-relaxed text-[var(--md-sys-color-on-surface)] break-words">
              {post.postType === "SENSITIVE" && !isRevealed ? (
                <div className="p-4 my-2 bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] rounded-xl text-center">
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
                    className="rounded-lg"
                  >
                    Yine de Göster
                  </Button>
                </div>
              ) : (
                <>
                  {currentContent && (
                    <div className="mb-2.5 text-[14px] sm:text-[15px] text-[var(--md-sys-color-on-surface)] leading-relaxed break-words [overflow-wrap:anywhere] [word-break:break-word] select-text">
                      <RichText text={currentContent} />
                    </div>
                  )}

                  {pollData && (
                    <div
                      className="mt-3 mb-2 border border-slate-200/80 dark:border-white/[0.08] rounded-xl overflow-hidden bg-slate-50/50 dark:bg-slate-900/30"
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
                        const isVotedByMe =
                          pollData.userVotedIndex === i ||
                          pollData.userVotedOptionId === opt.id;

                        return (
                          <button
                            key={opt.id || i}
                            type="button"
                            disabled={
                              isVoting ||
                              pollData.userVotedIndex !== undefined ||
                              !!pollData.userVotedOptionId
                            }
                            onClick={(e) => handleVote(e, opt.id || i)}
                            className={cn(
                              "relative w-full flex items-center justify-between p-3 border-b border-slate-100 dark:border-white/[0.06] last:border-0 transition-all active:scale-[0.97] text-left",
                              pollData.userVotedIndex === undefined &&
                                !pollData.userVotedOptionId
                                ? "hover:bg-slate-100/60 dark:hover:bg-slate-800/40 cursor-pointer"
                                : "cursor-default"
                            )}
                          >
                            <div
                              className={cn(
                                "absolute inset-y-0 left-0 transition-all duration-500 ease-out",
                                isVotedByMe
                                  ? "bg-[var(--md-sys-color-primary-container)]"
                                  : "bg-[var(--md-sys-color-surface-container-high)]"
                              )}
                              style={{
                                width: `${
                                  pollData.userVotedIndex !== undefined ||
                                  pollData.userVotedOptionId
                                    ? percent
                                    : 0
                                }%`,
                              }}
                            />
                            <span
                              className={cn(
                                "relative z-10 text-sm font-medium",
                                isVotedByMe
                                  ? "text-[var(--md-sys-color-primary)] font-semibold"
                                  : "text-[var(--md-sys-color-on-surface)]"
                              )}
                            >
                              {opt.text}
                            </span>
                            <span className="relative z-10 text-xs font-semibold text-slate-500 dark:text-slate-400 shrink-0 ml-2">
                              {pollData.userVotedIndex !== undefined ||
                              pollData.userVotedOptionId
                                ? `%${percent}`
                                : ""}
                            </span>
                          </button>
                        );
                      })}
                      <div className="px-3.5 py-2 text-xs text-slate-500 dark:text-slate-400 border-t border-slate-100 dark:border-white/[0.06] bg-slate-50 dark:bg-slate-900/60 font-medium">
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

                  {post.quotedPost && (
                    <div
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate(`/post/${post.quotedPost.publicId || post.quotedPost.id}`);
                      }}
                      className="mt-3 mb-1 border border-slate-200/80 dark:border-white/[0.08] rounded-xl p-3 sm:p-4 bg-slate-50/70 hover:bg-slate-100/70 dark:bg-white/[0.03] dark:hover:bg-white/[0.06] cursor-pointer transition-all active:scale-[0.99]"
                    >
                      <div className="flex items-center gap-2 mb-2">
                        <Avatar
                          url={post.quotedPost.user?.avatarUrl}
                          name={
                            post.quotedPost.user?.displayName ||
                            post.quotedPost.user?.username
                          }
                          size="sm"
                        />
                        <div className="flex items-center gap-1.5 text-[13px] sm:text-sm">
                          <span className="font-bold text-slate-900 dark:text-slate-100">
                            {post.quotedPost.user?.displayName ||
                              post.quotedPost.user?.username}
                          </span>
                          <span className="text-slate-500 dark:text-slate-400">
                            @{post.quotedPost.user?.username}
                          </span>
                          <span className="text-slate-400">
                            • {formatTimeAgo(post.quotedPost.createdAt)}
                          </span>
                        </div>
                      </div>
                      <div className="text-[13px] sm:text-[14px] text-slate-800 dark:text-slate-200 line-clamp-3">
                        {post.quotedPost.content}
                      </div>
                      {post.quotedPost.media && post.quotedPost.media.length > 0 && (
                        <div className="mt-2 text-xs font-semibold text-[var(--md-sys-color-primary)] flex items-center gap-1">
                          <ImageIcon className="w-3.5 h-3.5" /> Media eklentisi
                        </div>
                      )}
                    </div>
                  )}

                  {post.media && post.media.length > 0 && (
                    <PostMediaGallery
                      media={post.media}
                      user={post.user}
                      createdAt={post.createdAt}
                    />
                  )}

                  {post.musicTrack && (
                    <PostMusicPlayer
                      postId={Number(post.id)}
                      musicTrack={post.musicTrack}
                      musicStartSec={post.musicStartSec}
                      musicSnippetSec={post.musicSnippetSec}
                    />
                  )}
                </>
              )}
            </div>
          )}

          {/* Action Bar */}
          <div className="flex items-center justify-between text-[var(--md-sys-color-on-surface-variant)] pt-2.5 mt-1 select-none border-t border-[var(--lg-border)]">
            <div className="flex items-center gap-2 sm:gap-3">
              {/* Comment */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  navigate(`/post/${postPublicId}`);
                }}
                aria-label={`${post.commentCount || 0} yorum. Yorum yap.`}
                className="group/btn inline-flex items-center gap-1.5 py-1 px-2 rounded-lg text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary-container)] transition-colors active:scale-95 cursor-pointer"
              >
                <MessageCircle className="w-4 h-4 stroke-[1.8] icon-hover-lift" />
                <span className="text-xs font-medium tabular-nums">
                  {post.commentCount || 0}
                </span>
              </button>

              {/* Repost / Quote / Hikâyeye Ekle */}
              <div onClick={(e) => e.stopPropagation()}>
                <Dropdown>
                  <DropdownTrigger>
                    <button
                      type="button"
                      aria-label={`${repostCount} yeniden paylaşım.`}
                      className={cn(
                        "group/btn inline-flex items-center gap-1.5 py-1 px-2 rounded-lg transition-colors active:scale-95 cursor-pointer",
                        reposted
                          ? "text-emerald-600 dark:text-emerald-400 bg-emerald-50/70 dark:bg-emerald-950/30 font-semibold"
                          : "text-slate-500 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-emerald-50/70 dark:hover:bg-emerald-950/30"
                      )}
                    >
                      <span
                        key={`repost-${reposted ? "on" : "off"}`}
                        className={cn("inline-flex items-center justify-center", reposted && "icon-anim-repost")}
                      >
                        <Repeat2
                          className={cn(
                            "w-4 h-4 transition-transform duration-200 group-hover/btn:rotate-45",
                            reposted ? "stroke-[2.2]" : "stroke-[1.8]"
                          )}
                        />
                      </span>
                      <span className="text-xs font-medium tabular-nums">
                        {repostCount}
                      </span>
                    </button>
                  </DropdownTrigger>
                  <DropdownContent align="left" className="w-48 rounded-xl p-1">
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

              {/* Reaction */}
              <div
                className="relative"
                onMouseEnter={handleMouseEnterPicker}
                onMouseLeave={handleMouseLeavePicker}
              >
                {showReactionPicker && (
                  <motion.div
                    initial={{ opacity: 0, y: 10, scale: 0.9 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.9 }}
                    className="absolute bottom-full left-0 mb-2 flex items-center gap-1 p-1.5 liquid-glass-strong border border-[var(--lg-border)] shadow-xl rounded-2xl z-50"
                  >
                    {[
                      { type: "like", label: "Beğen", Icon: ThumbsUp, color: "text-sky-500 hover:bg-sky-500/15" },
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
                          "w-8 h-8 rounded-xl inline-flex items-center justify-center hover:scale-115 transition-all origin-bottom active:scale-95 cursor-pointer",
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

                <button
                  type="button"
                  onClick={(e) => handleReaction(e, reactionType || "like")}
                  aria-label={`${likeCount} tepki.`}
                  className={cn(
                    "group/btn inline-flex items-center gap-1.5 py-1 px-2 rounded-lg transition-colors active:scale-95 cursor-pointer",
                    reactionType
                      ? "text-rose-600 dark:text-rose-400 bg-rose-50/70 dark:bg-rose-950/30 font-semibold"
                      : "text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50/70 dark:hover:bg-rose-950/30"
                  )}
                >
                  <span
                    key={`reaction-${reactionType || "none"}`}
                    className={cn("inline-flex items-center justify-center", reactionType && "icon-anim-heart")}
                  >
                    {reactionType === "love" ? (
                      <Heart className="w-4 h-4 fill-rose-600 stroke-rose-600 dark:fill-rose-500 dark:stroke-rose-500 icon-hover-lift" />
                    ) : reactionType === "haha" ? (
                      <Laugh className="w-4 h-4 text-amber-500 icon-hover-lift" />
                    ) : reactionType === "wow" ? (
                      <Sparkles className="w-4 h-4 text-violet-500 icon-hover-lift" />
                    ) : reactionType === "sad" ? (
                      <Frown className="w-4 h-4 text-indigo-400 icon-hover-lift" />
                    ) : reactionType === "angry" ? (
                      <Flame className="w-4 h-4 text-orange-500 fill-orange-500/30 icon-hover-lift" />
                    ) : reactionType === "like" ? (
                      <ThumbsUp className="w-4 h-4 text-sky-500 fill-sky-500/20 icon-hover-lift" />
                    ) : (
                      <Heart className="w-4 h-4 stroke-[1.8] icon-hover-lift" />
                    )}
                  </span>
                  <span className="text-xs font-medium tabular-nums">{likeCount}</span>
                </button>
              </div>
            </div>

            <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
              <div
                className="hidden sm:inline-flex items-center gap-1 px-1.5 py-0.5 text-slate-400 dark:text-slate-500 text-[11px] font-mono mr-1"
                title={`${post.viewCount || 0} görüntülenme`}
              >
                <Eye className="w-3.5 h-3.5 stroke-[1.75]" />
                <span>{post.viewCount || 0}</span>
              </div>

              <button
                type="button"
                onClick={handleBookmark}
                aria-label={saved ? "Kaydedilenlerden kaldır" : "Kaydet"}
                className={cn(
                  "group/btn w-8 h-8 rounded-lg transition-colors flex items-center justify-center active:scale-90 cursor-pointer",
                  saved
                    ? "text-[var(--md-sys-color-primary)] bg-[var(--md-sys-color-primary-container)]"
                    : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary-container)]"
                )}
              >
                <span
                  key={`bookmark-${saved ? "on" : "off"}`}
                  className={cn("inline-flex items-center justify-center", saved && "icon-anim-bookmark")}
                >
                  <Bookmark
                    className={cn(
                      "w-4 h-4 icon-hover-lift",
                      saved
                        ? "fill-[var(--md-sys-color-primary)] stroke-[var(--md-sys-color-primary)]"
                        : "stroke-[1.8]"
                    )}
                  />
                </span>
              </button>

              <Dropdown>
                <DropdownTrigger>
                  <button
                    type="button"
                    aria-label="Paylaş"
                    className="group/btn w-8 h-8 rounded-lg text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary-container)] transition-colors flex items-center justify-center active:scale-90 cursor-pointer"
                  >
                    <Share2 className="w-4 h-4 stroke-[1.8] icon-hover-tilt" />
                  </button>
                </DropdownTrigger>
                <DropdownContent align="right" className="w-52 rounded-xl p-1">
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

        <ReportDialog
          isOpen={showReportDialog}
          onClose={() => setShowReportDialog(false)}
          targetType="post"
          targetId={post.id}
        />
      </article>
    </div>
  );
}
