import React, { useEffect, useState } from "react";
import {
  getUserProjects,
  createProject,
  updateProject,
  deleteProject,
  Project,
} from "../lib/projects";
import { useAuthStore } from "../context/useAuth";
import {
  Loader2,
  Plus,
  Edit3,
  Trash2,
  X,
  Check,
  XCircle,
  Link as LinkIcon,
  Github,
  Image as ImageIcon,
  Info,
  Code,
  LayoutDashboard,
  ExternalLink,
  FolderGit2,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { toast } from "./ui/Toast";
import { confirmDialog } from "./ui/ConfirmDialog";

export function SettingsProjects() {
  const { user } = useAuthStore();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingProject, setEditingProject] = useState<
    Project | Partial<Project> | null
  >(null);
  const [submitting, setSubmitting] = useState(false);

  const [tagInput, setTagInput] = useState("");
  const [msg, setMsg] = useState({
    text: "",
    type: "success" as "success" | "error",
  });

  useEffect(() => {
    if (user?.id) {
      loadProjects();
    }
  }, [user]);

  useEffect(() => {
    if (!loading && projects.length > 0) {
      const params = new URLSearchParams(window.location.search);
      const editId = params.get("edit");
      if (editId) {
        const p = projects.find((item) => item.id.toString() === editId);
        if (p) setEditingProject(p);
        window.history.replaceState(
          {},
          document.title,
          window.location.pathname + "?tab=projects"
        );
      }
    }
  }, [loading, projects]);

  const loadProjects = async () => {
    setLoading(true);
    try {
      const data = await getUserProjects(user!.id);
      setProjects(data);
    } catch (e: any) {
      setMsg({ text: e.message || "Projeler yüklenemedi.", type: "error" });
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (
      !(await confirmDialog(
        "Projeyi Sil",
        "Bu projeyi portföy vitrininizden kalıcı olarak silmek istediğinize emin misiniz?"
      ))
    )
      return;
    try {
      await deleteProject(id);
      setProjects((prev) => prev.filter((p) => p.id !== id));
      toast.success("Proje başarıyla silindi.");
    } catch (e: any) {
      toast.error(e.message || "Silme işlemi başarısız.");
    }
  };

  const validateUrl = (url: string) => {
    if (!url) return true;
    if (url.startsWith("javascript:") || url.startsWith("data:")) return false;
    try {
      const parsed = new URL(url);
      return ["http:", "https:"].includes(parsed.protocol);
    } catch {
      return false;
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProject) return;

    if (
      editingProject.projectUrl &&
      !validateUrl(editingProject.projectUrl)
    ) {
      setMsg({
        text: "Proje canlı bağlantısı geçersiz (http/https olmalı).",
        type: "error",
      });
      return;
    }
    if (editingProject.githubUrl && !validateUrl(editingProject.githubUrl)) {
      setMsg({
        text: "GitHub bağlantısı geçersiz (http/https olmalı).",
        type: "error",
      });
      return;
    }
    if (editingProject.imageUrl && !validateUrl(editingProject.imageUrl)) {
      setMsg({
        text: "Görsel bağlantısı geçersiz (http/https olmalı).",
        type: "error",
      });
      return;
    }

    setSubmitting(true);
    setMsg({ text: "", type: "success" });
    try {
      if (editingProject.id) {
        const updated = await updateProject(editingProject.id, editingProject);
        setProjects((prev) =>
          prev.map((p) => (p.id === updated.id ? updated : p))
        );
        toast.success("Proje başarıyla güncellendi.");
      } else {
        const created = await createProject(editingProject);
        setProjects([created, ...projects]);
        toast.success("Yeni proje başarıyla yayınlandı.");
      }
      setEditingProject(null);
    } catch (e: any) {
      const errText = e.message || "Kaydetme işlemi başarısız.";
      setMsg({ text: errText, type: "error" });
      toast.error(errText);
    } finally {
      setSubmitting(false);
    }
  };

  const addTag = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      const val = tagInput.trim();
      if (val && editingProject) {
        const currentTags = editingProject.tags || [];
        if (currentTags.length >= 10) {
          setMsg({
            text: "En fazla 10 teknoloji etiketi ekleyebilirsiniz.",
            type: "error",
          });
          return;
        }
        if (!currentTags.includes(val)) {
          setEditingProject({
            ...editingProject,
            tags: [...currentTags, val],
          });
        }
        setTagInput("");
      }
    }
  };

  const removeTag = (tagToRemove: string) => {
    if (editingProject) {
      setEditingProject({
        ...editingProject,
        tags: (editingProject.tags || []).filter((t) => t !== tagToRemove),
      });
    }
  };

  if (loading) {
    return (
      <div className="m3-card rounded-[24px] p-6 space-y-4 animate-pulse">
        <div className="h-5 w-44 rounded bg-[var(--md-sys-color-surface-container-high)]" />
        <div className="h-24 rounded-2xl bg-[var(--md-sys-color-surface-container)]" />
        <div className="h-24 rounded-2xl bg-[var(--md-sys-color-surface-container)]" />
      </div>
    );
  }

  if (editingProject) {
    return (
      <div className="space-y-5">
        <div className="m3-card rounded-[24px] p-5 sm:p-6 flex items-center justify-between gap-4">
          <div>
            <h3 className="text-base sm:text-lg font-bold text-[var(--md-sys-color-on-surface)]">
              {editingProject.id ? "Projeyi Düzenle" : "Yeni Proje Oluştur"}
            </h3>
            <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
              Genç Sosyal profil vitrininizde sergilenecek projenin teknik
              detaylarını girin.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setEditingProject(null)}
            className="w-9 h-9 rounded-xl bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--lg-border)] flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {msg.text && (
          <div
            className={`p-4 rounded-2xl text-xs sm:text-sm font-semibold border flex items-center gap-2.5 ${
              msg.type === "error"
                ? "bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/30"
                : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
            }`}
          >
            {msg.type === "error" ? (
              <AlertCircle className="w-4 h-4 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            )}
            <span>{msg.text}</span>
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-5">
          {/* Section 1: Basic Info */}
          <section className="m3-card rounded-[24px] p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2 text-[var(--md-sys-color-on-surface)] pb-2 border-b border-[var(--lg-border)]">
              <LayoutDashboard className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
              <h4 className="font-bold text-sm sm:text-base">
                1. Temel Proje Bilgileri
              </h4>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                Proje Adı <span className="text-rose-500">*</span>
              </label>
              <input
                required
                maxLength={100}
                type="text"
                value={editingProject.title || ""}
                onChange={(e) =>
                  setEditingProject({
                    ...editingProject,
                    title: e.target.value,
                  })
                }
                placeholder="Örn: Otonom İHA Görev Kontrol Sistemi"
                className="liquid-glass-input w-full px-3.5 py-2.5 rounded-xl text-sm text-[var(--md-sys-color-on-surface)]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                  Kategori <span className="text-rose-500">*</span>
                </label>
                <select
                  required
                  value={editingProject.category || ""}
                  onChange={(e) =>
                    setEditingProject({
                      ...editingProject,
                      category: e.target.value,
                    })
                  }
                  className="liquid-glass-input w-full px-3.5 py-2.5 rounded-xl text-sm text-[var(--md-sys-color-on-surface)]"
                >
                  <option value="" disabled>
                    Seçiniz
                  </option>
                  <option value="Yazılım">Yazılım</option>
                  <option value="Mobil Uygulama">Mobil Uygulama</option>
                  <option value="Web">Web</option>
                  <option value="Yapay Zekâ">Yapay Zekâ</option>
                  <option value="Elektronik">Elektronik</option>
                  <option value="Robotik">Robotik</option>
                  <option value="Eğitim">Eğitim</option>
                  <option value="Tasarım">Tasarım</option>
                  <option value="Diğer">Diğer</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                  Proje Durumu <span className="text-rose-500">*</span>
                </label>
                <select
                  required
                  value={editingProject.status || ""}
                  onChange={(e) =>
                    setEditingProject({
                      ...editingProject,
                      status: e.target.value,
                    })
                  }
                  className="liquid-glass-input w-full px-3.5 py-2.5 rounded-xl text-sm text-[var(--md-sys-color-on-surface)]"
                >
                  <option value="" disabled>
                    Seçiniz
                  </option>
                  <option value="Fikir aşamasında">Fikir aşamasında</option>
                  <option value="Geliştiriliyor">Geliştiriliyor</option>
                  <option value="Yayında">Yayında</option>
                  <option value="Tamamlandı">Tamamlandı</option>
                  <option value="Durduruldu">Durduruldu</option>
                </select>
              </div>
            </div>
          </section>

          {/* Section 2: Description */}
          <section className="m3-card rounded-[24px] p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2 text-[var(--md-sys-color-on-surface)] pb-2 border-b border-[var(--lg-border)]">
              <Info className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
              <h4 className="font-bold text-sm sm:text-base">
                2. Açıklama ve Mimari Detaylar
              </h4>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                Kısa Özet <span className="text-rose-500">*</span>
              </label>
              <textarea
                required
                maxLength={2000}
                rows={2}
                value={editingProject.description || ""}
                onChange={(e) =>
                  setEditingProject({
                    ...editingProject,
                    description: e.target.value,
                  })
                }
                placeholder="Projenin çözdüğü problemi ve öne çıkan özelliklerini kısaca özetleyin..."
                className="liquid-glass-input w-full px-3.5 py-2.5 rounded-xl text-sm text-[var(--md-sys-color-on-surface)] resize-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                Detaylı Teknik Açıklama (İsteğe Bağlı)
              </label>
              <textarea
                maxLength={10000}
                rows={4}
                value={editingProject.detailedDescription || ""}
                onChange={(e) =>
                  setEditingProject({
                    ...editingProject,
                    detailedDescription: e.target.value,
                  })
                }
                placeholder="Sistem mimarisi, hedefler ve kullanılan yöntemler hakkında detay verin..."
                className="liquid-glass-input w-full px-3.5 py-2.5 rounded-xl text-sm text-[var(--md-sys-color-on-surface)] resize-y"
              />
            </div>
          </section>

          {/* Section 3: Tech Stack & Links */}
          <section className="m3-card rounded-[24px] p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2 text-[var(--md-sys-color-on-surface)] pb-2 border-b border-[var(--lg-border)]">
              <Code className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
              <h4 className="font-bold text-sm sm:text-base">
                3. Teknolojiler ve Bağlantılar
              </h4>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                Kullanılan Teknolojiler (Enter ile ekleyin, en fazla 10)
              </label>
              <input
                type="text"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={addTag}
                placeholder="React, TypeScript, Python, ROS2 yazıp Enter'a basın..."
                className="liquid-glass-input w-full px-3.5 py-2.5 rounded-xl text-sm text-[var(--md-sys-color-on-surface)]"
              />

              {editingProject.tags && editingProject.tags.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {editingProject.tags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--md-sys-color-on-surface)] bg-[var(--md-sys-color-surface-container)] px-3 py-1 rounded-xl border border-[var(--lg-border)]"
                    >
                      #{tag}
                      <button
                        type="button"
                        onClick={() => removeTag(tag)}
                        className="text-[var(--md-sys-color-on-surface-variant)] hover:text-rose-500 transition-colors cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-2">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
                  Kapak Görseli URL
                </label>
                <input
                  type="url"
                  value={editingProject.imageUrl || ""}
                  onChange={(e) =>
                    setEditingProject({
                      ...editingProject,
                      imageUrl: e.target.value,
                    })
                  }
                  placeholder="https://.../kapak.png"
                  className="liquid-glass-input w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm text-[var(--md-sys-color-on-surface)]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-1.5">
                  <Github className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
                  GitHub Kaynak Kodu
                </label>
                <input
                  type="url"
                  value={editingProject.githubUrl || ""}
                  onChange={(e) =>
                    setEditingProject({
                      ...editingProject,
                      githubUrl: e.target.value,
                    })
                  }
                  placeholder="https://github.com/..."
                  className="liquid-glass-input w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm text-[var(--md-sys-color-on-surface)]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-1.5">
                  <LinkIcon className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
                  Canlı Demo / Web Sitesi
                </label>
                <input
                  type="url"
                  value={editingProject.projectUrl || ""}
                  onChange={(e) =>
                    setEditingProject({
                      ...editingProject,
                      projectUrl: e.target.value,
                    })
                  }
                  placeholder="https://proje.com"
                  className="liquid-glass-input w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm text-[var(--md-sys-color-on-surface)]"
                />
              </div>
            </div>
          </section>

          <div className="flex justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setEditingProject(null)}
              className="px-4 py-2.5 rounded-xl bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--lg-border)] text-xs sm:text-sm font-semibold text-[var(--md-sys-color-on-surface)] transition-colors cursor-pointer"
            >
              İptal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--md-sys-color-primary)] hover:opacity-95 text-[var(--md-sys-color-on-primary)] text-xs sm:text-sm font-semibold transition-all disabled:opacity-50 shadow-sm cursor-pointer"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Check className="w-4 h-4" />
              )}
              {editingProject.id ? "Değişiklikleri Kaydet" : "Projeyi Yayınla"}
            </button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="m3-card rounded-[24px] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2">
            <FolderGit2 className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
            Portföy Vitrinim ({projects.length})
          </h3>
          <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
            Profilinizde sergilenen yazılım, donanım, tasarım ve TEKNOFEST
            projelerinizi yönetin.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingProject({
              title: "",
              description: "",
              detailedDescription: "",
              category: "",
              status: "Geliştiriliyor",
              tags: [],
              imageUrl: "",
              githubUrl: "",
              projectUrl: "",
            });
            setMsg({ text: "", type: "success" });
          }}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[var(--md-sys-color-primary)] hover:opacity-95 text-[var(--md-sys-color-on-primary)] text-xs sm:text-sm font-semibold transition-all shadow-sm shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Yeni Proje Ekle
        </button>
      </div>

      {projects.length === 0 ? (
        <div className="m3-card rounded-[24px] p-8 sm:p-10 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center mx-auto text-[var(--md-sys-color-primary)]">
            <FolderGit2 className="w-6 h-6" />
          </div>
          <div className="space-y-1 max-w-md mx-auto">
            <h4 className="text-base font-bold text-[var(--md-sys-color-on-surface)]">
              Henüz Vitrininize Proje Eklemediniz
            </h4>
            <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
              Üzerinde çalıştığınız veya tamamladığınız projeleri ekleyerek
              portföyünüzü güçlendirin ve Mavi Tik proje kriterini destekleyin.
            </p>
          </div>
          <div className="pt-1">
            <button
              type="button"
              onClick={() =>
                setEditingProject({
                  title: "",
                  description: "",
                  detailedDescription: "",
                  category: "",
                  status: "Geliştiriliyor",
                  tags: [],
                  imageUrl: "",
                  githubUrl: "",
                  projectUrl: "",
                })
              }
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              İlk Projeni Ekle
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5">
          {projects.map((project) => (
            <div
              key={project.id}
              className="m3-card rounded-[22px] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-[var(--md-sys-color-primary)]/40 transition-colors"
            >
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <h4 className="font-bold text-[var(--md-sys-color-on-surface)] text-sm sm:text-base truncate">
                    {project.title}
                  </h4>
                  <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-blue-500/10 text-[var(--md-sys-color-primary)] border border-blue-500/20">
                    {project.category}
                  </span>
                  <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface-variant)] border border-[var(--lg-border)]">
                    {project.status}
                  </span>
                </div>

                <p className="text-xs sm:text-sm text-[var(--md-sys-color-on-surface-variant)] line-clamp-2 leading-relaxed">
                  {project.description}
                </p>

                <div className="flex items-center gap-3 flex-wrap pt-1">
                  {project.tags && project.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {project.tags.slice(0, 4).map((t) => (
                        <span
                          key={t}
                          className="text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)] bg-[var(--md-sys-color-surface-container)] px-2 py-0.5 rounded-md border border-[var(--lg-border)]"
                        >
                          #{t}
                        </span>
                      ))}
                      {project.tags.length > 4 && (
                        <span className="text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)] px-1 py-0.5">
                          +{project.tags.length - 4}
                        </span>
                      )}
                    </div>
                  )}

                  {project.projectUrl && (
                    <a
                      href={project.projectUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--md-sys-color-primary)] hover:underline"
                    >
                      <ExternalLink className="w-3 h-3" />
                      Canlı Bağlantı
                    </a>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                <button
                  type="button"
                  onClick={() => {
                    setEditingProject(project);
                    setMsg({ text: "", type: "success" });
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] border border-[var(--lg-border)] text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Düzenle
                </button>

                <button
                  type="button"
                  onClick={() => handleDelete(project.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--md-sys-color-surface-container)] hover:bg-rose-500/10 text-[var(--md-sys-color-on-surface-variant)] hover:text-rose-600 dark:hover:text-rose-400 border border-[var(--lg-border)] text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Sil
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
