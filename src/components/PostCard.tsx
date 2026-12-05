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
} from "lucide-react";
import { Avatar } from "./ui/Avatar";
import { Button } from "./ui/Button";
import { RichText } from "./RichText";
import { ReportDialog } from "./ReportDialog";
import { Dropdown, DropdownTrigger, DropdownContent, DropdownItem, DropdownDivider } from "./ui/Dropdown";
import { formatTimeAgo, cn } from "../lib/utils";
import { fetchApi } from "../lib/api";
import { useAuthStore } from "../context/useAuth";
import { useAuthModalStore } from "../context/useAuthModal";
import { useFollowStore } from "../context/useFollowStore";
import { motion, AnimatePresence } from "motion/react";
import { toast } from "./ui/Toast";
import { confirmDialog } from "./ui/ConfirmDialog";
import { PostMediaGallery } from "./media/PostMediaGallery";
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
  const [liked, setLiked] = useState(post.isLiked || false);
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
  const isFollowingUser = localFollowOverride !== null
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
  const [captionExpanded, setCaptionExpanded] = useState(false);

  const isOwner = currentUser?.id === post.userId;
  const hasMedia = Array.isArray(post.media) && post.media.length > 0;
  const isLongCaption = typeof currentContent === "string" && currentContent.length > 220;

  // Filter out any collaborator that matches author id or username to be 100% immune to duplicates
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

  // View tracking observer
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
            data: { postId: post.id },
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
  }, [post.id]);

  // Poll Vote Handler
  const handleVote = async (e: React.MouseEvent, optionId: number) => {
    e.stopPropagation();
    if (!isAuthenticated) return openModal();
    if (isVoting || pollData?.userVotedOptionId) return;

    setIsVoting(true);
    try {
      const res = await fetchApi(`/posts/${post.id}/poll/vote`, {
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
        useFollowStore.getState().setFollowing(Number(post.user.id), Boolean(e.detail.isFollowing));
      }
    };
    window.addEventListener("user_follow_toggled", handleUserFollowToggled as EventListener);
    return () => window.removeEventListener("user_follow_toggled", handleUserFollowToggled as EventListener);
  }, [post.user]);

  // Follow Handler
  const handleFollow = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isAuthenticated) return openModal();
    if (isFollowLoading || !post.user?.id) return;

    const targetUserId = Number(post.user.id);
    setIsFollowLoading(true);
    // Optimistic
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

  // Like Handler
  const handleReaction = async (e: React.MouseEvent, type: string = 'like') => {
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
        const res = await fetchApi(`/posts/${post.id}/reaction`, { method: "DELETE" });
        if (!res.ok) throw new Error("Failed");
      } else {
        const wasEmpty = !reactionType;
        setReactionType(type);
        setLiked(true);
        if (wasEmpty) setLikeCount(currentLikeCount + 1);
        
        const res = await fetchApi(`/posts/${post.id}/reaction`, {
          method: "POST",
          body: JSON.stringify({ type })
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

  // Repost Handler
  const handleRepost = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isAuthenticated) return openModal();
    if (isReposting) return;
    setIsReposting(true);

    const isCurrentlyReposted = reposted;
    const currentRepostCount = repostCount;

    try {
      setReposted(!isCurrentlyReposted);
      setRepostCount(isCurrentlyReposted ? currentRepostCount - 1 : currentRepostCount + 1);

      const res = await fetchApi(`/posts/${post.id}/repost`, {
        method: isCurrentlyReposted ? "DELETE" : "POST",
      });
      if (!res.ok) {
        setReposted(isCurrentlyReposted);
        setRepostCount(currentRepostCount);
      } else {
        if (!isCurrentlyReposted) toast.success("Gönderi yeniden paylaşıldı!");
      }
    } catch (e) {
      console.error(e);
      setReposted(isCurrentlyReposted);
      setRepostCount(currentRepostCount);
    } finally {
      setIsReposting(false);
    }
  };

  // Bookmark Handler
  const handleBookmark = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isAuthenticated) return openModal();
    if (isSaving) return;
    setIsSaving(true);

    const isCurrentlySaved = saved;

    try {
      setSaved(!isCurrentlySaved);
      const res = await fetchApi(`/posts/${post.id}/bookmark`, {
        method: isCurrentlySaved ? "DELETE" : "POST",
      });
      if (!res.ok) {
        setSaved(isCurrentlySaved);
      } else {
        if (!isCurrentlySaved) toast.success("Kaydedilenlere eklendi!");
        else toast.info("Kaydedilenlerden kaldırıldı.");
        if (onBookmarkToggled) {
          onBookmarkToggled(post.id, !isCurrentlySaved);
        }
      }
    } catch (e) {
      console.error(e);
      setSaved(isCurrentlySaved);
    } finally {
      setIsSaving(false);
    }
  };

  // Share Handler
  const handleShare = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const shareUrl = `${window.location.origin}/post/${post.id}`;
    const shareTitle = `${post.user?.displayName || post.user?.username} - Genç Sosyal`;

    if (navigator.share) {
      try {
        await navigator.share({
          title: shareTitle,
          text: currentContent?.slice(0, 100),
          url: shareUrl,
        });
        return;
      } catch {
        // Fallback to clipboard
      }
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
      toast.success("Gönderi bağlantısı panoya kopyalandı!");
    } catch {
      toast.error("Bağlantı kopyalanamadı.");
    }
  };

  // Delete Handler
  const handleDelete = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (
      !(await confirmDialog(
        "Gönderiyi Sil",
        "Bu gönderiyi silmek istediğinize emin misiniz? Bu işlem geri alınamaz."
      ))
    ) {
      return;
    }
    setIsDeleting(true);
    try {
      const res = await fetchApi(`/posts/${post.id}`, { method: "DELETE" });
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

  // Edit Handler
  const handleEditSubmit = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!editContent.trim()) return;
    setIsSubmittingEdit(true);
    try {
      const res = await fetchApi(`/posts/${post.id}`, {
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
      <article
        ref={articleRef}
        id={index !== undefined ? `post-index-${index}` : `post-${post.id}`}
        onClick={(e) => {
          const target = e.target as HTMLElement;
          if (!target.closest("button") && !target.closest("a") && !target.closest("textarea")) {
            navigate(`/post/${post.id}`);
          }
        }}
        className={cn(
          "group relative flex flex-col w-full m3-card rounded-[24px] p-4 sm:p-5 cursor-pointer transition-all hover:border-[var(--md-sys-color-primary)]/30",
          isKeyboardFocused && "ring-2 ring-[var(--md-sys-color-primary)]",
          post.postType === "SENSITIVE" && !isRevealed && "opacity-95",
          className
        )}
      >
        {/* 1. CONTEXT BANNER: Repost */}
        {post.repostedBy && (
          <div className="flex items-center gap-1.5 pb-2.5 mb-2.5 border-b border-[var(--lg-border)]/70 text-[12px] font-medium text-[var(--md-sys-color-on-surface-variant)]">
            <Repeat2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <Link
              to={`/profile/${post.repostedBy?.username}`}
              onClick={(e) => e.stopPropagation()}
              className="hover:underline font-semibold text-[var(--md-sys-color-on-surface)]"
            >
              {post.repostedBy?.displayName || post.repostedBy?.username}
            </Link>
            <span>yeniden paylaştı</span>
          </div>
        )}

        {/* 2. AUTHOR HEADER BAR */}
        <div className="flex items-start justify-between gap-2.5 pb-3">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            {/* Avatar(s) */}
            <div className="shrink-0 relative">
              {hasCollab && firstCollab ? (
                <div className="relative w-10 h-10">
                  <Link
                    to={`/profile/${post.user?.username}`}
                    onClick={(e) => e.stopPropagation()}
                    aria-label={`${post.user?.displayName || post.user?.username} profili`}
                    className="absolute top-0 left-0 z-10"
                  >
                    <Avatar
                      url={post.user?.avatarUrl}
                      name={post.user?.displayName || post.user?.username}
                      size="xs"
                      className="w-7 h-7 rounded-full ring-2 ring-[var(--md-sys-color-surface-container-lowest)]"
                    />
                  </Link>
                  <Link
                    to={`/profile/${firstCollab.username}`}
                    onClick={(e) => e.stopPropagation()}
                    aria-label={`${firstCollab.displayName || firstCollab.username} profili`}
                    className="absolute bottom-0 right-0 z-20"
                  >
                    <Avatar
                      url={firstCollab.avatarUrl}
                      name={firstCollab.displayName || firstCollab.username}
                      size="xs"
                      className="w-7 h-7 rounded-full ring-2 ring-[var(--md-sys-color-surface-container-lowest)]"
                    />
                  </Link>
                </div>
              ) : (
                <Link
                  to={`/profile/${post.user?.username}`}
                  onClick={(e) => e.stopPropagation()}
                  aria-label={`${post.user?.displayName || post.user?.username} profili`}
                  className="block rounded-full"
                >
                  <Avatar
                    url={post.user?.avatarUrl}
                    name={post.user?.displayName || post.user?.username}
                    size="md"
                    className="w-10 h-10 ring-1 ring-[var(--lg-border)]"
                  />
                </Link>
              )}
            </div>

            {/* Display Name + @username + Time + Follow */}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 flex-wrap leading-tight">
                <Link
                  to={`/profile/${post.user?.username}`}
                  onClick={(e) => e.stopPropagation()}
                  className="inline-flex items-center gap-1 min-w-0 group/author"
                >
                  <span className="font-bold text-[14.5px] text-[var(--md-sys-color-on-surface)] group-hover/author:text-[var(--md-sys-color-primary)] transition-colors truncate">
                    {post.user?.displayName || post.user?.username}
                  </span>
                  {post.user?.isVerified && (
                    <VerifiedBadge
                      iconClassName="w-3.5 h-3.5 text-[var(--md-sys-color-primary)] shrink-0"
                      targetUser={{
                        username: post.user.username,
                        isVerified: !!post.user.isVerified,
                        verificationCategory: post.user.verificationCategory,
                      }}
                    />
                  )}
                </Link>

                {hasCollab && firstCollab && (
                  <span className="inline-flex items-center gap-1 text-[13px] text-[var(--md-sys-color-on-surface)]">
                    <span className="text-[var(--md-sys-color-on-surface-variant)]">ve</span>
                    <Link
                      to={`/profile/${firstCollab.username}`}
                      onClick={(e) => e.stopPropagation()}
                      className="font-semibold hover:text-[var(--md-sys-color-primary)] truncate"
                    >
                      {firstCollab.displayName || firstCollab.username}
                    </Link>
                  </span>
                )}

                {currentUser?.id !== post.user?.id && !isFollowingUser && !hasCollab && (
                  <button
                    type="button"
                    onClick={handleFollow}
                    disabled={isFollowLoading}
                    className="ml-1 px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] hover:brightness-95 transition-all cursor-pointer disabled:opacity-50"
                  >
                    {post.user?.followsMe ? "Geri Takip Et" : "Takip Et"}
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5 flex-wrap text-[12px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5 leading-tight">
                <Link
                  to={`/profile/${post.user?.username}`}
                  onClick={(e) => e.stopPropagation()}
                  className="hover:underline truncate"
                >
                  @{post.user?.username}
                </Link>
                <span aria-hidden="true">·</span>
                <time dateTime={post.createdAt} className="shrink-0">
                  {formatTimeAgo(post.createdAt)}
                </time>
                {post.community?.name && (
                  <>
                    <span aria-hidden="true">·</span>
                    <Link
                      to={`/communities/${post.community.slug}`}
                      onClick={(e) => e.stopPropagation()}
                      className="text-[var(--md-sys-color-primary)] font-medium hover:underline truncate"
                    >
                      {post.community.name}
                    </Link>
                  </>
                )}
                {post.visibility && post.visibility !== "PUBLIC" && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-0.5">
                      {post.visibility === "FOLLOWERS" ? (
                        <>
                          <Users className="w-3 h-3" />
                          <span>Takipçiler</span>
                        </>
                      ) : (
                        <>
                          <Lock className="w-3 h-3" />
                          <span>Yalnızca Ben</span>
                        </>
                      )}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Options Menu */}
          <div className="shrink-0 -mr-1.5" onClick={(e) => e.stopPropagation()}>
            <Dropdown>
              <DropdownTrigger>
                <button
                  type="button"
                  aria-label="Gönderi seçenekleri"
                  className="w-9 h-9 flex items-center justify-center rounded-full text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--glass-tint-hover)] transition-colors cursor-pointer"
                >
                  <MoreHorizontal className="w-5 h-5" />
                </button>
              </DropdownTrigger>
              <DropdownContent align="right" className="w-48">
                <DropdownItem
                  onClick={() => {
                    navigator.clipboard.writeText(`${window.location.origin}/post/${post.id}`);
                    toast.success("Bağlantı kopyalandı");
                  }}
                >
                  <Link2 className="w-4 h-4 mr-2 text-[var(--md-sys-color-on-surface-variant)]" /> Bağlantıyı Kopyala
                </DropdownItem>
                {isOwner ? (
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

        {/* 3. MAIN CONTENT & MEDIA */}
        {isEditing ? (
          <div className="my-1" onClick={(e) => e.stopPropagation()}>
            <textarea
              autoFocus
              className="w-full bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] rounded-2xl p-3.5 text-[14.5px] text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)] resize-none min-h-[96px] leading-relaxed"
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
        ) : post.postType === "SENSITIVE" && !isRevealed ? (
          <div className="my-1 p-6 bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] rounded-2xl text-center">
            <ShieldAlert className="w-6 h-6 text-amber-500 mx-auto mb-2" />
            <p className="text-sm font-semibold text-[var(--md-sys-color-on-surface)] mb-1">
              {post.contentWarning || "Hassas İçerik"}
            </p>
            <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mb-3.5">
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
            {/* Post Body Text (Always above media in Genç Sosyal card style) */}
            {currentContent && (
              <div className="pb-3 text-[15px] text-[var(--md-sys-color-on-surface)] leading-[1.6] break-words [overflow-wrap:anywhere] select-text">
                <RichText
                  text={
                    isLongCaption && !captionExpanded
                      ? `${currentContent.slice(0, 320).trim()}…`
                      : currentContent
                  }
                />
                {isLongCaption && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setCaptionExpanded((prev) => !prev);
                    }}
                    className="ml-1.5 text-[13px] font-semibold text-[var(--md-sys-color-primary)] hover:underline cursor-pointer"
                  >
                    {captionExpanded ? "Daha az göster" : "Devamını gör"}
                  </button>
                )}
              </div>
            )}

            {/* Media Gallery */}
            {hasMedia && (
              <div className="relative w-full overflow-hidden rounded-2xl border border-[var(--lg-border)] bg-black/[0.03] dark:bg-white/[0.03]">
                <PostMediaGallery
                  media={post.media}
                  user={post.user}
                  createdAt={post.createdAt}
                />
              </div>
            )}

            {/* Poll Block */}
            {pollData && (
              <div
                className="mt-3 border border-[var(--lg-border)] rounded-2xl overflow-hidden bg-[var(--md-sys-color-surface-container-low)]"
                onClick={(e) => e.stopPropagation()}
              >
                {pollData.options.map((opt: any, i: number) => {
                  const totalVotes =
                    pollData.options.reduce(
                      (acc: number, curr: any) => acc + (curr.votes || curr.voteCount || 0),
                      0
                    ) || 0;
                  const optVotes = opt.votes || opt.voteCount || 0;
                  const percent = totalVotes === 0 ? 0 : Math.round((optVotes / totalVotes) * 100);
                  const isVotedByMe =
                    pollData.userVotedIndex === i || pollData.userVotedOptionId === opt.id;

                  return (
                    <button
                      key={opt.id || i}
                      type="button"
                      disabled={isVoting || pollData.userVotedIndex !== undefined || !!pollData.userVotedOptionId}
                      onClick={(e) => handleVote(e, opt.id || i)}
                      className={cn(
                        "relative w-full flex items-center justify-between px-4 py-2.5 border-b border-[var(--lg-border)] last:border-0 transition-colors text-left",
                        pollData.userVotedIndex === undefined && !pollData.userVotedOptionId
                          ? "hover:bg-[var(--glass-tint-hover)] cursor-pointer"
                          : "cursor-default"
                      )}
                    >
                      <div
                        className={cn(
                          "absolute inset-y-0 left-0 transition-all duration-500 ease-out",
                          isVotedByMe
                            ? "bg-[var(--md-sys-color-primary)]/18"
                            : "bg-[var(--md-sys-color-on-surface)]/8"
                        )}
                        style={{
                          width: `${
                            pollData.userVotedIndex !== undefined || pollData.userVotedOptionId
                              ? percent
                              : 0
                          }%`,
                        }}
                      />
                      <span
                        className={cn(
                          "relative z-10 text-[13.5px]",
                          isVotedByMe
                            ? "text-[var(--md-sys-color-primary)] font-semibold"
                            : "text-[var(--md-sys-color-on-surface)] font-medium"
                        )}
                      >
                        {opt.text}
                      </span>
                      <span className="relative z-10 text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] shrink-0 ml-2 tabular-nums">
                        {pollData.userVotedIndex !== undefined || pollData.userVotedOptionId
                          ? `%${percent}`
                          : ""}
                      </span>
                    </button>
                  );
                })}
                <div className="px-4 py-2 text-[11.5px] text-[var(--md-sys-color-on-surface-variant)] border-t border-[var(--lg-border)] font-medium tabular-nums">
                  Toplam{" "}
                  {pollData.options.reduce(
                    (acc: number, curr: any) => acc + (curr.votes || curr.voteCount || 0),
                    0
                  )}{" "}
                  oy
                </div>
              </div>
            )}

            {/* Quoted Post Block */}
            {post.quotedPost && (
              <div
                onClick={(e) => {
                  e.stopPropagation();
                  navigate(`/post/${post.quotedPost.id}`);
                }}
                className="mt-3 border border-[var(--lg-border)] rounded-2xl p-3.5 bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--glass-tint-hover)] cursor-pointer transition-colors"
              >
                <div className="flex items-center gap-2 mb-1.5">
                  <Avatar
                    url={post.quotedPost.user?.avatarUrl}
                    name={post.quotedPost.user?.displayName || post.quotedPost.user?.username}
                    size="xs"
                    className="w-5 h-5"
                  />
                  <span className="font-semibold text-[13px] text-[var(--md-sys-color-on-surface)] truncate">
                    {post.quotedPost.user?.displayName || post.quotedPost.user?.username}
                  </span>
                  <span className="text-xs text-[var(--md-sys-color-on-surface-variant)] shrink-0">
                    · {formatTimeAgo(post.quotedPost.createdAt)}
                  </span>
                </div>
                <p className="text-[13.5px] text-[var(--md-sys-color-on-surface)] line-clamp-3 leading-snug">
                  {post.quotedPost.content}
                </p>
                {post.quotedPost.media && post.quotedPost.media.length > 0 && (
                  <div className="mt-1.5 text-xs font-medium text-[var(--md-sys-color-primary)] flex items-center gap-1">
                    <ImageIcon className="w-3.5 h-3.5" /> Medya eklentisi
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {/* 4. CARD ACTION BAR WITH INLINE COUNTS */}
        <div
          className="flex items-center justify-between pt-3 mt-3 border-t border-[var(--lg-border)]/70 select-none"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center gap-1 sm:gap-2">
            {/* Heart / Reaction */}
            <div
              className="relative flex items-center"
              onMouseEnter={handleMouseEnterPicker}
              onMouseLeave={handleMouseLeavePicker}
            >
              {showReactionPicker && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.92 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.92 }}
                  className="absolute bottom-full left-0 mb-2 flex items-center gap-1 px-1.5 py-1 liquid-glass-strong rounded-full z-50"
                >
                  {[
                    { type: "love", icon: "❤️" },
                    { type: "like", icon: "👍" },
                    { type: "haha", icon: "😂" },
                    { type: "wow", icon: "😮" },
                    { type: "sad", icon: "😢" },
                    { type: "angry", icon: "😡" },
                  ].map((r) => (
                    <button
                      key={r.type}
                      type="button"
                      onClick={(e) => handleReaction(e, r.type)}
                      className="p-1.5 hover:scale-125 transition-transform text-lg leading-none cursor-pointer"
                      title={r.type}
                    >
                      {r.icon}
                    </button>
                  ))}
                </motion.div>
              )}

              <button
                type="button"
                onClick={(e) => handleReaction(e, reactionType || "love")}
                aria-label={`${likeCount} beğeni, tepki ver.`}
                className={cn(
                  "inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-semibold transition-all active:scale-95 cursor-pointer",
                  reactionType
                    ? "bg-rose-500/12 text-rose-600 dark:text-rose-400"
                    : "text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--glass-tint-hover)] hover:text-rose-600 dark:hover:text-rose-400"
                )}
              >
                {reactionType === "love" || reactionType === "like" ? (
                  <Heart className="w-[18px] h-[18px] fill-current" />
                ) : reactionType === "haha" ? (
                  <span className="text-[16px] leading-none">😂</span>
                ) : reactionType === "wow" ? (
                  <span className="text-[16px] leading-none">😮</span>
                ) : reactionType === "sad" ? (
                  <span className="text-[16px] leading-none">😢</span>
                ) : reactionType === "angry" ? (
                  <span className="text-[16px] leading-none">😡</span>
                ) : (
                  <Heart className="w-[18px] h-[18px] stroke-[1.9]" />
                )}
                {likeCount > 0 && <span className="tabular-nums">{likeCount}</span>}
              </button>
            </div>

            {/* Comment */}
            <button
              type="button"
              onClick={() => navigate(`/post/${post.id}`)}
              aria-label={`${post.commentCount || 0} yorum. Yorum yap.`}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--glass-tint-hover)] hover:text-[var(--md-sys-color-primary)] active:scale-95 transition-all cursor-pointer"
            >
              <MessageCircle className="w-[18px] h-[18px] stroke-[1.9]" />
              {Number(post.commentCount) > 0 && (
                <span className="tabular-nums">{post.commentCount}</span>
              )}
            </button>

            {/* Repost / Quote */}
            <Dropdown>
              <DropdownTrigger>
                <button
                  type="button"
                  aria-label={`${repostCount} yeniden paylaşım.`}
                  className={cn(
                    "inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-semibold active:scale-95 transition-all cursor-pointer",
                    reposted
                      ? "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400"
                      : "text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--glass-tint-hover)] hover:text-emerald-600 dark:hover:text-emerald-400"
                  )}
                >
                  <Repeat2 className={cn("w-[18px] h-[18px]", reposted ? "stroke-[2.3]" : "stroke-[1.9]")} />
                  {repostCount > 0 && <span className="tabular-nums">{repostCount}</span>}
                </button>
              </DropdownTrigger>
              <DropdownContent align="left" className="w-44 rounded-2xl p-1">
                <DropdownItem onClick={(e) => { e.stopPropagation(); handleRepost(e); }}>
                  <div className="flex items-center gap-2">
                    <Repeat2 className="w-4 h-4" />
                    <span>{reposted ? "Repost'u Geri Al" : "Repost"}</span>
                  </div>
                </DropdownItem>
                <DropdownItem onClick={(e) => { e.stopPropagation(); navigate(`/create?quoteId=${post.id}`); }}>
                  <div className="flex items-center gap-2">
                    <Edit2 className="w-4 h-4" />
                    <span>Alıntıla</span>
                  </div>
                </DropdownItem>
              </DropdownContent>
            </Dropdown>

            {/* Share */}
            <button
              type="button"
              onClick={handleShare}
              aria-label="Paylaş"
              className="inline-flex items-center justify-center px-2.5 py-1.5 rounded-full text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--glass-tint-hover)] hover:text-[var(--md-sys-color-primary)] active:scale-95 transition-all cursor-pointer"
            >
              <Share2 className="w-[17px] h-[17px] stroke-[1.9]" />
            </button>
          </div>

          {/* Right: View Count + Bookmark */}
          <div className="flex items-center gap-2">
            {Number(post.viewCount) > 0 && (
              <span
                className="hidden sm:inline-flex items-center gap-1 text-[11.5px] text-[var(--md-sys-color-on-surface-variant)] tabular-nums"
                title={`${post.viewCount} görüntülenme`}
              >
                <Eye className="w-3.5 h-3.5" />
                {post.viewCount}
              </span>
            )}
            <button
              type="button"
              onClick={handleBookmark}
              aria-label={saved ? "Kaydedilenlerden kaldır" : "Kaydet"}
              className={cn(
                "inline-flex items-center justify-center w-8 h-8 rounded-full active:scale-90 transition-all cursor-pointer",
                saved
                  ? "bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-primary)]"
                  : "text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--glass-tint-hover)] hover:text-[var(--md-sys-color-on-surface)]"
              )}
            >
              <Bookmark
                className={cn(
                  "w-[18px] h-[18px]",
                  saved ? "fill-current stroke-[2]" : "stroke-[1.9]"
                )}
              />
            </button>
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

