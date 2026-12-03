import React, { useState } from "react";
import { Palette, Moon, Sun, Monitor, Check, Sparkles } from "lucide-react";
import { useThemeStore, ThemeMode } from "../../context/useTheme";

interface SettingsAppearanceProps {
  showMsg: (text: string, type?: "success" | "error") => void;
}

const THEME_CARDS: {
  id: ThemeMode;
  title: string;
  subtitle: string;
  icon: React.ElementType;
  previewBg: string;
  previewCard: string;
  previewLine: string;
}[] = [
  {
    id: "light",
    title: "Açık Tema",
    subtitle: "Yüksek okunabilirlikli aydınlık arayüz",
    icon: Sun,
    previewBg: "bg-[#f6f7f9] border-slate-200",
    previewCard: "bg-white border-slate-200/80",
    previewLine: "bg-slate-300",
  },
  {
    id: "dark",
    title: "Koyu Tema",
    subtitle: "Gece kullanımı için derin obsidyen arayüz",
    icon: Moon,
    previewBg: "bg-[#090b10] border-slate-800",
    previewCard: "bg-[#11141c] border-slate-800",
    previewLine: "bg-slate-700",
  },
  {
    id: "system",
    title: "Sistem Teması",
    subtitle: "Cihazınızın işletim sistemi ayarını izler",
    icon: Monitor,
    previewBg: "bg-gradient-to-r from-[#f6f7f9] to-[#090b10] border-slate-400/30",
    previewCard: "bg-white/80 dark:bg-[#11141c]/80 border-slate-400/30",
    previewLine: "bg-blue-500/60",
  },
];

export function SettingsAppearance({ showMsg }: SettingsAppearanceProps) {
  const { theme, setTheme } = useThemeStore();
  const [animations, setAnimations] = useState(true);

  const handleSelectTheme = (mode: ThemeMode) => {
    setTheme(mode);
    const label =
      mode === "dark" ? "Koyu" : mode === "light" ? "Açık" : "Sistem";
    showMsg(`${label} tema etkinleştirildi.`, "success");
  };

  return (
    <div className="space-y-5">
      <section className="m3-card rounded-[24px] p-5 sm:p-6 space-y-5">
        <div className="pb-4 border-b border-[var(--lg-border)]">
          <h3 className="text-base font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2">
            <Palette className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
            Renk Teması Seçimi
          </h3>
          <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
            Seçtiğiniz tema anında uygulanır ve tarayıcınızda otomatik olarak
            hatırlanır.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          {THEME_CARDS.map((item) => {
            const Icon = item.icon;
            const isSelected = theme === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectTheme(item.id)}
                aria-pressed={isSelected}
                className={`text-left p-4 rounded-2xl border transition-all flex flex-col justify-between gap-3.5 cursor-pointer ${
                  isSelected
                    ? "bg-blue-500/8 dark:bg-blue-500/12 border-[var(--md-sys-color-primary)] ring-1 ring-[var(--md-sys-color-primary)]/25 shadow-xs"
                    : "bg-[var(--md-sys-color-surface-container)] border-[var(--lg-border)] hover:border-[var(--md-sys-color-primary)]/40 hover:bg-[var(--md-sys-color-surface-container-high)]"
                }`}
              >
                {/* Mini Theme Surface Preview */}
                <div
                  className={`w-full h-20 rounded-xl border p-2.5 flex flex-col justify-between ${item.previewBg}`}
                >
                  <div className="flex items-center justify-between">
                    <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />
                    <span
                      className={`w-5 h-5 rounded-full border flex items-center justify-center ${
                        isSelected
                          ? "bg-[var(--md-sys-color-primary)] border-[var(--md-sys-color-primary)] text-white"
                          : "border-slate-400/40 bg-transparent"
                      }`}
                    >
                      {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                    </span>
                  </div>
                  <div
                    className={`rounded-lg border p-2 space-y-1.5 ${item.previewCard}`}
                  >
                    <div className={`h-1.5 w-12 rounded-full ${item.previewLine}`} />
                    <div className={`h-1.5 w-20 rounded-full opacity-60 ${item.previewLine}`} />
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <div
                    className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                      isSelected
                        ? "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]"
                        : "bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] text-[var(--md-sys-color-on-surface-variant)]"
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                      {item.title}
                    </div>
                    <p className="text-[11.5px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5 leading-snug">
                      {item.subtitle}
                    </p>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Micro-Animations Switch */}
        <div className="p-4 rounded-2xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] flex items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] flex items-center justify-center shrink-0 mt-0.5">
              <Sparkles className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
            </div>
            <div>
              <div className="text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                Akıcı Geçiş ve Mikro Animasyonlar
              </div>
              <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5 leading-relaxed">
                Sekme geçişlerinde ve kart etkileşimlerinde yumuşak hareket
                efektlerini etkinleştirin.
              </p>
            </div>
          </div>

          <label className="relative inline-flex items-center cursor-pointer shrink-0">
            <input
              type="checkbox"
              className="sr-only peer"
              checked={animations}
              onChange={(e) => {
                setAnimations(e.target.checked);
                showMsg(
                  e.target.checked
                    ? "Arayüz animasyonları etkinleştirildi."
                    : "Arayüz animasyonları azaltıldı."
                );
              }}
            />
            <div className="w-11 h-6 bg-[var(--md-sys-color-surface-container-highest)] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[var(--md-sys-color-primary)]" />
          </label>
        </div>
      </section>
    </div>
  );
}
