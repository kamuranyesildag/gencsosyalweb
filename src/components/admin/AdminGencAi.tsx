import React, { useCallback, useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  RefreshCw,
  Save,
  Server,
  ShieldAlert,
  XCircle,
} from "lucide-react";
import { toast } from "../ui/Toast";
import { GencAiBrandMark } from "../genai/GencAiBrandMark";
import {
  getAdminGenAiConfig,
  getAdminGenAiStats,
  runAdminGenAiHealthCheck,
  updateAdminGenAiConfig,
  type GenAiAdminConfigView,
  type GenAiAdminStats,
  type GenAiHealthCheckResult,
  type GenAiProfile,
  type GenAiServiceStatus,
} from "../../lib/genaiApi";

export function AdminGencAi() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [checkingHealth, setCheckingHealth] = useState(false);
  const [configView, setConfigView] = useState<GenAiAdminConfigView | null>(null);
  const [stats, setStats] = useState<GenAiAdminStats | null>(null);
  const [health, setHealth] = useState<GenAiHealthCheckResult | null>(null);

  // Editable form state
  const [status, setStatus] = useState<GenAiServiceStatus>("enabled");
  const [fastEnabled, setFastEnabled] = useState(true);
  const [advancedEnabled, setAdvancedEnabled] = useState(true);
  const [defaultProfile, setDefaultProfile] = useState<GenAiProfile>("fast");
  const [dailyLimit, setDailyLimit] = useState(60);
  const [perMinuteLimit, setPerMinuteLimit] = useState(12);
  const [fastCostWeight, setFastCostWeight] = useState(1);
  const [advancedCostWeight, setAdvancedCostWeight] = useState(2);
  const [maxInputChars, setMaxInputChars] = useState(6000);
  const [maxOutputTokens, setMaxOutputTokens] = useState(2048);
  const [requestTimeoutMs, setRequestTimeoutMs] = useState(45000);
  const [maxConcurrentPerUser, setMaxConcurrentPerUser] = useState(2);
  const [maintenanceMessage, setMaintenanceMessage] = useState("");
  const [customErrorMessage, setCustomErrorMessage] = useState("");

  const syncForm = (view: GenAiAdminConfigView) => {
    setConfigView(view);
    const s = view.settings;
    setStatus(s.status);
    setFastEnabled(s.fastEnabled);
    setAdvancedEnabled(s.advancedEnabled);
    setDefaultProfile(s.defaultProfile);
    setDailyLimit(s.dailyLimit);
    setPerMinuteLimit(s.perMinuteLimit);
    setFastCostWeight(s.fastCostWeight);
    setAdvancedCostWeight(s.advancedCostWeight);
    setMaxInputChars(s.maxInputChars);
    setMaxOutputTokens(s.maxOutputTokens);
    setRequestTimeoutMs(s.requestTimeoutMs);
    setMaxConcurrentPerUser(s.maxConcurrentPerUser);
    setMaintenanceMessage(s.maintenanceMessage);
    setCustomErrorMessage(s.customErrorMessage);
  };

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [cfg, st] = await Promise.all([getAdminGenAiConfig(), getAdminGenAiStats()]);
      syncForm(cfg);
      setStats(st);
    } catch (err: any) {
      toast.error(err?.message || "Genç AI yönetim verileri yüklenemedi.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await updateAdminGenAiConfig({
        status,
        fastEnabled,
        advancedEnabled,
        defaultProfile,
        dailyLimit,
        perMinuteLimit,
        fastCostWeight,
        advancedCostWeight,
        maxInputChars,
        maxOutputTokens,
        requestTimeoutMs,
        maxConcurrentPerUser,
        maintenanceMessage,
        customErrorMessage,
      });
      syncForm(updated);
      toast.success("Genç AI ayarları kaydedildi ve denetim kaydına yazıldı.");
    } catch (err: any) {
      toast.error(err?.message || "Ayarlar kaydedilemedi.");
    } finally {
      setSaving(false);
    }
  };

  const handleHealthCheck = async () => {
    setCheckingHealth(true);
    try {
      const result = await runAdminGenAiHealthCheck();
      setHealth(result);
      if (result.reachable) {
        toast.success("Sunucu bağlantı kontrolü tamamlandı.");
      } else {
        toast.error(result.statusMessage);
      }
    } catch (err: any) {
      toast.error(err?.message || "Durum kontrolü çalıştırılamadı.");
    } finally {
      setCheckingHealth(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-32 rounded-3xl bg-[var(--md-sys-color-surface-container)]" />
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 rounded-2xl bg-[var(--md-sys-color-surface-container)]" />
          ))}
        </div>
        <div className="h-72 rounded-3xl bg-[var(--md-sys-color-surface-container)]" />
      </div>
    );
  }

  const serverStatus = configView?.serverStatus;

  return (
    <div className="space-y-6">
      {/* Header & Server Health Check */}
      <div className="m3-card rounded-[24px] p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <GencAiBrandMark size="md" />
            <div>
              <h2 className="text-lg font-bold text-[var(--md-sys-color-on-surface)] tracking-tight">
                Genç AI Yönetim ve Operasyon
              </h2>
              <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                Servis durumu, yanıt profilleri, hız/kota limitleri ve canlı sunucu sağlık kontrolü.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={loadAll}
              className="px-3.5 h-9 rounded-xl border border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] text-xs font-semibold text-[var(--md-sys-color-on-surface)] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Yenile</span>
            </button>
            <button
              type="button"
              disabled={checkingHealth}
              onClick={handleHealthCheck}
              className="px-4 h-9 rounded-xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-95 disabled:opacity-50 cursor-pointer"
            >
              {checkingHealth ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Server className="w-3.5 h-3.5" />
              )}
              <span>Sunucu Sağlık Kontrolü</span>
            </button>
          </div>
        </div>

        {/* Server Environment Readiness (no secrets or raw model IDs ever shown) */}
        {serverStatus && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-[var(--lg-border)]">
            <div className="p-3 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] flex items-center gap-2.5">
              {serverStatus.apiKeyConfigured ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
              ) : (
                <XCircle className="w-4 h-4 text-rose-500 shrink-0" />
              )}
              <div className="min-w-0">
                <div className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                  Sunucu API Anahtarı
                </div>
                <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                  {serverStatus.apiKeyConfigured
                    ? "Sunucu ortamında tanımlı (değer gizli)"
                    : "Sunucu ortam değişkeni eksik"}
                </div>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] flex items-center gap-2.5">
              {serverStatus.fastProfileConfigured ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
              )}
              <div className="min-w-0">
                <div className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                  Hızlı Yanıt Profili
                </div>
                <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                  {serverStatus.fastProfilePlaceholderWarning
                    ? "Geçersiz yer tutucu tespit edildi"
                    : serverStatus.fastProfileConfigured
                    ? "Sunucu ortamında tanımlı"
                    : "Sunucu ortam değişkeni eksik"}
                </div>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] flex items-center gap-2.5">
              {serverStatus.advancedProfileConfigured ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
              )}
              <div className="min-w-0">
                <div className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                  Derin Yanıt Profili
                </div>
                <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                  {serverStatus.advancedProfilePlaceholderWarning
                    ? "Geçersiz yer tutucu tespit edildi"
                    : serverStatus.advancedProfileConfigured
                    ? "Sunucu ortamında tanımlı"
                    : "Sunucu ortam değişkeni eksik"}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Real Health Check Result */}
        {health && (
          <div
            className={`p-4 rounded-2xl border text-xs space-y-2 ${
              health.reachable
                ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-900 dark:text-emerald-200"
                : "bg-rose-500/10 border-rose-500/30 text-rose-900 dark:text-rose-200"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <strong className="font-bold">{health.statusMessage}</strong>
              <span className="opacity-80 tabular-nums">
                {health.latencyMs !== null ? `${health.latencyMs} ms · ` : ""}
                {new Date(health.checkedAt).toLocaleTimeString("tr-TR")}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              <div>
                <strong>Hızlı Yanıt:</strong> {health.profiles.fast.note}
              </div>
              <div>
                <strong>Derin Yanıt:</strong> {health.profiles.advanced.note}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Telemetry Summary Cards */}
      {stats && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="m3-card rounded-2xl p-4 space-y-1">
            <div className="text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)]">
              İstekler (Son 7 Gün)
            </div>
            <div className="text-2xl font-bold tabular-nums text-[var(--md-sys-color-on-surface)]">
              {stats.totalRequests7d}
            </div>
            <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
              Son 24 saat: {stats.totalRequests24h} · Toplam sohbet: {stats.totalChats}
            </div>
          </div>

          <div className="m3-card rounded-2xl p-4 space-y-1">
            <div className="text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)]">
              Hata Oranı &amp; Limit
            </div>
            <div className="text-2xl font-bold tabular-nums text-[var(--md-sys-color-on-surface)]">
              %{stats.errorRatePct}
            </div>
            <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
              Hatalı: {stats.failedCount} · Limitlenen: {stats.rateLimitedCount}
            </div>
          </div>

          <div className="m3-card rounded-2xl p-4 space-y-1">
            <div className="text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)]">
              Ortalama Gecikme
            </div>
            <div className="text-2xl font-bold tabular-nums text-[var(--md-sys-color-on-surface)]">
              {stats.avgLatencyMs !== null ? `${stats.avgLatencyMs} ms` : "—"}
            </div>
            <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
              Hızlı: {stats.profileUsage.fast} · Derin: {stats.profileUsage.advanced}
            </div>
          </div>

          <div className="m3-card rounded-2xl p-4 space-y-1">
            <div className="text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)]">
              Raporlanan Token
            </div>
            <div className="text-2xl font-bold tabular-nums text-[var(--md-sys-color-on-surface)]">
              {stats.tokens.reportedEvents > 0
                ? stats.tokens.totalTokens.toLocaleString("tr-TR")
                : "—"}
            </div>
            <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
              {stats.tokens.reportedEvents > 0
                ? `${stats.tokens.reportedEvents} olayda bildirildi`
                : "Henüz token verisi yok"}
            </div>
          </div>
        </div>
      )}

      {/* Configuration Form */}
      <form onSubmit={handleSave} className="m3-card rounded-[24px] p-5 space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
            <h3 className="text-sm font-bold text-[var(--md-sys-color-on-surface)]">
              Çalışma Durumu ve Limit Kontrolleri
            </h3>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="px-4 h-9 rounded-xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-95 disabled:opacity-50 cursor-pointer"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            <span>Ayarları Kaydet</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <label className="space-y-1.5 block">
            <span className="text-xs font-semibold text-[var(--md-sys-color-on-surface)]">
              Servis Durumu
            </span>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as GenAiServiceStatus)}
              className="w-full h-10 px-3 rounded-xl bg-[var(--md-sys-color-surface)] border border-[var(--lg-border)] text-xs font-semibold text-[var(--md-sys-color-on-surface)]"
            >
              <option value="enabled">Etkin</option>
              <option value="maintenance">Bakımda</option>
              <option value="disabled">Devre Dışı</option>
            </select>
          </label>

          <label className="space-y-1.5 block">
            <span className="text-xs font-semibold text-[var(--md-sys-color-on-surface)]">
              Varsayılan Yanıt Modu
            </span>
            <select
              value={defaultProfile}
              onChange={(e) => setDefaultProfile(e.target.value as GenAiProfile)}
              className="w-full h-10 px-3 rounded-xl bg-[var(--md-sys-color-surface)] border border-[var(--lg-border)] text-xs font-semibold text-[var(--md-sys-color-on-surface)]"
            >
              <option value="fast">Hızlı Yanıt</option>
              <option value="advanced">Derin Yanıt</option>
            </select>
          </label>

          <div className="space-y-2 pt-1">
            <span className="text-xs font-semibold text-[var(--md-sys-color-on-surface)] block">
              Aktif Yanıt Profilleri
            </span>
            <div className="flex items-center gap-4 pt-1">
              <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={fastEnabled}
                  onChange={(e) => setFastEnabled(e.target.checked)}
                />
                <span>Hızlı Yanıt</span>
              </label>
              <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={advancedEnabled}
                  onChange={(e) => setAdvancedEnabled(e.target.checked)}
                />
                <span>Derin Yanıt</span>
              </label>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5 pt-2 border-t border-[var(--lg-border)]">
          <label className="space-y-1 block">
            <span className="text-[11.5px] font-semibold text-[var(--md-sys-color-on-surface-variant)]">
              Günlük Limit (birim)
            </span>
            <input
              type="number"
              min={1}
              max={5000}
              value={dailyLimit}
              onChange={(e) => setDailyLimit(Number(e.target.value))}
              className="w-full h-9 px-3 rounded-xl bg-[var(--md-sys-color-surface)] border border-[var(--lg-border)] text-xs tabular-nums"
            />
          </label>

          <label className="space-y-1 block">
            <span className="text-[11.5px] font-semibold text-[var(--md-sys-color-on-surface-variant)]">
              Dakika Limiti (istek/dk)
            </span>
            <input
              type="number"
              min={1}
              max={120}
              value={perMinuteLimit}
              onChange={(e) => setPerMinuteLimit(Number(e.target.value))}
              className="w-full h-9 px-3 rounded-xl bg-[var(--md-sys-color-surface)] border border-[var(--lg-border)] text-xs tabular-nums"
            />
          </label>

          <label className="space-y-1 block">
            <span className="text-[11.5px] font-semibold text-[var(--md-sys-color-on-surface-variant)]">
              Hızlı Yanıt Puan Ağırlığı
            </span>
            <input
              type="number"
              min={1}
              max={10}
              value={fastCostWeight}
              onChange={(e) => setFastCostWeight(Number(e.target.value))}
              className="w-full h-9 px-3 rounded-xl bg-[var(--md-sys-color-surface)] border border-[var(--lg-border)] text-xs tabular-nums"
            />
          </label>

          <label className="space-y-1 block">
            <span className="text-[11.5px] font-semibold text-[var(--md-sys-color-on-surface-variant)]">
              Derin Yanıt Puan Ağırlığı
            </span>
            <input
              type="number"
              min={1}
              max={10}
              value={advancedCostWeight}
              onChange={(e) => setAdvancedCostWeight(Number(e.target.value))}
              className="w-full h-9 px-3 rounded-xl bg-[var(--md-sys-color-surface)] border border-[var(--lg-border)] text-xs tabular-nums"
            />
          </label>

          <label className="space-y-1 block">
            <span className="text-[11.5px] font-semibold text-[var(--md-sys-color-on-surface-variant)]">
              Maks. Mesaj Karakteri
            </span>
            <input
              type="number"
              min={200}
              max={20000}
              value={maxInputChars}
              onChange={(e) => setMaxInputChars(Number(e.target.value))}
              className="w-full h-9 px-3 rounded-xl bg-[var(--md-sys-color-surface)] border border-[var(--lg-border)] text-xs tabular-nums"
            />
          </label>

          <label className="space-y-1 block">
            <span className="text-[11.5px] font-semibold text-[var(--md-sys-color-on-surface-variant)]">
              Maks. Çıktı Token
            </span>
            <input
              type="number"
              min={128}
              max={8192}
              value={maxOutputTokens}
              onChange={(e) => setMaxOutputTokens(Number(e.target.value))}
              className="w-full h-9 px-3 rounded-xl bg-[var(--md-sys-color-surface)] border border-[var(--lg-border)] text-xs tabular-nums"
            />
          </label>

          <label className="space-y-1 block">
            <span className="text-[11.5px] font-semibold text-[var(--md-sys-color-on-surface-variant)]">
              Zaman Aşımı (ms)
            </span>
            <input
              type="number"
              min={5000}
              max={120000}
              step={1000}
              value={requestTimeoutMs}
              onChange={(e) => setRequestTimeoutMs(Number(e.target.value))}
              className="w-full h-9 px-3 rounded-xl bg-[var(--md-sys-color-surface)] border border-[var(--lg-border)] text-xs tabular-nums"
            />
          </label>

          <label className="space-y-1 block">
            <span className="text-[11.5px] font-semibold text-[var(--md-sys-color-on-surface-variant)]">
              Eşzamanlı İstek / Kullanıcı
            </span>
            <input
              type="number"
              min={1}
              max={10}
              value={maxConcurrentPerUser}
              onChange={(e) => setMaxConcurrentPerUser(Number(e.target.value))}
              className="w-full h-9 px-3 rounded-xl bg-[var(--md-sys-color-surface)] border border-[var(--lg-border)] text-xs tabular-nums"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-[var(--lg-border)]">
          <label className="space-y-1 block">
            <span className="text-xs font-semibold text-[var(--md-sys-color-on-surface)]">
              Bakım Mesajı
            </span>
            <textarea
              rows={2}
              maxLength={400}
              value={maintenanceMessage}
              onChange={(e) => setMaintenanceMessage(e.target.value)}
              className="w-full p-2.5 rounded-xl bg-[var(--md-sys-color-surface)] border border-[var(--lg-border)] text-xs resize-none"
            />
          </label>

          <label className="space-y-1 block">
            <span className="text-xs font-semibold text-[var(--md-sys-color-on-surface)]">
              Özel Kullanıcı Hata Metni (Opsiyonel)
            </span>
            <textarea
              rows={2}
              maxLength={400}
              value={customErrorMessage}
              onChange={(e) => setCustomErrorMessage(e.target.value)}
              placeholder="Boş bırakılırsa standart Türkçe hata mesajları kullanılır."
              className="w-full p-2.5 rounded-xl bg-[var(--md-sys-color-surface)] border border-[var(--lg-border)] text-xs resize-none"
            />
          </label>
        </div>
      </form>

      {/* Abuse Indicators Table (No chat content ever shown!) */}
      {stats && (
        <div className="m3-card rounded-[24px] p-5 space-y-3">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-amber-500" />
            <h3 className="text-sm font-bold text-[var(--md-sys-color-on-surface)]">
              Son 24 Saat Kullanım Yoğunluğu (İçerik Gizli)
            </h3>
          </div>
          {stats.abuseIndicators24h.length === 0 ? (
            <p className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
              Son 24 saatte kayıtlı Genç AI kullanımı bulunmuyor.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[var(--lg-border)] text-[var(--md-sys-color-on-surface-variant)]">
                    <th className="py-2 pr-3 font-semibold">Kullanıcı</th>
                    <th className="py-2 px-3 font-semibold">24s İstek</th>
                    <th className="py-2 px-3 font-semibold">Limitlenen</th>
                    <th className="py-2 pl-3 font-semibold">Hatalı</th>
                  </tr>
                </thead>
                <tbody>
                  {stats.abuseIndicators24h.map((row) => (
                    <tr key={row.userId} className="border-b last:border-b-0 border-[var(--lg-border)]/60">
                      <td className="py-2.5 pr-3 font-semibold text-[var(--md-sys-color-on-surface)]">
                        @{row.username}
                      </td>
                      <td className="py-2.5 px-3 tabular-nums">{row.requests24h}</td>
                      <td className="py-2.5 px-3 tabular-nums text-amber-600 dark:text-amber-400 font-semibold">
                        {row.rateLimited24h}
                      </td>
                      <td className="py-2.5 pl-3 tabular-nums text-rose-600 dark:text-rose-400">
                        {row.failed24h}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
