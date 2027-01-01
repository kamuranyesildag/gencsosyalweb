import React, {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useNavigate, useSearchParams } from "react-router";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import {
  Users,
  Plus,
  X,
  Search,
  Lock,
  Globe,
  Check,
  Clock,
  Image as ImageIcon,
  Camera,
  Loader2,
  AlertCircle,
  RefreshCw,
  ArrowUpDown,
  ChevronRight,
} from "lucide-react";
import { useSEO } from "../hooks/useSEO";
import { fetchApi } from "../lib/api";
import { toast } from "../components/ui/Toast";
import { Button } from "../components/ui/Button";
import { confirmDialog } from "../components/ui/ConfirmDialog";
import { useAuthStore } from "../context/useAuth";
import { useAuthModalStore } from "../context/useAuthModal";
import { backdropVariants, modalVariants } from "../lib/motion";
import { triggerHaptic } from "../utils/haptics";
import { cn } from "../lib/utils";

const CREATE_CATEGORIES = [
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

interface CommunityItem {
  id: number;
  name: string;
  slug: string;
  description?: string | null;
  avatarUrl?: string | null;
  coverUrl?: string | null;
  category?: string | null;
  isPrivate?: boolean;
  ownerId?: number;
  createdAt?: string;
  memberCount?: number;
  postCount?: number;
  isMember?: boolean;
  role?: string | null;
  isOwner?: boolean;
  isModerator?: boolean;
}

type PrimaryTab = "discover" | "joined";
type SortMode = "popular" | "active" | "newest" | "alphabetical";

function normalizeTr(value: string): string {
  return value.toLocaleLowerCase("tr-TR").trim();
}

function formatCompactCount(count: number): string {
  const n = Number(count || 0);
  if (!Number.isFinite(n) || n <= 0) return "0";
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, "")}B`;
  return n.toLocaleString("tr-TR");
}

function generateSlug(str: string): string {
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
}

function CommunityCardsSkeleton() {
  return (
    <div
      className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-3.5"
      aria-busy="true"
      aria-label="Topluluklar yükleniyor"
    >
      {[1, 2, 3, 4, 5, 6].map((i) => (
        <div
          key={i}
          className="rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] p-4 flex flex-col gap-3"
        >
          <div className="flex items-start gap-3">
            <div className="w-12 h-12 rounded-2xl gs-skeleton shrink-0" />
            <div className="flex-1 min-w-0 space-y-2 pt-0.5">
              <div className="h-4 w-2/3 rounded-md gs-skeleton" />
              <div className="h-3 w-1/2 rounded-md gs-skeleton" />
            </div>
            <div className="h-9 w-20 rounded-full gs-skeleton shrink-0" />
          </div>
          <div className="space-y-1.5">
            <div className="h-3 w-full rounded-md gs-skeleton" />
            <div className="h-3 w-4/5 rounded-md gs-skeleton" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function Communities() {
  useSEO({
    title: "Topluluklar — İlgi Alanına Göre Gruplar | Genç Sosyal",
    description:
      "İlgi alanlarını keşfet, topluluklara katıl ve birlikte üret.",
    canonicalPath: "/communities",
    allowIndexing: true,
  });

  const { isAuthenticated, user } = useAuthStore();
  const { openModal } = useAuthModalStore();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const prefersReducedMotion = useReducedMotion();

  const [communities, setCommunities] = useState<CommunityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Membership mutation guards (prevent duplicate concurrent requests per community)
  const [busyCommunityId, setBusyCommunityId] = useState<number | null>(null);
  const [pendingIds, setPendingIds] = useState<Record<number, boolean>>({});
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  // Navigation / Discovery Filters
  const [activeTab, setActiveTab] = useState<PrimaryTab>("discover");
  const [searchQuery, setSearchQuery] = useState("");
  const deferredSearch = useDeferredValue(searchQuery);
  const [selectedCategory, setSelectedCategory] = useState("Tümü");
  const [sortMode, setSortMode] = useState<SortMode>("popular");

  // Create Community Modal State
  const [showCreate, setShowCreate] = useState(false);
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

  useEffect(() => {
    if (!showCreate) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowCreate(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showCreate]);

  const loadCommunities = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await fetchApi("/communities?limit=50");
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        throw new Error(
          json?.error?.message || "Topluluklar yüklenirken bir sorun oluştu."
        );
      }
      setCommunities(Array.isArray(json.data) ? json.data : []);
    } catch (err: any) {
      setLoadError(
        err?.message || "Sunucuya bağlanılamadı. İnternet bağlantını kontrol et."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCommunities();
  }, [loadCommunities, user?.id]);

  // Real categories present in loaded communities (never render dead 0-count chips)
  const availableCategories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of communities) {
      const cat = (c.category || "Genel").trim();
      counts.set(cat, (counts.get(cat) || 0) + 1);
    }
    const sortedCats = Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "tr"))
      .map(([name, count]) => ({ name, count }));

    return [{ name: "Tümü", count: communities.length }, ...sortedCats];
  }, [communities]);

  const joinedCount = useMemo(
    () => communities.filter((c) => Boolean(c.isMember)).length,
    [communities]
  );

  // Ensure selectedCategory stays valid if list reloads
  useEffect(() => {
    if (
      selectedCategory !== "Tümü" &&
      !availableCategories.some((cat) => cat.name === selectedCategory)
    ) {
      setSelectedCategory("Tümü");
    }
  }, [availableCategories, selectedCategory]);

  const filteredCommunities = useMemo(() => {
    const q = normalizeTr(deferredSearch);
    const list = communities.filter((c) => {
      if (activeTab === "joined" && !c.isMember) return false;

      if (
        selectedCategory !== "Tümü" &&
        (c.category || "Genel").trim() !== selectedCategory
      ) {
        return false;
      }

      if (!q) return true;
      return (
        normalizeTr(c.name || "").includes(q) ||
        normalizeTr(c.description || "").includes(q) ||
        normalizeTr(c.slug || "").includes(q) ||
        normalizeTr(c.category || "").includes(q)
      );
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
  }, [communities, activeTab, selectedCategory, deferredSearch, sortMode]);

  const hasActiveFilters =
    Boolean(searchQuery.trim()) || selectedCategory !== "Tümü";

  const handleResetFilters = () => {
    setSearchQuery("");
    setSelectedCategory("Tümü");
  };

  const handleSelectTab = (tab: PrimaryTab) => {
    triggerHaptic("selection");
    if (tab === "joined" && !isAuthenticated) {
      openModal();
      return;
    }
    setActiveTab(tab);
  };

  const handleJoinCommunity = async (
    e: React.MouseEvent,
    community: CommunityItem
  ) => {
    e.stopPropagation();
    if (!isAuthenticated) {
      openModal();
      return;
    }
    if (busyCommunityId !== null || pendingIds[community.id]) return;

    triggerHaptic("medium");
    setBusyCommunityId(community.id);
    try {
      const res = await fetchApi(`/communities/${community.id}/join`, {
        method: "POST",
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        throw new Error(json?.error?.message || "Katılma işlemi tamamlanamadı.");
      }

      if (json.data?.status === "PENDING") {
        setPendingIds((prev) => ({ ...prev, [community.id]: true }));
        toast.success("Üyelik isteğin topluluk yöneticilerine iletildi.");
      } else {
        setCommunities((prev) =>
          prev.map((item) =>
            item.id === community.id
              ? {
                  ...item,
                  isMember: true,
                  role: "MEMBER",
                  memberCount: Number(item.memberCount || 0) + 1,
                }
              : item
          )
        );
        toast.success(`${community.name} topluluğuna katıldın.`);
      }
    } catch (err: any) {
      toast.error(err?.message || "Bağlantı hatası oluştu.");
    } finally {
      setBusyCommunityId(null);
    }
  };

  const handleLeaveCommunity = async (
    e: React.MouseEvent,
    community: CommunityItem
  ) => {
    e.stopPropagation();
    if (!isAuthenticated || busyCommunityId !== null) return;

    const isOwner =
      Boolean(community.isOwner) ||
      community.ownerId === user?.id ||
      community.role === "OWNER";
    if (isOwner) {
      navigate(`/communities/${community.slug}`);
      return;
    }

    const confirmed = await confirmDialog({
      title: "Topluluktan Ayrıl",
      message: `${community.name} topluluğundan ayrılmak istediğine emin misin?`,
      confirmLabel: "Ayrıl",
      cancelLabel: "Vazgeç",
      variant: "danger",
    });
    if (!confirmed) return;

    triggerHaptic("light");
    setBusyCommunityId(community.id);
    try {
      const res = await fetchApi(`/communities/${community.id}/leave`, {
        method: "DELETE",
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        throw new Error(json?.error?.message || "Ayrılma işlemi başarısız oldu.");
      }

      setCommunities((prev) =>
        prev.map((item) =>
          item.id === community.id
            ? {
                ...item,
                isMember: false,
                role: null,
                memberCount: Math.max(0, Number(item.memberCount || 1) - 1),
              }
            : item
        )
      );
      toast.success(`${community.name} topluluğundan ayrıldın.`);
    } catch (err: any) {
      toast.error(err?.message || "İşlem sırasında bir hata oluştu.");
    } finally {
      setBusyCommunityId(null);
    }
  };

  // Create Community Handlers (preserving existing API & upload flows)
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
          toast.success("Topluluk görseli yüklendi.");
        } else {
          setNewCoverUrl(json.data.url);
          toast.success("Kapak görseli yüklendi.");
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
      return [...lines, `${lines.length + 1}. ${ruleText}`].join("\n");
    });
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) return openModal();
    if (!newName.trim() || !newSlug.trim() || isSubmitting) return;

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
        setCommunities((prev) => [json.data, ...prev]);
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

  return (
    <div className="flex flex-col w-full max-w-5xl mx-auto min-h-screen gs-scroll-clearance overflow-x-clip">
      {/* ===================================================================
          1. COMPACT HEADER AREA
         =================================================================== */}
      <header className="sticky top-[58px] z-20 liquid-glass-header px-4 sm:px-6 py-3.5">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-[19px] sm:text-[22px] font-bold text-[var(--md-sys-color-on-surface)] tracking-tight leading-tight truncate">
              Topluluklar
            </h1>
            <p className="text-xs sm:text-[13px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5 truncate">
              İlgi alanlarını keşfet, topluluklara katıl ve birlikte üret.
            </p>
          </div>

          <Button
            variant="primary"
            size="sm"
            leftIcon={<Plus className="w-4 h-4 shrink-0" />}
            onClick={() => {
              triggerHaptic("selection");
              if (!isAuthenticated) openModal();
              else setShowCreate(true);
            }}
            className="rounded-full font-semibold px-3.5 sm:px-4 min-h-[38px] shrink-0"
          >
            <span>Topluluk Kur</span>
          </Button>
        </div>
      </header>

      <div className="px-4 sm:px-6 pt-4 space-y-4">
        {/* ===================================================================
            2. SEARCH, TABS (KEŞFET / ÜYELİKLERİM) & REAL CATEGORY FILTERS
           =================================================================== */}
        <section aria-label="Topluluk arama ve filtreleme" className="space-y-3">
          {/* Search + Sort Row */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Topluluk ara..."
                aria-label="Topluluk ara"
                className="liquid-glass-input w-full h-11 pl-10 pr-9 rounded-2xl text-sm text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Aramayı temizle"
                  className="w-7 h-7 rounded-full hover:bg-[var(--glass-tint-hover)] text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] flex items-center justify-center absolute right-2 top-1/2 -translate-y-1/2 transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="relative shrink-0">
              <ArrowUpDown className="w-3.5 h-3.5 text-[var(--md-sys-color-on-surface-variant)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={sortMode}
                onChange={(e) => setSortMode(e.target.value as SortMode)}
                aria-label="Toplulukları sırala"
                className="liquid-glass-input h-11 pl-8 pr-3 rounded-2xl text-xs sm:text-[13px] font-semibold text-[var(--md-sys-color-on-surface)] cursor-pointer"
              >
                <option value="popular">Popüler</option>
                <option value="active">En Aktif</option>
                <option value="newest">En Yeni</option>
                <option value="alphabetical">A–Z</option>
              </select>
            </div>
          </div>

          {/* Primary Tabs: Keşfet & Üyeliklerim */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div
              role="tablist"
              aria-label="Topluluk görünümleri"
              className="inline-flex items-center gap-1 p-1 rounded-full bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "discover"}
                data-active={activeTab === "discover" ? "true" : "false"}
                onClick={() => handleSelectTab("discover")}
                className={cn(
                  "h-8 px-4 rounded-full text-xs sm:text-[13px] font-semibold transition-all cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap",
                  activeTab === "discover"
                    ? "gs-selective-glass-tab text-[var(--md-sys-color-primary)] font-bold"
                    : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
                )}
              >
                <span>Keşfet</span>
                {!loading && communities.length > 0 && (
                  <span className="text-[11px] opacity-75 tabular-nums">
                    {communities.length}
                  </span>
                )}
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "joined"}
                data-active={activeTab === "joined" ? "true" : "false"}
                onClick={() => handleSelectTab("joined")}
                className={cn(
                  "h-8 px-4 rounded-full text-xs sm:text-[13px] font-semibold transition-all cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap",
                  activeTab === "joined"
                    ? "gs-selective-glass-tab text-[var(--md-sys-color-primary)] font-bold"
                    : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
                )}
              >
                <span>Üyeliklerim</span>
                {isAuthenticated && !loading && (
                  <span className="text-[11px] opacity-75 tabular-nums">
                    {joinedCount}
                  </span>
                )}
              </button>
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="text-xs font-semibold text-[var(--md-sys-color-primary)] hover:underline px-2 py-1 cursor-pointer"
              >
                Filtreleri temizle
              </button>
            )}
          </div>

          {/* Horizontal Scrollable Real Category Filter Chips */}
          {availableCategories.length > 1 && (
            <div
              role="group"
              aria-label="Topluluk kategorileri"
              className="flex items-center gap-1.5 overflow-x-auto no-scrollbar touch-pan-x overscroll-x-contain pb-0.5 -mx-4 px-4 sm:mx-0 sm:px-0"
            >
              {availableCategories.map((cat) => {
                const isSelected = selectedCategory === cat.name;
                return (
                  <button
                    key={cat.name}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => {
                      triggerHaptic("selection");
                      setSelectedCategory(cat.name);
                    }}
                    className={cn(
                      "h-8 px-3.5 rounded-full text-xs font-semibold shrink-0 whitespace-nowrap border transition-colors cursor-pointer inline-flex items-center gap-1.5",
                      isSelected
                        ? "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-transparent"
                        : "bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface-variant)] border-[var(--lg-border)] hover:text-[var(--md-sys-color-on-surface)] hover:border-[var(--lg-border-outer)]"
                    )}
                  >
                    <span>{cat.name}</span>
                    <span
                      className={cn(
                        "text-[11px] tabular-nums",
                        isSelected ? "opacity-90" : "opacity-65"
                      )}
                    >
                      {cat.count}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* ===================================================================
            3. COMMUNITY CARDS DIRECTORY (LOADING / ERROR / EMPTY / LIST)
           =================================================================== */}
        <section aria-label="Topluluk listesi">
          {loading ? (
            <CommunityCardsSkeleton />
          ) : loadError ? (
            <div className="rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] p-8 text-center space-y-3">
              <div className="w-11 h-11 rounded-2xl bg-rose-500/12 text-rose-500 flex items-center justify-center mx-auto">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h2 className="text-base font-bold text-[var(--md-sys-color-on-surface)]">
                  Topluluklar yüklenemedi
                </h2>
                <p className="text-xs sm:text-sm text-[var(--md-sys-color-on-surface-variant)] max-w-sm mx-auto leading-relaxed">
                  {loadError}
                </p>
              </div>
              <Button
                variant="primary"
                size="sm"
                leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
                onClick={loadCommunities}
                className="rounded-full px-5"
              >
                Tekrar Dene
              </Button>
            </div>
          ) : filteredCommunities.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-3.5">
              {filteredCommunities.map((c) => {
                const isOwner =
                  Boolean(c.isOwner) ||
                  c.ownerId === user?.id ||
                  c.role === "OWNER";
                const isMember = Boolean(c.isMember);
                const isPending = Boolean(pendingIds[c.id]);
                const isBusy = busyCommunityId === c.id;
                const visualUrl =
                  (c.avatarUrl && !failedImages[`avatar_${c.id}`]
                    ? c.avatarUrl
                    : null) ||
                  (c.coverUrl && !failedImages[`cover_${c.id}`]
                    ? c.coverUrl
                    : null);
                const visualKey =
                  c.avatarUrl && !failedImages[`avatar_${c.id}`]
                    ? `avatar_${c.id}`
                    : `cover_${c.id}`;
                const cleanDescription = (c.description || "").trim();

                return (
                  <article
                    key={c.id}
                    role="link"
                    tabIndex={0}
                    onClick={() => navigate(`/communities/${c.slug}`)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        navigate(`/communities/${c.slug}`);
                      }
                    }}
                    aria-label={`${c.name} topluluğunu aç`}
                    className="group rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] [@media(hover:hover)]:hover:border-[var(--md-sys-color-primary)]/45 p-4 flex flex-col justify-between gap-3 cursor-pointer transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3478F6]"
                  >
                    {/* Top Row: Avatar + Title/Meta + Membership Action */}
                    <div className="flex items-start gap-3 min-w-0">
                      {/* Community Visual */}
                      <div className="w-12 h-12 rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-primary)] border border-[var(--lg-border)] flex items-center justify-center font-bold text-base overflow-hidden shrink-0">
                        {visualUrl ? (
                          <img
                            src={visualUrl}
                            alt={c.name}
                            loading="lazy"
                            decoding="async"
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setFailedImages((prev) => ({
                                ...prev,
                                [visualKey]: true,
                              }))
                            }
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span aria-hidden="true">
                            {(c.name || "T").trim().charAt(0).toUpperCase()}
                          </span>
                        )}
                      </div>

                      {/* Title & Compact Meta */}
                      <div className="min-w-0 flex-1 pt-0.5">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <h2 className="text-[15px] font-bold text-[var(--md-sys-color-on-surface)] [@media(hover:hover)]:group-hover:text-[var(--md-sys-color-primary)] transition-colors truncate leading-snug">
                            {c.name}
                          </h2>
                          {c.isPrivate && (
                            <Lock
                              className="w-3.5 h-3.5 text-[var(--md-sys-color-on-surface-variant)] shrink-0"
                              aria-label="Özel topluluk"
                            />
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 flex-wrap text-[12px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5 leading-tight">
                          <span className="truncate max-w-[120px]">
                            {c.category || "Genel"}
                          </span>
                          <span aria-hidden="true" className="opacity-45">
                            ·
                          </span>
                          <span className="tabular-nums shrink-0">
                            {formatCompactCount(c.memberCount || 0)} üye
                          </span>
                          {Number(c.postCount || 0) > 0 && (
                            <>
                              <span aria-hidden="true" className="opacity-45">
                                ·
                              </span>
                              <span className="tabular-nums shrink-0">
                                {formatCompactCount(c.postCount || 0)} gönderi
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      {/* Membership Status / Action Button */}
                      <div
                        className="shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {isMember ? (
                          isOwner ? (
                            <button
                              type="button"
                              onClick={() => navigate(`/communities/${c.slug}`)}
                              aria-label={`${c.name} topluluğunu yönet`}
                              className="min-h-[36px] px-3 rounded-full bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--lg-border)] text-xs font-semibold text-[var(--md-sys-color-on-surface)] inline-flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
                            >
                              <span>Üyesin</span>
                              <ChevronRight className="w-3.5 h-3.5 opacity-70" />
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={(e) => handleLeaveCommunity(e, c)}
                              aria-label={`${c.name} topluluğundan ayrıl`}
                              title="Üyesin — ayrılmak için dokun"
                              className="min-h-[36px] px-3 rounded-full bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--lg-border)] text-xs font-semibold text-[var(--md-sys-color-on-surface)] inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60 whitespace-nowrap"
                            >
                              {isBusy ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Check className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
                              )}
                              <span>Üyesin</span>
                            </button>
                          )
                        ) : isPending ? (
                          <span className="min-h-[36px] px-3 rounded-full bg-amber-500/12 border border-amber-500/25 text-amber-600 dark:text-amber-400 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap">
                            <Clock className="w-3.5 h-3.5" />
                            <span>İstek Gönderildi</span>
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={isBusy || busyCommunityId !== null}
                            onClick={(e) => handleJoinCommunity(e, c)}
                            aria-label={
                              c.isPrivate
                                ? `${c.name} topluluğuna katılma isteği gönder`
                                : `${c.name} topluluğuna katıl`
                            }
                            className={cn(
                              "min-h-[36px] px-4 rounded-full text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all active:scale-95 disabled:opacity-60 whitespace-nowrap",
                              c.isPrivate
                                ? "bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-primary)] border border-[var(--md-sys-color-primary)]/35 hover:bg-[var(--md-sys-color-primary)] hover:text-white"
                                : "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] hover:brightness-110"
                            )}
                          >
                            {isBusy && (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            )}
                            <span>{c.isPrivate ? "İstek Gönder" : "Katıl"}</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Readable Clamped Description */}
                    {cleanDescription && (
                      <p className="text-[13px] text-[var(--md-sys-color-on-surface-variant)] leading-relaxed line-clamp-2 break-words">
                        {cleanDescription}
                      </p>
                    )}
                  </article>
                );
              })}
            </div>
          ) : (
            /* Clean Honest Empty States */
            <div className="rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] p-8 sm:p-10 text-center space-y-3">
              <div className="w-11 h-11 rounded-2xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] text-[var(--md-sys-color-on-surface-variant)] flex items-center justify-center mx-auto">
                <Users className="w-5 h-5" />
              </div>

              {hasActiveFilters ? (
                <>
                  <h2 className="text-base font-bold text-[var(--md-sys-color-on-surface)]">
                    Aramana uygun topluluk bulamadık.
                  </h2>
                  <p className="text-xs sm:text-sm text-[var(--md-sys-color-on-surface-variant)] max-w-sm mx-auto leading-relaxed">
                    Farklı bir anahtar kelime deneyebilir veya aktif kategori
                    filtresini kaldırabilirsin.
                  </p>
                  <div className="pt-1">
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={handleResetFilters}
                      className="rounded-full px-5"
                    >
                      Aramayı Temizle
                    </Button>
                  </div>
                </>
              ) : activeTab === "joined" ? (
                <>
                  <h2 className="text-base font-bold text-[var(--md-sys-color-on-surface)]">
                    Henüz bir topluluğa katılmadın
                  </h2>
                  <p className="text-xs sm:text-sm text-[var(--md-sys-color-on-surface-variant)] max-w-sm mx-auto leading-relaxed">
                    İlgi alanlarına uygun toplulukları keşfedip tek dokunuşla
                    katılabilirsin.
                  </p>
                  <div className="pt-1">
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => setActiveTab("discover")}
                      className="rounded-full px-5"
                    >
                      Toplulukları Keşfet
                    </Button>
                  </div>
                </>
              ) : (
                <>
                  <h2 className="text-base font-bold text-[var(--md-sys-color-on-surface)]">
                    Henüz topluluk bulunmuyor
                  </h2>
                  <p className="text-xs sm:text-sm text-[var(--md-sys-color-on-surface-variant)] max-w-sm mx-auto leading-relaxed">
                    İlgi alanın için ilk topluluğu sen kurarak diğer üyeleri bir
                    araya getirebilirsin.
                  </p>
                  <div className="pt-1">
                    <Button
                      variant="primary"
                      size="sm"
                      leftIcon={<Plus className="w-4 h-4" />}
                      onClick={() => {
                        if (!isAuthenticated) openModal();
                        else setShowCreate(true);
                      }}
                      className="rounded-full px-5"
                    >
                      İlk Topluluğu Kur
                    </Button>
                  </div>
                </>
              )}
            </div>
          )}
        </section>
      </div>

      {/* ===================================================================
          4. CREATE COMMUNITY MODAL (EXISTING API & UPLOAD FLOW PRESERVED)
         =================================================================== */}
      <AnimatePresence>
        {showCreate && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-community-title"
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          >
            <motion.div
              variants={backdropVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              transition={prefersReducedMotion ? { duration: 0 } : undefined}
              onClick={() => setShowCreate(false)}
              className="fixed inset-0 bg-black/70"
            />
            <motion.div
              variants={modalVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              transition={prefersReducedMotion ? { duration: 0 } : undefined}
              className="relative w-full max-w-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border-outer)] rounded-t-[26px] sm:rounded-[24px] p-5 sm:p-6 shadow-2xl z-10 max-h-[90dvh] overflow-y-auto"
            >
              <div className="flex items-center justify-between gap-3 pb-4 border-b border-[var(--lg-border)] mb-5">
                <div className="min-w-0">
                  <h2
                    id="create-community-title"
                    className="text-base sm:text-lg font-bold text-[var(--md-sys-color-on-surface)] tracking-tight truncate"
                  >
                    Yeni Topluluk Kur
                  </h2>
                  <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                    Topluluk bilgilerini gir, erişim türünü seç ve hemen başlat.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  aria-label="Kapat"
                  className="w-9 h-9 rounded-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleCreate} className="space-y-4">
                {/* Live Cover & Avatar Upload */}
                <div className="rounded-2xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container)] overflow-hidden">
                  <div className="relative h-24 sm:h-28 w-full bg-gradient-to-r from-[#3478F6]/20 via-[#1B2330] to-[#35C6D8]/20 border-b border-[var(--lg-border)]">
                    {newCoverUrl && (
                      <img
                        src={newCoverUrl}
                        alt="Kapak önizleme"
                        className="w-full h-full object-cover"
                      />
                    )}
                    <label className="absolute top-2.5 right-2.5 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/65 hover:bg-black/80 text-white text-xs font-semibold cursor-pointer">
                      {uploadingCover ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Camera className="w-3.5 h-3.5" />
                      )}
                      <span>Kapak</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/gif,image/webp"
                        className="hidden"
                        disabled={uploadingCover}
                        onChange={(e) => handleMediaFileUpload(e, "cover")}
                      />
                    </label>
                  </div>

                  <div className="p-3.5 pt-0 flex items-end justify-between gap-3">
                    <div className="flex items-end gap-3 -mt-7 min-w-0">
                      <div className="relative w-14 h-14 rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-primary)] ring-4 ring-[var(--md-sys-color-surface-container)] flex items-center justify-center font-bold text-lg overflow-hidden shrink-0">
                        {newAvatarUrl ? (
                          <img
                            src={newAvatarUrl}
                            alt="Topluluk görseli"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span>
                            {(newName || "T").trim().charAt(0).toUpperCase()}
                          </span>
                        )}
                      </div>

                      <div className="pb-0.5 min-w-0">
                        <div className="text-sm font-bold text-[var(--md-sys-color-on-surface)] truncate">
                          {newName.trim() || "Yeni Topluluk"}
                        </div>
                        <div className="text-xs text-[var(--md-sys-color-on-surface-variant)] truncate">
                          c/{newSlug || "topluluk-adresi"} · {newCategory}
                        </div>
                      </div>
                    </div>

                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--lg-border)] text-xs font-semibold text-[var(--md-sys-color-on-surface)] cursor-pointer shrink-0">
                      {uploadingAvatar ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <ImageIcon className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
                      )}
                      <span>Görsel Seç</span>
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
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label
                      htmlFor="community-name-input"
                      className="block text-xs font-semibold text-[var(--md-sys-color-on-surface)] mb-1.5"
                    >
                      Topluluk Adı *
                    </label>
                    <input
                      id="community-name-input"
                      type="text"
                      required
                      value={newName}
                      onChange={handleNameChange}
                      placeholder="Örn: Açık Kaynak Türkiye"
                      className="liquid-glass-input w-full h-10 px-3 rounded-xl text-sm text-[var(--md-sys-color-on-surface)]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="community-slug-input"
                      className="block text-xs font-semibold text-[var(--md-sys-color-on-surface)] mb-1.5"
                    >
                      Adres (Slug) *
                    </label>
                    <div className="flex items-center">
                      <span className="h-10 px-2.5 inline-flex items-center bg-[var(--md-sys-color-surface-container)] border border-r-0 border-[var(--lg-border)] rounded-l-xl text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                        c/
                      </span>
                      <input
                        id="community-slug-input"
                        type="text"
                        required
                        value={newSlug}
                        onChange={(e) => setNewSlug(generateSlug(e.target.value))}
                        placeholder="acik-kaynak"
                        className="liquid-glass-input w-full h-10 px-3 rounded-r-xl text-sm text-[var(--md-sys-color-on-surface)]"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="community-cat-input"
                      className="block text-xs font-semibold text-[var(--md-sys-color-on-surface)] mb-1.5"
                    >
                      Kategori
                    </label>
                    <select
                      id="community-cat-input"
                      value={newCategory}
                      onChange={(e) => setNewCategory(e.target.value)}
                      className="liquid-glass-input w-full h-10 px-3 rounded-xl text-sm text-[var(--md-sys-color-on-surface)] cursor-pointer"
                    >
                      {CREATE_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Access Type */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setNewIsPrivate(false)}
                    className={cn(
                      "p-3 rounded-2xl border text-left transition-colors cursor-pointer flex items-start gap-2.5",
                      !newIsPrivate
                        ? "border-[var(--md-sys-color-primary)] bg-[var(--md-sys-color-primary-container)]"
                        : "border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container)]"
                    )}
                  >
                    <Globe className="w-4 h-4 mt-0.5 shrink-0 text-[var(--md-sys-color-primary)]" />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-[var(--md-sys-color-on-surface)] flex items-center justify-between">
                        <span>Herkese Açık</span>
                        {!newIsPrivate && (
                          <Check className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
                        )}
                      </div>
                      <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5 leading-snug">
                        Herkes içeriği görebilir ve doğrudan katılabilir.
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setNewIsPrivate(true)}
                    className={cn(
                      "p-3 rounded-2xl border text-left transition-colors cursor-pointer flex items-start gap-2.5",
                      newIsPrivate
                        ? "border-[var(--md-sys-color-primary)] bg-[var(--md-sys-color-primary-container)]"
                        : "border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container)]"
                    )}
                  >
                    <Lock className="w-4 h-4 mt-0.5 shrink-0 text-amber-500" />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-[var(--md-sys-color-on-surface)] flex items-center justify-between">
                        <span>Özel Topluluk</span>
                        {newIsPrivate && (
                          <Check className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
                        )}
                      </div>
                      <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5 leading-snug">
                        Katılım için yönetici onayı gerekir.
                      </p>
                    </div>
                  </button>
                </div>

                {/* Description */}
                <div>
                  <label
                    htmlFor="community-desc-input"
                    className="block text-xs font-semibold text-[var(--md-sys-color-on-surface)] mb-1.5"
                  >
                    Açıklama
                  </label>
                  <textarea
                    id="community-desc-input"
                    rows={3}
                    value={newDesc}
                    onChange={(e) => setNewDesc(e.target.value)}
                    placeholder="Topluluğun amacını ve odaklandığı konuları kısaca anlat..."
                    className="liquid-glass-input w-full px-3.5 py-2.5 rounded-2xl text-sm text-[var(--md-sys-color-on-surface)] resize-none"
                  />
                </div>

                {/* Rules */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="community-rules-input"
                      className="block text-xs font-semibold text-[var(--md-sys-color-on-surface)]"
                    >
                      Kurallar (İsteğe bağlı)
                    </label>
                    <span className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                      Hızlı ekle
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_RULE_TEMPLATES.map((tpl, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => handleAddRuleTemplate(tpl)}
                        className="px-2.5 py-1 rounded-lg bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--lg-border)] text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] cursor-pointer"
                      >
                        + Şablon {i + 1}
                      </button>
                    ))}
                  </div>
                  <textarea
                    id="community-rules-input"
                    rows={2}
                    value={newRules}
                    onChange={(e) => setNewRules(e.target.value)}
                    placeholder="1. Yapıcı ve saygılı iletişim kurun..."
                    className="liquid-glass-input w-full px-3.5 py-2 rounded-2xl text-xs sm:text-sm text-[var(--md-sys-color-on-surface)] resize-none"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--lg-border)] pb-[env(safe-area-inset-bottom,0px)]">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowCreate(false)}
                    className="rounded-full"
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
                    className="rounded-full font-bold px-5"
                  >
                    Topluluğu Kur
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
