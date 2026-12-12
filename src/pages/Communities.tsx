import { useSEO } from "../hooks/useSEO";
import React, { useEffect, useState, useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { motion, AnimatePresence } from "motion/react";
import {
  Users,
  Plus,
  X,
  ArrowUpRight,
  Search,
  Lock,
  Globe,
  Crown,
  Shield,
  SlidersHorizontal,
  UserPlus,
  Check,
  Clock,
  Image as ImageIcon,
  FileText,
  LayoutGrid,
  List,
  PenSquare,
  Camera,
  Loader2,
  Compass,
  FolderGit2,
  TrendingUp,
} from "lucide-react";
import { fetchApi } from "../lib/api";
import { toast } from "../components/ui/Toast";
import { Button } from "../components/ui/Button";
import { EmptyState } from "../components/ui/EmptyState";
import { SkeletonList } from "../components/ui/Skeleton";
import { useAuthStore } from "../context/useAuth";
import { useAuthModalStore } from "../context/useAuthModal";
import { backdropVariants, modalVariants } from "../lib/motion";
import { cn } from "../lib/utils";

const CATEGORIES = [
  "Tümü",
  "Yazılım",
  "Yapay Zeka",
  "Tasarım",
  "Girişimcilik",
  "Robotik",
  "Oyun",
  "Bilim",
  "Sanat",
  "Kariyer",
  "Genel",
];

const QUICK_RULE_TEMPLATES = [
  "Yapıcı, saygılı ve çözüm odaklı bir iletişim dili kullanın.",
  "Paylaşılan kod, tasarım ve projelerde açık kaynak lisanslarına ve telif haklarına uyun.",
  "Reklam, spam veya konu dışı tanıtım bağlantıları paylaşmayın.",
  "Proje geri bildirimi isterken kullanılan teknoloji yığınını ve amacını belirtin.",
];

type ViewMode = "all" | "joined" | "managed" | "public" | "private";
type SortMode = "popular" | "active" | "newest" | "alphabetical";
type LayoutMode = "grid" | "list";

function getCategoryCoverGradient(category?: string): string {
  switch (category) {
    case "Yazılım":
      return "from-blue-600/25 via-indigo-600/15 to-slate-900/10";
    case "Yapay Zeka":
      return "from-indigo-600/25 via-blue-500/15 to-cyan-500/10";
    case "Tasarım":
      return "from-rose-500/20 via-amber-500/15 to-orange-500/10";
    case "Girişimcilik":
      return "from-emerald-600/25 via-teal-500/15 to-blue-600/10";
    case "Robotik":
      return "from-cyan-600/25 via-blue-600/15 to-slate-800/15";
    case "Oyun":
      return "from-violet-600/25 via-indigo-500/15 to-blue-500/10";
    case "Bilim":
      return "from-teal-600/25 via-emerald-500/15 to-cyan-500/10";
    default:
      return "from-blue-600/20 via-indigo-500/12 to-transparent";
  }
}

export function Communities() {
  useSEO({
    title: "Topluluklar — İlgi Alanına Göre Gruplar | Genç Sosyal",
    description:
      "Yazılım, yapay zekâ, tasarım, robotik, üniversite kulüpleri ve girişimcilik topluluklarına katıl; etkinlikler düzenle ve birlikte üret.",
    canonicalPath: "/communities",
    allowIndexing: true,
  });

  const [communities, setCommunities] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [joiningId, setJoiningId] = useState<number | null>(null);
  const [pendingIds, setPendingIds] = useState<Record<number, boolean>>({});
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  // Create Community Studio State
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newSlug, setNewSlug] = useState("");
  const [newCategory, setNewCategory] = useState("Yazılım");
  const [newIsPrivate, setNewIsPrivate] = useState(false);
  const [newRules, setNewRules] = useState("");
  const [newAvatarUrl, setNewAvatarUrl] = useState("");
  const [newCoverUrl, setNewCoverUrl] = useState("");
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Filter, Sort & Layout State
  const [viewMode, setViewMode] = useState<ViewMode>("all");
  const [sortMode, setSortMode] = useState<SortMode>("popular");
  const [layoutMode, setLayoutMode] = useState<LayoutMode>("grid");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("Tümü");

  const { isAuthenticated, user } = useAuthStore();
  const { openModal } = useAuthModalStore();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  useEffect(() => {
    if (searchParams.get("create") === "1") {
      if (!isAuthenticated) {
        openModal();
      } else {
        setShowCreate(true);
      }
      const next = new URLSearchParams(searchParams);
      next.delete("create");
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, isAuthenticated, openModal, setSearchParams]);

  const loadCommunities = async () => {
    try {
      const res = await fetchApi("/communities?limit=50");
      const json = await res.json();
      if (json.success) setCommunities(json.data || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCommunities();
  }, []);

  const generateSlug = (str: string) => {
    return str
      .toLowerCase()
      .replace(/ğ/g, "g")
      .replace(/ü/g, "u")
      .replace(/ş/g, "s")
      .replace(/ı/g, "i")
      .replace(/ö/g, "o")
      .replace(/ç/g, "c")
      .replace(/[^a-z0-9]/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "");
  };

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setNewName(val);
    if (!newSlug || newSlug === generateSlug(newName)) {
      setNewSlug(generateSlug(val));
    }
  };

  const handleMediaFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    target: "avatar" | "cover"
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const allowed = ["image/jpeg", "image/png", "image/gif", "image/webp"];
    if (!allowed.includes(file.type)) {
      toast.error("Yalnızca JPEG, PNG, GIF veya WEBP görselleri yüklenebilir.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error("Görsel boyutu 10MB'dan küçük olmalıdır.");
      return;
    }

    const formData = new FormData();
    formData.append("file", file);
    if (target === "avatar") setUploadingAvatar(true);
    else setUploadingCover(true);

    try {
      const res = await fetchApi("/media/upload", {
        method: "POST",
        data: formData,
      });
      const json = await res.json();
      if (json.success && json.data?.url) {
        if (target === "avatar") {
          setNewAvatarUrl(json.data.url);
          toast.success("Topluluk simgesi yüklendi.");
        } else {
          setNewCoverUrl(json.data.url);
          toast.success("Topluluk kapak görseli yüklendi.");
        }
      } else {
        toast.error(json.error?.message || "Görsel yüklenemedi.");
      }
    } catch {
      toast.error("Görsel yüklenirken bir hata oluştu.");
    } finally {
      if (target === "avatar") setUploadingAvatar(false);
      else setUploadingCover(false);
      e.target.value = "";
    }
  };

  const handleAddRuleTemplate = (ruleText: string) => {
    setNewRules((prev) => {
      if (prev.includes(ruleText)) return prev;
      const lines = prev
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean);
      const nextNum = lines.length + 1;
      return [...lines, `${nextNum}. ${ruleText}`].join("\n");
    });
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) return openModal();
    if (!newName.trim() || !newSlug.trim()) return;

    setIsSubmitting(true);
    try {
      const res = await fetchApi("/communities", {
        method: "POST",
        data: {
          name: newName.trim(),
          description: newDesc.trim(),
          slug: newSlug.trim(),
          category: newCategory,
          isPrivate: newIsPrivate,
          rules: newRules.trim() || null,
          avatarUrl: newAvatarUrl.trim() || null,
          coverUrl: newCoverUrl.trim() || null,
        },
      });
      const json = await res.json();
      if (json.success) {
        toast.success("Topluluk başarıyla kuruldu!");
        setShowCreate(false);
        setCommunities([json.data, ...communities]);
        navigate(`/communities/${json.data.slug}`);
      } else {
        toast.error(json.error?.message || "Topluluk oluşturulamadı.");
      }
    } catch {
      toast.error("İşlem sırasında bir hata oluştu.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleQuickJoin = async (e: React.MouseEvent, community: any) => {
    e.stopPropagation();
    if (!isAuthenticated) return openModal();
    if (community.isMember || pendingIds[community.id]) {
      navigate(`/communities/${community.slug}`);
      return;
    }

    setJoiningId(community.id);
    try {
      const res = await fetchApi(`/communities/${community.id}/join`, {
        method: "POST",
      });
      const json = await res.json();
      if (json.success) {
        if (json.data?.status === "PENDING") {
          setPendingIds((prev) => ({ ...prev, [community.id]: true }));
          toast.success("Katılım isteğiniz topluluk yöneticilerine iletildi.");
        } else {
          setCommunities((prev) =>
            prev.map((item) =>
              item.id === community.id
                ? {
                    ...item,
                    isMember: true,
                    role: "MEMBER",
                    memberCount: (item.memberCount || 0) + 1,
                  }
                : item
            )
          );
          toast.success(`${community.name} topluluğuna katıldınız!`);
        }
      } else {
        toast.error(json.error?.message || "İşlem gerçekleştirilemedi.");
      }
    } catch {
      toast.error("Bağlantı hatası oluştu.");
    } finally {
      setJoiningId(null);
    }
  };

  // Ecosystem summary metrics
  const ecosystemStats = useMemo(() => {
    const joined = communities.filter((c) => Boolean(c.isMember)).length;
    const managed = communities.filter(
      (c) =>
        Boolean(c.isOwner) ||
        Boolean(c.isModerator) ||
        c.ownerId === user?.id ||
        ["OWNER", "MODERATOR", "admin"].includes(c.role)
    ).length;
    const totalMembers = communities.reduce(
      (acc, c) => acc + (Number(c.memberCount) || 0),
      0
    );
    const totalPosts = communities.reduce(
      (acc, c) => acc + (Number(c.postCount) || 0),
      0
    );
    const publicCount = communities.filter((c) => !c.isPrivate).length;
    const privateCount = communities.filter((c) => Boolean(c.isPrivate)).length;

    const categoryMap: Record<string, number> = { Tümü: communities.length };
    for (const c of communities) {
      const cat = c.category || "Genel";
      categoryMap[cat] = (categoryMap[cat] || 0) + 1;
    }

    return {
      all: communities.length,
      joined,
      managed,
      totalMembers,
      totalPosts,
      publicCount,
      privateCount,
      categoryMap,
    };
  }, [communities, user?.id]);

  // Top 3 Spotlight Communities
  const spotlightCommunities = useMemo(() => {
    if (communities.length < 3) return [];
    return [...communities]
      .sort(
        (a, b) =>
          (b.memberCount || 0) * 2 +
          (b.postCount || 0) -
          ((a.memberCount || 0) * 2 + (a.postCount || 0))
      )
      .slice(0, 3);
  }, [communities]);

  const filteredCommunities = useMemo(() => {
    const list = communities.filter((c) => {
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        c.name?.toLowerCase().includes(q) ||
        c.description?.toLowerCase().includes(q) ||
        c.slug?.toLowerCase().includes(q) ||
        c.category?.toLowerCase().includes(q);

      const matchesCategory =
        selectedCategory === "Tümü" ||
        (c.category || "Genel") === selectedCategory;

      const isManaged =
        Boolean(c.isOwner) ||
        Boolean(c.isModerator) ||
        c.ownerId === user?.id ||
        ["OWNER", "MODERATOR", "admin"].includes(c.role);

      const matchesView =
        viewMode === "all" ||
        (viewMode === "joined" && Boolean(c.isMember)) ||
        (viewMode === "managed" && isManaged) ||
        (viewMode === "public" && !c.isPrivate) ||
        (viewMode === "private" && Boolean(c.isPrivate));

      return matchesSearch && matchesCategory && matchesView;
    });

    return [...list].sort((a, b) => {
      if (sortMode === "popular") {
        return (b.memberCount || 0) - (a.memberCount || 0);
      }
      if (sortMode === "active") {
        return (b.postCount || 0) - (a.postCount || 0);
      }
      if (sortMode === "alphabetical") {
        return (a.name || "").localeCompare(b.name || "", "tr");
      }
      const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return dateB - dateA;
    });
  }, [
    communities,
    searchQuery,
    selectedCategory,
    viewMode,
    sortMode,
    user?.id,
  ]);

  return (
    <div className="flex flex-col w-full max-w-6xl mx-auto min-h-screen pb-28">
      {/* =================================================================
          1. STICKY TOP HEADER BAR
         ================================================================= */}
      <header className="sticky top-0 md:top-[64px] z-20 bg-[var(--md-sys-color-surface)]/92 backdrop-blur-xl border-b border-[var(--lg-border)] px-4 sm:px-6 py-4 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="text-lg sm:text-xl font-extrabold text-[var(--md-sys-color-on-surface)] tracking-tight truncate">
              Topluluklar ve Üretim Kulüpleri
            </h1>
            <span className="text-xs font-medium text-[var(--md-sys-color-on-surface-variant)] tabular-nums shrink-0">
              · {ecosystemStats.all} kulüp
            </span>
          </div>
          <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5 hidden sm:block">
            Teknoloji, yazılım, yapay zeka ve tasarım topluluklarına katılın,
            ortak projeler üretin.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              if (!isAuthenticated) openModal();
              else navigate("/create");
            }}
            className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--lg-border)] text-xs font-semibold text-[var(--md-sys-color-on-surface)] transition-colors cursor-pointer"
          >
            <PenSquare className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
            <span>Gönderi Paylaş</span>
          </button>

          <Button
            variant="primary"
            size="sm"
            leftIcon={<Plus className="w-4 h-4" />}
            onClick={() => {
              if (!isAuthenticated) openModal();
              else setShowCreate(true);
            }}
            className="rounded-xl font-bold shrink-0"
          >
            Yeni Topluluk Kur
          </Button>
        </div>
      </header>

      <div className="px-4 sm:px-6 pt-5 space-y-6">
        {/* =================================================================
            2. ECOSYSTEM METRICS STRIP (4-COLUMN KPI SUMMARY)
           ================================================================= */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="m3-card rounded-2xl p-4 flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-[var(--md-sys-color-on-surface-variant)]">
                Aktif Topluluklar
              </div>
              <div className="text-xl sm:text-2xl font-extrabold text-[var(--md-sys-color-on-surface)] tabular-nums mt-0.5">
                {ecosystemStats.all}
              </div>
              <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5 tabular-nums">
                {ecosystemStats.publicCount} açık · {ecosystemStats.privateCount}{" "}
                özel
              </div>
            </div>
            <div className="w-10 h-10 rounded-xl bg-[var(--md-sys-color-primary-container)] border border-[var(--md-sys-color-primary)]/25 flex items-center justify-center text-[var(--md-sys-color-primary)]">
              <Compass className="w-5 h-5" />
            </div>
          </div>

          <div className="m3-card rounded-2xl p-4 flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-[var(--md-sys-color-on-surface-variant)]">
                Topluluk Üye Ağı
              </div>
              <div className="text-xl sm:text-2xl font-extrabold text-[var(--md-sys-color-on-surface)] tabular-nums mt-0.5">
                {ecosystemStats.totalMembers}
              </div>
              <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                Toplam katılımcı
              </div>
            </div>
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
              <Users className="w-5 h-5" />
            </div>
          </div>

          <div className="m3-card rounded-2xl p-4 flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-[var(--md-sys-color-on-surface-variant)]">
                Topluluk Gönderileri
              </div>
              <div className="text-xl sm:text-2xl font-extrabold text-[var(--md-sys-color-on-surface)] tabular-nums mt-0.5">
                {ecosystemStats.totalPosts}
              </div>
              <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                Tartışma ve proje
              </div>
            </div>
            <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
              <FileText className="w-5 h-5" />
            </div>
          </div>

          <div className="m3-card rounded-2xl p-4 flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-[var(--md-sys-color-on-surface-variant)]">
                Üyelik &amp; Yönetim
              </div>
              <div className="text-xl sm:text-2xl font-extrabold text-[var(--md-sys-color-on-surface)] tabular-nums mt-0.5">
                {ecosystemStats.joined}
              </div>
              <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5 tabular-nums">
                {ecosystemStats.managed} yönettiğin kulüp
              </div>
            </div>
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-600 dark:text-amber-400">
              <Crown className="w-5 h-5" />
            </div>
          </div>
        </section>

        {/* =================================================================
            3. SPOTLIGHT COMMUNITIES SHOWCASE (ÖNE ÇIKAN TOPLULUKLAR)
           ================================================================= */}
        {!loading &&
          viewMode === "all" &&
          selectedCategory === "Tümü" &&
          !searchQuery.trim() &&
          spotlightCommunities.length === 3 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between px-1">
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
                  <h2 className="text-sm font-extrabold text-[var(--md-sys-color-on-surface)]">
                    Öne Çıkan Aktif Topluluklar
                  </h2>
                </div>
                <span className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                  Üye ve paylaşım yoğunluğuna göre ilk 3 kulüp
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {spotlightCommunities.map((c, idx) => {
                  const hasValidCover =
                    c.coverUrl && !failedImages[`cover_${c.id}`];
                  const hasValidAvatar =
                    c.avatarUrl && !failedImages[`avatar_${c.id}`];

                  return (
                    <div
                      key={`spot_${c.id}`}
                      onClick={() => navigate(`/communities/${c.slug}`)}
                      className="m3-card rounded-[24px] overflow-hidden hover:border-[var(--md-sys-color-primary)]/50 transition-all cursor-pointer group flex flex-col justify-between"
                    >
                      <div>
                        <div
                          className={cn(
                            "relative h-24 w-full bg-gradient-to-r border-b border-[var(--lg-border)] overflow-hidden",
                            getCategoryCoverGradient(c.category)
                          )}
                        >
                          {hasValidCover && (
                            <img
                              src={c.coverUrl}
                              alt={c.name}
                              referrerPolicy="no-referrer"
                              onError={() =>
                                setFailedImages((p) => ({
                                  ...p,
                                  [`cover_${c.id}`]: true,
                                }))
                              }
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            />
                          )}
                          <div className="absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-lg bg-black/65 text-white text-[10.5px] font-bold backdrop-blur-md tabular-nums">
                            0{idx + 1}. Öne Çıkan
                          </div>
                        </div>

                        <div className="p-4 pt-0">
                          <div className="flex items-end justify-between gap-2 -mt-6 mb-2.5">
                            <div className="w-12 h-12 rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] ring-4 ring-[var(--md-sys-color-surface-container-low)] flex items-center justify-center font-extrabold text-base overflow-hidden shrink-0">
                              {hasValidAvatar ? (
                                <img
                                  src={c.avatarUrl}
                                  alt={c.name}
                                  referrerPolicy="no-referrer"
                                  onError={() =>
                                    setFailedImages((p) => ({
                                      ...p,
                                      [`avatar_${c.id}`]: true,
                                    }))
                                  }
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <span>
                                  {(c.name || "T").trim().charAt(0).toUpperCase()}
                                </span>
                              )}
                            </div>

                            <span className="text-xs text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                              {c.memberCount || 0} üye · {c.postCount || 0} gönderi
                            </span>
                          </div>

                          <h3 className="text-sm sm:text-base font-bold text-[var(--md-sys-color-on-surface)] group-hover:text-[var(--md-sys-color-primary)] transition-colors truncate">
                            {c.name}
                          </h3>
                          <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                            c/{c.slug} · {c.category || "Genel"} ·{" "}
                            {c.isPrivate ? "Özel Kulüp" : "Herkese Açık"}
                          </p>
                          <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] line-clamp-2 mt-2 leading-relaxed">
                            {c.description ||
                              "Ortak ilgi alanları ve proje üretimi için oluşturulan Genç Sosyal topluluğu."}
                          </p>
                        </div>
                      </div>

                      <div className="px-4 py-3 border-t border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container)] flex items-center justify-between">
                        <span className="text-xs font-semibold text-[var(--md-sys-color-primary)] flex items-center gap-1">
                          <span>
                            {c.isMember ? "Topluluğa Git" : "İncele ve Katıl"}
                          </span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

        {/* =================================================================
            4. DISCOVERY COMMAND BAR (TABS, SEARCH, SORT, CATEGORIES)
           ================================================================= */}
        <section className="m3-card rounded-[24px] p-4 sm:p-5 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            {/* Segmented Filter Views */}
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] overflow-x-auto no-scrollbar">
              {(
                [
                  {
                    id: "all",
                    label: "Tüm Topluluklar",
                    count: ecosystemStats.all,
                    auth: false,
                  },
                  {
                    id: "joined",
                    label: "Katıldıklarım",
                    count: ecosystemStats.joined,
                    auth: true,
                  },
                  {
                    id: "managed",
                    label: "Yönettiklerim",
                    count: ecosystemStats.managed,
                    auth: true,
                  },
                  {
                    id: "public",
                    label: "Herkese Açık",
                    count: ecosystemStats.publicCount,
                    auth: false,
                  },
                  {
                    id: "private",
                    label: "Özel Kulüpler",
                    count: ecosystemStats.privateCount,
                    auth: false,
                  },
                ] as {
                  id: ViewMode;
                  label: string;
                  count: number;
                  auth: boolean;
                }[]
              ).map((tab) => {
                const active = viewMode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      if (tab.auth && !isAuthenticated) {
                        openModal();
                        return;
                      }
                      setViewMode(tab.id);
                    }}
                    className={cn(
                      "px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0",
                      active
                        ? "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] shadow-xs"
                        : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
                    )}
                  >
                    {tab.label}{" "}
                    <span className="opacity-80 tabular-nums">
                      ({tab.count})
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Search, Sort & Layout Switcher */}
            <div className="flex items-center gap-2 flex-1 lg:max-w-md">
              <div className="relative flex-1 flex items-center">
                <Search className="w-4 h-4 absolute left-3.5 text-[var(--md-sys-color-on-surface-variant)] pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Topluluk adı, konu veya c/adres ara..."
                  className="liquid-glass-input w-full pl-9 pr-8 py-2 rounded-xl text-xs sm:text-sm text-[var(--md-sys-color-on-surface)]"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    aria-label="Aramayı Temizle"
                    className="absolute right-2.5 text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="relative shrink-0 flex items-center">
                <SlidersHorizontal className="w-3.5 h-3.5 absolute left-3 text-[var(--md-sys-color-on-surface-variant)] pointer-events-none" />
                <select
                  value={sortMode}
                  onChange={(e) => setSortMode(e.target.value as SortMode)}
                  aria-label="Sıralama ölçütü"
                  className="liquid-glass-input pl-8 pr-3 py-2 rounded-xl text-xs font-semibold text-[var(--md-sys-color-on-surface)] cursor-pointer"
                >
                  <option value="popular">En Çok Üye</option>
                  <option value="active">En Aktif</option>
                  <option value="newest">En Yeni</option>
                  <option value="alphabetical">A - Z Sırala</option>
                </select>
              </div>

              {/* Grid / List View Switcher */}
              <div className="hidden sm:flex items-center p-1 rounded-xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] shrink-0">
                <button
                  type="button"
                  onClick={() => setLayoutMode("grid")}
                  aria-label="Kart görünümü"
                  className={cn(
                    "p-1.5 rounded-lg transition-colors cursor-pointer",
                    layoutMode === "grid"
                      ? "bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-primary)] shadow-2xs"
                      : "text-[var(--md-sys-color-on-surface-variant)]"
                  )}
                >
                  <LayoutGrid className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setLayoutMode("list")}
                  aria-label="Liste görünümü"
                  className={cn(
                    "p-1.5 rounded-lg transition-colors cursor-pointer",
                    layoutMode === "list"
                      ? "bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-primary)] shadow-2xs"
                      : "text-[var(--md-sys-color-on-surface-variant)]"
                  )}
                >
                  <List className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Category Filter Buttons with Live Counts */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar pt-2 border-t border-[var(--lg-border)]">
            {CATEGORIES.map((cat) => {
              const active = selectedCategory === cat;
              const count = ecosystemStats.categoryMap[cat] || 0;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={cn(
                    "px-3 py-1.5 rounded-xl text-xs font-semibold transition-all shrink-0 cursor-pointer border whitespace-nowrap",
                    active
                      ? "bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)] border-transparent"
                      : "bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface-variant)] border-[var(--lg-border)] hover:text-[var(--md-sys-color-on-surface)]"
                  )}
                >
                  <span>{cat}</span>
                  {count > 0 && (
                    <span className="ml-1.5 text-[11px] opacity-75 tabular-nums">
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {/* =================================================================
            5. DIRECTORY LISTING (GRID OR COMPACT LIST)
           ================================================================= */}
        <div>
          {loading ? (
            <SkeletonList count={4} />
          ) : filteredCommunities.length > 0 ? (
            <div
              className={cn(
                layoutMode === "grid"
                  ? "grid grid-cols-1 md:grid-cols-2 gap-4"
                  : "space-y-3"
              )}
            >
              {filteredCommunities.map((c) => {
                const isOwner =
                  c.ownerId === user?.id ||
                  c.role === "OWNER" ||
                  Boolean(c.isOwner);
                const isMod =
                  isOwner ||
                  Boolean(c.isModerator) ||
                  ["OWNER", "MODERATOR", "admin"].includes(c.role);
                const isMember = Boolean(c.isMember);
                const isPending = Boolean(pendingIds[c.id]);
                const hasValidCover =
                  c.coverUrl && !failedImages[`cover_${c.id}`];
                const hasValidAvatar =
                  c.avatarUrl && !failedImages[`avatar_${c.id}`];

                if (layoutMode === "list") {
                  return (
                    <article
                      key={c.id}
                      onClick={() => navigate(`/communities/${c.slug}`)}
                      className="m3-card rounded-2xl p-4 hover:border-[var(--md-sys-color-primary)]/50 transition-all cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-4 group"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="w-12 h-12 rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center shrink-0 overflow-hidden font-extrabold text-base">
                          {hasValidAvatar ? (
                            <img
                              src={c.avatarUrl}
                              alt={c.name}
                              referrerPolicy="no-referrer"
                              onError={() =>
                                setFailedImages((p) => ({
                                  ...p,
                                  [`avatar_${c.id}`]: true,
                                }))
                              }
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span>
                              {(c.name || "T").trim().charAt(0).toUpperCase()}
                            </span>
                          )}
                        </div>

                        <div className="min-w-0">
                          <h2 className="font-bold text-[var(--md-sys-color-on-surface)] text-sm sm:text-base group-hover:text-[var(--md-sys-color-primary)] transition-colors truncate">
                            {c.name}
                          </h2>
                          <div className="flex items-center gap-1.5 flex-wrap text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5 tabular-nums">
                            <span className="font-semibold text-[var(--md-sys-color-on-surface)]">
                              c/{c.slug}
                            </span>
                            <span>·</span>
                            <span>{c.category || "Genel"}</span>
                            <span>·</span>
                            <span>{c.isPrivate ? "Özel" : "Açık"}</span>
                            <span>·</span>
                            <span>{c.memberCount || 0} üye</span>
                            <span>·</span>
                            <span>{c.postCount || 0} gönderi</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {isMember && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate(`/create?communityId=${c.id}`);
                            }}
                            className="px-3 py-1.5 rounded-xl bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--lg-border)] text-xs font-semibold text-[var(--md-sys-color-on-surface)] cursor-pointer"
                          >
                            Gönderi Yaz
                          </button>
                        )}

                        {isMember ? (
                          <span className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-[var(--md-sys-color-primary)]">
                            <span>Görüntüle</span>
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </span>
                        ) : isPending ? (
                          <span className="text-xs font-semibold text-amber-600 dark:text-amber-400">
                            Onay Bekliyor
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={joiningId === c.id}
                            onClick={(e) => handleQuickJoin(e, c)}
                            className="px-4 py-1.5 rounded-xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-xs font-bold cursor-pointer"
                          >
                            {c.isPrivate ? "İstek Gönder" : "Katıl"}
                          </button>
                        )}
                      </div>
                    </article>
                  );
                }

                return (
                  <article
                    key={c.id}
                    onClick={() => navigate(`/communities/${c.slug}`)}
                    className="m3-card rounded-[24px] hover:border-[var(--md-sys-color-primary)]/50 transition-all cursor-pointer flex flex-col justify-between overflow-hidden group"
                  >
                    <div>
                      {/* Cover Strip with Resilient Category Gradient Fallback */}
                      <div
                        className={cn(
                          "h-24 w-full bg-gradient-to-r overflow-hidden border-b border-[var(--lg-border)] relative",
                          getCategoryCoverGradient(c.category)
                        )}
                      >
                        {hasValidCover && (
                          <img
                            src={c.coverUrl}
                            alt={c.name}
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setFailedImages((p) => ({
                                ...p,
                                [`cover_${c.id}`]: true,
                              }))
                            }
                            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                          />
                        )}
                      </div>

                      <div className="p-5 pt-0">
                        <div className="flex items-end justify-between gap-3 -mt-6 mb-3">
                          <div className="w-13 h-13 rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] ring-4 ring-[var(--md-sys-color-surface-container-low)] flex items-center justify-center shrink-0 overflow-hidden font-extrabold text-base">
                            {hasValidAvatar ? (
                              <img
                                src={c.avatarUrl}
                                alt={c.name}
                                referrerPolicy="no-referrer"
                                onError={() =>
                                  setFailedImages((p) => ({
                                    ...p,
                                    [`avatar_${c.id}`]: true,
                                  }))
                                }
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <span>
                                {(c.name || "T").trim().charAt(0).toUpperCase()}
                              </span>
                            )}
                          </div>

                          {/* Clean Unboxed Status Line */}
                          <div className="text-xs text-[var(--md-sys-color-on-surface-variant)] flex items-center gap-1.5">
                            {c.isPrivate ? (
                              <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-medium">
                                <Lock className="w-3 h-3" />
                                Özel Kulüp
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                                <Globe className="w-3 h-3" />
                                Herkese Açık
                              </span>
                            )}
                            {isMember && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-bold text-[var(--md-sys-color-primary)]">
                                  {isOwner
                                    ? "Kurucu"
                                    : isMod
                                    ? "Yönetici"
                                    : "Üye"}
                                </span>
                              </>
                            )}
                          </div>
                        </div>

                        <h2 className="font-bold text-[var(--md-sys-color-on-surface)] text-base group-hover:text-[var(--md-sys-color-primary)] transition-colors truncate">
                          {c.name}
                        </h2>

                        <div className="flex items-center gap-1.5 text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                          <span className="font-semibold text-[var(--md-sys-color-on-surface)]">
                            c/{c.slug}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{c.category || "Genel"}</span>
                        </div>

                        <p className="text-xs sm:text-sm text-[var(--md-sys-color-on-surface-variant)] line-clamp-2 leading-relaxed mt-2.5">
                          {c.description ||
                            "Bu topluluk için henüz bir açıklama girilmemiş."}
                        </p>
                      </div>
                    </div>

                    {/* Card Footer */}
                    <div className="px-5 py-3.5 border-t border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container)] flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 text-xs text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                        <span className="inline-flex items-center gap-1 font-semibold text-[var(--md-sys-color-on-surface)]">
                          <Users className="w-3.5 h-3.5 text-[var(--md-sys-color-on-surface-variant)]" />
                          {c.memberCount || 0} üye
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1">
                          <FileText className="w-3.5 h-3.5 text-[var(--md-sys-color-on-surface-variant)]" />
                          {c.postCount || 0} gönderi
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        {isMember && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate(`/create?communityId=${c.id}`);
                            }}
                            title="Bu toplulukta gönderi paylaş"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--lg-border)] text-xs font-semibold text-[var(--md-sys-color-on-surface)] transition-colors cursor-pointer"
                          >
                            <PenSquare className="w-3 h-3 text-[var(--md-sys-color-primary)]" />
                            <span>Paylaş</span>
                          </button>
                        )}

                        {isMember ? (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-[var(--md-sys-color-primary)] group-hover:translate-x-0.5 transition-transform">
                            <span>Görüntüle</span>
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </span>
                        ) : isPending ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600 dark:text-amber-400">
                            <Clock className="w-3.5 h-3.5" />
                            <span>Onay Bekliyor</span>
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={joiningId === c.id}
                            onClick={(e) => handleQuickJoin(e, c)}
                            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-[var(--md-sys-color-primary)] hover:opacity-95 text-[var(--md-sys-color-on-primary)] text-xs font-bold transition-all cursor-pointer disabled:opacity-60"
                          >
                            <UserPlus className="w-3.5 h-3.5" />
                            <span>{c.isPrivate ? "İstek Gönder" : "Katıl"}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="py-12">
              <EmptyState
                icon={<Users className="w-8 h-8" />}
                title={
                  viewMode === "joined"
                    ? "Henüz Bir Topluluğa Katılmadınız"
                    : viewMode === "managed"
                    ? "Yönettiğiniz Bir Topluluk Yok"
                    : "Topluluk Bulunamadı"
                }
                description={
                  viewMode === "joined"
                    ? "İlgi alanınıza uygun çalışma gruplarına katılarak tartışmalara dahil olabilirsiniz."
                    : viewMode === "managed"
                    ? "Kendi topluluğunuzu kurarak genç üreticileri bir araya getirebilirsiniz."
                    : "Arama veya kategori filtrelerinize uygun topluluk bulunamadı."
                }
                action={{
                  label:
                    viewMode === "joined"
                      ? "Tüm Toplulukları Gör"
                      : "Yeni Topluluk Kur",
                  onClick: () => {
                    if (viewMode === "joined") {
                      setViewMode("all");
                    } else if (!isAuthenticated) {
                      openModal();
                    } else {
                      setShowCreate(true);
                    }
                  },
                }}
              />
            </div>
          )}
        </div>
      </div>

      {/* =================================================================
          6. STUDIO COMMUNITY CREATION MODAL (WITH REAL UPLOAD & LIVE PREVIEW)
         ================================================================= */}
      <AnimatePresence>
        {showCreate && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              variants={backdropVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              onClick={() => setShowCreate(false)}
              className="fixed inset-0 bg-slate-950/65 backdrop-blur-xs"
            />
            <motion.div
              variants={modalVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              className="relative w-full max-w-3xl bg-[var(--md-sys-color-surface-container-high)] border border-[var(--lg-border)] rounded-[28px] p-5 sm:p-7 shadow-2xl z-10 max-h-[92vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between pb-4 border-b border-[var(--lg-border)] mb-5">
                <div>
                  <h2 className="text-lg sm:text-xl font-extrabold text-[var(--md-sys-color-on-surface)] tracking-tight">
                    Yeni Topluluk ve Üretim Kulübü Kur
                  </h2>
                  <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                    Görsel kimliğini yükleyin, erişim yapısını seçin ve kuralları
                    belirleyin.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  aria-label="Kapat"
                  className="w-9 h-9 rounded-xl flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleCreate} className="space-y-5">
                {/* Live Interactive Cover & Avatar Upload Header */}
                <div className="rounded-2xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container)] overflow-hidden">
                  <div
                    className={cn(
                      "relative h-28 sm:h-32 w-full bg-gradient-to-r border-b border-[var(--lg-border)]",
                      getCategoryCoverGradient(newCategory)
                    )}
                  >
                    {newCoverUrl && (
                      <img
                        src={newCoverUrl}
                        alt="Kapak Önizleme"
                        className="w-full h-full object-cover"
                      />
                    )}
                    <label className="absolute top-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-black/65 hover:bg-black/80 text-white text-xs font-semibold backdrop-blur-md cursor-pointer">
                      {uploadingCover ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Camera className="w-3.5 h-3.5" />
                      )}
                      <span>Kapak Görseli Yükle</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/gif,image/webp"
                        className="hidden"
                        disabled={uploadingCover}
                        onChange={(e) => handleMediaFileUpload(e, "cover")}
                      />
                    </label>
                  </div>

                  <div className="p-4 pt-0 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                    <div className="flex items-end gap-3.5 -mt-8">
                      <div className="relative w-16 h-16 rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] ring-4 ring-[var(--md-sys-color-surface-container)] flex items-center justify-center font-extrabold text-xl overflow-hidden group shrink-0">
                        {newAvatarUrl ? (
                          <img
                            src={newAvatarUrl}
                            alt="Simge"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span>
                            {(newName || "T").trim().charAt(0).toUpperCase()}
                          </span>
                        )}
                        <label className="absolute inset-0 bg-black/55 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center cursor-pointer">
                          {uploadingAvatar ? (
                            <Loader2 className="w-4 h-4 text-white animate-spin" />
                          ) : (
                            <Camera className="w-4 h-4 text-white" />
                          )}
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/gif,image/webp"
                            className="hidden"
                            disabled={uploadingAvatar}
                            onChange={(e) => handleMediaFileUpload(e, "avatar")}
                          />
                        </label>
                      </div>

                      <div className="pb-0.5 min-w-0">
                        <div className="text-sm sm:text-base font-bold text-[var(--md-sys-color-on-surface)] truncate">
                          {newName.trim() || "Yeni Topluluk Adı"}
                        </div>
                        <div className="text-xs text-[var(--md-sys-color-on-surface-variant)] truncate">
                          c/{newSlug || "topluluk-adresi"} · {newCategory} ·{" "}
                          {newIsPrivate ? "Özel Kulüp" : "Herkese Açık"}
                        </div>
                      </div>
                    </div>

                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container-highest)] border border-[var(--lg-border)] text-xs font-semibold text-[var(--md-sys-color-on-surface)] cursor-pointer self-start sm:self-auto">
                      {uploadingAvatar ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <ImageIcon className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
                      )}
                      <span>Simge Seç</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/gif,image/webp"
                        className="hidden"
                        disabled={uploadingAvatar}
                        onChange={(e) => handleMediaFileUpload(e, "avatar")}
                      />
                    </label>
                  </div>
                </div>

                {/* Name, Slug & Category */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div>
                    <label className="block text-xs font-bold text-[var(--md-sys-color-on-surface)] mb-1.5">
                      Topluluk Adı *
                    </label>
                    <input
                      type="text"
                      required
                      value={newName}
                      onChange={handleNameChange}
                      placeholder="Örn: Açık Kaynak Türkiye"
                      className="liquid-glass-input w-full px-3.5 py-2.5 rounded-xl text-sm font-medium text-[var(--md-sys-color-on-surface)]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[var(--md-sys-color-on-surface)] mb-1.5">
                      Topluluk Adresi (Slug) *
                    </label>
                    <div className="flex items-center">
                      <span className="px-3 py-2.5 bg-[var(--md-sys-color-surface-container-highest)] border border-r-0 border-[var(--lg-border)] rounded-l-xl text-xs font-bold text-[var(--md-sys-color-on-surface-variant)]">
                        c/
                      </span>
                      <input
                        type="text"
                        required
                        value={newSlug}
                        onChange={(e) =>
                          setNewSlug(generateSlug(e.target.value))
                        }
                        placeholder="acik-kaynak-turkiye"
                        className="liquid-glass-input w-full px-3 py-2.5 rounded-r-xl text-sm font-medium text-[var(--md-sys-color-on-surface)]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[var(--md-sys-color-on-surface)] mb-1.5">
                      Kategori
                    </label>
                    <select
                      value={newCategory}
                      onChange={(e) => setNewCategory(e.target.value)}
                      className="liquid-glass-input w-full px-3.5 py-2.5 rounded-xl text-sm font-medium text-[var(--md-sys-color-on-surface)] cursor-pointer"
                    >
                      {CATEGORIES.filter((c) => c !== "Tümü").map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Privacy Mode Selector */}
                <div>
                  <label className="block text-xs font-bold text-[var(--md-sys-color-on-surface)] mb-1.5">
                    Erişim ve Üyelik Yapısı
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setNewIsPrivate(false)}
                      className={cn(
                        "p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex items-start gap-3",
                        !newIsPrivate
                          ? "border-[var(--md-sys-color-primary)] bg-[var(--md-sys-color-primary-container)]"
                          : "border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container)]"
                      )}
                    >
                      <Globe className="w-4 h-4 mt-0.5 shrink-0 text-[var(--md-sys-color-primary)]" />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-[var(--md-sys-color-on-surface)] flex items-center justify-between">
                          <span>Herkese Açık Topluluk</span>
                          {!newIsPrivate && (
                            <Check className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
                          )}
                        </div>
                        <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5 leading-snug">
                          Herkes gönderileri okuyabilir ve tek tıkla doğrudan
                          üye olabilir.
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setNewIsPrivate(true)}
                      className={cn(
                        "p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex items-start gap-3",
                        newIsPrivate
                          ? "border-[var(--md-sys-color-primary)] bg-[var(--md-sys-color-primary-container)]"
                          : "border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container)]"
                      )}
                    >
                      <Lock className="w-4 h-4 mt-0.5 shrink-0 text-amber-500" />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-[var(--md-sys-color-on-surface)] flex items-center justify-between">
                          <span>Özel Üretim Kulübü</span>
                          {newIsPrivate && (
                            <Check className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
                          )}
                        </div>
                        <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5 leading-snug">
                          Katılım yönetici onayına tabidir, paylaşımlar yalnızca
                          üyelere açıktır.
                        </p>
                      </div>
                    </button>
                  </div>
                </div>

                {/* Description */}
                <div>
                  <label className="block text-xs font-bold text-[var(--md-sys-color-on-surface)] mb-1.5">
                    Topluluk Vizyonu ve Açıklaması
                  </label>
                  <textarea
                    rows={3}
                    value={newDesc}
                    onChange={(e) => setNewDesc(e.target.value)}
                    placeholder="Topluluğun amacını, odaklandığı teknolojileri ve üretilecek projeleri anlatın..."
                    className="liquid-glass-input w-full px-3.5 py-2.5 rounded-2xl text-sm text-[var(--md-sys-color-on-surface)] resize-none"
                  />
                </div>

                {/* Interactive Rules Builder */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                      Topluluk Kuralları ve İlkeleri
                    </label>
                    <span className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                      Hızlı şablon eklemek için tıklayın
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_RULE_TEMPLATES.map((tpl, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => handleAddRuleTemplate(tpl)}
                        className="px-2.5 py-1 rounded-lg bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-highest)] border border-[var(--lg-border)] text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] cursor-pointer"
                      >
                        + Kural Şablonu {i + 1}
                      </button>
                    ))}
                  </div>

                  <textarea
                    rows={3}
                    value={newRules}
                    onChange={(e) => setNewRules(e.target.value)}
                    placeholder="1. Yapıcı ve saygılı iletişim kurun..."
                    className="liquid-glass-input w-full px-3.5 py-2.5 rounded-2xl text-xs sm:text-sm text-[var(--md-sys-color-on-surface)] resize-none"
                  />
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[var(--lg-border)]">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowCreate(false)}
                    className="rounded-xl"
                  >
                    Vazgeç
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    isLoading={isSubmitting}
                    disabled={
                      !newName.trim() ||
                      !newSlug.trim() ||
                      uploadingAvatar ||
                      uploadingCover
                    }
                    className="rounded-xl font-bold px-5"
                  >
                    Topluluğu Kur ve Başlat
                  </Button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
