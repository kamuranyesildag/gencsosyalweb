import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router";
import {
  ArrowUpRight,
  Award,
  Eye,
  Heart,
  Layers,
  MessageSquareText,
  RefreshCw,
  Share2,
  Sparkles,
  Users,
  X,
  Zap,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { fetchApi } from "../../lib/api";
import { useAuthStore } from "../../context/useAuth";
import { useAuthModalStore } from "../../context/useAuthModal";
import { Skeleton } from "../ui/Skeleton";
import { toast } from "../ui/Toast";
import { triggerHaptic } from "../../utils/haptics";

const WRAPPED_DISMISS_KEY = "gencsosyal_wrapped_2026_dismissed";

interface WrappedStats {
  totalPosts: number;
  likesReceived: number;
  earnedXp: number;
  weeklyRank: number | null;
  topCommunity: {
    name: string;
    slug: string;
    category?: string | null;
  } | null;
  postViews: number;
  followersCount: number;
  projectsCount: number;
  badgesCount: number;
  hasRealData: boolean;
}

function formatStatNumber(value: number): string {
  if (!Number.isFinite(value) || value < 0) return "0";
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1).replace(/\.0$/, "")}B`;
  return value.toLocaleString("tr-TR");
}

export const Wrapped2026Card = React.memo(function Wrapped2026Card() {
  const { user, isAuthenticated } = useAuthStore();
  const { openModal } = useAuthModalStore();
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion();

  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(WRAPPED_DISMISS_KEY) === "true";
    } catch {
      return false;
    }
  });
  const [modalOpen, setModalOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState<WrappedStats | null>(null);

  const loadWrappedData = useCallback(async () => {
    if (!isAuthenticated || !user?.username) {
      setStats({
        totalPosts: 0,
        likesReceived: 0,
        earnedXp: 0,
        weeklyRank: null,
        topCommunity: null,
        postViews: 0,
        followersCount: 0,
        projectsCount: 0,
        badgesCount: 0,
        hasRealData: false,
      });
      setLoading(false);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const [analyticsRes, profileRes, leaderboardRes] = await Promise.allSettled([
        fetchApi("/users/me/analytics?range=90d"),
        fetchApi(`/users/${encodeURIComponent(user.username)}`),
        fetchApi("/gamification/leaderboard"),
      ]);

      let analyticsData: any = null;
      let profileData: any = null;
      let leaderboardData: any = null;
      let anySuccess = false;

      if (analyticsRes.status === "fulfilled" && analyticsRes.value.ok) {
        const json = await analyticsRes.value.json().catch(() => null);
        if (json?.success && json?.data) {
          analyticsData = json.data;
          anySuccess = true;
        }
      }

      if (profileRes.status === "fulfilled" && profileRes.value.ok) {
        const json = await profileRes.value.json().catch(() => null);
        if (json?.success && json?.data) {
          profileData = json.data;
          anySuccess = true;
        }
      }

      if (leaderboardRes.status === "fulfilled" && leaderboardRes.value.ok) {
        const json = await leaderboardRes.value.json().catch(() => null);
        if (json?.success && json?.data) {
          leaderboardData = json.data;
          anySuccess = true;
        }
      }

      if (!anySuccess) {
        throw new Error("2026 özet verileri şu anda alınamadı. Lütfen tekrar dene.");
      }

      const totalPosts = Number(
        analyticsData?.contentBreakdown?.totalPosts ?? profileData?.postsCount ?? 0
      );
      const likesReceived = Number(
        analyticsData?.overview?.likesReceived?.allTime ??
          profileData?.totalLikesReceived ??
          0
      );
      const postViews = Number(analyticsData?.overview?.postViews?.allTime ?? 0);
      const followersCount = Number(
        analyticsData?.overview?.followers?.allTime ?? profileData?.followersCount ?? 0
      );
      const projectsCount = Number(
        analyticsData?.contentBreakdown?.projects ?? profileData?.projectsCount ?? 0
      );
      const badgesCount = Number(profileData?.badgesCount ?? 0);

      const leaderboardRank = leaderboardData?.myRank ?? profileData?.weeklyRank ?? null;
      const earnedXp = Number(leaderboardRank?.score ?? 0);
      const weeklyRank =
        typeof leaderboardRank?.rank === "number" && leaderboardRank.rank > 0
          ? leaderboardRank.rank
          : null;

      const communitiesList = Array.isArray(profileData?.communities)
        ? profileData.communities
        : [];
      const firstCommunity = communitiesList.length > 0 ? communitiesList[0] : null;
      const topCommunity = firstCommunity
        ? {
            name: String(firstCommunity.name || ""),
            slug: String(firstCommunity.slug || ""),
            category: firstCommunity.category || null,
          }
        : null;

      const hasRealData =
        totalPosts > 0 ||
        likesReceived > 0 ||
        earnedXp > 0 ||
        Boolean(topCommunity) ||
        projectsCount > 0 ||
        followersCount > 0 ||
        badgesCount > 0;

      setStats({
        totalPosts,
        likesReceived,
        earnedXp,
        weeklyRank,
        topCommunity,
        postViews,
        followersCount,
        projectsCount,
        badgesCount,
        hasRealData,
      });
    } catch (err: any) {
      setError(err?.message || "Özet yüklenirken bir sorun oluştu.");
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, user?.username]);

  useEffect(() => {
    if (!modalOpen) return;
    loadWrappedData();
  }, [modalOpen, loadWrappedData]);

  useEffect(() => {
    if (!modalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setModalOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modalOpen]);

  const handleDismiss = (e: React.MouseEvent) => {
    e.stopPropagation();
    triggerHaptic("light");
    setDismissed(true);
    try {
      localStorage.setItem(WRAPPED_DISMISS_KEY, "true");
    } catch {
      // ignore
    }
  };

  const handleOpen = () => {
    triggerHaptic("selection");
    setModalOpen(true);
  };

  const handleShareSummary = async () => {
    triggerHaptic("medium");
    if (!stats) return;

    const lines: string[] = ["Genç Sosyal 2026 Özeti"];
    if (stats.hasRealData) {
      if (stats.totalPosts > 0) lines.push(`• ${stats.totalPosts} paylaşım`);
      if (stats.likesReceived > 0) lines.push(`• ${stats.likesReceived} beğeni`);
      if (stats.earnedXp > 0) lines.push(`• ${stats.earnedXp} XP`);
      if (stats.topCommunity) lines.push(`• En aktif topluluk: ${stats.topCommunity.name}`);
      lines.push("#GençSosyal2026");
    } else {
      lines.push("2026'ya Genç Sosyal ile hoş geldin! #GençSosyal2026");
    }

    const shareText = lines.join("\n");
    const shareUrl = `${window.location.origin}/${user?.username ? `profile/${user.username}` : ""}`;

    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: "Genç Sosyal 2026 Özeti",
          text: shareText,
          url: shareUrl,
        });
        return;
      } catch {
        // user cancelled or unavailable -> fall back to clipboard/composer
      }
    }

    try {
      await navigator.clipboard.writeText(`${shareText}\n${shareUrl}`);
      toast.success("2026 özetin kopyalandı, paylaşım ekranına yönlendiriliyorsun.");
    } catch {
      // ignore clipboard errors
    }

    setModalOpen(false);
    if (!isAuthenticated) {
      openModal();
      return;
    }
    navigate("/create");
  };

  if (dismissed) return null;

  return (
    <>
      {/* 2026 Wrapped Featured Selective Liquid Glass Card */}
      <div className="px-2.5 sm:px-3.5 pt-3 pb-1">
        <div
          role="button"
          tabIndex={0}
          onClick={handleOpen}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              handleOpen();
            }
          }}
          aria-label="2026 Yılının Hikâyesi Hazır — Genç Sosyal'deki yılını keşfet"
          className="group relative w-full overflow-hidden rounded-[20px] gs-selective-glass-wrapped border border-[rgba(255,255,255,0.14)] text-left cursor-pointer transition-transform duration-150 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3478F6]"
          style={{
            background:
              "linear-gradient(135deg, rgba(16, 24, 39, 0.94) 0%, rgba(20, 38, 68, 0.88) 56%, rgba(16, 62, 82, 0.86) 100%)",
            boxShadow:
              "inset 0 1px 0 rgba(255,255,255,0.14), 0 12px 30px -14px rgba(52, 120, 246, 0.34)",
          }}
        >
          {/* Subtle Nova Blue & Cyan ambient light accents (static, zero repaint lag) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-12 -right-8 w-44 h-44 rounded-full opacity-35"
            style={{
              background:
                "radial-gradient(circle, rgba(53, 198, 216, 0.55) 0%, rgba(52, 120, 246, 0) 70%)",
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-14 -left-10 w-44 h-44 rounded-full opacity-30"
            style={{
              background:
                "radial-gradient(circle, rgba(52, 120, 246, 0.65) 0%, rgba(52, 120, 246, 0) 70%)",
            }}
          />

          <div className="relative z-10 flex items-center justify-between gap-3 px-4 py-3.5 sm:px-5 sm:py-4">
            <div className="flex items-center gap-3.5 min-w-0 flex-1">
              {/* Bold 2026 Typographic Emblem */}
              <div className="shrink-0 px-3 py-2 rounded-2xl bg-[rgba(20,25,34,0.62)] border border-[rgba(255,255,255,0.16)] flex flex-col items-center justify-center leading-none">
                <span className="text-[9px] font-bold uppercase tracking-[0.18em] text-[#35C6D8]">
                  WRAPPED
                </span>
                <span className="text-[22px] sm:text-[25px] font-extrabold tracking-tighter bg-gradient-to-r from-[#F5F7FA] via-[#93C5FD] to-[#35C6D8] bg-clip-text text-transparent mt-0.5 tabular-nums">
                  2026
                </span>
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 mb-0.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#35C6D8] shrink-0" />
                  <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[#93C5FD] truncate">
                    Genç Sosyal Özeti
                  </span>
                </div>
                <h2 className="text-[14.5px] sm:text-[15.5px] font-bold text-[#F5F7FA] tracking-tight leading-snug truncate">
                  2026 Yılının Hikâyesi Hazır
                </h2>
                <p className="text-[12px] text-[#A3ADBC] leading-snug truncate mt-0.5">
                  Genç Sosyal&apos;deki yılını keşfet.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <span className="hidden xs:inline-flex items-center gap-1 h-8 px-3 rounded-full bg-[#3478F6] text-white text-[11.5px] font-semibold group-hover:brightness-110 transition-all">
                <span>Keşfet</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </span>
              <span className="xs:hidden w-8 h-8 rounded-full bg-[#3478F6] text-white inline-flex items-center justify-center">
                <ArrowUpRight className="w-4 h-4" />
              </span>
              <button
                type="button"
                onClick={handleDismiss}
                aria-label="2026 özeti kartını kapat"
                title="Kapat"
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/18 text-[#A3ADBC] hover:text-white inline-flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Responsive Wrapped 2026 Summary Modal */}
      <AnimatePresence>
        {modalOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="wrapped-2026-modal-title"
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: shouldReduceMotion ? 0 : 0.16 }}
              onClick={() => setModalOpen(false)}
              className="fixed inset-0 bg-black/72"
            />

            <motion.div
              initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 24, scale: 0.97 }}
              animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 18, scale: 0.98 }}
              transition={{ duration: shouldReduceMotion ? 0 : 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="relative z-10 w-full max-w-[480px] max-h-[90dvh] overflow-y-auto rounded-t-[26px] sm:rounded-[24px] border border-[rgba(255,255,255,0.14)] text-[#F5F7FA] shadow-2xl"
              style={{
                background:
                  "linear-gradient(160deg, #101827 0%, #141922 52%, #0F2433 100%)",
              }}
            >
              {/* Modal Header */}
              <div className="sticky top-0 z-20 flex items-center justify-between gap-3 px-5 pt-5 pb-3.5 border-b border-white/[0.08] bg-[#101827]/95">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="px-2.5 py-1 rounded-full bg-[#3478F6]/20 border border-[#3478F6]/40 text-[#93C5FD] text-[11px] font-bold tracking-wider">
                    2026 WRAPPED
                  </span>
                  <h2
                    id="wrapped-2026-modal-title"
                    className="text-base font-bold tracking-tight text-[#F5F7FA] truncate"
                  >
                    Genç Sosyal Yıl Özeti
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  aria-label="Kapat"
                  className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/18 text-[#F5F7FA] inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Modal Body */}
              <div className="p-5 space-y-4">
                {loading ? (
                  <div className="space-y-3" aria-busy="true" aria-label="2026 özetin yükleniyor">
                    <Skeleton className="h-24 w-full rounded-2xl bg-white/10" />
                    <div className="grid grid-cols-2 gap-3">
                      <Skeleton className="h-28 w-full rounded-2xl bg-white/10" />
                      <Skeleton className="h-28 w-full rounded-2xl bg-white/10" />
                      <Skeleton className="h-28 w-full rounded-2xl bg-white/10" />
                      <Skeleton className="h-28 w-full rounded-2xl bg-white/10" />
                    </div>
                  </div>
                ) : error ? (
                  <div className="rounded-2xl bg-[#1B2330] border border-white/[0.08] p-6 text-center space-y-3">
                    <p className="text-sm font-semibold text-[#F5F7FA]">
                      Özet verileri yüklenemedi
                    </p>
                    <p className="text-xs text-[#A3ADBC]">{error}</p>
                    <button
                      type="button"
                      onClick={loadWrappedData}
                      className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full bg-[#3478F6] text-white text-xs font-semibold hover:brightness-110 transition-all cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Tekrar Dene</span>
                    </button>
                  </div>
                ) : !stats || !stats.hasRealData ? (
                  /* Honest Starter Card when no stats exist yet */
                  <div className="rounded-2xl bg-[#141922] border border-white/[0.10] p-6 text-center space-y-4">
                    <div className="mx-auto w-14 h-14 rounded-2xl bg-gradient-to-br from-[#3478F6] to-[#35C6D8] flex items-center justify-center shadow-lg shadow-[#3478F6]/25">
                      <Sparkles className="w-7 h-7 text-white" />
                    </div>
                    <div className="space-y-1.5">
                      <p className="text-2xl font-extrabold tracking-tight text-[#F5F7FA]">
                        2026&apos;ya Genç Sosyal ile hoş geldin!
                      </p>
                      <p className="text-xs sm:text-sm text-[#A3ADBC] leading-relaxed max-w-sm mx-auto">
                        {isAuthenticated
                          ? "İlk paylaşımını yaptığında, topluluklara katıldığında ve etkileşim kazandığında gerçek istatistiklerin burada birikecek."
                          : "Giriş yaparak paylaşımların, beğenilerin, XP puanın ve en aktif topluluklarınla kişisel 2026 özetini görebilirsin."}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setModalOpen(false);
                          if (!isAuthenticated) {
                            openModal();
                          } else {
                            navigate("/create");
                          }
                        }}
                        className="h-10 px-5 rounded-full bg-[#3478F6] text-white text-xs font-bold hover:brightness-110 transition-all cursor-pointer"
                      >
                        {isAuthenticated ? "İlk Gönderini Paylaş" : "Giriş Yap ve Başla"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setModalOpen(false);
                          navigate("/communities");
                        }}
                        className="h-10 px-4 rounded-full bg-[#1B2330] border border-white/[0.10] text-[#F5F7FA] text-xs font-semibold hover:bg-[#222c3c] transition-colors cursor-pointer"
                      >
                        Toplulukları Keşfet
                      </button>
                    </div>
                  </div>
                ) : (
                  /* Real User Stats Showcase */
                  <>
                    <div className="rounded-2xl p-4 border border-white/[0.10] bg-gradient-to-br from-[#3478F6]/20 via-[#1B2330]/90 to-[#35C6D8]/15">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#35C6D8]">
                        @{user?.username}
                      </p>
                      <p className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#F5F7FA] mt-0.5">
                        2026&apos;daki İzlerin
                      </p>
                      <p className="text-xs text-[#A3ADBC] mt-1">
                        Hesabındaki gerçek paylaşımlar ve etkileşimlerden derlendi.
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      {/* 1. Toplam Paylaşım */}
                      <div className="rounded-2xl bg-[#141922] border border-white/[0.08] p-4 flex flex-col justify-between gap-2">
                        <div className="w-8 h-8 rounded-xl bg-[#3478F6]/15 text-[#3478F6] flex items-center justify-center">
                          <MessageSquareText className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="text-[28px] font-extrabold tracking-tight text-[#F5F7FA] tabular-nums leading-none">
                            {formatStatNumber(stats.totalPosts)}
                          </p>
                          <p className="text-xs text-[#A3ADBC] mt-1.5 font-medium">
                            Toplam Paylaşım
                          </p>
                        </div>
                      </div>

                      {/* 2. Alınan Beğeni */}
                      <div className="rounded-2xl bg-[#141922] border border-white/[0.08] p-4 flex flex-col justify-between gap-2">
                        <div className="w-8 h-8 rounded-xl bg-[#35C6D8]/15 text-[#35C6D8] flex items-center justify-center">
                          <Heart className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="text-[28px] font-extrabold tracking-tight text-[#F5F7FA] tabular-nums leading-none">
                            {formatStatNumber(stats.likesReceived)}
                          </p>
                          <p className="text-xs text-[#A3ADBC] mt-1.5 font-medium">
                            Alınan Beğeni
                          </p>
                        </div>
                      </div>

                      {/* 3. Kazanılan XP (or Post Views if XP is 0) */}
                      <div className="rounded-2xl bg-[#141922] border border-white/[0.08] p-4 flex flex-col justify-between gap-2">
                        <div className="w-8 h-8 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center">
                          {stats.earnedXp > 0 ? (
                            <Zap className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </div>
                        <div>
                          <p className="text-[28px] font-extrabold tracking-tight text-[#F5F7FA] tabular-nums leading-none">
                            {stats.earnedXp > 0
                              ? formatStatNumber(stats.earnedXp)
                              : formatStatNumber(stats.postViews)}
                          </p>
                          <p className="text-xs text-[#A3ADBC] mt-1.5 font-medium">
                            {stats.earnedXp > 0
                              ? stats.weeklyRank
                                ? `Kazanılan XP (#${stats.weeklyRank})`
                                : "Kazanılan XP"
                              : "Gönderi Görüntülenmesi"}
                          </p>
                        </div>
                      </div>

                      {/* 4. En Aktif Topluluk (or Takipçi/Proje if none) */}
                      <div className="rounded-2xl bg-[#141922] border border-white/[0.08] p-4 flex flex-col justify-between gap-2">
                        <div className="w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
                          {stats.topCommunity ? (
                            <Users className="w-4 h-4" />
                          ) : (
                            <Layers className="w-4 h-4" />
                          )}
                        </div>
                        <div className="min-w-0">
                          {stats.topCommunity ? (
                            <>
                              <p className="text-[15px] font-bold tracking-tight text-[#F5F7FA] line-clamp-2 leading-snug">
                                {stats.topCommunity.name}
                              </p>
                              <p className="text-xs text-[#A3ADBC] mt-1 font-medium">
                                En Aktif Topluluk
                              </p>
                            </>
                          ) : (
                            <>
                              <p className="text-[28px] font-extrabold tracking-tight text-[#F5F7FA] tabular-nums leading-none">
                                {formatStatNumber(
                                  stats.projectsCount > 0
                                    ? stats.projectsCount
                                    : stats.followersCount
                                )}
                              </p>
                              <p className="text-xs text-[#A3ADBC] mt-1.5 font-medium">
                                {stats.projectsCount > 0 ? "Paylaşılan Proje" : "Takipçi"}
                              </p>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Additional real secondary counters */}
                    {(stats.postViews > 0 || stats.followersCount > 0 || stats.badgesCount > 0) && (
                      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 rounded-2xl bg-[#1B2330]/75 border border-white/[0.08] text-xs text-[#A3ADBC]">
                        {stats.postViews > 0 && (
                          <span className="inline-flex items-center gap-1.5 font-medium">
                            <Eye className="w-3.5 h-3.5 text-[#35C6D8]" />
                            <strong className="text-[#F5F7FA] tabular-nums">
                              {formatStatNumber(stats.postViews)}
                            </strong>{" "}
                            görüntülenme
                          </span>
                        )}
                        {stats.followersCount > 0 && (
                          <span className="inline-flex items-center gap-1.5 font-medium">
                            <Users className="w-3.5 h-3.5 text-[#3478F6]" />
                            <strong className="text-[#F5F7FA] tabular-nums">
                              {formatStatNumber(stats.followersCount)}
                            </strong>{" "}
                            takipçi
                          </span>
                        )}
                        {stats.badgesCount > 0 && (
                          <span className="inline-flex items-center gap-1.5 font-medium">
                            <Award className="w-3.5 h-3.5 text-amber-400" />
                            <strong className="text-[#F5F7FA] tabular-nums">
                              {stats.badgesCount}
                            </strong>{" "}
                            rozet
                          </span>
                        )}
                      </div>
                    )}

                    {/* Share Action */}
                    <div className="flex items-center gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={handleShareSummary}
                        className="flex-1 h-11 rounded-full bg-[#3478F6] hover:brightness-110 active:scale-[0.98] text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-all cursor-pointer"
                      >
                        <Share2 className="w-4 h-4" />
                        <span>Özetimi Paylaş</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setModalOpen(false)}
                        className="h-11 px-5 rounded-full bg-[#1B2330] hover:bg-[#222c3c] border border-white/[0.10] text-[#F5F7FA] text-xs font-semibold transition-colors cursor-pointer"
                      >
                        Kapat
                      </button>
                    </div>
                  </>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
});
