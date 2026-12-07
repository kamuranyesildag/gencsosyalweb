import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import {
  ArrowRight,
  Compass,
  Layers,
  Loader2,
  ShieldCheck,
  Trash2,
  Zap,
} from "lucide-react";
import {
  deleteAllGenAiChats,
  getGenAiConfig,
  getGenAiOnboarding,
  getGenAiUsage,
  updateGenAiOnboarding,
  type GenAiOnboardingState,
  type GenAiProfile,
  type GenAiPublicConfig,
  type GenAiUsageSummary,
} from "../../lib/genaiApi";
import { GencAiBrandMark } from "../genai/GencAiBrandMark";

interface SettingsGencAiProps {
  showMsg: (text: string, type?: "success" | "error") => void;
}

export function SettingsGencAi({ showMsg }: SettingsGencAiProps) {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [config, setConfig] = useState<GenAiPublicConfig | null>(null);
  const [onboarding, setOnboarding] = useState<GenAiOnboardingState | null>(null);
  const [usage, setUsage] = useState<GenAiUsageSummary | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [restartingTour, setRestartingTour] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deletingAll, setDeletingAll] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [cfg, onb, usg] = await Promise.all([
          getGenAiConfig(),
          getGenAiOnboarding(),
          getGenAiUsage().catch(() => null),
        ]);
        if (!active) return;
        setConfig(cfg);
        setOnboarding(onb);
        setUsage(usg);
      } catch (err: any) {
        if (active) showMsg(err?.message || "Genç AI ayarları yüklenemedi.", "error");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleDefaultProfileChange = async (next: GenAiProfile | null) => {
    setSavingProfile(true);
    try {
      const updated = await updateGenAiOnboarding({ defaultProfile: next });
      setOnboarding(updated);
      showMsg("Varsayılan yanıt modu kaydedildi.");
    } catch (err: any) {
      showMsg(err?.message || "Varsayılan mod kaydedilemedi.", "error");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleRestartTour = async () => {
    setRestartingTour(true);
    try {
      await updateGenAiOnboarding({ restartTour: true });
      showMsg("İlk kullanım tanıtımı sıfırlandı. Genç AI açılıyor...");
      navigate("/ai");
    } catch (err: any) {
      showMsg(err?.message || "Tanıtım sıfırlanamadı.", "error");
    } finally {
      setRestartingTour(false);
    }
  };

  const handleDeleteAllChats = async () => {
    setDeletingAll(true);
    try {
      await deleteAllGenAiChats();
      setConfirmDeleteOpen(false);
      showMsg("Tüm Genç AI sohbet geçmişin kalıcı olarak silindi.");
    } catch (err: any) {
      showMsg(err?.message || "Sohbet geçmişi silinemedi.", "error");
    } finally {
      setDeletingAll(false);
    }
  };

  if (loading) {
    return (
      <div className="m3-card rounded-[24px] p-6 space-y-4 animate-pulse">
        <div className="h-16 rounded-2xl bg-[var(--md-sys-color-surface-container)]" />
        <div className="h-28 rounded-2xl bg-[var(--md-sys-color-surface-container)]" />
        <div className="h-24 rounded-2xl bg-[var(--md-sys-color-surface-container)]" />
      </div>
    );
  }

  const selectedPref = onboarding?.defaultProfile ?? null;

  return (
    <div className="space-y-5">
      {/* Header Card */}
      <div className="m3-card rounded-[24px] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <GencAiBrandMark size="md" />
          <div>
            <h3 className="text-base font-bold text-[var(--md-sys-color-on-surface)]">
              Genç AI Tercihleri
            </h3>
            <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
              Fikirlerini geliştir, öğren, üret ve keşfet. Varsayılan modunu, tanıtımı ve sohbet verilerini yönet.
            </p>
          </div>
        </div>
        <Link
          to="/ai"
          className="inline-flex items-center justify-center gap-1.5 px-4 h-10 rounded-xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-xs font-semibold hover:opacity-95 transition-opacity shrink-0"
        >
          <span>Genç AI&apos;ı Aç</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Default Response Profile */}
      <div className="m3-card rounded-[24px] p-5 space-y-4">
        <div>
          <h4 className="text-sm font-bold text-[var(--md-sys-color-on-surface)]">
            Varsayılan Yanıt Modu
          </h4>
          <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
            Yeni bir sohbet başlattığında otomatik olarak seçilecek modu belirle.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <button
            type="button"
            disabled={savingProfile}
            onClick={() => handleDefaultProfileChange(null)}
            className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
              selectedPref === null
                ? "bg-blue-500/10 border-[var(--md-sys-color-primary)]"
                : "bg-[var(--md-sys-color-surface-container-low)] border-[var(--lg-border)] hover:bg-[var(--md-sys-color-surface-container)]"
            }`}
          >
            <div className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">
              Sistem Varsayılanı
            </div>
            <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-1">
              Platformun önerdiği aktif varsayılan modu kullan.
            </p>
          </button>

          <button
            type="button"
            disabled={savingProfile}
            onClick={() => handleDefaultProfileChange("fast")}
            className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
              selectedPref === "fast"
                ? "bg-blue-500/10 border-[var(--md-sys-color-primary)]"
                : "bg-[var(--md-sys-color-surface-container-low)] border-[var(--lg-border)] hover:bg-[var(--md-sys-color-surface-container)]"
            }`}
          >
            <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--md-sys-color-on-surface)]">
              <Zap className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
              <span>Huwen 1.1 · Hızlı Yanıt</span>
            </div>
            <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-1">
              Günlük sorular, gönderi taslakları ve hızlı fikirler.
            </p>
          </button>

          <button
            type="button"
            disabled={savingProfile}
            onClick={() => handleDefaultProfileChange("advanced")}
            className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
              selectedPref === "advanced"
                ? "bg-blue-500/10 border-[var(--md-sys-color-primary)]"
                : "bg-[var(--md-sys-color-surface-container-low)] border-[var(--lg-border)] hover:bg-[var(--md-sys-color-surface-container)]"
            }`}
          >
            <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--md-sys-color-on-surface)]">
              <Layers className="w-3.5 h-3.5 text-indigo-500" />
              <span>Huwen 1.9 · Derin Yanıt</span>
            </div>
            <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-1">
              Kapsamlı açıklamalar, yaratıcı içerikler ve kod analizi.
            </p>
          </button>
        </div>
      </div>

      {/* Tour & Usage */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="m3-card rounded-[24px] p-5 flex flex-col justify-between gap-4">
          <div className="space-y-1">
            <h4 className="text-sm font-bold text-[var(--md-sys-color-on-surface)]">
              İlk Kullanım Tanıtımı
            </h4>
            <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
              Karşılama ekranını ve etkileşimli ekran içi rehberi istediğin zaman yeniden başlatabilirsin.
            </p>
          </div>
          <button
            type="button"
            disabled={restartingTour}
            onClick={handleRestartTour}
            className="w-full h-10 rounded-xl bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--lg-border)] text-xs font-semibold text-[var(--md-sys-color-on-surface)] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            {restartingTour ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Compass className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
            )}
            <span>Tanıtımı Yeniden Göster</span>
          </button>
        </div>

        <div className="m3-card rounded-[24px] p-5 space-y-2.5">
          <h4 className="text-sm font-bold text-[var(--md-sys-color-on-surface)]">
            Günlük Kullanım Durumu
          </h4>
          {usage ? (
            <div className="space-y-2">
              <div className="flex items-baseline justify-between text-xs">
                <span className="text-[var(--md-sys-color-on-surface-variant)]">
                  Bugün kullanılan
                </span>
                <span className="font-bold text-[var(--md-sys-color-on-surface)] tabular-nums">
                  {usage.usedUnitsToday} / {usage.dailyLimit} birim
                </span>
              </div>
              <div className="h-2 rounded-full bg-[var(--md-sys-color-surface-container-high)] overflow-hidden">
                <div
                  className="h-full bg-[var(--md-sys-color-primary)] rounded-full transition-all"
                  style={{
                    width: `${Math.min(
                      100,
                      Math.round((usage.usedUnitsToday / Math.max(1, usage.dailyLimit)) * 100)
                    )}%`,
                  }}
                />
              </div>
              <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                Huwen 1.1: {usage.profileWeights.fast} birim · Huwen 1.9: {usage.profileWeights.advanced} birim
              </p>
            </div>
          ) : (
            <p className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
              Kullanım özeti şu anda alınamadı.
            </p>
          )}
          {config && (
            <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
              Maksimum mesaj uzunluğu: {config.limits.maxInputChars.toLocaleString("tr-TR")} karakter
            </p>
          )}
        </div>
      </div>

      {/* Privacy & Data Management */}
      <div className="m3-card rounded-[24px] p-5 space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div className="space-y-1.5">
            <h4 className="text-sm font-bold text-[var(--md-sys-color-on-surface)]">
              Gizlilik ve Veri Saklama
            </h4>
            <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
              Genç AI konuşmaların yalnızca sohbet geçmişini sana gösterebilmek için Genç Sosyal hesabına bağlı olarak saklanır; reklam veya profil çıkarma amacıyla kullanılmaz. Yanıt üretmek için gönderdiğin mesajlar güvenli sunucu bağlantısı üzerinden üçüncü taraf yapay zekâ hizmetine iletilir. Şifre, doğrulama kodu veya hassas kişisel bilgilerini paylaşmamanı öneririz.
            </p>
          </div>
        </div>

        <div className="pt-3 border-t border-[var(--lg-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">
              Tüm Sohbet Geçmişini Temizle
            </div>
            <p className="text-[11.5px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
              Tüm sohbetlerin ve mesajların kalıcı olarak silinir; tanıtım ve varsayılan mod tercihlerin korunur.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setConfirmDeleteOpen(true)}
            className="px-4 h-9 rounded-xl bg-rose-500/12 hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 border border-rose-500/25 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Tüm Sohbetleri Sil</span>
          </button>
        </div>
      </div>

      {/* Confirmation Modal */}
      {confirmDeleteOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="alertdialog"
          aria-modal="true"
          onClick={() => !deletingAll && setConfirmDeleteOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--lg-border)] shadow-2xl p-5 space-y-4"
          >
            <div className="space-y-1.5">
              <h4 className="text-base font-bold text-[var(--md-sys-color-on-surface)]">
                Tüm Genç AI sohbetlerini sil?
              </h4>
              <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                Bu işlem tüm sohbet geçmişini ve mesajlarını kalıcı olarak kaldırır. Geri alınamaz.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={deletingAll}
                onClick={() => setConfirmDeleteOpen(false)}
                className="px-3.5 h-9 rounded-xl border border-[var(--lg-border)] text-xs font-semibold text-[var(--md-sys-color-on-surface)] cursor-pointer"
              >
                Vazgeç
              </button>
              <button
                type="button"
                disabled={deletingAll}
                onClick={handleDeleteAllChats}
                className="px-4 h-9 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {deletingAll && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Kalıcı Olarak Sil</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
