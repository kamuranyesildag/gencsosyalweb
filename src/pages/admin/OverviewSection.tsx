import React from "react";
import {
  Users,
  ShieldAlert,
  Radio,
  Sparkles,
  Scale,
  Server,
  RefreshCw,
  ArrowUpRight,
  AlertTriangle,
  Clock,
} from "lucide-react";
import type { AdminOverviewData, AdminSectionId } from "./types";

interface OverviewSectionProps {
  data: AdminOverviewData | null;
  loading: boolean;
  onRefresh: () => void;
  onNavigate: (section: AdminSectionId) => void;
}

function formatUptime(sec: number): string {
  const days = Math.floor(sec / 86400);
  const hours = Math.floor((sec % 86400) / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  if (days > 0) return `${days}g ${hours}s`;
  if (hours > 0) return `${hours}s ${mins}dk`;
  return `${mins}dk`;
}

export function OverviewSection({
  data,
  loading,
  onRefresh,
  onNavigate,
}: OverviewSectionProps) {
  if (loading && !data) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((n) => (
          <div
            key={n}
            className="h-36 rounded-[24px] bg-[var(--md-sys-color-surface-container-low)] animate-pulse"
          />
        ))}
      </div>
    );
  }

  if (!data) {
    return (
      <div className="rounded-[24px] bg-[var(--md-sys-color-surface-container-low)] p-8 text-center">
        <p className="text-sm text-[var(--md-sys-color-on-surface-variant)]">
          Özet verileri yüklenemedi.
        </p>
        <button
          type="button"
          onClick={onRefresh}
          className="mt-4 inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-sm font-medium"
        >
          <RefreshCw className="w-4 h-4" />
          Tekrar Dene
        </button>
      </div>
    );
  }

  const { kpis, realtime, genaiQuota, platformStatus, systemHealth, recentAuditLogs } = data;

  return (
    <div className="space-y-6">
      {/* Header row */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-[var(--md-sys-color-on-surface)]">
            Platform Genel Bakış
          </h1>
          <p className="mt-1 text-sm text-[var(--md-sys-color-on-surface-variant)]">
            5651, 6698 KVKK ve 15 yaş altı çocuk güvenliği uyumlu canlı yönetim özeti
          </p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[var(--md-sys-color-surface-container-high)] hover:bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-surface)] text-sm font-medium transition-colors"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          Yenile
        </button>
      </div>

      {/* High-priority child safety or overdue legal alert strip */}
      {(kpis.childSafetyUrgentCount > 0 || kpis.overdueLegalRequests > 0 || platformStatus.maintenanceMode) && (
        <div className="rounded-[24px] bg-[var(--md-sys-color-error-container)] text-[var(--md-sys-color-on-error-container)] px-5 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 mt-0.5 shrink-0" />
            <div className="text-sm leading-relaxed">
              <span className="font-semibold">Acil Müdahale Gerektiren Durumlar: </span>
              {[
                kpis.childSafetyUrgentCount > 0
                  ? `${kpis.childSafetyUrgentCount} çocuk güvenliği / 15 yaş altı öncelikli kayıt`
                  : null,
                kpis.overdueLegalRequests > 0
                  ? `${kpis.overdueLegalRequests} süresi aşan hukuki SLA dosyası`
                  : null,
                platformStatus.maintenanceMode ? "Platform şu an bakım modunda" : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            </div>
          </div>
          <div className="flex items-center gap-2">
            {kpis.childSafetyUrgentCount > 0 && (
              <button
                type="button"
                onClick={() => onNavigate("moderation")}
                className="px-4 py-2 rounded-full bg-[var(--md-sys-color-error)] text-[var(--md-sys-color-on-error)] text-xs font-semibold"
              >
                Moderasyon Kuyruğunu Aç
              </button>
            )}
            {kpis.overdueLegalRequests > 0 && (
              <button
                type="button"
                onClick={() => onNavigate("legal")}
                className="px-4 py-2 rounded-full bg-[var(--md-sys-color-on-error-container)]/15 text-[var(--md-sys-color-on-error-container)] text-xs font-semibold"
              >
                Hukuk Merkezine Git
              </button>
            )}
          </div>
        </div>
      )}

      {/* M3 Expressive KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Users KPI */}
        <button
          type="button"
          onClick={() => onNavigate("settings")}
          className="text-left rounded-[24px] bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] p-5 border border-[var(--md-sys-color-outline-variant)]/50 transition-colors group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)]">
              Kullanıcılar
            </span>
            <Users className="w-5 h-5 text-[var(--md-sys-color-primary)]" />
          </div>
          <div className="mt-4 font-display text-3xl font-bold tabular-nums text-[var(--md-sys-color-on-surface)]">
            {kpis.totalUsers.toLocaleString("tr-TR")}
          </div>
          <div className="mt-2 text-xs text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
            +{kpis.newUsers7d} son 7 gün · {kpis.minorUsers} çocuk hesabı · {kpis.bannedUsers} askıda
          </div>
        </button>

        {/* Moderation Queue KPI */}
        <button
          type="button"
          onClick={() => onNavigate("moderation")}
          className="text-left rounded-[24px] bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] p-5 border border-[var(--md-sys-color-outline-variant)]/50 transition-colors group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)]">
              Bekleyen Moderasyon
            </span>
            <ShieldAlert
              className={`w-5 h-5 ${
                kpis.childSafetyUrgentCount > 0
                  ? "text-[var(--md-sys-color-error)]"
                  : "text-[var(--md-sys-color-primary)]"
              }`}
            />
          </div>
          <div className="mt-4 font-display text-3xl font-bold tabular-nums text-[var(--md-sys-color-on-surface)]">
            {kpis.pendingReports.toLocaleString("tr-TR")}
          </div>
          <div className="mt-2 text-xs text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
            <span className={kpis.childSafetyUrgentCount > 0 ? "font-semibold text-[var(--md-sys-color-error)]" : ""}>
              {kpis.childSafetyUrgentCount} çocuk güvenliği acil
            </span>{" "}
            · {kpis.sanctions7d} yaptırım (7g)
          </div>
        </button>

        {/* Legal & KVKK SLA KPI */}
        <button
          type="button"
          onClick={() => onNavigate("legal")}
          className="text-left rounded-[24px] bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] p-5 border border-[var(--md-sys-color-outline-variant)]/50 transition-colors group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)]">
              5651 & KVKK Dosyaları
            </span>
            <Scale className="w-5 h-5 text-[var(--md-sys-color-primary)]" />
          </div>
          <div className="mt-4 font-display text-3xl font-bold tabular-nums text-[var(--md-sys-color-on-surface)]">
            {kpis.openLegalRequests.toLocaleString("tr-TR")}
          </div>
          <div className="mt-2 text-xs text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
            {kpis.overdueLegalRequests > 0 ? (
              <span className="font-semibold text-[var(--md-sys-color-error)]">
                {kpis.overdueLegalRequests} süresi aşan SLA
              </span>
            ) : (
              "Tüm SLA süreleri kontrol altında"
            )}
          </div>
        </button>

        {/* Live WebSocket Connections KPI */}
        <div className="rounded-[24px] bg-[var(--md-sys-color-surface-container-low)] p-5 border border-[var(--md-sys-color-outline-variant)]/50">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)]">
              Canlı WebSocket
            </span>
            <Radio className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="mt-4 font-display text-3xl font-bold tabular-nums text-[var(--md-sys-color-on-surface)]">
            {realtime.activeWsConnections.toLocaleString("tr-TR")}
          </div>
          <div className="mt-2 text-xs text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
            Mesajlar: {realtime.channels.messages ?? 0} · Genç Quiz: {realtime.channels.quiz ?? 0}
          </div>
        </div>
      </div>

      {/* Second Row: Genç AI Huwen Quotas + System Health */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Genç AI Huwen 1.1 / 1.9 Quotas */}
        <div className="rounded-[24px] bg-[var(--md-sys-color-surface-container-low)] p-6 border border-[var(--md-sys-color-outline-variant)]/50">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Sparkles className="w-5 h-5 text-[var(--md-sys-color-primary)]" />
              <h2 className="font-display text-base font-semibold text-[var(--md-sys-color-on-surface)]">
                Genç AI Günlük Kullanım & Kota
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("settings")}
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--md-sys-color-primary)] hover:underline"
            >
              Kotaları Düzenle
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="mt-5 space-y-4">
            <div>
              <div className="flex items-baseline justify-between text-sm">
                <span className="font-medium text-[var(--md-sys-color-on-surface)]">
                  Huwen 1.1 · Hızlı Yanıt
                </span>
                <span className="font-mono text-xs text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                  {genaiQuota.fastRequestsToday} istek bugün · kişi başı limit {genaiQuota.fastDailyLimitPerUser}/gün
                </span>
              </div>
              <div className="mt-2 h-2 rounded-full bg-[var(--md-sys-color-surface-container-highest)] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[var(--md-sys-color-primary)] transition-all"
                  style={{
                    width: `${Math.min(
                      100,
                      Math.max(
                        genaiQuota.fastRequestsToday > 0 ? 6 : 0,
                        Math.round(
                          (genaiQuota.fastRequestsToday / Math.max(1, genaiQuota.fastDailyLimitPerUser * 5)) * 100
                        )
                      )
                    )}%`,
                  }}
                />
              </div>
            </div>

            <div>
              <div className="flex items-baseline justify-between text-sm">
                <span className="font-medium text-[var(--md-sys-color-on-surface)]">
                  Huwen 1.9 · Derin Yanıt
                </span>
                <span className="font-mono text-xs text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                  {genaiQuota.deepRequestsToday} istek bugün · kişi başı limit {genaiQuota.deepDailyLimitPerUser}/gün
                </span>
              </div>
              <div className="mt-2 h-2 rounded-full bg-[var(--md-sys-color-surface-container-highest)] overflow-hidden">
                <div
                  className="h-full rounded-full bg-indigo-500 transition-all"
                  style={{
                    width: `${Math.min(
                      100,
                      Math.max(
                        genaiQuota.deepRequestsToday > 0 ? 6 : 0,
                        Math.round(
                          (genaiQuota.deepRequestsToday / Math.max(1, genaiQuota.deepDailyLimitPerUser * 5)) * 100
                        )
                      )
                    )}%`,
                  }}
                />
              </div>
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-[var(--md-sys-color-outline-variant)]/50 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
            <span>Toplam bugün: {genaiQuota.totalRequestsToday} Genç AI isteği</span>
            <span>
              Kayıtlar: {platformStatus.registrationEnabled ? "Açık" : "Kapalı"} · Duyuru Banner:{" "}
              {platformStatus.bannerEnabled ? "Yayında" : "Kapalı"}
            </span>
          </div>
        </div>

        {/* System Health */}
        <div className="rounded-[24px] bg-[var(--md-sys-color-surface-container-low)] p-6 border border-[var(--md-sys-color-outline-variant)]/50">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Server className="w-5 h-5 text-[var(--md-sys-color-primary)]" />
              <h2 className="font-display text-base font-semibold text-[var(--md-sys-color-on-surface)]">
                Sistem Sağlığı & Altyapı
              </h2>
            </div>
            <span
              className={`text-xs font-semibold ${
                systemHealth.status === "healthy"
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-amber-600 dark:text-amber-400"
              }`}
            >
              {systemHealth.status === "healthy" ? "Çalışıyor" : "Yüksek Gecikme"}
            </span>
          </div>

          <dl className="mt-5 grid grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-xs text-[var(--md-sys-color-on-surface-variant)]">Veritabanı Yanıtı</dt>
              <dd className="mt-1 font-mono text-lg font-semibold tabular-nums text-[var(--md-sys-color-on-surface)]">
                {systemHealth.dbLatencyMs} ms
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--md-sys-color-on-surface-variant)]">Çalışma Süresi</dt>
              <dd className="mt-1 font-mono text-lg font-semibold tabular-nums text-[var(--md-sys-color-on-surface)]">
                {formatUptime(systemHealth.uptimeSeconds)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--md-sys-color-on-surface-variant)]">Bellek (RSS / Heap)</dt>
              <dd className="mt-1 font-mono text-sm font-medium tabular-nums text-[var(--md-sys-color-on-surface)]">
                {systemHealth.memoryRssMb} MB / {systemHealth.heapUsedMb} MB
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--md-sys-color-on-surface-variant)]">Çalışma Zamanı</dt>
              <dd className="mt-1 font-mono text-sm font-medium tabular-nums text-[var(--md-sys-color-on-surface)]">
                Node {systemHealth.nodeVersion}
              </dd>
            </div>
          </dl>
        </div>
      </div>

      {/* Recent Append-Only Audit Activity */}
      <div className="rounded-[24px] bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)]/50 overflow-hidden">
        <div className="px-6 py-4 flex items-center justify-between border-b border-[var(--md-sys-color-outline-variant)]/50">
          <div className="flex items-center gap-2.5">
            <Clock className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
            <h2 className="font-display text-base font-semibold text-[var(--md-sys-color-on-surface)]">
              Son Denetim Kayıtları (Değiştirilemez)
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("audit")}
            className="text-xs font-medium text-[var(--md-sys-color-primary)] hover:underline"
          >
            Tüm Kayıtlar
          </button>
        </div>

        {recentAuditLogs.length === 0 ? (
          <div className="px-6 py-8 text-sm text-[var(--md-sys-color-on-surface-variant)] text-center">
            Henüz denetim kaydı oluşmadı.
          </div>
        ) : (
          <div className="divide-y divide-[var(--md-sys-color-outline-variant)]/40">
            {recentAuditLogs.map((log) => (
              <div
                key={log.id}
                className="px-6 py-3.5 flex flex-wrap items-center justify-between gap-2 text-sm"
              >
                <div className="min-w-0">
                  <div className="font-medium text-[var(--md-sys-color-on-surface)]">
                    <span className="font-mono text-xs text-[var(--md-sys-color-primary)]">
                      {log.action}
                    </span>
                    <span className="mx-1.5 text-[var(--md-sys-color-on-surface-variant)]">·</span>
                    <span>
                      {log.targetType}:{log.targetId}
                    </span>
                  </div>
                  {log.reason && (
                    <div className="mt-0.5 text-xs text-[var(--md-sys-color-on-surface-variant)] truncate max-w-xl">
                      {log.reason}
                    </div>
                  )}
                </div>
                <div className="text-xs text-[var(--md-sys-color-on-surface-variant)] font-mono tabular-nums shrink-0">
                  @{log.actorUsername || "sistem"}
                  {log.ipAddress ? ` · ${log.ipAddress}` : ""} ·{" "}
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
