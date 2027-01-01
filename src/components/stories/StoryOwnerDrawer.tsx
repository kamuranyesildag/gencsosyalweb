import React, { useDeferredValue, useMemo, useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import {
  Eye,
  Heart,
  Clock,
  X,
  RefreshCw,
  AlertCircle,
  Search,
  ChevronRight,
  Trash2,
  Share2,
  Plus,
  Users,
  Sparkles,
} from "lucide-react";
import { Avatar } from "../ui/Avatar";
import { VerifiedBadge } from "../VerifiedBadge";
import { formatTimeAgo, cn } from "../../lib/utils";

export interface StoryViewerUser {
  id: number;
  username: string;
  displayName?: string | null;
  avatarUrl?: string | null;
  viewedAt: string;
  hasLiked?: boolean;
  isVerified?: boolean;
}

type ViewerFilterTab = "all" | "liked";

interface StoryOwnerDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  viewers: StoryViewerUser[];
  totalViews?: number;
  uniqueViewersCount?: number;
  likeCount: number;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  storyCreatedAt: string;
  storyExpiresAt: string;
  onNavigateProfile: (username: string) => void;
  onDeleteStory: () => void;
  onShareStory: () => void;
  onAddStory: () => void;
  onAddToHighlight?: () => void;
  isDeleting: boolean;
  layout?: "sheet" | "side";
}

function getRemainingTimeLabel(expiresAt: string): string {
  const diffMs = new Date(expiresAt).getTime() - Date.now();
  if (diffMs <= 0) return "Süresi doldu";
  const totalMinutes = Math.floor(diffMs / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours > 0) return `${hours} sa ${mins} dk kaldı`;
  return `${Math.max(1, mins)} dk kaldı`;
}

function normalizeTurkish(str: string): string {
  return str.toLocaleLowerCase("tr-TR").trim();
}

export function StoryOwnerDrawer({
  isOpen,
  onClose,
  viewers,
  totalViews,
  uniqueViewersCount,
  likeCount,
  loading,
  error,
  onRetry,
  storyCreatedAt,
  storyExpiresAt,
  onNavigateProfile,
  onDeleteStory,
  onShareStory,
  onAddStory,
  onAddToHighlight,
  isDeleting,
  layout = "sheet",
}: StoryOwnerDrawerProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<ViewerFilterTab>("all");
  const deferredQuery = useDeferredValue(searchQuery);
  const prefersReducedMotion = useReducedMotion();

  // Deduplicate viewers by user ID while preserving exact backend descending viewedAt order
  const uniqueViewers = useMemo(() => {
    const seen = new Set<number>();
    const list: StoryViewerUser[] = [];
    for (const v of viewers) {
      if (!v || typeof v.id !== "number" || seen.has(v.id)) continue;
      seen.add(v.id);
      list.push(v);
    }
    return list;
  }, [viewers]);

  const likedViewersCount = useMemo(
    () => uniqueViewers.filter((v) => Boolean(v.hasLiked)).length,
    [uniqueViewers]
  );

  const filteredViewers = useMemo(() => {
    const base =
      activeFilter === "liked"
        ? uniqueViewers.filter((v) => Boolean(v.hasLiked))
        : uniqueViewers;
    const q = normalizeTurkish(deferredQuery);
    if (!q) return base;
    return base.filter(
      (v) =>
        normalizeTurkish(v.displayName || "").includes(q) ||
        normalizeTurkish(v.username || "").includes(q)
    );
  }, [uniqueViewers, activeFilter, deferredQuery]);

  const resolvedTotalViews =
    typeof totalViews === "number" ? totalViews : uniqueViewers.length;
  const resolvedUniqueCount =
    typeof uniqueViewersCount === "number" ? uniqueViewersCount : uniqueViewers.length;
  const remainingLabel = getRemainingTimeLabel(storyExpiresAt);

  const panelBody = (
    <>
      {/* Mobile Drag Handle */}
      {layout === "sheet" && (
        <div className="w-10 h-1 bg-white/20 rounded-full mx-auto mt-2.5 mb-1 shrink-0" />
      )}

      {/* Header: Hikâyeyi Görenler + Accurate View Metrics (Pure OLED) */}
      <div className="flex items-start justify-between gap-3 px-4 sm:px-5 pt-3.5 pb-3 border-b border-white/[0.09] shrink-0">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="text-[16px] font-bold text-[#F5F7FA] tracking-tight truncate">
              Hikâyeyi Görenler
            </h3>
            {loading && uniqueViewers.length > 0 && (
              <RefreshCw className="w-3.5 h-3.5 text-[#1D9BF0] animate-spin shrink-0" />
            )}
          </div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1 text-xs text-[#8E96A4]">
            {loading && uniqueViewers.length === 0 ? (
              <span className="inline-block w-24 h-3.5 rounded bg-white/10 animate-pulse" />
            ) : (
              <span className="font-semibold text-[#F5F7FA] tabular-nums">
                {resolvedTotalViews.toLocaleString("tr-TR")} görüntülenme
              </span>
            )}
            {resolvedUniqueCount !== resolvedTotalViews && (
              <>
                <span aria-hidden="true" className="opacity-45">
                  ·
                </span>
                <span className="tabular-nums">
                  {resolvedUniqueCount.toLocaleString("tr-TR")} benzersiz kişi
                </span>
              </>
            )}
            <span aria-hidden="true" className="opacity-45">
              ·
            </span>
            <span className="truncate">{formatTimeAgo(storyCreatedAt)}</span>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Hikâyeyi görenler panelini kapat"
          className="w-9 h-9 rounded-full bg-[#121418] hover:bg-[#1A1D24] border border-white/[0.10] text-[#F5F7FA] flex items-center justify-center transition-colors shrink-0 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Compact Real Metrics Strip (Pure OLED Hairline Grid) */}
      <div className="grid grid-cols-3 divide-x divide-white/[0.09] bg-black border-b border-white/[0.09] shrink-0">
        <div className="px-4 py-2.5">
          <div className="flex items-center gap-1.5 text-[11px] text-[#8E96A4] font-medium">
            <Eye className="w-3.5 h-3.5 text-[#1D9BF0] shrink-0" />
            <span className="truncate">İzleyici</span>
          </div>
          <p className="mt-0.5 text-[17px] font-extrabold tabular-nums text-[#F5F7FA] leading-tight">
            {loading && uniqueViewers.length === 0 ? "—" : resolvedUniqueCount}
          </p>
        </div>

        <div className="px-4 py-2.5">
          <div className="flex items-center gap-1.5 text-[11px] text-[#8E96A4] font-medium">
            <Heart className="w-3.5 h-3.5 text-[#1D9BF0] shrink-0" />
            <span className="truncate">Beğeni</span>
          </div>
          <p className="mt-0.5 text-[17px] font-extrabold tabular-nums text-[#F5F7FA] leading-tight">
            {loading && uniqueViewers.length === 0 ? "—" : likeCount}
          </p>
        </div>

        <div className="px-4 py-2.5">
          <div className="flex items-center gap-1.5 text-[11px] text-[#8E96A4] font-medium">
            <Clock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span className="truncate">Süre</span>
          </div>
          <p className="mt-1 text-[12px] font-bold tabular-nums text-[#F5F7FA] truncate leading-tight">
            {remainingLabel}
          </p>
        </div>
      </div>

      {/* Search + Real API-Backed Filter Chips (All / Liked) */}
      {uniqueViewers.length > 0 && (
        <div className="px-4 sm:px-5 pt-3 pb-2.5 space-y-2.5 border-b border-white/[0.09] shrink-0">
          <div className="relative">
            <Search className="w-4 h-4 text-[#8E96A4] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Ad veya @kullanıcıadı ara..."
              aria-label="Hikâyeyi görenler içinde ara"
              className="w-full h-9.5 pl-10 pr-9 rounded-full bg-[#121418] border border-white/[0.10] text-xs sm:text-[13px] text-[#F5F7FA] placeholder:text-[#8E96A4] focus:outline-none focus:border-[#1D9BF0] transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Aramayı temizle"
                className="w-7 h-7 rounded-full hover:bg-white/10 text-[#8E96A4] hover:text-white flex items-center justify-center absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5" role="tablist" aria-label="Görüntüleyen filtresi">
            <button
              type="button"
              role="tab"
              aria-selected={activeFilter === "all"}
              onClick={() => setActiveFilter("all")}
              className={cn(
                "h-8 px-3.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer border",
                activeFilter === "all"
                  ? "bg-[#1D9BF0] text-white border-[#1D9BF0]"
                  : "bg-[#121418] text-[#8E96A4] border-white/[0.09] hover:text-[#F5F7FA]"
              )}
            >
              <span>Tümü</span>
              <span className="tabular-nums opacity-90">{uniqueViewers.length}</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeFilter === "liked"}
              onClick={() => setActiveFilter("liked")}
              className={cn(
                "h-8 px-3.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer border",
                activeFilter === "liked"
                  ? "bg-[#1D9BF0] text-white border-[#1D9BF0]"
                  : "bg-[#121418] text-[#8E96A4] border-white/[0.09] hover:text-[#F5F7FA]"
              )}
            >
              <Heart className="w-3 h-3" />
              <span>Beğenenler</span>
              <span className="tabular-nums opacity-90">{likedViewersCount}</span>
            </button>
          </div>
        </div>
      )}

      {/* Non-Destructive Inline Error Banner (keeps already-loaded viewers intact) */}
      {error && uniqueViewers.length > 0 && (
        <div className="mx-4 sm:mx-5 mt-2.5 px-3 py-2 rounded-xl bg-rose-500/12 border border-rose-500/30 flex items-center justify-between gap-2 text-xs text-rose-200 shrink-0">
          <span className="truncate">{error}</span>
          <button
            type="button"
            onClick={onRetry}
            className="px-2.5 py-1 rounded-lg bg-rose-500/25 hover:bg-rose-500/35 text-white font-semibold shrink-0 cursor-pointer"
          >
            Yenile
          </button>
        </div>
      )}

      {/* Scannable Viewers List Body */}
      <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-5 py-2">
        {loading && uniqueViewers.length === 0 ? (
          <div className="space-y-2 py-2" aria-busy="true" aria-label="Görüntüleyenler yükleniyor">
            {[1, 2, 3, 4, 5].map((i) => (
              <div
                key={i}
                className="flex items-center gap-3 py-2 px-2 rounded-xl bg-white/[0.03] animate-pulse"
              >
                <div className="w-10 h-10 rounded-full bg-white/10 shrink-0" />
                <div className="flex-1 space-y-1.5">
                  <div className="w-28 h-3.5 rounded bg-white/10" />
                  <div className="w-20 h-2.5 rounded bg-white/[0.06]" />
                </div>
                <div className="w-12 h-3 rounded bg-white/[0.06]" />
              </div>
            ))}
          </div>
        ) : error && uniqueViewers.length === 0 ? (
          <div className="py-10 px-4 text-center space-y-3">
            <div className="w-11 h-11 rounded-2xl bg-rose-500/15 text-rose-400 flex items-center justify-center mx-auto">
              <AlertCircle className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-bold text-[#F5F7FA]">
                Görüntüleyenler yüklenemedi
              </p>
              <p className="text-xs text-[#A3ADBC] max-w-xs mx-auto leading-relaxed">
                {error}
              </p>
            </div>
            <button
              type="button"
              onClick={onRetry}
              className="min-h-[40px] px-4 py-2 rounded-full bg-[#1D9BF0] hover:brightness-110 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-all"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Tekrar Dene</span>
            </button>
          </div>
        ) : uniqueViewers.length === 0 ? (
          <div className="py-10 px-4 text-center space-y-2">
            <div className="w-11 h-11 rounded-2xl bg-[#121418] border border-white/[0.09] text-[#8E96A4] flex items-center justify-center mx-auto">
              <Users className="w-5 h-5" />
            </div>
            <p className="text-sm font-bold text-[#F5F7FA]">
              Henüz görüntüleyen yok
            </p>
            <p className="text-xs text-[#8E96A4] max-w-[260px] mx-auto leading-relaxed">
              Hikâyen izlenmeye başladığında görüntüleyen kullanıcılar burada listelenecek.
            </p>
          </div>
        ) : filteredViewers.length === 0 ? (
          <div className="py-10 px-4 text-center space-y-1.5">
            <p className="text-sm font-semibold text-[#F5F7FA]">Sonuç bulunamadı</p>
            <p className="text-xs text-[#8E96A4]">
              {activeFilter === "liked" && !searchQuery
                ? "Henüz bu hikâyeyi beğenen bir kullanıcı yok."
                : "Arama kriterine uyan görüntüleyen bulunamadı."}
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-white/[0.08]" role="list">
            {filteredViewers.map((viewer) => (
              <li key={viewer.id}>
                <button
                  type="button"
                  onClick={() => onNavigateProfile(viewer.username)}
                  aria-label={`${viewer.displayName || viewer.username} profiline git`}
                  className="w-full flex items-center justify-between gap-3 py-2.5 px-1.5 -mx-1.5 rounded-xl hover:bg-white/[0.05] active:bg-white/[0.08] text-left group transition-colors cursor-pointer min-h-[54px]"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="relative shrink-0">
                      <Avatar
                        url={viewer.avatarUrl || undefined}
                        name={viewer.displayName || viewer.username}
                        size="sm"
                        className="w-10 h-10 ring-1 ring-white/12"
                      />
                      {viewer.hasLiked && (
                        <span
                          title="Hikâyeni beğendi"
                          className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#1D9BF0] text-white flex items-center justify-center ring-2 ring-black"
                        >
                          <Heart className="w-2.5 h-2.5 fill-white" />
                        </span>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1 min-w-0">
                        <span className="text-[13.5px] font-semibold text-[#F5F7FA] group-hover:text-[#1D9BF0] transition-colors truncate">
                          {viewer.displayName || viewer.username}
                        </span>
                        {viewer.isVerified && (
                          <VerifiedBadge
                            iconClassName="w-3.5 h-3.5 text-[#1D9BF0] shrink-0"
                            withModal={false}
                          />
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 text-[11.5px] text-[#8E96A4] truncate mt-0.5">
                        <span className="truncate">@{viewer.username}</span>
                        {viewer.viewedAt && (
                          <>
                            <span aria-hidden="true" className="opacity-45">
                              ·
                            </span>
                            <span className="shrink-0">{formatTimeAgo(viewer.viewedAt)}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {viewer.hasLiked && (
                      <span className="hidden xs:inline-flex px-2 py-0.5 rounded-full bg-[#1D9BF0]/16 border border-[#1D9BF0]/35 text-[10.5px] font-semibold text-[#1D9BF0]">
                        Beğendi
                      </span>
                    )}
                    <ChevronRight className="w-4 h-4 text-[#8E96A4]/75 group-hover:text-[#F5F7FA] group-hover:translate-x-0.5 transition-all" />
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Compact Owner Management Footer (Pure OLED) */}
      <div className="px-4 sm:px-5 pt-2.5 pb-[max(0.85rem,env(safe-area-inset-bottom))] border-t border-white/[0.09] bg-black flex items-center gap-2 overflow-x-auto no-scrollbar shrink-0">
        <button
          type="button"
          onClick={onAddStory}
          className="h-9 px-3.5 rounded-full bg-[#1D9BF0] hover:brightness-110 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-all active:scale-95"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Yeni Hikâye</span>
        </button>

        {onAddToHighlight && (
          <button
            type="button"
            onClick={onAddToHighlight}
            className="h-9 px-3 rounded-full bg-[#121418] hover:bg-[#1A1D24] border border-white/[0.10] text-[#F5F7FA] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            <span>Öne Çıkar</span>
          </button>
        )}

        <button
          type="button"
          onClick={onShareStory}
          className="h-9 px-3 rounded-full bg-[#121418] hover:bg-[#1A1D24] border border-white/[0.10] text-[#F5F7FA] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
        >
          <Share2 className="w-3.5 h-3.5 text-[#1D9BF0]" />
          <span>Paylaş</span>
        </button>

        <button
          type="button"
          onClick={onDeleteStory}
          disabled={isDeleting}
          aria-label="Hikâyeyi Sil"
          className="h-9 px-3 rounded-full bg-[#F4212E]/14 hover:bg-[#F4212E]/24 border border-[#F4212E]/30 text-[#F4212E] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ml-auto disabled:opacity-50"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>{isDeleting ? "Siliniyor..." : "Sil"}</span>
        </button>
      </div>
    </>
  );

  if (layout === "side") {
    return (
      <AnimatePresence>
        {isOpen && (
          <motion.aside
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: 20 }}
            animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, x: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: 16 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.18, ease: [0.22, 1, 0.36, 1] }}
            role="dialog"
            aria-modal="false"
            aria-label="Hikâyeyi Görenler"
            onClick={(e) => e.stopPropagation()}
            className="hidden md:flex flex-col w-[356px] lg:w-[384px] h-[min(86dvh,820px)] rounded-2xl bg-black border border-white/[0.11] text-[#F5F7FA] overflow-hidden shrink-0"
          >
            {panelBody}
          </motion.aside>
        )}
      </AnimatePresence>
    );
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.14 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/72 z-40"
          />

          <motion.div
            initial={prefersReducedMotion ? { opacity: 0 } : { y: "100%" }}
            animate={prefersReducedMotion ? { opacity: 1 } : { y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { y: "100%" }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.2, ease: [0.16, 1, 0.3, 1] }}
            role="dialog"
            aria-modal="true"
            aria-label="Hikâyeyi Görenler"
            onClick={(e) => e.stopPropagation()}
            className="absolute bottom-0 inset-x-0 z-50 rounded-t-[24px] bg-black text-[#F5F7FA] border-t border-white/[0.12] max-h-[84dvh] flex flex-col overflow-hidden"
          >
            {panelBody}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
