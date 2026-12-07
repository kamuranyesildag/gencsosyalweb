import React, { useState, useEffect, useCallback } from "react";
import {
  Users,
  FileCheck2,
  AlertTriangle,
  ArrowUpRight,
  ShieldCheck,
  ShieldAlert,
  History,
  UserCheck,
  RefreshCw,
  Lock,
  Monitor,
  Scale,
  Siren,
  FileText,
  FolderGit2,
  Layers,
  LifeBuoy,
  Gavel,
  CheckCircle2,
} from "lucide-react";
import { ErrorState } from "../ui/ErrorState";
import { fetchApi } from "../../lib/api";
import type { AdminTab } from "../../pages/Admin";

interface AdminDashboardProps {
  onNavigateTab: (tab: AdminTab) => void;
}

interface RecentAuditItem {
  id: number;
  action: string;
  targetType: string;
  targetId: string;
  createdAt: string;
  adminUsername: string | null;
  adminDisplayName: string | null;
}

interface StatsData {
  totalUsers: number;
  newUsers7d: number;
  bannedUsers: number;
  verifiedUsers: number;
  twoFactorEnabledUsers: number;
  adminsCount: number;
  officialAccounts: number;
  totalPosts: number;
  totalProjects: number;
  totalCommunities: number;
  pendingVerifications: number;
  openReports: number;
  pendingAppeals: number;
  pendingModeration: number;
  openSupportTickets?: number;
  minorUsersCount?: number;
  activeSessionsCount: number;
  securityScore: number;
  lockdownReadOnlyMode: boolean;
  registrationsEnabled: boolean;
  strictRateLimitMode: boolean;
  blockedIpCount: number;
  blockedRequestsCount: number;
  recentAuditLogs: RecentAuditItem[];
}

export function AdminDashboard({ onNavigateTab }: AdminDashboardProps) {
  const [stats, setStats] = useState<StatsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchStats = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      const res = await fetchApi("/admin/stats");
      const json = await res.json();
      if (json.success && json.data) {
        setStats(json.data);
      } else {
        setError(json.error?.message || "İstatistikler yüklenemedi.");
      }
    } catch {
      setError("Sunucuya bağlanılamadı.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchStats(false);
  }, [fetchStats]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-10 w-64 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-36 rounded-[24px] bg-[var(--md-sys-color-surface-container-low)] animate-pulse"
            />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="h-72 rounded-[24px] bg-[var(--md-sys-color-surface-container-low)] animate-pulse" />
          <div className="h-72 rounded-[24px] bg-[var(--md-sys-color-surface-container-low)] animate-pulse" />
        </div>
      </div>
    );
  }

  if (error || !stats) {
    return (
      <ErrorState
        message={error || "İstatistik verisi bulunamadı."}
        onRetry={() => fetchStats(false)}
      />
    );
  }

  const openSupport = stats.openSupportTickets ?? 0;
  const minorCount = stats.minorUsersCount ?? 0;
  const totalPending =
    stats.pendingVerifications +
    stats.openReports +
    stats.pendingModeration +
    stats.pendingAppeals +
    openSupport;

  const actionQueue: Array<{
    label: string;
    detail: string;
    count: number;
    tab: AdminTab;
    icon: React.ComponentType<{ className?: string }>;
    urgent?: boolean;
  }> = [
    {
      label: "Açık Raporlar",
      detail: "Kullanıcıların bildirdiği gönderi, yorum ve profiller",
      count: stats.openReports,
      tab: "reports",
      icon: AlertTriangle,
      urgent: stats.openReports > 0,
    },
    {
      label: "Moderasyon Kuyruğu",
      detail: "İnceleme bekleyen içerik kayıtları",
      count: stats.pendingModeration,
      tab: "moderation",
      icon: Gavel,
      urgent: stats.pendingModeration > 0,
    },
    {
      label: "Doğrulama Başvuruları",
      detail: "Onay bekleyen bireysel ve kurumsal başvurular",
      count: stats.pendingVerifications,
      tab: "verifications",
      icon: FileCheck2,
    },
    {
      label: "Hesap İtirazları",
      detail: "Askıya alınan hesapların değerlendirme talepleri",
      count: stats.pendingAppeals,
      tab: "appeals",
      icon: Scale,
    },
    {
      label: "Destek Talepleri",
      detail: "Yanıt bekleyen açık destek biletleri",
      count: openSupport,
      tab: "support",
      icon: LifeBuoy,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Executive Header Row */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-[var(--md-sys-color-on-surface)]">
            Platform Genel Bakış
          </h1>
          <p className="mt-1 text-sm text-[var(--md-sys-color-on-surface-variant)]">
            Genç Sosyal topluluk, güvenlik ve operasyon özetiniz
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigateTab("security")}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--md-sys-color-surface-container-high)] hover:bg-[var(--md-sys-color-secondary-container)] text-xs font-semibold text-[var(--md-sys-color-on-surface)] transition-colors"
          >
            <ShieldAlert className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
            Güvenlik
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab("emergency")}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--md-sys-color-surface-container-high)] hover:bg-[var(--md-sys-color-secondary-container)] text-xs font-semibold text-[var(--md-sys-color-on-surface)] transition-colors"
          >
            <Siren className="w-3.5 h-3.5 text-[var(--md-sys-color-error)]" />
            Acil Uyarı
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab("users")}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-xs font-semibold hover:opacity-95 transition-opacity"
          >
            <Users className="w-3.5 h-3.5" />
            Kullanıcılar
          </button>
          <button
            type="button"
            onClick={() => fetchStats(true)}
            disabled={refreshing}
            className="p-2 rounded-full bg-[var(--md-sys-color-surface-container-high)] hover:bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-surface)] transition-colors"
            aria-label="Yenile"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Lockdown Warning Strip (only if enabled) */}
      {stats.lockdownReadOnlyMode && (
        <div className="rounded-[24px] bg-[var(--md-sys-color-error-container)] text-[var(--md-sys-color-on-error-container)] px-5 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-sm">
            <Lock className="w-5 h-5 shrink-0" />
            <span>
              <strong>Salt Okunur Kilit Modu Aktif:</strong> Yeni gönderi ve kullanıcı etkileşimleri geçici olarak duraklatıldı.
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab("security")}
            className="px-4 py-1.5 rounded-full bg-[var(--md-sys-color-error)] text-[var(--md-sys-color-on-error)] text-xs font-semibold"
          >
            Güvenlik Merkezine Git
          </button>
        </div>
      )}

      {/* 4 Primary KPI Tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigateTab("users")}
          className="text-left rounded-[24px] bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] p-5 border border-[var(--md-sys-color-outline-variant)]/50 transition-colors"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)]">
              Toplam Kullanıcı
            </span>
            <Users className="w-5 h-5 text-[var(--md-sys-color-primary)]" />
          </div>
          <div className="mt-4 font-display text-3xl font-bold tabular-nums text-[var(--md-sys-color-on-surface)]">
            {stats.totalUsers.toLocaleString("tr-TR")}
          </div>
          <div className="mt-2 text-xs text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
            +{stats.newUsers7d} son 7 gün · {stats.verifiedUsers} doğrulanmış · {stats.bannedUsers} askıda
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab(stats.openReports > 0 ? "reports" : "verifications")}
          className="text-left rounded-[24px] bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] p-5 border border-[var(--md-sys-color-outline-variant)]/50 transition-colors"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)]">
              Bekleyen İşlemler
            </span>
            <AlertTriangle
              className={`w-5 h-5 ${
                totalPending > 0
                  ? "text-[var(--md-sys-color-error)]"
                  : "text-emerald-600 dark:text-emerald-400"
              }`}
            />
          </div>
          <div className="mt-4 font-display text-3xl font-bold tabular-nums text-[var(--md-sys-color-on-surface)]">
            {totalPending.toLocaleString("tr-TR")}
          </div>
          <div className="mt-2 text-xs text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
            {stats.openReports} rapor · {stats.pendingVerifications} doğrulama · {openSupport} destek
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab("security")}
          className="text-left rounded-[24px] bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] p-5 border border-[var(--md-sys-color-outline-variant)]/50 transition-colors"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)]">
              Güvenlik Skoru
            </span>
            <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="mt-4 font-display text-3xl font-bold tabular-nums text-[var(--md-sys-color-on-surface)]">
            {stats.securityScore}
            <span className="text-base font-medium text-[var(--md-sys-color-on-surface-variant)]">
              /100
            </span>
          </div>
          <div className="mt-2 text-xs text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
            {stats.twoFactorEnabledUsers} 2FA aktif · {stats.blockedIpCount} engelli IP
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab("security")}
          className="text-left rounded-[24px] bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] p-5 border border-[var(--md-sys-color-outline-variant)]/50 transition-colors"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)]">
              Aktif Oturumlar
            </span>
            <Monitor className="w-5 h-5 text-[var(--md-sys-color-primary)]" />
          </div>
          <div className="mt-4 font-display text-3xl font-bold tabular-nums text-[var(--md-sys-color-on-surface)]">
            {stats.activeSessionsCount.toLocaleString("tr-TR")}
          </div>
          <div className="mt-2 text-xs text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
            {stats.adminsCount} yönetici · {minorCount} çocuk hesabı
          </div>
        </button>
      </div>

      {/* 2-Column Operational Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Action Queue */}
        <div className="rounded-[24px] bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)]/50 overflow-hidden">
          <div className="px-6 py-4 border-b border-[var(--md-sys-color-outline-variant)]/50 flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-[var(--md-sys-color-on-surface)]">
              Bekleyen İşlem Kuyruğu
            </h2>
            <span className="text-xs text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
              {totalPending === 0 ? "Tümü güncel" : `${totalPending} bekleyen`}
            </span>
          </div>

          <div className="divide-y divide-[var(--md-sys-color-outline-variant)]/40">
            {actionQueue.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.tab}
                  type="button"
                  onClick={() => onNavigateTab(item.tab)}
                  className="w-full px-6 py-3.5 flex items-center justify-between gap-4 text-left hover:bg-[var(--md-sys-color-surface-container)] transition-colors group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        item.urgent
                          ? "text-[var(--md-sys-color-error)]"
                          : "text-[var(--md-sys-color-primary)]"
                      }`}
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[var(--md-sys-color-on-surface)]">
                        {item.label}
                      </div>
                      <div className="text-xs text-[var(--md-sys-color-on-surface-variant)] truncate">
                        {item.detail}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {item.count > 0 ? (
                      <span
                        className={`font-mono text-sm font-bold tabular-nums ${
                          item.urgent
                            ? "text-[var(--md-sys-color-error)]"
                            : "text-[var(--md-sys-color-primary)]"
                        }`}
                      >
                        {item.count}
                      </span>
                    ) : (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    )}
                    <ArrowUpRight className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)] opacity-50 group-hover:opacity-100 transition-opacity" />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Platform Content & Security Posture */}
        <div className="rounded-[24px] bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)]/50 p-6 flex flex-col justify-between gap-6">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-[var(--md-sys-color-on-surface)]">
                İçerik & Topluluk Özeti
              </h2>
              <button
                type="button"
                onClick={() => onNavigateTab("official-accounts")}
                className="text-xs font-medium text-[var(--md-sys-color-primary)] hover:underline"
              >
                Resmî Hesaplar
              </button>
            </div>

            <dl className="mt-5 grid grid-cols-2 gap-4">
              <div className="rounded-2xl bg-[var(--md-sys-color-surface)] px-4 py-3.5 border border-[var(--md-sys-color-outline-variant)]/40">
                <dt className="flex items-center gap-1.5 text-xs text-[var(--md-sys-color-on-surface-variant)]">
                  <FileText className="w-3.5 h-3.5" />
                  Gönderiler
                </dt>
                <dd className="mt-1.5 font-display text-2xl font-bold tabular-nums text-[var(--md-sys-color-on-surface)]">
                  {stats.totalPosts.toLocaleString("tr-TR")}
                </dd>
              </div>

              <div className="rounded-2xl bg-[var(--md-sys-color-surface)] px-4 py-3.5 border border-[var(--md-sys-color-outline-variant)]/40">
                <dt className="flex items-center gap-1.5 text-xs text-[var(--md-sys-color-on-surface-variant)]">
                  <FolderGit2 className="w-3.5 h-3.5" />
                  Projeler
                </dt>
                <dd className="mt-1.5 font-display text-2xl font-bold tabular-nums text-[var(--md-sys-color-on-surface)]">
                  {stats.totalProjects.toLocaleString("tr-TR")}
                </dd>
              </div>

              <div className="rounded-2xl bg-[var(--md-sys-color-surface)] px-4 py-3.5 border border-[var(--md-sys-color-outline-variant)]/40">
                <dt className="flex items-center gap-1.5 text-xs text-[var(--md-sys-color-on-surface-variant)]">
                  <Layers className="w-3.5 h-3.5" />
                  Topluluklar
                </dt>
                <dd className="mt-1.5 font-display text-2xl font-bold tabular-nums text-[var(--md-sys-color-on-surface)]">
                  {stats.totalCommunities.toLocaleString("tr-TR")}
                </dd>
              </div>

              <div className="rounded-2xl bg-[var(--md-sys-color-surface)] px-4 py-3.5 border border-[var(--md-sys-color-outline-variant)]/40">
                <dt className="flex items-center gap-1.5 text-xs text-[var(--md-sys-color-on-surface-variant)]">
                  <UserCheck className="w-3.5 h-3.5" />
                  Resmî Hesaplar
                </dt>
                <dd className="mt-1.5 font-display text-2xl font-bold tabular-nums text-[var(--md-sys-color-on-surface)]">
                  {stats.officialAccounts.toLocaleString("tr-TR")}
                </dd>
              </div>
            </dl>
          </div>

          <div className="pt-4 border-t border-[var(--md-sys-color-outline-variant)]/50 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
            <span>
              Kayıtlar:{" "}
              <strong className="text-[var(--md-sys-color-on-surface)]">
                {stats.registrationsEnabled ? "Açık" : "Kapalı"}
              </strong>
              {" · "}
              Sıkı Hız Sınırı:{" "}
              <strong className="text-[var(--md-sys-color-on-surface)]">
                {stats.strictRateLimitMode ? "Aktif" : "Normal"}
              </strong>
            </span>
            <span>{stats.blockedRequestsCount} engellenen istek</span>
          </div>
        </div>
      </div>

      {/* Recent Admin Audit Log Activity */}
      <div className="rounded-[24px] bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)]/50 overflow-hidden">
        <div className="px-6 py-4 border-b border-[var(--md-sys-color-outline-variant)]/50 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
            <h2 className="font-display text-base font-bold text-[var(--md-sys-color-on-surface)]">
              Son Yönetici İşlemleri
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab("audit")}
            className="text-xs font-medium text-[var(--md-sys-color-primary)] hover:underline"
          >
            Tüm Kayıtları Gör
          </button>
        </div>

        {!stats.recentAuditLogs || stats.recentAuditLogs.length === 0 ? (
          <div className="px-6 py-8 text-center text-sm text-[var(--md-sys-color-on-surface-variant)]">
            Henüz kayıtlı yönetici işlemi bulunmuyor.
          </div>
        ) : (
          <div className="divide-y divide-[var(--md-sys-color-outline-variant)]/40">
            {stats.recentAuditLogs.map((log) => (
              <div
                key={log.id}
                className="px-6 py-3.5 flex flex-wrap items-center justify-between gap-2 text-sm"
              >
                <div className="min-w-0">
                  <span className="font-mono text-xs font-semibold text-[var(--md-sys-color-primary)]">
                    {log.action}
                  </span>
                  <span className="mx-1.5 text-[var(--md-sys-color-on-surface-variant)]">·</span>
                  <span className="text-[var(--md-sys-color-on-surface)]">
                    {log.targetType}:{log.targetId}
                  </span>
                </div>
                <div className="text-xs font-mono tabular-nums text-[var(--md-sys-color-on-surface-variant)] shrink-0">
                  @{log.adminUsername || "admin"} ·{" "}
                  {new Date(log.createdAt).toLocaleString("tr-TR", {
                    day: "2-digit",
                    month: "2-digit",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
