import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router";
import {
  getProject,
  Project,
  getProjectLikes,
  likeProject,
  unlikeProject,
  getProjectComments,
  addProjectComment,
  deleteProjectComment,
  ProjectComment,
} from "../lib/projects";
import {
  Loader2,
  ArrowLeft,
  Github,
  Link as LinkIcon,
  Edit3,
  Calendar,
  Share2,
  Check,
  Heart,
  MessageSquare,
  Trash2,
  Users,
  Plus,
  X,
  Send,
  Rocket,
} from "lucide-react";
import { api } from "../lib/api";
import { useAuthStore } from "../context/useAuth";
import { useAuthModalStore } from "../context/useAuthModal";
import { motion } from "motion/react";
import { toast } from "../components/ui/Toast";
import { confirmDialog } from "../components/ui/ConfirmDialog";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { EmptyState } from "../components/ui/EmptyState";
import { SkeletonCard, SkeletonCircle } from "../components/ui/Skeleton";
import { Avatar } from "../components/ui/Avatar";
import { useSEO } from "../hooks/useSEO";

const getStatusText = (status: string) => {
  const s = (status || "").toLowerCase();
  if (s.includes("fikir") || s === "idea") return "Fikir Aşamasında";
  if (s.includes("geliştiriliyor") || s === "in_progress") return "Geliştiriliyor";
  if (s.includes("tamamlandı") || s === "completed") return "Tamamlandı";
  if (s.includes("yayında") || s === "published") return "Yayında";
  if (s.includes("durduruldu") || s === "paused") return "Durduruldu";
  if (s.includes("prototip") || s === "prototype") return "Prototip";
  if (s.includes("arşivlendi") || s === "archived") return "Arşivlendi";
  return status;
};

export function ProjectDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuthStore();
  const { openModal } = useAuthModalStore();

  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState("");

  const [likesCount, setLikesCount] = useState(0);
  const [hasLiked, setHasLiked] = useState(false);
  const [likeLoading, setLikeLoading] = useState(false);

  const [comments, setComments] = useState<ProjectComment[]>([]);
  const [commentText, setCommentText] = useState("");
  const [commentLoading, setCommentLoading] = useState(false);
  const [commentsLoading, setCommentsLoading] = useState(true);
  const [collaborators, setCollaborators] = useState<any[]>([]);
  const [collabUserId, setCollabUserId] = useState("");
  const [addingCollab, setAddingCollab] = useState(false);
  const [copied, setCopied] = useState(false);

  useSEO({
    title: project
      ? `${project.title} — Proje Detayı | Genç Sosyal`
      : notFound
      ? "Proje Bulunamadı | Genç Sosyal"
      : undefined,
    description: project?.description
      ? project.description.length < 120
        ? `${project.description}. Genç Sosyal'de projeyi inceleyin, geliştiriciye destek olun ve yorum yapın.`
        : project.description.substring(0, 155)
      : project
      ? "Genç Sosyal'de geliştirilen yenilikçi projeyi inceleyin, geri bildirimde bulunun."
      : undefined,
    canonicalPath: id ? `/projects/${id}` : undefined,
    allowIndexing: loading
      ? undefined
      : project
      ? true
      : notFound
      ? false
      : undefined,
    ogImage: project?.imageUrl || undefined,
  });

  useEffect(() => {
    if (id) {
      const pId = parseInt(id, 10);
      loadProject(pId);
      loadSocialData(pId);
    }
  }, [id, user]);

  const loadProject = async (projectId: number) => {
    setLoading(true);
    setNotFound(false);
    setError("");
    try {
      const data = await getProject(projectId);
      setProject(data);
    } catch (e: any) {
      if (e?.status === 404) {
        setNotFound(true);
      }
      setError(e.message || "Proje yüklenirken bir hata oluştu.");
    } finally {
      setLoading(false);
    }
  };

  const loadSocialData = async (projectId: number) => {
    setCommentsLoading(true);
    try {
      const [likesData, commentsData] = await Promise.all([
        getProjectLikes(projectId),
        getProjectComments(projectId),
      ]);

      setLikesCount(likesData.totalLikes || 0);
      if (typeof likesData.viewerHasLiked === "boolean") {
        setHasLiked(likesData.viewerHasLiked);
      } else if (user) {
        setHasLiked((likesData.likes || []).some((l: any) => l.userId === user.id));
      } else {
        setHasLiked(false);
      }
      setComments(commentsData || []);
    } catch (e) {
      console.error("Sosyal veriler yüklenemedi", e);
    } finally {
      setCommentsLoading(false);
    }
  };

  useEffect(() => {
    if (!commentsLoading && comments.length > 0 && window.location.hash.startsWith("#comment-")) {
      const targetId = window.location.hash.slice(1);
      const el = document.getElementById(targetId);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }
  }, [commentsLoading, comments]);

  const handleToggleLike = async () => {
    if (!isAuthenticated) return openModal();
    if (!project || likeLoading) return;

    setLikeLoading(true);
    const prevLiked = hasLiked;
    const prevCount = likesCount;

    setHasLiked(!prevLiked);
    setLikesCount((prev) => (prevLiked ? prev - 1 : prev + 1));

    try {
      if (prevLiked) {
        await unlikeProject(project.id);
      } else {
        await likeProject(project.id);
      }
    } catch (e) {
      setHasLiked(prevLiked);
      setLikesCount(prevCount);
      toast.error("İşlem gerçekleştirilemedi.");
    } finally {
      setLikeLoading(false);
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) return openModal();
    if (!commentText.trim() || !project || commentLoading) return;

    setCommentLoading(true);
    try {
      const res = await addProjectComment(project.id, commentText.trim());
      if (res.pending) {
        toast.success("Yorumun inceleniyor.");
      } else {
        setComments((prev) => [...prev, res.comment]);
        toast.success("Yorumunuz eklendi.");
      }
      setCommentText("");
    } catch (e: any) {
      toast.error(e.message || "Yorum eklenirken hata oluştu.");
    } finally {
      setCommentLoading(false);
    }
  };

  const handleDeleteComment = async (commentId: number) => {
    if (!project) return;
    if (!(await confirmDialog("Onay", "Yorumu silmek istediğinize emin misiniz?"))) return;

    try {
      setComments((prev) => prev.filter((c) => c.id !== commentId));
      await deleteProjectComment(project.id, commentId);
      toast.success("Yorum silindi.");
    } catch (e) {
      loadSocialData(project.id);
      toast.error("Yorum silinemedi.");
    }
  };

  const handleShare = async () => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({
          title: project?.title || "Proje Detayı",
          text: project?.description || "Genç Sosyal'deki bu projeyi incele!",
          url: url,
        });
      } catch (err) {
        // Share cancelled
      }
    } else {
      try {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        toast.success("Bağlantı panoya kopyalandı!");
        setTimeout(() => setCopied(false), 2000);
      } catch (err) {
        toast.error("Kopyalama başarısız oldu.");
      }
    }
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto py-8 px-4 sm:px-6 space-y-6">
        <SkeletonCard />
        <SkeletonCard />
      </div>
    );
  }

  if (error || !project) {
    return (
      <div className="max-w-4xl mx-auto py-12 px-4 text-center min-h-[60vh] flex items-center justify-center">
        <EmptyState
          icon={<Rocket className="w-7 h-7" />}
          title="Proje Bulunamadı"
          description={error || "Görüntülemek istediğiniz proje mevcut değil veya kaldırılmış."}
          action={{
            label: "Projelere Dön",
            onClick: () => navigate("/projects")
          }}
        />
      </div>
    );
  }

  const isOwner = Boolean(
    isAuthenticated &&
      user &&
      user.id != null &&
      project.userId != null &&
      Number(user.id) === Number(project.userId)
  );

  return (
    <div className="max-w-4xl mx-auto py-6 sm:py-8 px-4 sm:px-6 space-y-6 pb-24">
      {/* Top Bar */}
      <div className="flex items-center justify-between">
        <Button
          variant="secondary"
          size="sm"
          leftIcon={<ArrowLeft className="w-4 h-4" />}
          onClick={() => navigate(-1)}
          className="rounded-full"
        >
          Geri
        </Button>

        <div className="flex items-center gap-2.5">
          <Button
            variant="secondary"
            size="sm"
            leftIcon={copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Share2 className="w-4 h-4" />}
            onClick={handleShare}
            className="rounded-full"
          >
            {copied ? "Kopyalandı" : "Paylaş"}
          </Button>

          {isOwner && (
            <Button
              variant="primary"
              size="sm"
              leftIcon={<Edit3 className="w-4 h-4" />}
              onClick={() => navigate(`/settings?tab=projects&edit=${project.id}`)}
              className="rounded-full"
            >
              Düzenle
            </Button>
          )}
        </div>
      </div>

      {/* Main Project Card */}
      <div className="m3-card rounded-[28px] overflow-hidden">
        {project.imageUrl && (
          <div className="w-full h-72 sm:h-96 md:h-[420px] bg-[var(--md-sys-color-surface-container-high)] border-b border-[var(--md-sys-color-outline-variant)] overflow-hidden">
            <img
              src={project.imageUrl}
              alt={project.title}
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
          </div>
        )}

        <div className="p-6 sm:p-8 md:p-10 space-y-6">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
              <span className="px-3 py-1 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)]">
                {project.category}
              </span>
              <span className="px-3 py-1 rounded-full bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)]">
                {getStatusText(project.status)}
              </span>
            </div>

            {project.username && (
              <div
                className="flex items-center gap-2.5 cursor-pointer group w-fit pt-1"
                onClick={() => navigate(`/profile/${project.username}`)}
              >
                <Avatar name={project.username} size="sm" />
                <div>
                  <div className="text-sm font-bold text-[var(--md-sys-color-on-surface)] group-hover:text-[var(--md-sys-color-primary)] transition-colors">
                    @{project.username}
                  </div>
                  <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-medium">Proje Sahibi</div>
                </div>
              </div>
            )}

            <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-[var(--md-sys-color-on-surface)] tracking-tight leading-tight">
              {project.title}
            </h1>
            <p className="text-base sm:text-lg text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
              {project.description}
            </p>
          </div>

          {/* Social Stats & External Links */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-5 border-y border-[var(--md-sys-color-outline-variant)]">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={handleToggleLike}
                disabled={likeLoading}
                className={`flex items-center gap-1.5 px-4 py-2 rounded-full font-semibold text-sm transition-all cursor-pointer ${
                  hasLiked
                    ? "bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200/80 dark:border-rose-900/40"
                    : "bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-surface-container-highest)]"
                }`}
              >
                <Heart className={`w-4 h-4 ${hasLiked ? "fill-rose-600 text-rose-600" : ""}`} />
                <span className="tabular-nums">{likesCount}</span>
              </button>

              <div className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface-variant)] font-semibold text-sm">
                <MessageSquare className="w-4 h-4" />
                <span className="tabular-nums">{comments.length}</span>
              </div>

              <div className="text-xs text-[var(--md-sys-color-on-surface-variant)] font-medium ml-2 hidden sm:flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5" />
                {new Date(project.createdAt).toLocaleDateString("tr-TR", {
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                })}
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              {project.githubUrl && (
                <a
                  href={project.githubUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-[var(--md-sys-color-surface-container-high)] hover:bg-[var(--md-sys-color-surface-container-highest)] text-[var(--md-sys-color-on-surface)] px-5 py-2.5 rounded-full text-xs sm:text-sm font-semibold transition-colors"
                >
                  <Github className="w-4 h-4" /> GitHub
                </a>
              )}
              {project.projectUrl && (
                <a
                  href={project.projectUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-[var(--md-sys-color-primary)] hover:brightness-110 text-[var(--md-sys-color-on-primary)] px-5 py-2.5 rounded-full text-xs sm:text-sm font-semibold transition-all"
                >
                  <LinkIcon className="w-4 h-4" /> İncele
                </a>
              )}
            </div>
          </div>

          {/* Detailed Description */}
          {project.detailedDescription && (
            <div className="space-y-2">
              <h3 className="text-base sm:text-lg font-bold text-[var(--md-sys-color-on-surface)]">Proje Detayları</h3>
              <p className="text-sm sm:text-base text-[var(--md-sys-color-on-surface-variant)] leading-relaxed whitespace-pre-wrap">
                {project.detailedDescription}
              </p>
            </div>
          )}

          {/* Tags */}
          {project.tags && project.tags.length > 0 && (
            <div className="space-y-2.5">
              <h3 className="text-sm font-bold text-[var(--md-sys-color-on-surface)]">Kullanılan Teknolojiler</h3>
              <div className="flex flex-wrap gap-2">
                {project.tags.map((tag) => (
                  <span
                    key={tag}
                    className="text-xs font-semibold text-[var(--md-sys-color-on-surface)] bg-[var(--md-sys-color-surface-container-high)] border border-[var(--md-sys-color-outline-variant)] px-3.5 py-1.5 rounded-full"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Comments Section */}
      <div className="m3-card rounded-[28px] p-6 sm:p-8 transition-colors">
        <h3 className="text-lg sm:text-xl font-bold text-[var(--md-sys-color-on-surface)] mb-5 flex items-center gap-2.5">
          <MessageSquare className="w-5 h-5 text-[var(--md-sys-color-primary)]" />
          Yorumlar ({comments.length})
        </h3>

        {/* Comment Form */}
        <div className="mb-6">
          <form onSubmit={handleAddComment} className="flex flex-col gap-3">
            <textarea
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder="Proje hakkında ne düşünüyorsunuz?"
              rows={3}
              onClick={() => {
                if (!isAuthenticated) openModal();
              }}
              className="w-full p-4 bg-[var(--md-sys-color-surface-container-high)] focus:bg-[var(--md-sys-color-surface-container-highest)] border border-transparent focus:border-[var(--md-sys-color-primary)] rounded-2xl text-xs sm:text-sm text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)] outline-none transition-all resize-none"
            />
            <div className="flex justify-end">
              <Button
                type="submit"
                variant="primary"
                size="sm"
                disabled={!commentText.trim() || commentLoading}
                isLoading={commentLoading}
                className="rounded-full font-semibold"
                rightIcon={<Send className="w-3.5 h-3.5" />}
              >
                Yorum Gönder
              </Button>
            </div>
          </form>
        </div>

        {/* Comments List */}
        <div className="space-y-3.5">
          {commentsLoading ? (
            <div className="space-y-3">
              <SkeletonCard />
            </div>
          ) : comments.length === 0 ? (
            <div className="text-center py-8 px-4 border border-dashed border-[var(--md-sys-color-outline-variant)] rounded-2xl text-[var(--md-sys-color-on-surface-variant)] text-xs sm:text-sm font-medium">
              Henüz yorum yapılmamış. İlk yorumu siz yazın!
            </div>
          ) : (
            comments.map((c) => (
              <div
                key={c.id}
                id={`comment-${c.id}`}
                className="p-4 bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)]/70 rounded-2xl flex gap-3 relative group scroll-mt-24"
              >
                <Avatar name={c.username} size="sm" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-1.5 text-xs sm:text-sm">
                      <span className="font-bold text-[var(--md-sys-color-on-surface)] truncate">
                        {c.fullName || c.username}
                      </span>
                      <span className="text-[var(--md-sys-color-on-surface-variant)] font-medium">@{c.username}</span>
                    </div>
                    <span className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                      {new Date(c.createdAt).toLocaleDateString("tr-TR", {
                        day: "numeric",
                        month: "short",
                      })}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-[var(--md-sys-color-on-surface)] whitespace-pre-wrap leading-relaxed">
                    {c.content}
                  </p>
                </div>

                {Boolean(
                  isAuthenticated &&
                    user &&
                    user.id != null &&
                    c.userId != null &&
                    (Number(user.id) === Number(c.userId) || user.role?.toLowerCase() === "admin")
                ) && (
                  <button
                    type="button"
                    onClick={() => handleDeleteComment(c.id)}
                    className="w-8 h-8 flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-full opacity-0 group-hover:opacity-100 transition-all self-start cursor-pointer"
                    title="Sil"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
