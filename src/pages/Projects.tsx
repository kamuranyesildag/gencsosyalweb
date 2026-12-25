import { useSEO } from "../hooks/useSEO";
import React, { useEffect, useState, useMemo, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { getAllProjects, Project } from "../lib/projects";
import {
  Rocket,
  Search,
  Calendar,
  Github,
  Link as LinkIcon,
  X,
  SlidersHorizontal,
  Loader2,
  RefreshCw,
  Plus,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { EmptyState } from "../components/ui/EmptyState";
import { SkeletonCard } from "../components/ui/Skeleton";
import { useAuthStore } from "../context/useAuth";
import { useAuthModalStore } from "../context/useAuthModal";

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

export function Projects() {
  useSEO({
    title: "Projeler ve TEKNOFEST — Genç Geliştirici Vitrini | Genç Sosyal",
    description:
      "Genç yazılımcı, mühendis ve tasarımcıların açık kaynak, yapay zekâ, mobil ve TEKNOFEST projelerini incele, geri bildirim ver ve ortaklık kur.",
    canonicalPath: "/projects",
    allowIndexing: true,
  });
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { isAuthenticated } = useAuthStore();
  const { openModal } = useAuthModalStore();

  const initialQ = searchParams.get("q") || "";
  const initialCategory = searchParams.get("category") || "";
  const initialStatus = searchParams.get("status") || "";
  const initialSort = searchParams.get("sort") || "newest";

  const [search, setSearch] = useState(initialQ);
  const [category, setCategory] = useState(initialCategory);
  const [status, setStatus] = useState(initialStatus);
  const [sort, setSort] = useState(initialSort);
  const [showFilters, setShowFilters] = useState(false);

  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");

  const requestIdRef = useRef(0);

  const [debouncedSearch, setDebouncedSearch] = useState(initialQ);
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(search);
    }, 400);
    return () => clearTimeout(handler);
  }, [search]);

  useEffect(() => {
    const params = new URLSearchParams();
    if (debouncedSearch) params.set("q", debouncedSearch);
    if (category) params.set("category", category);
    if (status) params.set("status", status);
    if (sort !== "newest") params.set("sort", sort);

    setSearchParams(params, { replace: true });

    setPage(1);
    loadProjects(debouncedSearch, category, status, sort, 1, true);
  }, [debouncedSearch, category, status, sort, setSearchParams]);

  useEffect(() => {
    const q = searchParams.get("q") || "";
    const cat = searchParams.get("category") || "";
    const stat = searchParams.get("status") || "";
    const srt = searchParams.get("sort") || "newest";

    setSearch(q);
    setCategory(cat);
    setStatus(stat);
    setSort(srt);
  }, [searchParams]);

  const loadProjects = async (
    q: string,
    cat: string,
    stat: string,
    srt: string,
    pageNum = 1,
    isInitial = false
  ) => {
    const currentReqId = ++requestIdRef.current;
    if (isInitial) {
      setLoading(true);
    } else {
      setLoadingMore(true);
    }
    setError("");

    try {
      const data = await getAllProjects({
        q,
        category: cat,
        status: stat,
        sort: srt,
        page: pageNum,
        limit: 20,
      });

      if (currentReqId !== requestIdRef.current) return;

      if (isInitial) {
        setProjects(data.projects || []);
      } else {
        setProjects((prev) => {
          const existingIds = new Set(prev.map((p) => p.id));
          const newItems = (data.projects || []).filter((p) => !existingIds.has(p.id));
          return [...prev, ...newItems];
        });
      }
      setHasMore(data.hasMore);
      setPage(pageNum);
    } catch (e: any) {
      if (currentReqId === requestIdRef.current) {
        setError(e.message || "Projeler yüklenirken bir hata oluştu.");
      }
    } finally {
      if (currentReqId === requestIdRef.current) {
        setLoading(false);
        setLoadingMore(false);
      }
    }
  };

  const handleLoadMore = () => {
    if (!hasMore || loadingMore || loading) return;
    loadProjects(debouncedSearch, category, status, sort, page + 1, false);
  };

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (category) count++;
    if (status) count++;
    if (sort !== "newest") count++;
    return count;
  }, [category, status, sort]);

  const handleClearFilters = () => {
    setSearch("");
    setCategory("");
    setStatus("");
    setSort("newest");
  };

  return (
    <div className="max-w-7xl mx-auto py-6 sm:py-8 px-4 sm:px-6 space-y-6 pb-24">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--md-sys-color-on-surface)] tracking-tight flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center shrink-0">
              <Rocket className="w-5 h-5" />
            </div>
            Projeler & Üretimler
          </h1>
          <p className="text-xs sm:text-sm text-[var(--md-sys-color-on-surface-variant)] mt-1.5">
            Genç üreticilerin, geliştiricilerin ve tasarımcıların paylaştığı ilham verici projeler.
          </p>
        </div>

        <Button
          variant="primary"
          size="md"
          leftIcon={<Plus className="w-4 h-4" />}
          onClick={() => {
            if (!isAuthenticated) openModal();
            else navigate("/settings?tab=projects");
          }}
          className="rounded-xl self-start sm:self-auto font-semibold"
        >
          Proje Paylaş
        </Button>
      </div>

      {/* SaaS Filter and Search Surface */}
      <div className="m3-card rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3">
          {/* Clean Search Input */}
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--md-sys-color-on-surface-variant)]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Proje adı, açıklama veya etiket ara..."
              aria-label="Projelerde ara"
              className="w-full h-11 liquid-glass-input focus:border-[var(--md-sys-color-primary)] focus:ring-[3px] focus:ring-[var(--md-sys-color-primary)]/15 rounded-xl pl-10 pr-10 text-sm text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)] outline-none transition-all"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Aramayı temizle"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] p-1 rounded-full hover:bg-[var(--glass-tint-hover)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Toggle Filter Button */}
          <Button
            variant={showFilters || activeFilterCount > 0 ? "primary" : "outline"}
            size="md"
            isPill={false}
            leftIcon={<SlidersHorizontal className="w-4 h-4" />}
            onClick={() => setShowFilters(!showFilters)}
            className="font-semibold px-5"
          >
            <span>Filtreler</span>
            {activeFilterCount > 0 && (
              <span className="w-5 h-5 rounded-full bg-white/20 text-current text-[10px] flex items-center justify-center font-bold">
                {activeFilterCount}
              </span>
            )}
          </Button>
        </div>

        {/* Expandable Filter Area */}
        <AnimatePresence>
          {showFilters && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="pt-3.5 border-t border-[var(--md-sys-color-outline-variant)] grid grid-cols-1 sm:grid-cols-3 gap-3"
            >
              <div>
                <label
                  htmlFor="filter-category"
                  className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] uppercase tracking-wider mb-1.5"
                >
                  Kategori
                </label>
                <select
                  id="filter-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full h-10 bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--lg-border)] rounded-xl px-3.5 text-sm text-[var(--md-sys-color-on-surface)] font-medium focus:border-[var(--md-sys-color-primary)] focus:ring-[3px] focus:ring-[var(--md-sys-color-primary)]/15 outline-none transition-all"
                >
                  <option value="">Tüm Kategoriler</option>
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

              <div>
                <label
                  htmlFor="filter-status"
                  className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] uppercase tracking-wider mb-1.5"
                >
                  Durum
                </label>
                <select
                  id="filter-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="w-full h-10 bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--lg-border)] rounded-xl px-3.5 text-sm text-[var(--md-sys-color-on-surface)] font-medium focus:border-[var(--md-sys-color-primary)] focus:ring-[3px] focus:ring-[var(--md-sys-color-primary)]/15 outline-none transition-all"
                >
                  <option value="">Tüm Durumlar</option>
                  <option value="Fikir aşamasında">Fikir Aşamasında</option>
                  <option value="Geliştiriliyor">Geliştiriliyor</option>
                  <option value="Yayında">Yayında</option>
                  <option value="Tamamlandı">Tamamlandı</option>
                  <option value="Durduruldu">Durduruldu</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="filter-sort"
                  className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] uppercase tracking-wider mb-1.5"
                >
                  Sıralama
                </label>
                <select
                  id="filter-sort"
                  value={sort}
                  onChange={(e) => setSort(e.target.value)}
                  className="w-full h-10 bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--lg-border)] rounded-xl px-3.5 text-sm text-[var(--md-sys-color-on-surface)] font-medium focus:border-[var(--md-sys-color-primary)] focus:ring-[3px] focus:ring-[var(--md-sys-color-primary)]/15 outline-none transition-all"
                >
                  <option value="newest">En Yeniler</option>
                  <option value="oldest">En Eskiler</option>
                </select>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Active Filter Chips */}
        {(category || status || sort !== "newest" || search) && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {category && (
              <span className="inline-flex items-center gap-1.5 bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)] px-3 py-1 rounded-full text-xs font-semibold">
                Kategori: {category}
                <button
                  type="button"
                  onClick={() => setCategory("")}
                  aria-label="Kategori filtresini kaldır"
                  className="hover:opacity-75 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </span>
            )}
            {status && (
              <span className="inline-flex items-center gap-1.5 bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)] px-3 py-1 rounded-full text-xs font-semibold">
                Durum: {getStatusText(status)}
                <button
                  type="button"
                  onClick={() => setStatus("")}
                  aria-label="Durum filtresini kaldır"
                  className="hover:opacity-75 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </span>
            )}
            <button
              type="button"
              onClick={handleClearFilters}
              className="text-xs text-[var(--md-sys-color-on-surface-variant)] hover:text-rose-600 font-semibold flex items-center gap-1 ml-auto px-2 py-1 rounded-full hover:bg-[var(--md-sys-color-surface-container-high)] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" /> Temizle
            </button>
          </div>
        )}
      </div>

      {/* Content Area */}
      {error ? (
        <div className="p-8 text-center bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 rounded-[28px] flex flex-col items-center gap-3">
          <p className="text-rose-700 dark:text-rose-300 text-sm font-semibold">{error}</p>
          <Button
            variant="primary"
            size="sm"
            onClick={() => loadProjects(debouncedSearch, category, status, sort, 1, true)}
            leftIcon={<RefreshCw className="w-4 h-4" />}
          >
            Yeniden Dene
          </Button>
        </div>
      ) : loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : projects.length === 0 ? (
        <EmptyState
          icon={<Rocket className="w-7 h-7" />}
          title={activeFilterCount > 0 || debouncedSearch ? "Sonuç Bulunamadı" : "Henüz Proje Yok"}
          description={
            activeFilterCount > 0 || debouncedSearch
              ? "Arama kriterlerinize uygun proje bulunamadı. Filtreleri temizleyerek tekrar deneyebilirsiniz."
              : "İlk projeyi siz paylaşarak toplulukla paylaşın ve geri bildirim toplayın."
          }
          action={
            activeFilterCount > 0 || debouncedSearch
              ? {
                  label: "Filtreleri Temizle",
                  onClick: handleClearFilters
                }
              : {
                  label: "Proje Paylaş",
                  icon: <Plus className="w-4 h-4" />,
                  onClick: () => {
                    if (!isAuthenticated) openModal();
                    else navigate("/settings?tab=projects");
                  }
                }
          }
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {projects.map((project) => (
            <div
              key={project.id}
              onClick={() => navigate(`/projects/${project.id}`)}
              className="m3-card rounded-[24px] hover:border-[var(--md-sys-color-primary)]/50 transition-all flex flex-col group overflow-hidden cursor-pointer"
            >
              {/* Image Header */}
              {project.imageUrl ? (
                <div className="w-full aspect-[16/9] bg-[var(--md-sys-color-surface-container-high)] overflow-hidden relative border-b border-[var(--md-sys-color-outline-variant)]">
                  <img
                    src={project.imageUrl}
                    alt={project.title}
                    loading="lazy"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    referrerPolicy="no-referrer"
                  />
                  <div className="absolute top-3 right-3 px-3 py-1 rounded-full bg-[var(--md-sys-color-surface-container)]/90 backdrop-blur-md text-[11px] font-semibold text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)]">
                    {getStatusText(project.status)}
                  </div>
                </div>
              ) : (
                <div className="w-full h-36 bg-[var(--md-sys-color-primary-container)]/50 flex items-center justify-center border-b border-[var(--md-sys-color-outline-variant)] relative">
                  <Rocket className="w-9 h-9 text-[var(--md-sys-color-on-primary-container)] group-hover:scale-110 transition-transform" />
                  <div className="absolute top-3 right-3 px-3 py-1 rounded-full bg-[var(--md-sys-color-surface-container)]/90 backdrop-blur-md text-[11px] font-semibold text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)]">
                    {getStatusText(project.status)}
                  </div>
                </div>
              )}

              {/* Content */}
              <div className="flex-1 p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-medium mb-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)] font-semibold">
                      {project.category}
                    </span>
                  </div>

                  <h3 className="font-bold text-[var(--md-sys-color-on-surface)] text-base leading-snug group-hover:text-[var(--md-sys-color-primary)] transition-colors line-clamp-2 mb-1.5">
                    {project.title}
                  </h3>

                  <p className="text-xs sm:text-sm text-[var(--md-sys-color-on-surface-variant)] line-clamp-2 leading-relaxed mb-3">
                    {project.description}
                  </p>
                </div>

                <div className="pt-3.5 border-t border-[var(--md-sys-color-outline-variant)] flex items-center justify-between text-xs text-[var(--md-sys-color-on-surface-variant)]">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-2 h-2 rounded-full bg-[var(--md-sys-color-primary)] shrink-0" />
                    <span className="font-semibold truncate text-[var(--md-sys-color-on-surface)]">@{project.username}</span>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    {project.githubUrl && <Github className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] transition-colors" />}
                    {project.projectUrl && <LinkIcon className="w-4 h-4 text-[var(--md-sys-color-primary)] transition-colors" />}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Load More */}
      {!loading && !error && projects.length > 0 && hasMore && (
        <div className="flex justify-center mt-6">
          <Button
            variant="secondary"
            size="md"
            onClick={handleLoadMore}
            isLoading={loadingMore}
            className="rounded-full"
          >
            Daha Fazla Yükle
          </Button>
        </div>
      )}
    </div>
  );
}
