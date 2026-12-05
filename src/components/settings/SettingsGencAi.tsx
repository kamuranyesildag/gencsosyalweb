import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import {
  Zap,
  Sparkles,
  HelpCircle,
  ExternalLink,
  ShieldCheck,
  Loader2,
  CheckCircle2,
} from "lucide-react";
import {
  genaiApi,
  type GenAiOnboardingState,
  type GenAiProfile,
  type GenAiPublicConfig,
  type GenAiUsage,
} from "../../lib/genaiApi";
import { GencAiBrandMark } from "../genai/GencAiBrandMark";

export function SettingsGencAi({
  showMsg,
}: {
  showMsg: (text: string, type?: "success" | "error") => void;
}) {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [config, setConfig] = useState<GenAiPublicConfig | null>(null);
  const [onboarding, setOnboarding] = useState<GenAiOnboardingState | null>(null);
  const [usage, setUsage] = useState<GenAiUsage | null>(null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [cfg, onb, usg] = await Promise.all([
          genaiApi.getConfig(),
          genaiApi.getOnboarding(),
          genaiApi.getUsage(),
        ]);
        if (!mounted) return;
        setConfig(cfg);
        setOnboarding(onb);
        setUsage(usg);
      } catch {
        if (mounted) showMsg("Genç AI tercihleri yüklenemedi.", "error");
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [showMsg]);

  const handleDefaultProfileChange = async (profile: GenAiProfile) => {
    setSaving(true);
    try {
      const updated = await genaiApi.updateOnboarding({ defaultProfile: profile });
      setOnboarding(updated);
      showMsg("Varsayılan Genç AI yanıt modu güncellendi.", "success");
    } catch {
      showMsg("Tercih kaydedilemedi.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleRestartTour = async () => {
    try {
      await genaiApi.updateOnboarding({
        onboardingStatus: "skipped",
        hideTourForever: false,
      });
    } catch {
      // Proceed to tour anyway
    }
    navigate("/genc-ai?tour=1");
  };

  if (loading) {
    return (
      <div className="m3-card rounded-[24px] p-6 flex items-center justify-center gap-2 text-sm text-[var(--md-sys-color-on-surface-variant)]">
        <Loader2 className="w-4 h-4 animate-spin text-[var(--md-sys-color-primary)]" />
        <span>Genç AI ayarları yükleniyor...</span>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Hero Launch Card */}
      <div className="m3-card rounded-[24px] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <GencAiBrandMark size="lg" />
          <div>
            <h3 className="text-base font-bold text-[var(--md-sys-color-on-surface)]">Genç AI</h3>
            <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
              Fikirlerini geliştir, öğren, üret ve keşfet.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => navigate("/genc-ai")}
          className="inline-flex items-center justify-center gap-1.5 px-4 h-10 rounded-xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-xs font-semibold hover:opacity-95 transition-opacity cursor-pointer shrink-0"
        >
          <span>Genç AI&apos;ı Aç</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Default Response Profile */}
      <div className="m3-card rounded-[24px] p-5 space-y-3.5">
        <div>
          <h4 className="text-sm font-bold text-[var(--md-sys-color-on-surface)]">
            Varsayılan Yanıt Modu
          </h4>
          <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
            Yeni sohbet açtığında otomatik seçilecek deneyim profilini belirle.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {(config?.profiles || []).map((prof) => {
            const isSelected = onboarding?.defaultProfile === prof.id;
            const Icon = prof.id === "fast" ? Zap : Sparkles;
            return (
              <button
                key={prof.id}
                type="button"
                disabled={saving || !prof.enabled}
                onClick={() => handleDefaultProfileChange(prof.id)}
                className={`text-left p-4 rounded-2xl border transition-all cursor-pointer disabled:opacity-50 ${
                  isSelected
                    ? "border-[var(--md-sys-color-primary)] bg-[var(--md-sys-color-primary-container)]/50"
                    : "border-[var(--md-sys-color-outline-variant)] hover:border-[var(--md-sys-color-primary)]/40"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-bold text-sm text-[var(--md-sys-color-on-surface)]">
                    <Icon className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
                    <span>{prof.label}</span>
                  </div>
                  {isSelected && (
                    <CheckCircle2 className="w-4 h-4 text-[var(--md-sys-color-primary)] shrink-0" />
                  )}
                </div>
                <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-1.5 leading-relaxed">
                  {prof.description}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Usage Quota & Interactive Tour */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {usage && (
          <div className="m3-card rounded-[24px] p-5 space-y-2.5">
            <h4 className="text-sm font-bold text-[var(--md-sys-color-on-surface)]">
              Günlük Kullanım Durumu
            </h4>
            <div className="flex items-baseline justify-between">
              <span className="text-2xl font-extrabold tabular-nums text-[var(--md-sys-color-on-surface)]">
                {usage.dailyUsedPoints}
                <span className="text-sm font-medium text-[var(--md-sys-color-on-surface-variant)]">
                  {" "}
                  / {usage.dailyLimitPoints}
                </span>
              </span>
              <span className="text-xs font-semibold text-[var(--md-sys-color-primary)]">
                {usage.dailyRemainingPoints} kaldı
              </span>
            </div>
            <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
              Yenilenme:{" "}
              {new Date(usage.dailyResetAt).toLocaleString("tr-TR", {
                day: "numeric",
                month: "short",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </p>
          </div>
        )}

        <div className="m3-card rounded-[24px] p-5 flex flex-col justify-between gap-3">
          <div>
            <h4 className="text-sm font-bold text-[var(--md-sys-color-on-surface)]">
              İlk Kullanım Rehberi
            </h4>
            <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-1 leading-relaxed">
              Genç AI arayüzünü adım adım gösteren etkileşimli tanıtımı istediğin zaman yeniden başlatabilirsin.
            </p>
          </div>
          <button
            type="button"
            onClick={handleRestartTour}
            className="inline-flex items-center justify-center gap-2 px-4 h-9 rounded-xl border border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--glass-tint-hover)] text-xs font-semibold text-[var(--md-sys-color-on-surface)] transition-colors cursor-pointer"
          >
            <HelpCircle className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
            <span>Tanıtımı yeniden göster</span>
          </button>
        </div>
      </div>

      {/* Privacy & Data Handling Disclosure */}
      <div className="m3-card rounded-[24px] p-5 flex items-start gap-3">
        <ShieldCheck className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <h4 className="text-sm font-bold text-[var(--md-sys-color-on-surface)]">
            Gizlilik ve Veri Kullanımı
          </h4>
          <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
            {config?.privacyNotice ||
              "Genç AI yanıtları üretilirken mesajların güvenli sunucular üzerinden üçüncü taraf yapay zekâ işleme servisine iletilir. Sohbetlerin reklam veya ilgisiz profil çıkarma amacıyla kullanılmaz ve dilediğin zaman kalıcı olarak silebilirsin."}
          </p>
        </div>
      </div>
    </div>
  );
}
