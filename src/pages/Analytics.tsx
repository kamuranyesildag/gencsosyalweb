import React, { useEffect, useState, useCallback, useMemo } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import {
  ArrowLeft,
  BarChart3,
  Eye,
  Heart,
  MessageCircle,
  Bookmark,
  Users,
  Sparkles,
  ShieldCheck,
  ShieldAlert,
  TrendingUp,
  TrendingDown,
  Minus,
  RefreshCw,
  Code2,
  Compass,
  Lock,
  CheckCircle2,
  ChevronRight,
  SlidersHorizontal,
  Layers,
  ExternalLink,
  AlertCircle,
  Download,
  Search,
  Activity,
  BarChart2,
  LineChart,
  Plus,
  Calendar,
  ArrowUpRight,
} from "lucide-react";
import { api } from "../lib/api";
import { useAuthStore } from "../context/useAuth";
import {
  ACCOUNT_TYPE_OPTIONS,
  AccountTypeKey,
  getAccountTypeMeta,
} from "../constants/accountTypes";
import { AccountTypeIcon } from "../components/ProfileAnalyticsTab";
import {
  InteractiveTrendChart,
  MetricSparkline,
  RadialProgressRing,
  ContentDonutChart,
  type AnalyticsResponseData,
  type ChartMetricKey,
  type DonutSegment,
} from "../components/analytics/AnalyticsCharts";
import { Avatar } from "../components/ui/Avatar";
import { toast } from "../components/ui/Toast";
import { cn } from "../lib/utils";
import { useSEO } from "../hooks/useSEO";

type AnalyticsScreen = "overview" | "content" | "audience" | "account";
type RangeOption = "7d" | "30d" | "90d";

const SCREEN_TABS: Array<{
  id: AnalyticsScreen;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "overview", label: "Genel Bakış", shortLabel: "Genel", icon: Activity },
  { id: "content", label: "İçerik Performansı", shortLabel: "İçerik", icon: Layers },
  { id: "audience", label: "Kitle ve Büyüme", shortLabel: "Kitle", icon: Users },
  { id: "account", label: "Hesap ve Güvenlik", shortLabel: "Hesap", icon: ShieldCheck },
];

const CHART_METRICS: Array<{
  id: ChartMetricKey;
  label: string;
  color: string;
}> = [
  { id: "interactions", label: "Etkileşim", color: "var(--md-sys-color-primary)" },
  { id: "profileViews", label: "Profil Ziyareti", color: "#0284c7" },
  { id: "postViews", label: "Gönderi Okuma", color: "#6366f1" },
  { id: "newFollowers", label: "Yeni Takipçi", color: "#10b981" },
];

const TR_WEEKDAYS = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];

function renderDelta(pct: number) {
  if (pct > 0) {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-mono font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
        <TrendingUp className="w-3.5 h-3.5 shrink-0" />
        <span>+{pct}%</span>
      </span>
    );
  }
  if (pct < 0) {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-mono font-semibold tabular-nums text-rose-600 dark:text-rose-400">
        <TrendingDown className="w-3.5 h-3.5 shrink-0" />
        <span>{pct}%</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs font-mono font-medium tabular-nums text-[var(--md-sys-color-on-surface-variant)]">
      <Minus className="w-3.5 h-3.5 shrink-0" />
      <span>0%</span>
    </span>
  );
}

function normalizeScreen(param: string | null): AnalyticsScreen {
  if (param === "content" || param === "audience" || param === "account") {
    return param;
  }
  return "overview";
}

export function Analytics() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, setUser } = useAuthStore();
  const shouldReduceMotion = useReducedMotion();

  useSEO({
    title: "Analiz Stüdyosu — Genç Sosyal",
    description:
      "Profil ziyaretleri, gönderi etkileşimleri, kitle büyümesi ve hesap güvenliği analizleri.",
  });

  const activeScreen = normalizeScreen(searchParams.get("view"));
  const setActiveScreen = (screen: AnalyticsScreen) => {
    const next = new URLSearchParams(searchParams);
    if (screen === "overview") {
      next.delete("view");
    } else {
      next.set("view", screen);
    }
    setSearchParams(next, { replace: true });
  };

  const [range, setRange] = useState<RangeOption>("30d");
  const [data, setData] = useState<AnalyticsResponseData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Overview chart controls
  const [activeMetric, setActiveMetric] = useState<ChartMetricKey>("interactions");
  const [chartMode, setChartMode] = useState<"area" | "bar">("area");

  // Content screen controls
  const [contentQuery, setContentQuery] = useState("");
  const [contentFilter, setContentFilter] = useState<"all" | "posts" | "projects">("all");
  const [contentSort, setContentSort] = useState<"score" | "views" | "likes" | "comments">("score");

  // Account & Privacy form state
  const [selectedType, setSelectedType] = useState<AccountTypeKey>("PERSONAL");
  const [categoryInput, setCategoryInput] = useState<string>("");
  const [publicSummaryToggle, setPublicSummaryToggle] = useState<boolean>(false);
  const [savingAccountType, setSavingAccountType] = useState<boolean>(false);

  const fetchAnalytics = useCallback(
    async (selectedRange: RangeOption, isManualRefresh = false) => {
      if (isManualRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);
      try {
        const res = await api.get(`/users/me/analytics?range=${selectedRange}`);
        const payload = res.data?.data as AnalyticsResponseData;
        setData(payload);
        if (payload?.account) {
          setSelectedType(payload.account.accountType || "PERSONAL");
          setCategoryInput(payload.account.accountCategory || "");
          setPublicSummaryToggle(
            Boolean(payload.account.publicAnalyticsEnabled && !payload.account.isMinor)
          );
        }
      } catch (err: any) {
        setError(
          err?.response?.data?.error?.message ||
            "Analiz verileri yüklenirken bir sorun oluştu."
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    []
  );

  useEffect(() => {
    fetchAnalytics(range);
  }, [range, fetchAnalytics]);

  const handleSaveAccountType = async () => {
    setSavingAccountType(true);
    try {
      const cleanCat = categoryInput.trim().slice(0, 60) || null;
      const effectiveIsMinor = Boolean(data?.account?.isMinor ?? user?.isMinor);
      const nextPublic = effectiveIsMinor ? false : publicSummaryToggle;

      const res = await api.put("/users/me/account-type", {
        accountType: selectedType,
        accountCategory: cleanCat,
        publicAnalyticsEnabled: nextPublic,
      });

      const msg = res.data?.data?.message || "Hesap türü başarıyla güncellendi.";
      toast.success(msg);

      setData((prev) =>
        prev
          ? {
              ...prev,
              account: {
                ...prev.account,
                accountType: selectedType,
                accountCategory: cleanCat,
                publicAnalyticsEnabled: nextPublic,
              },
            }
          : prev
      );

      if (user) {
        setUser({
          ...user,
          accountType: selectedType,
          accountCategory: cleanCat,
          publicAnalyticsEnabled: nextPublic,
        } as any);
      }
    } catch (err: any) {
      toast.error(
        err?.response?.data?.error?.message ||
          "Hesap türü güncellenemedi. Lütfen tekrar deneyin."
      );
    } finally {
      setSavingAccountType(false);
    }
  };

  const handleExportCsv = () => {
    if (!data?.dailySeries?.length) {
      toast.error("Dışa aktarılacak analiz verisi bulunamadı.");
      return;
    }
    const header = [
      "Tarih",
      "Etiket",
      "Profil Ziyareti",
      "Gönderi Okuma",
      "Etkileşim",
      "Yeni Takipçi",
    ].join(",");
    const rows = data.dailySeries.map((d) =>
      [
        d.date,
        `"${d.label}"`,
        d.profileViews,
        d.postViews,
        d.interactions,
        d.newFollowers,
      ].join(",")
    );
    const csvContent = "\uFEFF" + [header, ...rows].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `gencsosyal-analiz-${range}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success("Analiz raporu CSV olarak indirildi.");
  };

  // Derived data for Content Screen
  const unifiedContentRows = useMemo(() => {
    if (!data) return [];
    const postRows = (data.topPosts || []).map((p) => ({
      kind: "post" as const,
      id: p.publicId || String(p.id),
      href: `/post/${p.publicId || p.id}`,
      title: p.content || (p.hasMedia ? "Medya paylaşımlı gönderi" : "Gönderi"),
      subtitle:
        p.postType === "POLL"
          ? "Anket"
          : p.hasMedia
          ? "Medya Gönderisi"
          : "Standart Gönderi",
      views: p.viewCount,
      likes: p.likeCount,
      comments: p.commentCount,
      bookmarks: p.bookmarkCount,
      score: p.score,
      createdAt: p.createdAt,
    }));

    const projectRows = (data.topProjects || []).map((proj) => ({
      kind: "project" as const,
      id: `proj-${proj.id}`,
      href: `/projects/${proj.id}`,
      title: proj.title,
      subtitle: proj.category || "Proje",
      views: 0,
      likes: proj.likeCount,
      comments: proj.commentCount,
      bookmarks: 0,
      score: proj.score,
      createdAt: proj.createdAt,
    }));

    let combined = [...postRows, ...projectRows];
    if (contentFilter === "posts") {
      combined = combined.filter((r) => r.kind === "post");
    } else if (contentFilter === "projects") {
      combined = combined.filter((r) => r.kind === "project");
    }

    const q = contentQuery.trim().toLocaleLowerCase("tr-TR");
    if (q) {
      combined = combined.filter(
        (r) =>
          r.title.toLocaleLowerCase("tr-TR").includes(q) ||
          r.subtitle.toLocaleLowerCase("tr-TR").includes(q)
      );
    }

    combined.sort((a, b) => {
      if (contentSort === "views") return b.views - a.views;
      if (contentSort === "likes") return b.likes - a.likes;
      if (contentSort === "comments") return b.comments - a.comments;
      return b.score - a.score;
    });

    return combined;
  }, [data, contentFilter, contentQuery, contentSort]);

  // Derived weekday rhythm for Audience Screen
  const weekdayRhythm = useMemo(() => {
    const buckets = TR_WEEKDAYS.map((day, idx) => ({
      day,
      idx,
      interactions: 0,
      views: 0,
      followers: 0,
      daysCount: 0,
    }));

    for (const pt of data?.dailySeries || []) {
      const dt = new Date(`${pt.date}T12:00:00Z`);
      if (Number.isNaN(dt.getTime())) continue;
      // Convert JS Sunday=0..Saturday=6 into Monday=0..Sunday=6
      const monIdx = (dt.getUTCDay() + 6) % 7;
      buckets[monIdx].interactions += pt.interactions;
      buckets[monIdx].views += pt.profileViews + pt.postViews;
      buckets[monIdx].followers += pt.newFollowers;
      buckets[monIdx].daysCount += 1;
    }

    const maxActivity = Math.max(
      1,
      ...buckets.map((b) => b.interactions + b.views)
    );
    const peakBucket = buckets.reduce((best, curr) =>
      curr.interactions + curr.views > best.interactions + best.views
        ? curr
        : best
    );

    return { buckets, maxActivity, peakBucket };
  }, [data?.dailySeries]);

  const donutSegments: DonutSegment[] = useMemo(() => {
    if (!data) return [];
    return [
      {
        id: "normal",
        label: "Standart Gönderi & Yazı",
        value: data.contentBreakdown.normalPosts,
        color: "var(--md-sys-color-primary)",
      },
      {
        id: "media",
        label: "Görsel & Scroll Video",
        value: data.contentBreakdown.mediaPosts,
        color: "#6366f1",
      },
      {
        id: "poll",
        label: "Etkileşimli Anketler",
        value: data.contentBreakdown.pollPosts,
        color: "#d97706",
      },
      {
        id: "projects",
        label: "TEKNOFEST & Yazılım Projeleri",
        value: data.contentBreakdown.projects,
        color: "#10b981",
      },
      {
        id: "stories",
        label: "Hikâyeler & Öne Çıkanlar",
        value: data.contentBreakdown.storiesAndHighlights,
        color: "#8b5cf6",
      },
    ];
  }, [data]);

  const activeMetricMeta =
    CHART_METRICS.find((m) => m.id === activeMetric) || CHART_METRICS[0];
  const activeAccountMeta = getAccountTypeMeta(
    data?.account?.accountType || selectedType
  );
  const selectedMetaForEditor = getAccountTypeMeta(selectedType);
  const effectiveIsMinor = Boolean(data?.account?.isMinor ?? user?.isMinor);

  const hasAccountChanges = Boolean(
    data &&
      (selectedType !== data.account.accountType ||
        (categoryInput.trim() || null) !== (data.account.accountCategory || null) ||
        (!effectiveIsMinor &&
          publicSummaryToggle !== Boolean(data.account.publicAnalyticsEnabled)))
  );

  const profileUrl = user?.username ? `/profile/${user.username}` : "/";

  return (
    <div className="min-h-screen w-full gs-scroll-clearance">
      {/* 1. Sticky Workspace Top Bar (Single Row, High Contrast, Liquid Glass) */}
      <header className="sticky top-0 z-30 liquid-glass-header border-b border-[var(--lg-border)]">
        <div className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          {/* Left: Back to Profile + Breadcrumb Title */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => navigate(profileUrl)}
              aria-label="Profile dön"
              className="lg-btn-outline w-10 h-10 rounded-full inline-flex items-center justify-center shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-4.5 h-4.5" />
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-[var(--md-sys-color-on-surface-variant)] leading-none">
                <Link
                  to={profileUrl}
                  className="hover:text-[var(--md-sys-color-on-surface)] transition-colors truncate"
                >
                  @{user?.username || "profil"}
                </Link>
                <span aria-hidden="true">/</span>
                <span className="text-[var(--md-sys-color-on-surface)] font-medium whitespace-nowrap">
                  Analiz Stüdyosu
                </span>
              </div>
              <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-[var(--md-sys-color-on-surface)] leading-tight mt-0.5 truncate">
                Analizler
              </h1>
            </div>
          </div>

          {/* Right: Range Selector + Export + Refresh */}
          <div className="flex items-center gap-2 shrink-0">
            <div
              role="group"
              aria-label="Zaman aralığı"
              className="hidden sm:inline-flex items-center p-1 rounded-full bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)]"
            >
              {(
                [
                  { id: "7d", label: "7 Gün" },
                  { id: "30d", label: "30 Gün" },
                  { id: "90d", label: "90 Gün" },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setRange(item.id)}
                  className={cn(
                    "px-3 h-8 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0",
                    range === item.id
                      ? "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] shadow-xs"
                      : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleExportCsv}
              disabled={!data}
              title="CSV olarak indir"
              className="lg-btn-outline h-10 px-3.5 rounded-full inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden md:inline">CSV İndir</span>
            </button>

            <button
              type="button"
              onClick={() => fetchAnalytics(range, true)}
              disabled={refreshing}
              aria-label="Verileri yenile"
              title="Verileri yenile"
              className="lg-btn-outline w-10 h-10 rounded-full inline-flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw
                className={cn("w-4 h-4", (refreshing || loading) && "animate-spin")}
              />
            </button>
          </div>
        </div>
      </header>

      {/* Main Analytics Workspace Container */}
      <div className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
        {/* 2. Creator Identity & Multi-Screen Navigation Strip */}
        <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-[var(--lg-border)]">
          <div className="flex items-center gap-3.5 min-w-0">
            <Avatar
              url={user?.avatarUrl}
              name={user?.displayName || user?.username || "Hesap"}
              size="lg"
              className="w-12 h-12 shrink-0"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--md-sys-color-on-surface-variant)]">
                <span className="inline-flex items-center gap-1 font-semibold text-[var(--md-sys-color-primary)]">
                  <AccountTypeIcon
                    type={data?.account?.accountType || selectedType}
                    className="w-3.5 h-3.5"
                  />
                  <span>{activeAccountMeta.label}</span>
                </span>
                {data?.account?.accountCategory && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{data.account.accountCategory}</span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1">
                  <Lock className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                  <span>Tekil ziyaretçi korumalı</span>
                </span>
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[var(--md-sys-color-on-surface)] mt-0.5 truncate">
                {user?.displayName || user?.username || "Hesap"} Performans Merkezi
              </h2>
            </div>
          </div>

          {/* Mobile Range Switcher */}
          <div className="flex sm:hidden items-center p-1 rounded-full bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] self-start">
            {(
              [
                { id: "7d", label: "7 Gün" },
                { id: "30d", label: "30 Gün" },
                { id: "90d", label: "90 Gün" },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setRange(item.id)}
                className={cn(
                  "px-3 h-9 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap",
                  range === item.id
                    ? "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]"
                    : "text-[var(--md-sys-color-on-surface-variant)]"
                )}
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* 4-Screen Workspace Switcher */}
          <nav
            aria-label="Analiz ekranları"
            className="flex items-center gap-1 p-1 rounded-2xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] overflow-x-auto no-scrollbar max-w-full"
          >
            {SCREEN_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeScreen === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveScreen(tab.id)}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "relative h-10 px-3.5 sm:px-4 rounded-xl text-xs sm:text-[13px] font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0",
                    isActive
                      ? "text-[var(--md-sys-color-on-primary)]"
                      : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
                  )}
                >
                  {isActive && (
                    <motion.span
                      layoutId="analytics-screen-indicator"
                      transition={
                        shouldReduceMotion
                          ? { duration: 0.01 }
                          : { type: "spring", stiffness: 460, damping: 36 }
                      }
                      className="absolute inset-0 rounded-xl bg-[var(--md-sys-color-primary)] shadow-sm z-0"
                    />
                  )}
                  <Icon className="w-4 h-4 relative z-10 shrink-0" />
                  <span className="relative z-10 hidden sm:inline">{tab.label}</span>
                  <span className="relative z-10 sm:hidden">{tab.shortLabel}</span>
                </button>
              );
            })}
          </nav>
        </section>

        {/* 3. Loading Skeleton State */}
        {loading && !data ? (
          <div className="space-y-6" role="status" aria-label="Analizler yükleniyor">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[0, 1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-36 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] animate-pulse"
                />
              ))}
            </div>
            <div className="h-[340px] rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] animate-pulse" />
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-5 h-64 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] animate-pulse" />
              <div className="lg:col-span-7 h-64 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] animate-pulse" />
            </div>
          </div>
        ) : error && !data ? (
          /* 4. Error State */
          <div className="rounded-3xl border border-[var(--md-sys-color-error)]/30 bg-[var(--md-sys-color-surface-container-lowest)] p-10 text-center max-w-lg mx-auto my-8 space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-500/12 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
              <AlertCircle className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-bold text-[var(--md-sys-color-on-surface)]">
                Analiz verilerine ulaşılamadı
              </h3>
              <p className="text-sm text-[var(--md-sys-color-on-surface-variant)]">
                {error}
              </p>
            </div>
            <button
              type="button"
              onClick={() => fetchAnalytics(range)}
              className="lg-btn-primary h-10 px-5 rounded-full text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Tekrar Dene</span>
            </button>
          </div>
        ) : data ? (
          <AnimatePresence mode="wait">
            {/* ============================================================
                SCREEN 1: GENEL BAKIŞ (EXECUTIVE OVERVIEW)
                ============================================================ */}
            {activeScreen === "overview" && (
              <motion.div
                key="screen-overview"
                initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className="space-y-6"
              >
                {/* Top 4 KPI Cards with Real Daily Sparklines */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {[
                    {
                      id: "profileViews" as ChartMetricKey,
                      title: "Tekil Profil Ziyareti",
                      value: data.overview.profileViews.current.toLocaleString("tr-TR"),
                      sub: `Tüm zamanlar: ${data.overview.profileViews.allTime.toLocaleString("tr-TR")}`,
                      delta: data.overview.profileViews.changePct,
                      icon: Eye,
                      color: "#0284c7",
                      spark: data.dailySeries.map((d) => d.profileViews),
                    },
                    {
                      id: "postViews" as ChartMetricKey,
                      title: "Gönderi Görüntülenmesi",
                      value: data.overview.postViews.allTime.toLocaleString("tr-TR"),
                      sub: `Son ${data.periodDays} gün: ${data.overview.postViews.current.toLocaleString("tr-TR")}`,
                      delta: data.overview.postViews.changePct,
                      icon: Compass,
                      color: "#6366f1",
                      spark: data.dailySeries.map((d) => d.postViews),
                    },
                    {
                      id: "interactions" as ChartMetricKey,
                      title: "Toplam Etkileşim",
                      value: data.overview.interactions.allTime.toLocaleString("tr-TR"),
                      sub: `${data.overview.likesReceived.allTime} beğeni · ${data.overview.commentsReceived.allTime} yorum`,
                      delta: data.overview.interactions.changePct,
                      icon: Heart,
                      color: "var(--md-sys-color-primary)",
                      spark: data.dailySeries.map((d) => d.interactions),
                    },
                    {
                      id: "newFollowers" as ChartMetricKey,
                      title: `Yeni Takipçi (${data.periodDays}G)`,
                      value: `+${data.overview.followers.currentNew.toLocaleString("tr-TR")}`,
                      sub: `Toplam takipçi: ${data.overview.followers.allTime.toLocaleString("tr-TR")}`,
                      delta: data.overview.followers.changePct,
                      icon: Users,
                      color: "#10b981",
                      spark: data.dailySeries.map((d) => d.newFollowers),
                    },
                  ].map((kpi) => {
                    const Icon = kpi.icon;
                    const isFocused = activeMetric === kpi.id;
                    return (
                      <button
                        key={kpi.id}
                        type="button"
                        onClick={() => setActiveMetric(kpi.id)}
                        className={cn(
                          "text-left rounded-2xl p-5 bg-[var(--md-sys-color-surface-container-lowest)] border transition-all cursor-pointer flex flex-col justify-between gap-3",
                          isFocused
                            ? "border-[var(--md-sys-color-primary)]/70 ring-1 ring-[var(--md-sys-color-primary)]/25"
                            : "border-[var(--lg-border)] hover:border-[var(--md-sys-color-outline)]"
                        )}
                      >
                        <div className="flex items-center justify-between gap-2 w-full">
                          <span className="text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] truncate">
                            {kpi.title}
                          </span>
                          <Icon className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)] shrink-0" />
                        </div>

                        <div className="flex items-baseline justify-between gap-2 w-full">
                          <span className="text-2xl sm:text-[26px] font-extrabold font-mono tabular-nums tracking-tight text-[var(--md-sys-color-on-surface)]">
                            {kpi.value}
                          </span>
                          {renderDelta(kpi.delta)}
                        </div>

                        <div className="w-full space-y-1.5">
                          <MetricSparkline values={kpi.spark} color={kpi.color} />
                          <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-mono tabular-nums truncate">
                            {kpi.sub}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Primary Interactive Trend Chart Panel */}
                <section className="rounded-2xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container-lowest)] p-5 sm:p-6 space-y-5">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                      <h3 className="text-base font-bold text-[var(--md-sys-color-on-surface)]">
                        Günlük Performans Eğrisi
                      </h3>
                      <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                        Son {data.periodDays} gün · Önceki {data.periodDays} gün ile karşılaştırmalı canlı veritabanı verisi
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {/* Metric Switcher */}
                      <div className="inline-flex items-center p-1 rounded-xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)]">
                        {CHART_METRICS.map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => setActiveMetric(m.id)}
                            className={cn(
                              "px-2.5 sm:px-3 h-8 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap",
                              activeMetric === m.id
                                ? "bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] shadow-xs"
                                : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
                            )}
                          >
                            {m.label}
                          </button>
                        ))}
                      </div>

                      {/* Area / Bar Mode Switcher */}
                      <div className="inline-flex items-center p-1 rounded-xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)]">
                        <button
                          type="button"
                          onClick={() => setChartMode("area")}
                          aria-label="Alan grafiği"
                          title="Alan grafiği"
                          className={cn(
                            "w-8 h-8 rounded-lg inline-flex items-center justify-center transition-colors cursor-pointer",
                            chartMode === "area"
                              ? "bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-primary)] shadow-xs"
                              : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
                          )}
                        >
                          <LineChart className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setChartMode("bar")}
                          aria-label="Çubuk grafiği"
                          title="Çubuk grafiği"
                          className={cn(
                            "w-8 h-8 rounded-lg inline-flex items-center justify-center transition-colors cursor-pointer",
                            chartMode === "bar"
                              ? "bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-primary)] shadow-xs"
                              : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
                          )}
                        >
                          <BarChart2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>

                  <InteractiveTrendChart
                    series={data.dailySeries}
                    metric={activeMetric}
                    chartMode={chartMode}
                    metricLabel={activeMetricMeta.label}
                    accentColor={activeMetricMeta.color}
                  />
                </section>

                {/* Bottom 2-Column Split: Engagement Rate Gauge + Top Performing Snapshot */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                  {/* Left: Engagement Rate & Interaction Composition */}
                  <section className="lg:col-span-5 rounded-2xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container-lowest)] p-5 sm:p-6 flex flex-col justify-between gap-5">
                    <div>
                      <h3 className="text-base font-bold text-[var(--md-sys-color-on-surface)]">
                        Etkileşim Dönüşümü
                      </h3>
                      <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                        Organik erişimin beğeni, yorum ve kayda dönüşüm oranı
                      </p>
                    </div>

                    <div className="flex items-center gap-5">
                      <RadialProgressRing
                        value={data.overview.engagementRate}
                        max={100}
                        size={116}
                        strokeWidth={10}
                        color="var(--md-sys-color-primary)"
                        centerValue={`%${data.overview.engagementRate}`}
                        centerLabel="Oran"
                      />

                      <div className="flex-1 divide-y divide-[var(--lg-border)] text-xs">
                        <div className="flex items-center justify-between py-2">
                          <span className="text-[var(--md-sys-color-on-surface-variant)]">
                            Beğeniler
                          </span>
                          <span className="font-mono font-bold tabular-nums text-[var(--md-sys-color-on-surface)]">
                            {data.overview.likesReceived.allTime.toLocaleString("tr-TR")}
                          </span>
                        </div>
                        <div className="flex items-center justify-between py-2">
                          <span className="text-[var(--md-sys-color-on-surface-variant)]">
                            Yorumlar
                          </span>
                          <span className="font-mono font-bold tabular-nums text-[var(--md-sys-color-on-surface)]">
                            {data.overview.commentsReceived.allTime.toLocaleString("tr-TR")}
                          </span>
                        </div>
                        <div className="flex items-center justify-between py-2">
                          <span className="text-[var(--md-sys-color-on-surface-variant)]">
                            Kaydedilmeler
                          </span>
                          <span className="font-mono font-bold tabular-nums text-[var(--md-sys-color-on-surface)]">
                            {data.overview.bookmarksReceived.allTime.toLocaleString("tr-TR")}
                          </span>
                        </div>
                        <div className="flex items-center justify-between py-2">
                          <span className="text-[var(--md-sys-color-on-surface-variant)]">
                            Proje Etkileşimi
                          </span>
                          <span className="font-mono font-bold tabular-nums text-[var(--md-sys-color-on-surface)]">
                            {data.overview.projectInteractions.allTime.toLocaleString("tr-TR")}
                          </span>
                        </div>
                      </div>
                    </div>
                  </section>

                  {/* Right: Top Content Quick Table */}
                  <section className="lg:col-span-7 rounded-2xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container-lowest)] p-5 sm:p-6 flex flex-col justify-between gap-4">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <h3 className="text-base font-bold text-[var(--md-sys-color-on-surface)]">
                          Öne Çıkan İçerikler
                        </h3>
                        <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                          Etkileşim skoruna göre en güçlü paylaşımların
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveScreen("content")}
                        className="lg-btn-outline h-9 px-3.5 rounded-full text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <span>Tümünü İncele</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {data.topPosts.length === 0 && data.topProjects.length === 0 ? (
                      <div className="py-8 text-center space-y-3">
                        <p className="text-sm text-[var(--md-sys-color-on-surface-variant)]">
                          Henüz analiz edilecek herkese açık gönderin veya projen yok.
                        </p>
                        <button
                          type="button"
                          onClick={() => navigate("/create")}
                          className="lg-btn-primary h-10 px-5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Plus className="w-4 h-4" />
                          <span>İlk Gönderini Oluştur</span>
                        </button>
                      </div>
                    ) : (
                      <div className="divide-y divide-[var(--lg-border)]">
                        {data.topPosts.slice(0, 4).map((post, idx) => (
                          <Link
                            key={post.publicId || post.id}
                            to={`/post/${post.publicId || post.id}`}
                            className="flex items-center justify-between gap-4 py-3 hover:bg-[var(--md-sys-color-surface-container)]/50 -mx-2 px-2 rounded-xl transition-colors group"
                          >
                            <div className="flex items-center gap-3 min-w-0 flex-1">
                              <span className="w-6 text-xs font-mono font-bold tabular-nums text-[var(--md-sys-color-primary)] shrink-0">
                                0{idx + 1}
                              </span>
                              <div className="min-w-0">
                                <p className="text-sm font-medium text-[var(--md-sys-color-on-surface)] group-hover:text-[var(--md-sys-color-primary)] transition-colors truncate">
                                  {post.content ||
                                    (post.hasMedia
                                      ? "Medya paylaşımlı gönderi"
                                      : "Gönderi")}
                                </p>
                                <p className="text-[11px] font-mono tabular-nums text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                                  {post.viewCount} görüntülenme · {post.likeCount} beğeni ·{" "}
                                  {post.commentCount} yorum · {post.bookmarkCount} kayıt
                                </p>
                              </div>
                            </div>
                            <ArrowUpRight className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)] group-hover:text-[var(--md-sys-color-primary)] shrink-0 transition-colors" />
                          </Link>
                        ))}
                      </div>
                    )}
                  </section>
                </div>
              </motion.div>
            )}

            {/* ============================================================
                SCREEN 2: İÇERİK PERFORMANSI (CONTENT INTELLIGENCE)
                ============================================================ */}
            {activeScreen === "content" && (
              <motion.div
                key="screen-content"
                initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className="space-y-6"
              >
                {/* Format Breakdown Donut + Content Summary Stats */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                  <section className="lg:col-span-7 rounded-2xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container-lowest)] p-5 sm:p-6 space-y-5">
                    <div>
                      <h3 className="text-base font-bold text-[var(--md-sys-color-on-surface)]">
                        İçerik Formatı Dağılımı
                      </h3>
                      <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                        Profilinde ürettiğin gönderi, proje ve hikâye türlerinin payı
                      </p>
                    </div>
                    <ContentDonutChart segments={donutSegments} />
                  </section>

                  <section className="lg:col-span-5 rounded-2xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container-lowest)] p-5 sm:p-6 flex flex-col justify-between gap-4">
                    <div>
                      <h3 className="text-base font-bold text-[var(--md-sys-color-on-surface)]">
                        İçerik Etki Özeti
                      </h3>
                      <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                        Gönderi başına ortalama okuma ve proje etkileşim dağılımı
                      </p>
                    </div>

                    <div className="divide-y divide-[var(--lg-border)]">
                      {[
                        {
                          label: "Toplam Onaylı Gönderi",
                          val: data.contentBreakdown.totalPosts.toLocaleString("tr-TR"),
                        },
                        {
                          label: "Gönderi Başına Ort. Okuma",
                          val: (
                            data.contentBreakdown.totalPosts > 0
                              ? Math.round(
                                  data.overview.postViews.allTime /
                                    data.contentBreakdown.totalPosts
                                )
                              : 0
                          ).toLocaleString("tr-TR"),
                        },
                        {
                          label: "Toplam Proje Beğenisi",
                          val: data.overview.projectInteractions.likesAllTime.toLocaleString(
                            "tr-TR"
                          ),
                        },
                        {
                          label: "Proje Değerlendirme / Yorum",
                          val: data.overview.projectInteractions.commentsAllTime.toLocaleString(
                            "tr-TR"
                          ),
                        },
                        {
                          label: "Kaydedilen Gönderiler",
                          val: data.overview.bookmarksReceived.allTime.toLocaleString("tr-TR"),
                        },
                      ].map((row) => (
                        <div
                          key={row.label}
                          className="flex items-center justify-between py-2.5 text-xs sm:text-[13px]"
                        >
                          <span className="text-[var(--md-sys-color-on-surface-variant)]">
                            {row.label}
                          </span>
                          <span className="font-mono font-bold tabular-nums text-[var(--md-sys-color-on-surface)]">
                            {row.val}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => navigate("/create")}
                        className="lg-btn-primary flex-1 h-10 px-4 rounded-full text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Yeni Gönderi</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate("/projects")}
                        className="lg-btn-outline h-10 px-4 rounded-full text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <Code2 className="w-4 h-4" />
                        <span>Projeler</span>
                      </button>
                    </div>
                  </section>
                </div>

                {/* High-Density Filterable & Sortable Top Content Data Table */}
                <section className="rounded-2xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container-lowest)] overflow-hidden">
                  <div className="p-5 sm:p-6 border-b border-[var(--lg-border)] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div>
                      <h3 className="text-base font-bold text-[var(--md-sys-color-on-surface)]">
                        İçerik Performans Tablosu
                      </h3>
                      <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                        Gönderi ve projelerini görüntülenme, beğeni, yorum ve etkileşim skoruna göre karşılaştır
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {/* Live Search Input */}
                      <div className="relative flex-1 sm:flex-none sm:w-56">
                        <Search className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="search"
                          value={contentQuery}
                          onChange={(e) => setContentQuery(e.target.value)}
                          placeholder="İçerik ara..."
                          className="w-full h-9 pl-9 pr-3 rounded-xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] text-xs text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                        />
                      </div>

                      {/* Kind Filter */}
                      <div className="inline-flex items-center p-1 rounded-xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)]">
                        {(
                          [
                            { id: "all", label: "Tümü" },
                            { id: "posts", label: "Gönderiler" },
                            { id: "projects", label: "Projeler" },
                          ] as const
                        ).map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => setContentFilter(f.id)}
                            className={cn(
                              "px-2.5 h-7 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap",
                              contentFilter === f.id
                                ? "bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] shadow-xs"
                                : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
                            )}
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>

                      {/* Sort Selector */}
                      <select
                        aria-label="Sıralama ölçütü"
                        value={contentSort}
                        onChange={(e) => setContentSort(e.target.value as any)}
                        className="h-9 px-3 rounded-xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] text-xs font-semibold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)] cursor-pointer"
                      >
                        <option value="score">Skora Göre</option>
                        <option value="views">Görüntülenmeye Göre</option>
                        <option value="likes">Beğeniye Göre</option>
                        <option value="comments">Yoruma Göre</option>
                      </select>
                    </div>
                  </div>

                  {unifiedContentRows.length === 0 ? (
                    <div className="p-10 text-center space-y-3">
                      <p className="text-sm font-medium text-[var(--md-sys-color-on-surface-variant)]">
                        {contentQuery.trim()
                          ? `"${contentQuery}" aramasına uygun içerik bulunamadı.`
                          : "Bu kategoride henüz analiz edilecek içerik bulunmuyor."}
                      </p>
                      {!contentQuery.trim() && (
                        <button
                          type="button"
                          onClick={() => navigate("/create")}
                          className="lg-btn-primary h-10 px-5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Plus className="w-4 h-4" />
                          <span>İçerik Oluştur</span>
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container-low)]/70 text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                            <th className="py-3 pl-5 pr-3 w-10">#</th>
                            <th className="py-3 px-3">İçerik</th>
                            <th className="py-3 px-3 text-right whitespace-nowrap">Görüntülenme</th>
                            <th className="py-3 px-3 text-right whitespace-nowrap">Beğeni</th>
                            <th className="py-3 px-3 text-right whitespace-nowrap">Yorum</th>
                            <th className="py-3 px-3 text-right whitespace-nowrap">Kayıt</th>
                            <th className="py-3 pl-3 pr-5 text-right whitespace-nowrap">Skor</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--lg-border)] text-xs sm:text-[13px]">
                          {unifiedContentRows.map((row, index) => (
                            <tr
                              key={row.id}
                              onClick={() => navigate(row.href)}
                              className="hover:bg-[var(--md-sys-color-surface-container)]/50 transition-colors cursor-pointer group"
                            >
                              <td className="py-3.5 pl-5 pr-3 font-mono font-bold tabular-nums text-[var(--md-sys-color-on-surface-variant)]">
                                {String(index + 1).padStart(2, "0")}
                              </td>
                              <td className="py-3.5 px-3 max-w-[340px]">
                                <div className="font-semibold text-[var(--md-sys-color-on-surface)] group-hover:text-[var(--md-sys-color-primary)] transition-colors truncate">
                                  {row.title}
                                </div>
                                <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5 flex items-center gap-1.5">
                                  <span>{row.subtitle}</span>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono tabular-nums">
                                    {new Date(row.createdAt).toLocaleDateString("tr-TR")}
                                  </span>
                                </div>
                              </td>
                              <td className="py-3.5 px-3 text-right font-mono tabular-nums text-[var(--md-sys-color-on-surface)]">
                                {row.kind === "project" ? "—" : row.views.toLocaleString("tr-TR")}
                              </td>
                              <td className="py-3.5 px-3 text-right font-mono tabular-nums text-[var(--md-sys-color-on-surface)]">
                                {row.likes.toLocaleString("tr-TR")}
                              </td>
                              <td className="py-3.5 px-3 text-right font-mono tabular-nums text-[var(--md-sys-color-on-surface)]">
                                {row.comments.toLocaleString("tr-TR")}
                              </td>
                              <td className="py-3.5 px-3 text-right font-mono tabular-nums text-[var(--md-sys-color-on-surface)]">
                                {row.kind === "project"
                                  ? "—"
                                  : row.bookmarks.toLocaleString("tr-TR")}
                              </td>
                              <td className="py-3.5 pl-3 pr-5 text-right font-mono font-bold tabular-nums text-[var(--md-sys-color-primary)]">
                                {row.score.toLocaleString("tr-TR")}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              </motion.div>
            )}

            {/* ============================================================
                SCREEN 3: KİTLE VE BÜYÜME (AUDIENCE & GROWTH MOMENTUM)
                ============================================================ */}
            {activeScreen === "audience" && (
              <motion.div
                key="screen-audience"
                initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className="space-y-6"
              >
                {/* Period-over-Period Comparison Matrix */}
                <section className="rounded-2xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container-lowest)] p-5 sm:p-6 space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h3 className="text-base font-bold text-[var(--md-sys-color-on-surface)]">
                        Dönemsel Büyüme Karşılaştırması
                      </h3>
                      <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                        Son {data.periodDays} gün ile bir önceki {data.periodDays} günlük dönemin yan yana performansı
                      </p>
                    </div>
                    <div className="flex items-center gap-4 text-xs text-[var(--md-sys-color-on-surface-variant)]">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-[var(--md-sys-color-primary)]" />
                        Bu Dönem
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-[var(--md-sys-color-surface-container-highest)]" />
                        Önceki Dönem
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {[
                      {
                        label: "Tekil Profil Ziyareti",
                        curr: data.overview.profileViews.current,
                        prev: data.overview.profileViews.previous,
                        delta: data.overview.profileViews.changePct,
                      },
                      {
                        label: "Gönderi Görüntülenmesi",
                        curr: data.overview.postViews.current,
                        prev: data.overview.postViews.previous,
                        delta: data.overview.postViews.changePct,
                      },
                      {
                        label: "Toplam Etkileşim",
                        curr: data.overview.interactions.current,
                        prev: data.overview.interactions.previous,
                        delta: data.overview.interactions.changePct,
                      },
                      {
                        label: "Yeni Takipçi Kazanımı",
                        curr: data.overview.followers.currentNew,
                        prev: data.overview.followers.previousNew,
                        delta: data.overview.followers.changePct,
                      },
                    ].map((item) => {
                      const denom = Math.max(1, item.curr, item.prev);
                      const currPct = Math.round((item.curr / denom) * 100);
                      const prevPct = Math.round((item.prev / denom) * 100);
                      return (
                        <div
                          key={item.label}
                          className="p-4 rounded-2xl bg-[var(--md-sys-color-surface-container-low)]/60 border border-[var(--lg-border)] space-y-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                              {item.label}
                            </span>
                            {renderDelta(item.delta)}
                          </div>

                          <div className="space-y-2">
                            <div className="space-y-1">
                              <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                                <span className="text-[var(--md-sys-color-on-surface-variant)]">
                                  Son {data.periodDays} gün
                                </span>
                                <span className="font-bold text-[var(--md-sys-color-on-surface)]">
                                  {item.curr.toLocaleString("tr-TR")}
                                </span>
                              </div>
                              <div className="h-2 rounded-full bg-[var(--md-sys-color-surface-container-high)] overflow-hidden">
                                <div
                                  style={{ width: `${Math.max(item.curr > 0 ? 6 : 0, currPct)}%` }}
                                  className="h-full rounded-full bg-[var(--md-sys-color-primary)] transition-all duration-500"
                                />
                              </div>
                            </div>

                            <div className="space-y-1">
                              <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                                <span className="text-[var(--md-sys-color-on-surface-variant)]">
                                  Önceki {data.periodDays} gün
                                </span>
                                <span className="text-[var(--md-sys-color-on-surface-variant)]">
                                  {item.prev.toLocaleString("tr-TR")}
                                </span>
                              </div>
                              <div className="h-2 rounded-full bg-[var(--md-sys-color-surface-container-high)] overflow-hidden">
                                <div
                                  style={{ width: `${Math.max(item.prev > 0 ? 6 : 0, prevPct)}%` }}
                                  className="h-full rounded-full bg-[var(--md-sys-color-outline)]/55 transition-all duration-500"
                                />
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>

                {/* Bottom 2-Column Split: Weekday Activity Rhythm + Reach-to-Save Funnel */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                  {/* Weekday Activity Rhythm */}
                  <section className="lg:col-span-7 rounded-2xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container-lowest)] p-5 sm:p-6 space-y-5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="text-base font-bold text-[var(--md-sys-color-on-surface)]">
                          Haftalık Aktivite Ritmi
                        </h3>
                        <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                          Son {data.periodDays} günde gün bazında en yüksek görüntülenme ve etkileşim yoğunluğu
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] block">
                          En Yoğun Gün
                        </span>
                        <span className="text-sm font-extrabold text-[var(--md-sys-color-primary)] inline-flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5" />
                          {weekdayRhythm.peakBucket.day}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-7 gap-2 sm:gap-3 pt-2 items-end h-48">
                      {weekdayRhythm.buckets.map((b) => {
                        const total = b.interactions + b.views;
                        const heightPct =
                          total > 0
                            ? Math.max(14, Math.round((total / weekdayRhythm.maxActivity) * 100))
                            : 6;
                        const isPeak =
                          total > 0 && b.day === weekdayRhythm.peakBucket.day;

                        return (
                          <div
                            key={b.day}
                            className="h-full flex flex-col items-center justify-end gap-2 group"
                          >
                            <span className="text-[11px] font-mono tabular-nums font-semibold text-[var(--md-sys-color-on-surface-variant)] group-hover:text-[var(--md-sys-color-on-surface)]">
                              {total}
                            </span>
                            <div className="w-full flex-1 flex items-end justify-center">
                              <div
                                style={{ height: `${heightPct}%` }}
                                className={cn(
                                  "w-full max-w-[38px] rounded-t-xl transition-all duration-300",
                                  isPeak
                                    ? "bg-[var(--md-sys-color-primary)]"
                                    : total > 0
                                    ? "bg-[var(--md-sys-color-primary)]/40 group-hover:bg-[var(--md-sys-color-primary)]/65"
                                    : "bg-[var(--md-sys-color-surface-container-high)]"
                                )}
                              />
                            </div>
                            <span
                              className={cn(
                                "text-xs font-semibold",
                                isPeak
                                  ? "text-[var(--md-sys-color-primary)]"
                                  : "text-[var(--md-sys-color-on-surface-variant)]"
                              )}
                            >
                              {b.day}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </section>

                  {/* Organic Interaction Funnel */}
                  <section className="lg:col-span-5 rounded-2xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container-lowest)] p-5 sm:p-6 space-y-5">
                    <div>
                      <h3 className="text-base font-bold text-[var(--md-sys-color-on-surface)]">
                        Etkileşim Hunisi
                      </h3>
                      <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                        Tüm zamanlardaki erişimden kalıcı kayda kadar dönüşüm adımları
                      </p>
                    </div>

                    <div className="space-y-3.5">
                      {(() => {
                        const reach =
                          data.overview.postViews.allTime +
                          data.overview.profileViews.allTime;
                        const steps = [
                          {
                            label: "Toplam Organik Erişim",
                            val: reach,
                            color: "bg-[var(--md-sys-color-primary)]",
                          },
                          {
                            label: "Tekil Profil Ziyareti",
                            val: data.overview.profileViews.allTime,
                            color: "bg-sky-500",
                          },
                          {
                            label: "Beğeni & Yorum Etkileşimi",
                            val:
                              data.overview.likesReceived.allTime +
                              data.overview.commentsReceived.allTime,
                            color: "bg-indigo-500",
                          },
                          {
                            label: "Kalıcı Kaydedilme",
                            val: data.overview.bookmarksReceived.allTime,
                            color: "bg-emerald-500",
                          },
                        ];
                        const base = Math.max(1, reach);

                        return steps.map((step) => {
                          const pct = Math.min(100, Math.round((step.val / base) * 100));
                          return (
                            <div key={step.label} className="space-y-1.5">
                              <div className="flex items-center justify-between text-xs">
                                <span className="font-medium text-[var(--md-sys-color-on-surface)]">
                                  {step.label}
                                </span>
                                <span className="font-mono font-bold tabular-nums text-[var(--md-sys-color-on-surface)]">
                                  {step.val.toLocaleString("tr-TR")}
                                </span>
                              </div>
                              <div className="h-2.5 rounded-full bg-[var(--md-sys-color-surface-container-high)] overflow-hidden">
                                <div
                                  style={{ width: `${Math.max(step.val > 0 ? 5 : 0, pct)}%` }}
                                  className={cn("h-full rounded-full transition-all duration-500", step.color)}
                                />
                              </div>
                            </div>
                          );
                        });
                      })()}
                    </div>
                  </section>
                </div>
              </motion.div>
            )}

            {/* ============================================================
                SCREEN 4: HESAP VE GÜVENLİK (ACCOUNT TYPE & SECURITY AUDIT)
                ============================================================ */}
            {activeScreen === "account" && (
              <motion.div
                key="screen-account"
                initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className="space-y-6"
              >
                {/* Account Type & Specialization Configuration */}
                <section className="rounded-2xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container-lowest)] p-5 sm:p-6 space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h3 className="text-base font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2">
                        <SlidersHorizontal className="w-4.5 h-4.5 text-[var(--md-sys-color-primary)]" />
                        <span>Hesap Türü ve Üretici Kimliği</span>
                      </h3>
                      <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                        Profilinde görünen üretici statünü, uzmanlık alanını ve analiz görünürlüğünü yönet
                      </p>
                    </div>

                    {effectiveIsMinor && (
                      <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
                        <ShieldCheck className="w-4 h-4 shrink-0" />
                        <span>10 Ekim 2026 Genç Koruması Aktif</span>
                      </div>
                    )}
                  </div>

                  {/* Account Type Selection Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {ACCOUNT_TYPE_OPTIONS.map((opt) => {
                      const isDisabledForMinor = effectiveIsMinor && !opt.allowMinor;
                      const isSelected = selectedType === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={isDisabledForMinor}
                          onClick={() => {
                            setSelectedType(opt.id);
                            if (
                              !categoryInput ||
                              ACCOUNT_TYPE_OPTIONS.some((o) =>
                                o.defaultCategories.includes(categoryInput)
                              )
                            ) {
                              setCategoryInput(opt.defaultCategories[0] || "");
                            }
                          }}
                          className={cn(
                            "text-left p-4 rounded-2xl border transition-all cursor-pointer",
                            isSelected
                              ? "border-[var(--md-sys-color-primary)] bg-[var(--md-sys-color-primary-container)]/30 ring-1 ring-[var(--md-sys-color-primary)]"
                              : isDisabledForMinor
                              ? "border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container-low)]/50 opacity-55 cursor-not-allowed"
                              : "border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container-low)]/60 hover:border-[var(--md-sys-color-outline)]"
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <AccountTypeIcon
                                type={opt.id}
                                className="w-4.5 h-4.5 text-[var(--md-sys-color-primary)] shrink-0"
                              />
                              <span className="text-sm font-bold text-[var(--md-sys-color-on-surface)] truncate">
                                {opt.label}
                              </span>
                            </div>
                            {isSelected && (
                              <CheckCircle2 className="w-4.5 h-4.5 text-[var(--md-sys-color-primary)] shrink-0" />
                            )}
                          </div>
                          <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-1.5 leading-relaxed line-clamp-2">
                            {opt.tagline}
                          </p>
                          {isDisabledForMinor && (
                            <p className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 mt-2">
                              18+ Kurumsal / Kulüp Hesabı
                            </p>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* Specialization Tag + Public Summary Toggle */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 pt-2 border-t border-[var(--lg-border)]">
                    <div className="space-y-2.5">
                      <label
                        htmlFor="analytics-category-input"
                        className="block text-xs font-bold text-[var(--md-sys-color-on-surface)]"
                      >
                        Uzmanlık / Alan Etiketi (İsteğe Bağlı)
                      </label>
                      <input
                        id="analytics-category-input"
                        type="text"
                        maxLength={60}
                        value={categoryInput}
                        onChange={(e) => setCategoryInput(e.target.value)}
                        placeholder="Örn: Full-Stack Geliştirici, TEKNOFEST İHA Takımı..."
                        className="w-full h-11 px-4 rounded-xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface)] text-sm text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                      />
                      <div className="flex flex-wrap gap-1.5">
                        {selectedMetaForEditor.defaultCategories.map((suggestion) => (
                          <button
                            key={suggestion}
                            type="button"
                            onClick={() => setCategoryInput(suggestion)}
                            className={cn(
                              "text-xs px-3 py-1.5 rounded-xl border transition-colors cursor-pointer",
                              categoryInput === suggestion
                                ? "border-[var(--md-sys-color-primary)] bg-[var(--md-sys-color-primary-container)]/40 text-[var(--md-sys-color-on-surface)] font-semibold"
                                : "border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
                            )}
                          >
                            {suggestion}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="rounded-2xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container-low)]/60 p-4 flex flex-col justify-between gap-4">
                      <label className="flex items-start justify-between gap-4 cursor-pointer">
                        <div>
                          <p className="text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                            Herkese Açık Üretici Etki Özeti
                          </p>
                          <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-1 leading-relaxed">
                            {effectiveIsMinor
                              ? "10 Ekim 2026 Çocuk Güvenliği Yönetmeliği gereğince 15–18 yaş genç hesaplarında analizler yalnızca hesap sahibine özeldir."
                              : "Açıldığında ziyaretçiler profilinde yalnızca toplam görüntülenme ve beğeni özetini görür; detaylı grafikler ve güvenlik verileri gizli kalır."}
                          </p>
                        </div>
                        <input
                          type="checkbox"
                          disabled={effectiveIsMinor}
                          checked={!effectiveIsMinor && publicSummaryToggle}
                          onChange={(e) => setPublicSummaryToggle(e.target.checked)}
                          className="w-5 h-5 accent-[var(--md-sys-color-primary)] rounded mt-0.5 shrink-0 cursor-pointer disabled:cursor-not-allowed"
                        />
                      </label>

                      <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--lg-border)]">
                        <button
                          type="button"
                          disabled={savingAccountType || !hasAccountChanges}
                          onClick={handleSaveAccountType}
                          className="lg-btn-primary h-10 px-5 rounded-full text-xs font-semibold cursor-pointer disabled:opacity-50 whitespace-nowrap"
                        >
                          {savingAccountType
                            ? "Kaydediliyor..."
                            : "Değişiklikleri Kaydet"}
                        </button>
                      </div>
                    </div>
                  </div>
                </section>

                {/* Security & Account Health Audit */}
                <section className="rounded-2xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container-lowest)] p-5 sm:p-6 space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-5 pb-5 border-b border-[var(--lg-border)]">
                    <RadialProgressRing
                      value={data.securityHealth.score}
                      max={100}
                      size={108}
                      strokeWidth={9}
                      color={
                        data.securityHealth.score >= 80
                          ? "#10b981"
                          : data.securityHealth.score >= 55
                          ? "#d97706"
                          : "#dc2626"
                      }
                      centerValue={`${data.securityHealth.score}`}
                      centerLabel="/ 100 Puan"
                    />

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base sm:text-lg font-bold text-[var(--md-sys-color-on-surface)]">
                          Güvenlik ve Hesap Sağlığı Denetimi
                        </h3>
                        <span className="text-xs text-[var(--md-sys-color-outline)]" aria-hidden="true">
                          ·
                        </span>
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 text-xs font-bold",
                            data.securityHealth.score >= 80
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "text-amber-600 dark:text-amber-400"
                          )}
                        >
                          {data.securityHealth.score >= 80 ? (
                            <ShieldCheck className="w-4 h-4" />
                          ) : (
                            <ShieldAlert className="w-4 h-4" />
                          )}
                          <span>{data.securityHealth.level}</span>
                        </span>
                      </div>
                      <p className="text-xs sm:text-sm text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                        KVKK, iki aşamalı oturum güvenliği ve 10 Ekim 2026 çocuk güvenliği uyumluluk kontrol listesi.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {data.securityHealth.checklist.map((item) => {
                      const targetHref =
                        item.actionPath === "edit_profile"
                          ? profileUrl
                          : item.actionPath;
                      return (
                        <div
                          key={item.id}
                          className="flex items-start justify-between gap-3 p-4 rounded-2xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container-low)]/60"
                        >
                          <div className="flex items-start gap-3 min-w-0">
                            <CheckCircle2
                              className={cn(
                                "w-4.5 h-4.5 mt-0.5 shrink-0",
                                item.completed
                                  ? "text-emerald-600 dark:text-emerald-400"
                                  : "text-[var(--md-sys-color-outline)]"
                              )}
                            />
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                                {item.title}
                              </p>
                              <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-1 leading-relaxed">
                                {item.description}
                              </p>
                            </div>
                          </div>

                          <Link
                            to={targetHref}
                            className="lg-btn-outline h-8 px-3 rounded-full text-xs font-semibold inline-flex items-center gap-1 shrink-0 whitespace-nowrap"
                          >
                            <span>{item.actionLabel}</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                          </Link>
                        </div>
                      );
                    })}
                  </div>
                </section>
              </motion.div>
            )}
          </AnimatePresence>
        ) : null}
      </div>
    </div>
  );
}

export default Analytics;
