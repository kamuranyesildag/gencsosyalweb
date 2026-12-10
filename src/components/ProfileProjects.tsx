import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { getUserProjects, Project, deleteProject } from "../lib/projects";
import { Plus, Github, Link as LinkIcon, Trash2, Edit3, Rocket, Calendar } from "lucide-react";
import { motion } from "motion/react";
import { useAuthStore } from "../context/useAuth";
import { toast } from "./ui/Toast";
import { confirmDialog } from "./ui/ConfirmDialog";
import { Button } from "./ui/Button";
import { EmptyState } from "./ui/EmptyState";
import { SkeletonCard } from "./ui/Skeleton";

interface ProfileProjectsProps {
  userId: number;
}

const getStatusText = (status: string) => {
  const s = status.toLowerCase();
  if (s.includes("fikir") || s === "idea") return "Fikir Aşamasında";
  if (s.includes("geliştiriliyor") || s === "in_progress") return "Geliştiriliyor";
  if (s.includes("tamamlandı") || s === "completed") return "Tamamlandı";
  if (s.includes("yayında") || s === "published") return "Yayında";
  if (s.includes("durduruldu") || s === "paused") return "Durduruldu";
  if (s.includes("prototip") || s === "prototype") return "Prototip";
  if (s.includes("arşivlendi") || s === "archived") return "Arşivlendi";
  return status;
};

export function ProfileProjects({ userId }: ProfileProjectsProps) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const { user, isAuthenticated } = useAuthStore();
  const isOwner = Boolean(
    isAuthenticated && user && user.id != null && userId != null && Number(user.id) === Number(userId)
  );
  const navigate = useNavigate();

  useEffect(() => {
    loadProjects();
  }, [userId]);

  const loadProjects = async () => {
    setLoading(true);
    try {
      const data = await getUserProjects(userId);
      setProjects(data);
    } catch (e: any) {
      setError(e.message || "Projeler yüklenirken bir hata oluştu.");
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (projectId: number) => {
    if (!(await confirmDialog("Projeyi Sil", "Bu projeyi portföyünüzden silmek istediğinize emin misiniz?"))) return;
    try {
      await deleteProject(projectId);
      setProjects(prev => prev.filter(p => p.id !== projectId));
      toast.success("Proje silindi.");
    } catch (e: any) {
      toast.error(e.message || "Silinemedi.");
    }
  };

  if (loading) {
    return (
      <div className="p-4 sm:p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
        <SkeletonCard />
        <SkeletonCard />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-8 text-center text-rose-500 font-medium">
        {error}
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 space-y-5">
      <div className="flex justify-between items-center gap-3">
        <div>
          <h3 className="text-lg font-bold text-[var(--md-sys-color-on-surface)] tracking-tight">Üretimler & Projeler</h3>
          <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] font-medium mt-0.5">Kullanıcının geliştirdiği ve katkıda bulunduğu projeler</p>
        </div>
        {isOwner && (
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<Plus className="w-4 h-4" />}
            onClick={() => navigate("/settings?tab=projects")}
          >
            Proje Ekle
          </Button>
        )}
      </div>

      {projects.length === 0 ? (
        <div className="py-4 max-w-md mx-auto">
          <EmptyState
            icon={<Rocket className="w-7 h-7" />}
            title="Henüz Proje Eklenmemiş"
            description={
              isOwner
                ? "Projelerini sergilemeye başlamak için ilk üretimini veya açık kaynak projenizi ekleyin."
                : "Bu kullanıcı henüz portföyüne bir üretim veya proje eklemedi."
            }
            action={
              isOwner
                ? {
                    label: "İlk Projeni Ekle",
                    onClick: () => navigate("/settings?tab=projects"),
                  }
                : undefined
            }
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {projects.map((project, idx) => (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.04 }}
              key={project.id}
              onClick={() => navigate(`/projects/${project.id}`)}
              className="m3-card hover:shadow-[var(--md-elevation-2)] transition-all flex flex-col group relative overflow-hidden cursor-pointer"
            >
              {/* Image Header */}
              {project.imageUrl ? (
                <div className="w-full aspect-[16/9] bg-[var(--md-sys-color-surface-container-high)] overflow-hidden flex-shrink-0 relative">
                  <img 
                    src={project.imageUrl} 
                    alt={project.title} 
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    referrerPolicy="no-referrer"
                  />
                </div>
              ) : (
                <div className="w-full h-24 bg-[var(--md-sys-color-primary-container)]/50 flex items-center justify-center flex-shrink-0">
                  <Rocket className="w-8 h-8 text-[var(--md-sys-color-primary)] opacity-75" />
                </div>
              )}

              {/* Content Area */}
              <div className="flex-1 p-4 sm:p-5 flex flex-col">
                <div className="flex justify-between items-start gap-2 mb-2">
                  <h4 className="font-bold text-[var(--md-sys-color-on-surface)] text-base sm:text-lg leading-tight line-clamp-1 group-hover:text-[var(--md-sys-color-primary)] transition-colors">
                    {project.title}
                  </h4>
                  {isOwner && (
                    <div className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        aria-label="Projeyi Düzenle"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/settings?tab=projects&edit=${project.id}`);
                        }}
                        className="p-1.5 text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container-highest)] rounded-full transition-colors cursor-pointer"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        aria-label="Projeyi Sil"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDelete(project.id);
                        }}
                        className="p-1.5 text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-error)] hover:bg-[var(--md-sys-color-error-container)]/60 rounded-full transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 mb-2.5">
                  <span className="text-[11px] font-semibold text-[var(--md-sys-color-on-primary-container)] bg-[var(--md-sys-color-primary-container)] px-2.5 py-0.5 rounded-full whitespace-nowrap">
                    {project.category}
                  </span>
                  <span className="text-[11px] font-medium text-[var(--md-sys-color-on-secondary-container)] bg-[var(--md-sys-color-secondary-container)] px-2.5 py-0.5 rounded-full whitespace-nowrap">
                    {getStatusText(project.status)}
                  </span>
                </div>

                <p className="text-xs sm:text-sm text-[var(--md-sys-color-on-surface-variant)] mb-3 line-clamp-2 leading-relaxed">
                  {project.description}
                </p>

                {project.tags && project.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mb-3 mt-auto">
                    {project.tags.map(tag => (
                      <span key={tag} className="text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)] bg-[var(--md-sys-color-surface-container-high)] px-2.5 py-0.5 rounded-full">
                        #{tag}
                      </span>
                    ))}
                  </div>
                )}
                
                {(!project.tags || project.tags.length === 0) && <div className="mt-auto" />}

                <div className="flex items-center justify-between pt-3 border-t border-[var(--md-sys-color-outline-variant)]/50 text-xs text-[var(--md-sys-color-on-surface-variant)]">
                  <div className="flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5" />
                    <span>{new Date(project.createdAt).toLocaleDateString('tr-TR', { month: 'short', year: 'numeric' })}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    {project.githubUrl && (
                      <a
                        href={project.githubUrl}
                        onClick={(e) => e.stopPropagation()}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1 font-semibold text-[var(--md-sys-color-on-surface)] hover:text-[var(--md-sys-color-primary)] transition-colors"
                      >
                        <Github className="w-3.5 h-3.5" /> GitHub
                      </a>
                    )}
                    {project.projectUrl && (
                      <a
                        href={project.projectUrl}
                        onClick={(e) => e.stopPropagation()}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1 font-semibold text-[var(--md-sys-color-primary)] hover:underline transition-colors"
                      >
                        <LinkIcon className="w-3.5 h-3.5" /> Demo
                      </a>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
