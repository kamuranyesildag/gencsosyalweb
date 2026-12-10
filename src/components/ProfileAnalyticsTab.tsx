import React, { useEffect, useState, useCallback } from "react";
import { Link } from "react-router";
import {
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
  Building2,
  Rocket,
  UserCheck,
  Lock,
  CheckCircle2,
  ChevronRight,
  SlidersHorizontal,
  Layers,
  ExternalLink,
  AlertCircle,
} from "lucide-react";
import { api } from "../lib/api";
import {
  ACCOUNT_TYPE_OPTIONS,
  AccountTypeKey,
  getAccountTypeMeta,
} from "../constants/accountTypes";

interface AnalyticsResponseData {
  range: "7d" | "30d" | "90d";
  periodDays: number;
  account: {
    accountType: AccountTypeKey;
    accountCategory: string | null;
    publicAnalyticsEnabled: boolean;
    isMinor: boolean;
    isPrivate: boolean;
    isVerified: boolean;
  };
  overview: {
    profileViews: { current: number; previous: number; allTime: number; changePct: number };
    postViews: { current: number; previous: number; allTime: number; changePct: number };
    interactions: { current: number; previous: number; allTime: number; changePct: number };
    likesReceived: { current: number; previous: number; allTime: number; changePct: number };
    commentsReceived: { current: number; previous: number; allTime: number; changePct: number };
    bookmarksReceived: { current: number; allTime: number };
    projectInteractions: {
      current: number;
      allTime: number;
      likesAllTime: number;
      commentsAllTime: number;
    };
    followers: { currentNew: number; previousNew: number; allTime: number; changePct: number };
    engagementRate: number;
  };
  dailySeries: Array<{
    date: string;
    label: string;
    profileViews: number;
    postViews: number;
    interactions: number;
    newFollowers: number;
  }>;
  contentBreakdown: {
    totalPosts: number;
    normalPosts: number;
    mediaPosts: number;
    pollPosts: number;
    projects: number;
    storiesAndHighlights: number;
  };
  topPosts: Array<{
    id: number;
    content: string;
    postType: string;
    hasMedia: boolean;
    viewCount: number;
    likeCount: number;
    commentCount: number;
    bookmarkCount: number;
    score: number;
    createdAt: string;
  }>;
  topProjects: Array<{
    id: number;
    title: string;
    category: string;
    status: string;
    likeCount: number;
    commentCount: number;
    score: number;
    createdAt: string;
  }>;
  securityHealth: {
    score: number;
    level: string;
    twoFactorEnabled: boolean;
    isMinor: boolean;
    checklist: Array<{
      id: string;
      title: string;
      description: string;
      completed: boolean;
      actionLabel: string;
      actionPath: string;
    }>;
  };
}

interface ProfileAnalyticsTabProps {
  currentAccountType?: string | null;
  currentAccountCategory?: string | null;
  currentPublicAnalyticsEnabled?: boolean;
  isMinor?: boolean;
  onAccountTypeUpdated?: (payload: {
    accountType: AccountTypeKey;
    accountCategory: string | null;
    publicAnalyticsEnabled: boolean;
  }) => void;
  onOpenEditProfile?: () => void;
}

export function AccountTypeIcon({
  type,
  className = "w-4 h-4",
}: {
  type?: string | null;
  className?: string;
}) {
  const key = String(type || "PERSONAL").toUpperCase();
  switch (key) {
    case "DEVELOPER":
      return <Code2 className={className} />;
    case "CREATOR":
      return <Sparkles className={className} />;
    case "COMMUNITY_CLUB":
      return <Building2 className={className} />;
    case "TEAM_ORG":
      return <Rocket className={className} />;
    default:
      return <UserCheck className={className} />;
  }
}

export const ProfileAnalyticsTab: React.FC<ProfileAnalyticsTabProps> = ({
  currentAccountType = "PERSONAL",
  currentAccountCategory = null,
  currentPublicAnalyticsEnabled = false,
  isMinor = false,
  onAccountTypeUpdated,
  onOpenEditProfile,
}) => {
  const [range, setRange] = useState<"7d" | "30d" | "90d">("30d");
  const [data, setData] = useState<AnalyticsResponseData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Chart metric selector
  const [activeChartMetric, setActiveChartMetric] = useState<
    "interactions" | "profileViews" | "postViews" | "newFollowers"
  >("interactions");

  // Account type switcher editor state
  const [showTypeEditor, setShowTypeEditor] = useState<boolean>(false);
  const [selectedType, setSelectedType] = useState<AccountTypeKey>(
    (String(currentAccountType || "PERSONAL").toUpperCase() as AccountTypeKey) || "PERSONAL"
  );
  const [categoryInput, setCategoryInput] = useState<string>(currentAccountCategory || "");
  const [publicSummaryToggle, setPublicSummaryToggle] = useState<boolean>(
    Boolean(currentPublicAnalyticsEnabled && !isMinor)
  );
  const [savingAccountType, setSavingAccountType] = useState<boolean>(false);
  const [saveFeedback, setSaveFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const fetchAnalytics = useCallback(async (selectedRange: "7d" | "30d" | "90d") => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get(`/users/me/analytics?range=${selectedRange}`);
      const payload = res.data?.data as AnalyticsResponseData;
      setData(payload);
      if (payload?.account) {
        setSelectedType(payload.account.accountType || "PERSONAL");
        setCategoryInput(payload.account.accountCategory || "");
        setPublicSummaryToggle(Boolean(payload.account.publicAnalyticsEnabled));
      }
    } catch (err: any) {
      setError(
        err?.response?.data?.error?.message ||
          "Analiz verileri yüklenirken bir sorun oluştu."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAnalytics(range);
  }, [range, fetchAnalytics]);

  const handleSaveAccountType = async () => {
    setSavingAccountType(true);
    setSaveFeedback(null);
    try {
      const cleanCat = categoryInput.trim().slice(0, 60) || null;
      const res = await api.put("/users/me/account-type", {
        accountType: selectedType,
        accountCategory: cleanCat,
        publicAnalyticsEnabled: isMinor ? false : publicSummaryToggle,
      });
      const updated = res.data?.data;
      setSaveFeedback({
        type: "success",
        text: updated?.message || "Hesap türü başarıyla güncellendi.",
      });
      if (data) {
        setData({
          ...data,
          account: {
            ...data.account,
            accountType: selectedType,
            accountCategory: cleanCat,
            publicAnalyticsEnabled: isMinor ? false : publicSummaryToggle,
          },
        });
      }
      onAccountTypeUpdated?.({
        accountType: selectedType,
        accountCategory: cleanCat,
        publicAnalyticsEnabled: isMinor ? false : publicSummaryToggle,
      });
      setTimeout(() => {
        setShowTypeEditor(false);
        setSaveFeedback(null);
      }, 900);
    } catch (err: any) {
      setSaveFeedback({
        type: "error",
        text:
          err?.response?.data?.error?.message ||
          "Hesap türü güncellenemedi. Lütfen tekrar deneyin.",
      });
    } finally {
      setSavingAccountType(false);
    }
  };

  const activeAccountMeta = getAccountTypeMeta(
    data?.account?.accountType || selectedType
  );
  const effectiveIsMinor = Boolean(data?.account?.isMinor ?? isMinor);

  const renderDelta = (pct: number) => {
    if (pct > 0) {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
          <TrendingUp className="w-3.5 h-3.5" />+{pct}%
        </span>
      );
    }
    if (pct < 0) {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 dark:text-rose-400">
          <TrendingDown className="w-3.5 h-3.5" />
          {pct}%
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--md-sys-color-outline)]">
        <Minus className="w-3.5 h-3.5" />
        0%
      </span>
    );
  };

  if (loading && !data) {
    return (
      <div className="space-y-4 py-4">
        <div className="h-28 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] animate-pulse border border-[var(--md-sys-color-outline-variant)]/40" />
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div
              key={n}
              className="h-28 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] animate-pulse border border-[var(--md-sys-color-outline-variant)]/40"
            />
          ))}
        </div>
        <div className="h-64 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] animate-pulse border border-[var(--md-sys-color-outline-variant)]/40" />
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="rounded-2xl border border-[var(--md-sys-color-error)]/30 bg-[var(--md-sys-color-error-container)]/20 p-6 text-center space-y-3">
        <AlertCircle className="w-8 h-8 text-[var(--md-sys-color-error)] mx-auto" />
        <p className="text-sm font-medium text-[var(--md-sys-color-on-surface)]">
          {error}
        </p>
        <button
          type="button"
          onClick={() => fetchAnalytics(range)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-xs font-semibold"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Tekrar Dene
        </button>
      </div>
    );
  }

  if (!data) return null;

  const series = data.dailySeries || [];
  const maxChartVal = Math.max(
    1,
    ...series.map((d) => Number(d[activeChartMetric] || 0))
  );

  const totalContentItems = Math.max(
    1,
    data.contentBreakdown.normalPosts +
      data.contentBreakdown.mediaPosts +
      data.contentBreakdown.pollPosts +
      data.contentBreakdown.projects +
      data.contentBreakdown.storiesAndHighlights
  );

  const selectedMetaForEditor = getAccountTypeMeta(selectedType);

  return (
    <div className="space-y-6 pb-8">
      {/* 1. Account Type & Privacy-Safe Analytics Header Card */}
      <div className="rounded-2xl border border-[var(--md-sys-color-outline-variant)]/60 bg-[var(--md-sys-color-surface-container-lowest)] p-5 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center shrink-0">
              <AccountTypeIcon
                type={data.account.accountType}
                className="w-5 h-5"
              />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-[var(--md-sys-color-primary)]">
                  Hesap Türü
                </span>
                <span className="text-xs text-[var(--md-sys-color-outline)]">•</span>
                <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--md-sys-color-on-surface-variant)]">
                  <Lock className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                  SHA-256 Tekil Ziyaretçi Korumalı Analiz
                </span>
              </div>
              <h3 className="text-lg font-bold text-[var(--md-sys-color-on-surface)] mt-0.5 flex flex-wrap items-center gap-2">
                <span>{activeAccountMeta.label}</span>
                {data.account.accountCategory && (
                  <span className="text-xs font-semibold px-2.5 py-0.5 rounded-lg bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface-variant)]">
                    {data.account.accountCategory}
                  </span>
                )}
              </h3>
              <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-1">
                {activeAccountMeta.description}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowTypeEditor((prev) => !prev)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] text-xs font-semibold text-[var(--md-sys-color-on-surface)] transition-colors shrink-0"
          >
            <SlidersHorizontal className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
            {showTypeEditor ? "Kapat" : "Hesap Türünü Yönet"}
          </button>
        </div>

        {/* Interactive Account Type Switcher Panel */}
        {showTypeEditor && (
          <div className="mt-5 pt-5 border-t border-[var(--md-sys-color-outline-variant)]/50 space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                Hesap Türünü ve Uzmanlık Etiketini Seçin
              </h4>
              {effectiveIsMinor && (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-300 bg-amber-500/10 px-2.5 py-1 rounded-lg">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  10 Ekim 2026 Genç Koruması Aktif
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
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
                    className={`text-left p-3.5 rounded-xl border transition-all ${
                      isSelected
                        ? "border-[var(--md-sys-color-primary)] bg-[var(--md-sys-color-primary-container)]/25 ring-1 ring-[var(--md-sys-color-primary)]"
                        : isDisabledForMinor
                          ? "border-[var(--md-sys-color-outline-variant)]/30 bg-[var(--md-sys-color-surface-container-low)]/50 opacity-55 cursor-not-allowed"
                          : "border-[var(--md-sys-color-outline-variant)]/60 bg-[var(--md-sys-color-surface-container-low)] hover:border-[var(--md-sys-color-outline)]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <AccountTypeIcon
                          type={opt.id}
                          className="w-4 h-4 text-[var(--md-sys-color-primary)]"
                        />
                        <span className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                          {opt.label}
                        </span>
                      </div>
                      {isSelected && (
                        <CheckCircle2 className="w-4 h-4 text-[var(--md-sys-color-primary)] shrink-0" />
                      )}
                    </div>
                    <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-1.5 line-clamp-2">
                      {opt.tagline}
                    </p>
                    {isDisabledForMinor && (
                      <p className="text-[10px] font-semibold text-amber-600 dark:text-amber-400 mt-1">
                        18+ Kurumsal / Kulüp Hesabı
                      </p>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Specialization Category Input & Quick Suggestions */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
              <div>
                <label className="block text-xs font-semibold text-[var(--md-sys-color-on-surface)] mb-1.5">
                  Uzmanlık / Alan Etiketi (İsteğe Bağlı)
                </label>
                <input
                  type="text"
                  maxLength={60}
                  value={categoryInput}
                  onChange={(e) => setCategoryInput(e.target.value)}
                  placeholder="Örn: Full-Stack Geliştirici, TEKNOFEST İHA Takımı..."
                  className="w-full px-3.5 py-2 rounded-xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface)] text-xs text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                />
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {selectedMetaForEditor.defaultCategories.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      onClick={() => setCategoryInput(suggestion)}
                      className={`text-[11px] px-2.5 py-1 rounded-lg border transition-colors ${
                        categoryInput === suggestion
                          ? "border-[var(--md-sys-color-primary)] bg-[var(--md-sys-color-primary-container)]/40 text-[var(--md-sys-color-on-surface)] font-semibold"
                          : "border-[var(--md-sys-color-outline-variant)]/50 bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
                      }`}
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>

              {/* Public Impact Summary Toggle */}
              <div className="rounded-xl border border-[var(--md-sys-color-outline-variant)]/60 bg-[var(--md-sys-color-surface-container-low)] p-3.5 flex flex-col justify-between">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                      Herkese Açık Üretici Etki Özeti
                    </p>
                    <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-1">
                      {effectiveIsMinor
                        ? "10 Ekim 2026 Çocuk Güvenliği Yönetmeliği gereğince 15–18 yaş genç hesaplarında analizler yalnızca hesap sahibine özeldir."
                        : "Açıldığında ziyaretçiler profilinizde yalnızca toplam görüntülenme ve beğeni özetini görür; detaylı grafikler ve güvenlik verileri gizli kalır."}
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    disabled={effectiveIsMinor}
                    checked={!effectiveIsMinor && publicSummaryToggle}
                    onChange={(e) => setPublicSummaryToggle(e.target.checked)}
                    className="w-4 h-4 accent-[var(--md-sys-color-primary)] rounded mt-0.5 shrink-0"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 mt-3 pt-2.5 border-t border-[var(--md-sys-color-outline-variant)]/40">
                  {saveFeedback && (
                    <span
                      className={`text-xs font-medium mr-auto ${
                        saveFeedback.type === "success"
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-rose-600 dark:text-rose-400"
                      }`}
                    >
                      {saveFeedback.text}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowTypeEditor(false)}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-surface-container)]"
                  >
                    İptal
                  </button>
                  <button
                    type="button"
                    disabled={savingAccountType}
                    onClick={handleSaveAccountType}
                    className="px-4 py-1.5 rounded-lg bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-xs font-semibold disabled:opacity-50"
                  >
                    {savingAccountType ? "Kaydediliyor..." : "Kaydet"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 2. Filter Bar (7d / 30d / 90d) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
            Profil ve İçerik Analizleri
          </h3>
          <p className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
            Gerçek zamanlı veritabanı etkileşimleri • Önceki {data.periodDays} gün ile karşılaştırmalı
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl border border-[var(--md-sys-color-outline-variant)]/60 bg-[var(--md-sys-color-surface-container-low)] p-1">
            {(
              [
                { id: "7d", label: "Son 7 Gün" },
                { id: "30d", label: "Son 30 Gün" },
                { id: "90d", label: "Son 90 Gün" },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setRange(item.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  range === item.id
                    ? "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]"
                    : "text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => fetchAnalytics(range)}
            title="Verileri Yenile"
            className="p-2 rounded-xl border border-[var(--md-sys-color-outline-variant)]/60 bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface-variant)]"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* 3. Core 6 KPI Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        {/* Card 1: Profile Views */}
        <div className="rounded-2xl border border-[var(--md-sys-color-outline-variant)]/50 bg-[var(--md-sys-color-surface-container-lowest)] p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--md-sys-color-on-surface-variant)]">
              Tekil Profil Ziyareti
            </span>
            <Eye className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-bold tracking-tight text-[var(--md-sys-color-on-surface)]">
              {data.overview.profileViews.current.toLocaleString("tr-TR")}
            </span>
            {renderDelta(data.overview.profileViews.changePct)}
          </div>
          <p className="text-[11px] text-[var(--md-sys-color-outline)] mt-1">
            Toplam: {data.overview.profileViews.allTime.toLocaleString("tr-TR")} ziyaret
          </p>
        </div>

        {/* Card 2: Post Views */}
        <div className="rounded-2xl border border-[var(--md-sys-color-outline-variant)]/50 bg-[var(--md-sys-color-surface-container-lowest)] p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--md-sys-color-on-surface-variant)]">
              Gönderi Görüntülenmesi
            </span>
            <Compass className="w-4 h-4 text-indigo-500" />
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-bold tracking-tight text-[var(--md-sys-color-on-surface)]">
              {data.overview.postViews.allTime.toLocaleString("tr-TR")}
            </span>
            {renderDelta(data.overview.postViews.changePct)}
          </div>
          <p className="text-[11px] text-[var(--md-sys-color-outline)] mt-1">
            Dönem içi okuma: {data.overview.postViews.current.toLocaleString("tr-TR")}
          </p>
        </div>

        {/* Card 3: Total Interactions */}
        <div className="rounded-2xl border border-[var(--md-sys-color-outline-variant)]/50 bg-[var(--md-sys-color-surface-container-lowest)] p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--md-sys-color-on-surface-variant)]">
              Toplam Etkileşim
            </span>
            <Heart className="w-4 h-4 text-rose-500" />
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-bold tracking-tight text-[var(--md-sys-color-on-surface)]">
              {data.overview.interactions.allTime.toLocaleString("tr-TR")}
            </span>
            {renderDelta(data.overview.interactions.changePct)}
          </div>
          <p className="text-[11px] text-[var(--md-sys-color-outline)] mt-1">
            {data.overview.likesReceived.allTime} beğeni •{" "}
            {data.overview.commentsReceived.allTime} yorum
          </p>
        </div>

        {/* Card 4: Engagement Rate */}
        <div className="rounded-2xl border border-[var(--md-sys-color-outline-variant)]/50 bg-[var(--md-sys-color-surface-container-lowest)] p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--md-sys-color-on-surface-variant)]">
              Etkileşim Oranı
            </span>
            <Sparkles className="w-4 h-4 text-amber-500" />
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-bold tracking-tight text-[var(--md-sys-color-on-surface)]">
              %{data.overview.engagementRate}
            </span>
            <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
              Organik Erişim
            </span>
          </div>
          <p className="text-[11px] text-[var(--md-sys-color-outline)] mt-1">
            Etkileşim / erişim dönüşüm oranı
          </p>
        </div>

        {/* Card 5: Followers */}
        <div className="rounded-2xl border border-[var(--md-sys-color-outline-variant)]/50 bg-[var(--md-sys-color-surface-container-lowest)] p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--md-sys-color-on-surface-variant)]">
              Yeni Takipçi ({data.periodDays}g)
            </span>
            <Users className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-bold tracking-tight text-[var(--md-sys-color-on-surface)]">
              +{data.overview.followers.currentNew.toLocaleString("tr-TR")}
            </span>
            {renderDelta(data.overview.followers.changePct)}
          </div>
          <p className="text-[11px] text-[var(--md-sys-color-outline)] mt-1">
            Toplam takipçi: {data.overview.followers.allTime.toLocaleString("tr-TR")}
          </p>
        </div>

        {/* Card 6: Saves & Project Impact */}
        <div className="rounded-2xl border border-[var(--md-sys-color-outline-variant)]/50 bg-[var(--md-sys-color-surface-container-lowest)] p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--md-sys-color-on-surface-variant)]">
              Kaydedilme & Proje Etkisi
            </span>
            <Bookmark className="w-4 h-4 text-violet-500" />
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-bold tracking-tight text-[var(--md-sys-color-on-surface)]">
              {(
                data.overview.bookmarksReceived.allTime +
                data.overview.projectInteractions.allTime
              ).toLocaleString("tr-TR")}
            </span>
            <span className="text-xs font-medium text-[var(--md-sys-color-on-surface-variant)]">
              {data.overview.bookmarksReceived.allTime} kayıt
            </span>
          </div>
          <p className="text-[11px] text-[var(--md-sys-color-outline)] mt-1">
            Proje beğeni/yorum: {data.overview.projectInteractions.allTime}
          </p>
        </div>
      </div>

      {/* 4. Interactive Daily Trend Chart */}
      <div className="rounded-2xl border border-[var(--md-sys-color-outline-variant)]/50 bg-[var(--md-sys-color-surface-container-lowest)] p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h4 className="text-sm font-bold text-[var(--md-sys-color-on-surface)]">
              Günlük Performans Eğrisi ({data.periodDays} Gün)
            </h4>
            <p className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
              Gün bazında organik aktivite dağılımı
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: "interactions", label: "Etkileşim" },
                { id: "profileViews", label: "Profil Ziyareti" },
                { id: "postViews", label: "Gönderi Okuma" },
                { id: "newFollowers", label: "Yeni Takipçi" },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setActiveChartMetric(m.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                  activeChartMetric === m.id
                    ? "bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)]"
                    : "bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div className="h-44 flex items-end gap-1 sm:gap-1.5 pt-6 pb-2 px-1 border-b border-[var(--md-sys-color-outline-variant)]/40 overflow-x-auto">
          {series.map((point) => {
            const val = Number(point[activeChartMetric] || 0);
            const heightPct = val > 0 ? Math.max(12, Math.round((val / maxChartVal) * 100)) : 4;
            return (
              <div
                key={point.date}
                className="group relative flex-1 min-w-[10px] h-full flex flex-col justify-end items-center"
              >
                {/* Hover Tooltip */}
                <div className="opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity absolute -top-7 z-10 whitespace-nowrap rounded-lg bg-[var(--md-sys-color-inverse-surface)] text-[var(--md-sys-color-inverse-on-surface)] px-2 py-0.5 text-[10px] font-semibold shadow-sm">
                  {point.label}: {val}
                </div>
                <div
                  style={{ height: `${heightPct}%` }}
                  className={`w-full max-w-[22px] rounded-t-md transition-all ${
                    val > 0
                      ? "bg-[var(--md-sys-color-primary)] group-hover:opacity-85"
                      : "bg-[var(--md-sys-color-surface-container-high)]"
                  }`}
                />
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-between text-[11px] text-[var(--md-sys-color-outline)] mt-2 px-1">
          <span>{series[0]?.label || ""}</span>
          <span>{series[Math.floor(series.length / 2)]?.label || ""}</span>
          <span>{series[series.length - 1]?.label || "Bugün"}</span>
        </div>
      </div>

      {/* 5. Content Format Breakdown & Top Content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Format distribution (5 cols) */}
        <div className="lg:col-span-5 rounded-2xl border border-[var(--md-sys-color-outline-variant)]/50 bg-[var(--md-sys-color-surface-container-lowest)] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h4 className="text-sm font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
                İçerik Formatı Dağılımı
              </h4>
              <p className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                Ürettiğiniz içerik türlerinin oranı
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {[
              {
                label: "Standart Gönderi & Yazı",
                count: data.contentBreakdown.normalPosts,
                color: "bg-[var(--md-sys-color-primary)]",
              },
              {
                label: "Görsel & Scroll Video",
                count: data.contentBreakdown.mediaPosts,
                color: "bg-indigo-500",
              },
              {
                label: "Etkileşimli Anketler",
                count: data.contentBreakdown.pollPosts,
                color: "bg-amber-500",
              },
              {
                label: "TEKNOFEST & Yazılım Projeleri",
                count: data.contentBreakdown.projects,
                color: "bg-emerald-500",
              },
              {
                label: "Hikâyeler & Öne Çıkanlar",
                count: data.contentBreakdown.storiesAndHighlights,
                color: "bg-violet-500",
              },
            ].map((item) => {
              const pct = Math.round((item.count / totalContentItems) * 100);
              return (
                <div key={item.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[var(--md-sys-color-on-surface)]">
                      {item.label}
                    </span>
                    <span className="font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                      {item.count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[var(--md-sys-color-surface-container-high)] overflow-hidden">
                    <div
                      style={{ width: `${Math.max(item.count > 0 ? 6 : 0, pct)}%` }}
                      className={`h-full rounded-full ${item.color}`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Top Performing Posts & Projects (7 cols) */}
        <div className="lg:col-span-7 rounded-2xl border border-[var(--md-sys-color-outline-variant)]/50 bg-[var(--md-sys-color-surface-container-lowest)] p-5 space-y-4">
          <div>
            <h4 className="text-sm font-bold text-[var(--md-sys-color-on-surface)]">
              En Yüksek Etkileşimli İçerikleriniz
            </h4>
            <p className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
              Görüntülenme, beğeni, yorum ve kaydedilme skoruna göre ilk sırada yer alanlar
            </p>
          </div>

          {data.topPosts.length === 0 && data.topProjects.length === 0 ? (
            <div className="rounded-xl bg-[var(--md-sys-color-surface-container-low)] p-6 text-center">
              <p className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                Henüz analiz edilecek herkese açık gönderi veya projeniz bulunmuyor.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {data.topPosts.slice(0, 4).map((post, idx) => (
                <Link
                  key={(post as any).publicId || post.id}
                  to={`/post/${(post as any).publicId || post.id}`}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl border border-[var(--md-sys-color-outline-variant)]/40 bg-[var(--md-sys-color-surface-container-low)]/60 hover:bg-[var(--md-sys-color-surface-container)] transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-bold text-[var(--md-sys-color-primary)]">
                        #{idx + 1}
                      </span>
                      <span className="text-xs font-medium text-[var(--md-sys-color-on-surface)] truncate">
                        {post.content || (post.hasMedia ? "Medya paylaşımlı gönderi" : "Gönderi")}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 mt-1 text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                      <span className="inline-flex items-center gap-1">
                        <Eye className="w-3 h-3" /> {post.viewCount}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Heart className="w-3 h-3" /> {post.likeCount}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MessageCircle className="w-3 h-3" /> {post.commentCount}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Bookmark className="w-3 h-3" /> {post.bookmarkCount}
                      </span>
                    </div>
                  </div>
                  <ExternalLink className="w-4 h-4 text-[var(--md-sys-color-outline)] shrink-0" />
                </Link>
              ))}

              {data.topProjects.slice(0, 2).map((proj) => (
                <Link
                  key={`proj-${proj.id}`}
                  to={`/projects/${proj.id}`}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl border border-emerald-500/30 bg-emerald-500/5 hover:bg-emerald-500/10 transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <Code2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span className="text-xs font-bold text-[var(--md-sys-color-on-surface)] truncate">
                        {proj.title}
                      </span>
                      <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                        {proj.category}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 mt-1 text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                      <span className="inline-flex items-center gap-1">
                        <Heart className="w-3 h-3" /> {proj.likeCount} proje beğenisi
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MessageCircle className="w-3 h-3" /> {proj.commentCount} değerlendirme
                      </span>
                    </div>
                  </div>
                  <ExternalLink className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 6. Security & Account Health Audit Card */}
      <div className="rounded-2xl border border-[var(--md-sys-color-outline-variant)]/60 bg-[var(--md-sys-color-surface-container-lowest)] p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                data.securityHealth.score >= 80
                  ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                  : "bg-amber-500/15 text-amber-600 dark:text-amber-400"
              }`}
            >
              {data.securityHealth.score >= 80 ? (
                <ShieldCheck className="w-5 h-5" />
              ) : (
                <ShieldAlert className="w-5 h-5" />
              )}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h4 className="text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                  Güvenlik ve Hesap Sağlığı Denetimi
                </h4>
                <span
                  className={`text-xs font-bold px-2 py-0.5 rounded-md ${
                    data.securityHealth.score >= 80
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                      : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                  }`}
                >
                  {data.securityHealth.score}/100 • {data.securityHealth.level}
                </span>
              </div>
              <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                KVKK, 2FA oturum güvenliği ve 10 Ekim 2026 çocuk güvenliği uyumluluk kontrol listesi
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {data.securityHealth.checklist.map((item) => (
            <div
              key={item.id}
              className="flex items-start justify-between gap-3 p-3.5 rounded-xl border border-[var(--md-sys-color-outline-variant)]/40 bg-[var(--md-sys-color-surface-container-low)]"
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <CheckCircle2
                  className={`w-4 h-4 mt-0.5 shrink-0 ${
                    item.completed
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-[var(--md-sys-color-outline)]"
                  }`}
                />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                    {item.title}
                  </p>
                  <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                    {item.description}
                  </p>
                </div>
              </div>

              {item.actionPath === "edit_profile" ? (
                <button
                  type="button"
                  onClick={() => onOpenEditProfile?.()}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--md-sys-color-primary)] hover:underline shrink-0"
                >
                  {item.actionLabel}
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                <Link
                  to={item.actionPath}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--md-sys-color-primary)] hover:underline shrink-0"
                >
                  {item.actionLabel}
                  <ChevronRight className="w-3.5 h-3.5" />
                </Link>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
