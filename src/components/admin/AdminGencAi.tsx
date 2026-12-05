import React, { useEffect, useState, useCallback } from "react";
import {
  Activity,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  RefreshCw,
  Save,
  Shield,
  Sliders,
  Zap,
  Sparkles,
  Loader2,
  Users,
} from "lucide-react";
import {
  genaiApi,
  type GenAiAdminSettings,
  type GenAiAdminSettingsResponse,
  type GenAiAdminStats,
  type GenAiHealthCheckReport,
} from "../../lib/genaiApi";
import { GencAiBrandMark } from "../genai/GencAiBrandMark";
import { toast } from "../ui/Toast";

export function AdminGencAi() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [checkingHealth, setCheckingHealth] = useState(false);

  const [envReadiness, setEnvReadiness] = useState<
    GenAiAdminSettingsResponse["environmentReadiness"] | null
  >(null);
  const [form, setForm] = useState<GenAiAdminSettings | null>(null);
  const [stats, setStats] = useState<GenAiAdminStats | null>(null);
  const [healthReport, setHealthReport] = useState<GenAiHealthCheckReport | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [settingsRes, statsRes] = await Promise.all([
        genaiApi.adminGetSettings(),
        genaiApi.adminGetStats(),
      ]);
      setForm(settingsRes.settings);
      setEnvReadiness(settingsRes.environmentReadiness);
      setStats(statsRes);
    } catch (err: any) {
      toast.error(err?.message || "Genç AI yönetim verileri yüklenemedi.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSave = async () => {
    if (!form) return;
    setSaving(true);
    try {
      const updated = await genaiApi.adminUpdateSettings({
        serviceStatus: form.serviceStatus,
        fastEnabled: form.fastEnabled,
        advancedEnabled: form.advancedEnabled,
        defaultProfile: form.defaultProfile,
        dailyLimitPerUser: Number(form.dailyLimitPerUser),
        minuteLimitPerUser: Number(form.minuteLimitPerUser),
        advancedWeight: Number(form.advancedWeight),
        maxMessageChars: Number(form.maxMessageChars),
        maxOutputTokens: Number(form.maxOutputTokens),
        requestTimeoutMs: Number(form.requestTimeoutMs),
        maxConcurrentRequests: Number(form.maxConcurrentRequests),
        maintenanceMessage: form.maintenanceMessage,
        customErrorMessage: form.customErrorMessage,
      });
      setForm(updated);
      toast.success("Genç AI ayarları kaydedildi ve denetim kaydına işlendi.");
    } catch (err: any) {
      toast.error(err?.message || "Ayarlar kaydedilemedi.");
    } finally {
      setSaving(false);
    }
  };

  const handleHealthCheck = async () => {
    setCheckingHealth(true);
    try {
      const report = await genaiApi.adminRunHealthCheck();
      setHealthReport(report);
      if (report.overallStatus === "healthy") {
        toast.success("Sunucu bağlantı kontrolü başarılı: her iki profil yanıt veriyor.");
      } else if (report.overallStatus === "degraded") {
        toast.warning("Kısmi erişim: yalnızca bir profil yanıt veriyor.");
      } else if (report.overallStatus === "not_configured") {
        toast.warning("Sunucu ortam değişkenleri henüz yapılandırılmamış.");
      } else {
        toast.error("Sağlayıcıya ulaşılamadı. Ayrıntıları kontrol edin.");
      }
    } catch (err: any) {
      toast.error(err?.message || "Durum kontrolü başarısız oldu.");
    } finally {
      setCheckingHealth(false);
    }
  };

  if (loading || !form) {
    return (
      <div className="m3-card rounded-[24px] p-8 flex items-center justify-center gap-2 text-sm text-[var(--md-sys-color-on-surface-variant)]">
        <Loader2 className="w-4 h-4 animate-spin text-[var(--md-sys-color-primary)]" />
        <span>Genç AI yönetim paneli yükleniyor...</span>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="m3-card rounded-[24px] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <GencAiBrandMark size="lg" />
          <div>
            <h2 className="text-lg font-bold text-[var(--md-sys-color-on-surface)] tracking-tight">
              Genç AI Operasyon ve Güvenlik Yönetimi
            </h2>
            <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
              Çalışma durumu, yanıt profilleri, kullanıcı limitleri, sağlık kontrolü ve gözlemleme.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadData}
            className="px-3.5 h-9 rounded-xl border border-[var(--md-sys-color-outline-variant)] text-xs font-semibold flex items-center gap-1.5 hover:bg-[var(--glass-tint-hover)] cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Yenile</span>
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="px-4 h-9 rounded-xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-xs font-semibold flex items-center gap-1.5 hover:opacity-95 disabled:opacity-50 cursor-pointer"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            <span>Ayarları Kaydet</span>
          </button>
        </div>
      </div>

      {/* KPI Metrics Row */}
      {stats && (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="m3-card rounded-2xl p-4">
            <div className="text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)]">
              Son 24 Saat İstek
            </div>
            <div className="text-2xl font-extrabold mt-1 tabular-nums">{stats.totalRequests24h}</div>
            <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
              7 gün: {stats.totalRequests7d}
            </div>
          </div>
          <div className="m3-card rounded-2xl p-4">
            <div className="text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)]">
              Hata Oranı (7g)
            </div>
            <div className="text-2xl font-extrabold mt-1 tabular-nums">%{stats.errorRatePercent}</div>
            <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
              Hata: {stats.failedCount} • Limit: {stats.rateLimitedCount}
            </div>
          </div>
          <div className="m3-card rounded-2xl p-4">
            <div className="text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)]">
              Ort. Gecikme
            </div>
            <div className="text-2xl font-extrabold mt-1 tabular-nums">
              {stats.avgLatencyMs !== null ? `${stats.avgLatencyMs} ms` : "—"}
            </div>
            <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
              Aktif eşzamanlı: {stats.concurrency.activeGlobalRequests}
            </div>
          </div>
          <div className="m3-card rounded-2xl p-4">
            <div className="text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)]">
              Profil Dağılımı
            </div>
            <div className="text-sm font-bold mt-2 space-y-0.5 tabular-nums">
              <div className="flex justify-between">
                <span>Hızlı Yanıt:</span>
                <span>{stats.profileUsage.fast}</span>
              </div>
              <div className="flex justify-between">
                <span>Derin Yanıt:</span>
                <span>{stats.profileUsage.advanced}</span>
              </div>
            </div>
          </div>
          <div className="m3-card rounded-2xl p-4 col-span-2 lg:col-span-1">
            <div className="text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)]">
              Toplam Token (7g)
            </div>
            <div className="text-2xl font-extrabold mt-1 tabular-nums">
              {stats.tokens ? stats.tokens.totalTokens.toLocaleString("tr-TR") : "—"}
            </div>
            <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
              {stats.tokens ? `Toplam sohbet: ${stats.totalChats}` : `Sohbet: ${stats.totalChats}`}
            </div>
          </div>
        </div>
      )}

      {/* Server Environment Readiness & Live Health Check */}
      <div className="m3-card rounded-[24px] p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Activity className="w-5 h-5 text-[var(--md-sys-color-primary)]" />
            <div>
              <h3 className="text-sm font-bold">Sistem Durum Kontrolü (Sunucu Tarafı)</h3>
              <p className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                API anahtarları ve gerçek model kimlikleri yalnızca sunucu ortam değişkenlerinde saklanır ve arayüze asla dönmez.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleHealthCheck}
            disabled={checkingHealth}
            className="px-4 h-9 rounded-xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-xs font-bold flex items-center justify-center gap-1.5 hover:opacity-90 disabled:opacity-50 cursor-pointer shrink-0"
          >
            {checkingHealth ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Shield className="w-3.5 h-3.5" />
            )}
            <span>Canlı Bağlantı Testi Çalıştır</span>
          </button>
        </div>

        {envReadiness && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            {[
              { label: "Sunucu API Anahtarı", ok: envReadiness.apiKeyConfigured },
              { label: "Hızlı Yanıt Yapılandırması", ok: envReadiness.fastProfileConfigured },
              { label: "Derin Yanıt Yapılandırması", ok: envReadiness.advancedProfileConfigured },
            ].map((item) => (
              <div
                key={item.label}
                className="flex items-center justify-between p-3 rounded-xl bg-[var(--md-sys-color-surface-container)]/75 border border-[var(--md-sys-color-outline-variant)]"
              >
                <span className="font-semibold">{item.label}</span>
                {item.ok ? (
                  <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-bold">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Tanımlı
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-bold">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    Eksik
                  </span>
                )}
              </div>
            ))}
          </div>
        )}

        {healthReport && (
          <div className="p-4 rounded-2xl bg-[var(--md-sys-color-surface-container)]/60 border border-[var(--md-sys-color-outline-variant)] space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold">
                Son Gerçek Kontrol:{" "}
                {new Date(healthReport.checkedAt).toLocaleTimeString("tr-TR")}
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-lg font-bold ${
                  healthReport.overallStatus === "healthy"
                    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                    : healthReport.overallStatus === "degraded"
                    ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                    : "bg-rose-500/15 text-rose-700 dark:text-rose-300"
                }`}
              >
                {healthReport.overallStatus === "healthy"
                  ? "Sağlıklı"
                  : healthReport.overallStatus === "degraded"
                  ? "Kısmi Erişim"
                  : healthReport.overallStatus === "not_configured"
                  ? "Yapılandırılmamış"
                  : "Erişilemiyor"}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {(["fast", "advanced"] as const).map((key) => {
                const res = healthReport.profiles[key];
                return (
                  <div
                    key={key}
                    className="p-3 rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] space-y-1"
                  >
                    <div className="flex items-center justify-between font-bold">
                      <span>{key === "fast" ? "Hızlı Yanıt" : "Derin Yanıt"}</span>
                      {res.reachable ? (
                        <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {res.latencyMs !== null ? `${res.latencyMs} ms` : "Aktif"}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400">
                          <XCircle className="w-3.5 h-3.5" />
                          Başarısız
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                      {res.message}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Runtime Controls Form */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Service Status & Profiles */}
        <div className="m3-card rounded-[24px] p-5 space-y-4">
          <div className="flex items-center gap-2 font-bold text-sm">
            <Sliders className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
            <span>Servis Durumu ve Profiller</span>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)]">
              Genç AI Çalışma Modu
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: "active" as const, label: "Etkin" },
                { id: "maintenance" as const, label: "Bakımda" },
                { id: "disabled" as const, label: "Devre Dışı" },
              ].map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setForm({ ...form, serviceStatus: st.id })}
                  className={`h-9 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                    form.serviceStatus === st.id
                      ? "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-transparent"
                      : "border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--glass-tint-hover)]"
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5 pt-1">
            <label className="flex items-center justify-between p-3 rounded-xl bg-[var(--md-sys-color-surface-container)]/70 cursor-pointer">
              <div className="flex items-center gap-2 text-xs font-semibold">
                <Zap className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
                <span>Hızlı Yanıt Profilini Etkinleştir</span>
              </div>
              <input
                type="checkbox"
                checked={form.fastEnabled}
                onChange={(e) => setForm({ ...form, fastEnabled: e.target.checked })}
                className="w-4 h-4 accent-[var(--md-sys-color-primary)]"
              />
            </label>

            <label className="flex items-center justify-between p-3 rounded-xl bg-[var(--md-sys-color-surface-container)]/70 cursor-pointer">
              <div className="flex items-center gap-2 text-xs font-semibold">
                <Sparkles className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
                <span>Derin Yanıt Profilini Etkinleştir</span>
              </div>
              <input
                type="checkbox"
                checked={form.advancedEnabled}
                onChange={(e) => setForm({ ...form, advancedEnabled: e.target.checked })}
                className="w-4 h-4 accent-[var(--md-sys-color-primary)]"
              />
            </label>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)]">
              Varsayılan Profil
            </label>
            <select
              value={form.defaultProfile}
              onChange={(e) =>
                setForm({
                  ...form,
                  defaultProfile: e.target.value === "advanced" ? "advanced" : "fast",
                })
              }
              className="w-full h-10 px-3 rounded-xl text-xs font-semibold bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)]"
            >
              <option value="fast">Hızlı Yanıt</option>
              <option value="advanced">Derin Yanıt</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)]">
              Bakım Mesajı
            </label>
            <textarea
              rows={2}
              value={form.maintenanceMessage}
              onChange={(e) => setForm({ ...form, maintenanceMessage: e.target.value })}
              className="w-full p-2.5 rounded-xl text-xs bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] resize-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)]">
              Genel Hata Mesajı
            </label>
            <textarea
              rows={2}
              value={form.customErrorMessage}
              onChange={(e) => setForm({ ...form, customErrorMessage: e.target.value })}
              className="w-full p-2.5 rounded-xl text-xs bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] resize-none"
            />
          </div>
        </div>

        {/* Limits & Quotas */}
        <div className="m3-card rounded-[24px] p-5 space-y-4">
          <div className="flex items-center gap-2 font-bold text-sm">
            <Shield className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
            <span>Kullanım Limitleri ve Güvenlik Sınırları</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
            <label className="space-y-1">
              <span className="font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                Günlük Kullanıcı Puan Limiti
              </span>
              <input
                type="number"
                min={1}
                max={5000}
                value={form.dailyLimitPerUser}
                onChange={(e) => setForm({ ...form, dailyLimitPerUser: Number(e.target.value) })}
                className="w-full h-10 px-3 rounded-xl bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] font-semibold"
              />
            </label>

            <label className="space-y-1">
              <span className="font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                Dakikalık İstek Limiti
              </span>
              <input
                type="number"
                min={1}
                max={120}
                value={form.minuteLimitPerUser}
                onChange={(e) => setForm({ ...form, minuteLimitPerUser: Number(e.target.value) })}
                className="w-full h-10 px-3 rounded-xl bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] font-semibold"
              />
            </label>

            <label className="space-y-1">
              <span className="font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                Derin Yanıt Kota Ağırlığı (puan)
              </span>
              <input
                type="number"
                min={1}
                max={10}
                value={form.advancedWeight}
                onChange={(e) => setForm({ ...form, advancedWeight: Number(e.target.value) })}
                className="w-full h-10 px-3 rounded-xl bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] font-semibold"
              />
            </label>

            <label className="space-y-1">
              <span className="font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                Eşzamanlı İstek Sınırı (Global)
              </span>
              <input
                type="number"
                min={1}
                max={200}
                value={form.maxConcurrentRequests}
                onChange={(e) => setForm({ ...form, maxConcurrentRequests: Number(e.target.value) })}
                className="w-full h-10 px-3 rounded-xl bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] font-semibold"
              />
            </label>

            <label className="space-y-1">
              <span className="font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                Maksimum Mesaj Uzunluğu (karakter)
              </span>
              <input
                type="number"
                min={200}
                max={20000}
                value={form.maxMessageChars}
                onChange={(e) => setForm({ ...form, maxMessageChars: Number(e.target.value) })}
                className="w-full h-10 px-3 rounded-xl bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] font-semibold"
              />
            </label>

            <label className="space-y-1">
              <span className="font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                Maksimum Çıktı Token Sınırı
              </span>
              <input
                type="number"
                min={128}
                max={8192}
                value={form.maxOutputTokens}
                onChange={(e) => setForm({ ...form, maxOutputTokens: Number(e.target.value) })}
                className="w-full h-10 px-3 rounded-xl bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] font-semibold"
              />
            </label>

            <label className="space-y-1 sm:col-span-2">
              <span className="font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                İstek Zaman Aşımı (milisaniye)
              </span>
              <input
                type="number"
                min={5000}
                max={120000}
                step={1000}
                value={form.requestTimeoutMs}
                onChange={(e) => setForm({ ...form, requestTimeoutMs: Number(e.target.value) })}
                className="w-full h-10 px-3 rounded-xl bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] font-semibold"
              />
            </label>
          </div>

          <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
            Not: Hızlı Yanıt her istekte 1 puan, Derin Yanıt belirlenen ağırlık kadar puan kullanır.
          </p>
        </div>
      </div>

      {/* Abuse / High Volume Indicators (Counts ONLY — NO chat content) */}
      {stats && stats.topUsers.length > 0 && (
        <div className="m3-card rounded-[24px] p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-bold text-sm">
              <Users className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
              <span>Yoğun Kullanım Göstergeleri (Son 7 Gün — İçerik Gizli)</span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface-variant)]">
                  <th className="py-2 pr-3 font-semibold">Kullanıcı</th>
                  <th className="py-2 px-3 font-semibold">İstek</th>
                  <th className="py-2 px-3 font-semibold">Hata</th>
                  <th className="py-2 pl-3 font-semibold">Limit Aşımı</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--md-sys-color-outline-variant)]">
                {stats.topUsers.map((u) => (
                  <tr key={u.userId}>
                    <td className="py-2.5 pr-3 font-semibold">@{u.username}</td>
                    <td className="py-2.5 px-3 tabular-nums">{u.requests}</td>
                    <td className="py-2.5 px-3 tabular-nums">{u.errors}</td>
                    <td className="py-2.5 pl-3 tabular-nums">
                      {u.rateLimited > 0 ? (
                        <span className="px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-300 font-bold">
                          {u.rateLimited}
                        </span>
                      ) : (
                        0
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
