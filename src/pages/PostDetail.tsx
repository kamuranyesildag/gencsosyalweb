import React, { useEffect, useState, useRef } from "react";
import { useParams, useNavigate, Link } from "react-router";
import { fetchApi, api } from "../lib/api";
import { useSEO } from "../hooks/useSEO";
import { PostCard } from "../components/PostCard";
import { VerifiedBadge } from "../components/VerifiedBadge";
import { RichText } from "../components/RichText";
import { MentionAutocomplete } from "../components/MentionAutocomplete";
import { ReportDialog } from "../components/ReportDialog";
import { Avatar } from "../components/ui/Avatar";
import { Button } from "../components/ui/Button";
import { EmptyState } from "../components/ui/EmptyState";
import { SkeletonCard } from "../components/ui/Skeleton";
import {
  ArrowLeft,
  Users,
  Plus,
  X,
  MoreHorizontal,
  Edit2,
  Trash2,
  AlertTriangle,
  Send,
  MessageCircle,
} from "lucide-react";
import { useAuthStore } from "../context/useAuth";
import { useAuthModalStore } from "../context/useAuthModal";
import { formatTimeAgo } from "../lib/utils";
import { usePagination } from "../hooks/usePagination";
import { InfiniteScroll } from "../components/InfiniteScroll";
import { toast } from "../components/ui/Toast";
import { confirmDialog } from "../components/ui/ConfirmDialog";
import { Dropdown, DropdownTrigger, DropdownContent, DropdownItem } from "../components/ui/Dropdown";

const CommentItem = ({ comment, postId, onDeleted, depth = 0, childrenMap = {}, onReply }: any) => {
  const replies = childrenMap[comment.id] || [];
  const maxDepth = 2;
  const [isEditing, setIsEditing] = useState(false);
  const [editContent, setEditContent] = useState(comment.content);
  const [currentContent, setCurrentContent] = useState(comment.content);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isSubmittingEdit, setIsSubmittingEdit] = useState(false);
  const [showReportDialog, setShowReportDialog] = useState(false);

  const currentUser = useAuthStore((state) => state.user);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const commentPublicId = comment?.publicId || comment?.id;
  const commentAuthorId = comment?.userId ?? comment?.user?.id;
  const isCurrentUserAdmin = Boolean(
    isAuthenticated &&
      currentUser &&
      currentUser.id != null &&
      (String(currentUser.role || "").toLowerCase() === "admin" ||
        String(currentUser.role || "").toLowerCase() === "super_admin")
  );
  const isOwner = Boolean(
    isAuthenticated &&
      currentUser &&
      currentUser.id != null &&
      commentAuthorId != null &&
      Number(currentUser.id) === Number(commentAuthorId)
  );
  const canManageComment = Boolean(isOwner || isCurrentUserAdmin);

  const handleEdit = async () => {
    if (!canManageComment || !editContent.trim() || editContent === currentContent) return;
    setIsSubmittingEdit(true);
    try {
      const res = await fetchApi(`/posts/comments/${commentPublicId}`, {
        method: "PATCH",
        data: { content: editContent.trim() },
      });
      const json = await res.json();
      if (json.success) {
        setCurrentContent(editContent.trim());
        setIsEditing(false);
        toast.success("Yorum güncellendi.");
      } else {
        toast.error(json.error?.message || "Yorum güncellenemedi.");
      }
    } catch (e) {
      console.error(e);
      toast.error("Bir hata oluştu.");
    } finally {
      setIsSubmittingEdit(false);
    }
  };

  const handleDelete = async () => {
    if (!canManageComment) return;
    if (!(await confirmDialog("Onay", "Yorumu silmek istediğinize emin misiniz?"))) return;
    setIsDeleting(true);
    try {
      const res = await fetchApi(`/posts/comments/${commentPublicId}`, { method: "DELETE" });
      if (res.ok) {
        onDeleted(comment.id);
        toast.success("Yorum silindi.");
      } else {
        toast.error("Yorum silinemedi.");
      }
    } catch (err) {
      console.error(err);
      toast.error("Bir hata oluştu.");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className={`flex flex-col ${depth > 0 ? "" : "border-b border-[var(--lg-border)] last:border-b-0"}`}>
      <div
        className={`py-3.5 px-4 flex gap-3 group hover:bg-[var(--glass-tint-hover)]/50 transition-colors ${
          depth > 0 ? "pl-10 border-l-2 border-[var(--lg-border)] ml-5" : ""
        }`}
      >
        <Link to={`/profile/${comment.user?.username}`} className="shrink-0 pt-0.5">
          <Avatar
            url={comment.user?.avatarUrl}
            name={comment.user?.displayName || comment.user?.username}
            size="sm"
            className="w-8 h-8 ring-1 ring-[var(--lg-border)]"
          />
        </Link>

        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1 text-[13.5px] leading-[1.45] text-[var(--md-sys-color-on-surface)]">
              <Link
                to={`/profile/${comment.user?.username}`}
                className="inline-flex items-center gap-1 font-semibold mr-1.5 hover:opacity-75 align-baseline"
              >
                <span>{comment.user?.username || comment.user?.displayName}</span>
                {comment.user?.isVerified && (
                  <VerifiedBadge
                    iconClassName="w-3.5 h-3.5 text-[var(--md-sys-color-primary)] shrink-0"
                    targetUser={{
                      username: comment.user.username,
                      isVerified: !!comment.user.isVerified,
                      verificationCategory: comment.user.verificationCategory,
                    }}
                  />
                )}
              </Link>

              {!isEditing && (
                <span className="whitespace-pre-wrap break-words">
                  <RichText text={currentContent} />
                </span>
              )}
            </div>

            <div className="shrink-0">
              <Dropdown>
                <DropdownTrigger>
                  <button
                    type="button"
                    className="p-1 rounded-full text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] opacity-70 sm:opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer"
                    aria-label="Yorum seçenekleri"
                  >
                    <MoreHorizontal className="w-4 h-4" />
                  </button>
                </DropdownTrigger>
                <DropdownContent align="right" width="w-40">
                  {canManageComment ? (
                    <>
                      <DropdownItem icon={<Edit2 className="w-4 h-4" />} onClick={() => setIsEditing(true)}>
                        Düzenle
                      </DropdownItem>
                      <DropdownItem
                        icon={<Trash2 className="w-4 h-4" />}
                        onClick={handleDelete}
                        disabled={isDeleting}
                        isDanger
                      >
                        Sil
                      </DropdownItem>
                    </>
                  ) : (
                    <DropdownItem
                      icon={<AlertTriangle className="w-4 h-4" />}
                      onClick={() => setShowReportDialog(true)}
                      isDanger
                    >
                      Bildir
                    </DropdownItem>
                  )}
                </DropdownContent>
              </Dropdown>
            </div>
          </div>

          {isEditing && canManageComment ? (
            <div className="mt-2 space-y-2">
              <textarea
                className="w-full bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] focus:border-[var(--md-sys-color-primary)] rounded-lg px-3 py-2 text-[14px] text-[var(--md-sys-color-on-surface)] outline-none min-h-[72px] resize-none"
                value={editContent}
                onChange={(e) => setEditContent(e.target.value)}
                placeholder="Yorumunu düzenle..."
                autoFocus
              />
              <div className="flex justify-end gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setIsEditing(false);
                    setEditContent(currentContent);
                  }}
                  disabled={isSubmittingEdit}
                >
                  İptal
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={handleEdit}
                  isLoading={isSubmittingEdit}
                  disabled={!editContent.trim() || editContent === currentContent}
                >
                  Kaydet
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-3 mt-1 text-[12px] text-[var(--md-sys-color-on-surface-variant)]">
              <span>{formatTimeAgo(comment.createdAt)}</span>
              {depth < maxDepth && (
                <button
                  type="button"
                  onClick={() => onReply(comment)}
                  className="font-semibold hover:text-[var(--md-sys-color-on-surface)] cursor-pointer"
                >
                  Yanıtla
                </button>
              )}
            </div>
          )}
        </div>

        <ReportDialog
          isOpen={showReportDialog}
          onClose={() => setShowReportDialog(false)}
          targetId={comment.id}
          targetType="comment"
        />
      </div>

      {replies.length > 0 && depth < maxDepth && (
        <div className="flex flex-col">
          {replies.map((reply: any) => (
            <CommentItem
              key={reply.id}
              comment={reply}
              postId={postId}
              onDeleted={onDeleted}
              depth={depth + 1}
              childrenMap={childrenMap}
              onReply={onReply}
            />
          ))}
        </div>
      )}

      {replies.length > 0 && depth >= maxDepth && (
        <div className="pl-12 ml-4 py-1.5 text-xs font-semibold text-[var(--md-sys-color-primary)]">
          {replies.length} yanıt daha...
        </div>
      )}
    </div>
  );
};

export function PostDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [post, setPost] = useState<any>(null);
  const [loadingPost, setLoadingPost] = useState(true);
  const [postNotFound, setPostNotFound] = useState(false);
  const [commentText, setCommentText] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { user, isAuthenticated } = useAuthStore();
  const { openModal } = useAuthModalStore();

  const [collaborators, setCollaborators] = useState<any[]>([]);
  const [collabUserId, setCollabUserId] = useState("");
  const [addingCollab, setAddingCollab] = useState(false);
  const [replyTo, setReplyTo] = useState<any>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const {
    data: comments,
    setData: setComments,
    loadingMore,
    hasMore,
    loadInitial,
    loadMore,
    addItem,
  } = usePagination(`/posts/${id}/comments`);

  const postExplicitlyHidden = Boolean(
    post &&
      ((post.visibility && post.visibility !== "PUBLIC") ||
        (post.moderationStatus && post.moderationStatus !== "APPROVED") ||
        post.user?.allowSearchEngineIndexing === false ||
        post.user?.allowSearchIndexing === false ||
        post.user?.hideFromSearch === true ||
        post.user?.isPrivate === true ||
        post.user?.isMinor === true)
  );

  const canonicalPostIdentifier = post?.publicId || id;
  const postAuthorId = post?.userId ?? post?.user?.id;
  const isPostOwner = Boolean(
    isAuthenticated &&
      user &&
      user.id != null &&
      postAuthorId != null &&
      Number(user.id) === Number(postAuthorId)
  );

  useSEO({
    title: post
      ? `${post.user?.displayName || post.user?.username} (@${post.user?.username}) Gönderisi | Genç Sosyal`
      : postNotFound
      ? "Gönderi Bulunamadı | Genç Sosyal"
      : undefined,
    description: post?.content
      ? post.content.length < 110
        ? `${post.content}. Genç Sosyal'de ${post.user?.displayName || post.user?.username} tarafından paylaşılan gönderiyi ve tartışmaları inceleyin.`
        : post.content.length > 155
        ? post.content.substring(0, 152) + "..."
        : post.content
      : post
      ? `${post.user?.displayName || post.user?.username} tarafından paylaşılan gönderiyi ve yorumları Genç Sosyal'de inceleyin.`
      : undefined,
    canonicalPath: canonicalPostIdentifier ? `/post/${canonicalPostIdentifier}` : undefined,
    allowIndexing: loadingPost
      ? undefined
      : post
      ? !postExplicitlyHidden
      : postNotFound
      ? false
      : undefined,
    ogImage: post?.mediaUrls?.[0] || post?.user?.avatarUrl,
  });

  useEffect(() => {
    setPostNotFound(false);
    const loadPost = async () => {
      try {
        const res = await fetchApi(`/posts/${id}`);
        if (res.status === 404 || res.status === 403) {
          setPost(null);
          setPostNotFound(true);
          return;
        }
        const json = await res.json();
        if (res.ok && json.success && json.data) {
          setPostNotFound(false);
          setPost(json.data);
          const resolvedId = json.data.publicId || json.data.id;
          api
            .get(`/api/v1/posts/${resolvedId}/collaborators`)
            .then((c) => {
              if (c.data?.success) {
                setCollaborators(c.data.data);
                setPost((prev: any) => ({
                  ...prev,
                  collaborators: c.data.data.filter((co: any) => co.status === "accepted"),
                }));
              }
            })
            .catch(console.error);
        } else if (json?.error?.code === "NOT_FOUND" || json?.error?.code === "FORBIDDEN") {
          setPost(null);
          setPostNotFound(true);
        }
      } catch (e) {
        console.error(e);
      } finally {
        setLoadingPost(false);
      }
    };

    loadPost();
    loadInitial();
  }, [id, loadInitial]);

  const handleAddCollaborator = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isPostOwner || !collabUserId.trim()) return;
    setAddingCollab(true);
    try {
      const res = await api.get(`/api/v1/search?q=${collabUserId.trim()}&limit=1`);
      if (res.data?.success && res.data.data.length > 0) {
        const targetUser = res.data.data[0];
        await api.post(`/api/v1/posts/${post?.publicId || post?.id}/collaborators`, { targetUserId: targetUser.id });
        toast.success("Davet gönderildi.");
        setCollabUserId("");
      } else {
        toast.error("Kullanıcı bulunamadı.");
      }
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message || "Hata oluştu.");
    } finally {
      setAddingCollab(false);
    }
  };

  const handleRemoveCollaborator = async (userId: number) => {
    if (!(await confirmDialog("Onay", "Ortak üreticiyi kaldırmak istediğinize emin misiniz?"))) return;
    try {
      await api.delete(`/api/v1/posts/${post?.publicId || post?.id}/collaborators/${userId}`);
      setCollaborators((prev) => prev.filter((c) => c.userId !== userId));
      toast.success("Ortak üretici kaldırıldı.");
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message || "Hata oluştu.");
    }
  };

  const handleComment = async () => {
    if (!isAuthenticated) return openModal();
    if (!commentText.trim() || isSubmitting) return;
    setIsSubmitting(true);
    try {
      const res = await fetchApi(`/posts/${post?.publicId || id}/comments`, {
        method: "POST",
        data: {
          content: commentText.trim(),
          parentId: replyTo?.id || undefined,
        },
      });
      const json = await res.json();
      if (json.success) {
        setCommentText("");
        setReplyTo(null);
        addItem(json.data);
        setPost({ ...post, commentCount: (post.commentCount || 0) + 1 });
        toast.success("Yanıtınız paylaşıldı.");
      } else {
        toast.error(json.error?.message || "Yanıt gönderilemedi.");
      }
    } catch (e) {
      console.error(e);
      toast.error("Yanıt gönderilemedi.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loadingPost) {
    return (
      <div className="flex flex-col w-full max-w-[600px] mx-auto min-h-screen p-4 space-y-4">
        <SkeletonCard />
      </div>
    );
  }

  if (!post) {
    return (
      <div className="flex flex-col items-center justify-center p-12 text-center min-h-[60vh]">
        <EmptyState
          icon={<MessageCircle className="w-7 h-7" />}
          title="Gönderi Bulunamadı"
          description="Görüntülemek istediğiniz gönderi mevcut değil veya silinmiş olabilir."
          action={{
            label: "Ana Sayfaya Dön",
            onClick: () => navigate("/"),
          }}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col w-full max-w-[660px] mx-auto px-3 sm:px-2 pt-3 sm:pt-4 pb-24 md:pb-12 gap-4">
      {/* Liquid Glass Header Card */}
      <header className="m3-card rounded-[22px] h-13 px-3 sm:px-4 flex items-center gap-3">
        <button
          type="button"
          onClick={() => navigate(-1)}
          aria-label="Geri"
          className="w-9 h-9 flex items-center justify-center -ml-1 rounded-full hover:bg-[var(--glass-tint-hover)] text-[var(--md-sys-color-on-surface)] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5 stroke-[2]" />
        </button>
        <h1 className="text-[16px] font-bold text-[var(--md-sys-color-on-surface)] tracking-tight">
          Gönderi Detayı
        </h1>
      </header>

      {/* Main Post */}
      <PostCard post={post} onPostDeleted={() => navigate("/")} />

      {/* Collaborators Management */}
      {(collaborators.length > 0 || isPostOwner) && (
        <div className="m3-card rounded-[24px] px-4 sm:px-5 py-4">
          <h3 className="text-[13px] font-semibold text-[var(--md-sys-color-on-surface)] flex items-center gap-2 mb-2.5">
            <Users className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
            Ortak Üreticiler
          </h3>

          <div className="space-y-2">
            {collaborators.map((collab) => {
              const isCollabSelf = Boolean(
                isAuthenticated &&
                  user &&
                  user.id != null &&
                  collab.userId != null &&
                  Number(user.id) === Number(collab.userId)
              );
              return (
                <div
                  key={collab.userId}
                  className="flex items-center justify-between py-1.5"
                >
                  <div className="flex items-center gap-2.5">
                    <Avatar url={collab.avatarUrl} name={collab.displayName || collab.username} size="sm" />
                    <div>
                      <p className="font-semibold text-[var(--md-sys-color-on-surface)] text-[13.5px]">
                        {collab.displayName || collab.username}
                      </p>
                      <p className="text-[11.5px] text-[var(--md-sys-color-on-surface-variant)]">
                        {collab.status === "accepted" ? "Ortak Üretici" : "Davet Bekleniyor"}
                      </p>
                    </div>
                  </div>
                  {(isPostOwner || isCollabSelf) && (
                    <button
                      type="button"
                      onClick={() => handleRemoveCollaborator(collab.userId)}
                      className="p-1.5 text-[var(--md-sys-color-on-surface-variant)] hover:text-rose-500 rounded-full transition-colors cursor-pointer"
                      title="Kaldır"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {isPostOwner && (
            <form onSubmit={handleAddCollaborator} className="mt-2.5 flex gap-2">
              <input
                type="text"
                placeholder="Kullanıcı adı ile davet et..."
                value={collabUserId}
                onChange={(e) => setCollabUserId(e.target.value)}
                className="flex-1 text-xs sm:text-sm rounded-full px-4 py-2 bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] outline-none focus:ring-2 focus:ring-[var(--md-sys-color-primary)]/25 text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)]"
              />
              <Button
                type="submit"
                variant="primary"
                size="sm"
                disabled={addingCollab || !collabUserId.trim()}
                isLoading={addingCollab}
              >
                <Plus className="w-4 h-4" />
              </Button>
            </form>
          )}
        </div>
      )}

      {/* Liquid Glass Comment Input Card */}
      <div className="m3-card rounded-[24px] px-4 py-3.5">
        {replyTo && (
          <div className="flex items-center justify-between pb-2 mb-2 text-xs text-[var(--md-sys-color-on-surface-variant)]">
            <span>
              <strong className="text-[var(--md-sys-color-primary)]">@{replyTo.user?.username}</strong> kullanıcısına yanıt veriliyor
            </span>
            <button
              type="button"
              onClick={() => setReplyTo(null)}
              className="p-1 rounded-full hover:bg-[var(--glass-tint-hover)] cursor-pointer"
              aria-label="Yanıtı iptal et"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
        <div className="flex gap-2.5 items-center">
          {isAuthenticated && user && (
            <Avatar
              url={user.avatarUrl}
              name={user.displayName || user.username}
              size="sm"
              className="w-8 h-8 shrink-0"
            />
          )}
          <div className="relative flex-1">
            <input
              ref={inputRef as any}
              type="text"
              placeholder="Yorumunu yaz..."
              className="w-full liquid-glass-input rounded-full px-4 py-2 text-[14px] text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)] outline-none focus:ring-2 focus:ring-[var(--md-sys-color-primary)]/25 min-h-[42px]"
              value={commentText}
              onClick={() => {
                if (!isAuthenticated) openModal();
              }}
              onChange={(e) => setCommentText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleComment();
                }
              }}
            />
            <div className="absolute bottom-full mb-2 left-0 z-30">
              <MentionAutocomplete
                text={commentText}
                onSelect={setCommentText}
                inputRef={inputRef as any}
              />
            </div>
          </div>
          <button
            type="button"
            disabled={!commentText.trim() || isSubmitting}
            onClick={handleComment}
            className="px-4 py-2 rounded-full liquid-glass-orb text-xs font-semibold disabled:opacity-40 transition-all cursor-pointer inline-flex items-center gap-1.5"
          >
            <span>Yanıtla</span>
            <Send className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Comments Thread Card */}
      <div className="m3-card rounded-[24px] overflow-hidden">
        {comments.length > 0 ? (
          <InfiniteScroll
            items={(() => {
              const roots: any[] = [];
              const childrenMap: any = {};
              const idMap = new Set(comments.map((c) => c.id));

              comments.forEach((c) => {
                if (c.parentId && idMap.has(c.parentId)) {
                  if (!childrenMap[c.parentId]) childrenMap[c.parentId] = [];
                  childrenMap[c.parentId].push(c);
                } else {
                  roots.push(c);
                }
              });
              return roots.map((r) => ({ ...r, __childrenMap: childrenMap }));
            })()}
            renderItem={(comment) => (
              <CommentItem
                key={comment.id}
                comment={comment}
                postId={post.id}
                childrenMap={comment.__childrenMap}
                onReply={(c: any) => {
                  setReplyTo(c);
                  inputRef.current?.focus();
                }}
                onDeleted={(delId: number) => {
                  setComments((prev) => prev.filter((c: any) => c.id !== delId));
                  setPost((prev: any) => ({
                    ...prev,
                    commentCount: Math.max(0, (prev.commentCount || 0) - 1),
                  }));
                }}
              />
            )}
            hasMore={hasMore}
            isLoading={loadingMore}
            onLoadMore={loadMore}
          />
        ) : (
          <div className="py-12 px-4 text-center">
            <p className="text-[15px] font-semibold text-[var(--md-sys-color-on-surface)]">
              Henüz yorum yok
            </p>
            <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-1">
              Sohbeti ilk başlatan sen ol.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
