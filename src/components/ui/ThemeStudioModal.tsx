import React from "react";
import {
  Check,
  Monitor,
  Moon,
  Palette,
  Layers,
  Sparkles,
  Sun,
} from "lucide-react";
import {
  useThemeStore,
  THEME_PALETTES,
  SURFACE_STYLES,
  BACKDROP_INTENSITIES,
  type ThemeMode,
  type ThemePalette,
  type SurfaceStyle,
  type BackdropIntensity,
} from "../../context/useTheme";
import { Modal } from "./Modal";
import { cn } from "../../lib/utils";

interface ThemeStudioContentProps {
  compact?: boolean;
  onNotify?: (message: string) => void;
}

const MODE_OPTIONS: {
  id: ThemeMode;
  label: string;
  description: string;
  icon: React.ElementType;
}[] = [
  {
    id: "light",
    label: "Açık",
    description: "Ferah gündüz modu",
    icon: Sun,
  },
  {
    id: "dark",
    label: "Koyu",
    description: "Derin gece modu",
    icon: Moon,
  },
  {
    id: "system",
    label: "Sistem",
    description: "Cihaz ayarına uyumlu",
    icon: Monitor,
  },
];

export function ThemeStudioContent({ compact = false, onNotify }: ThemeStudioContentProps) {
  const {
    theme,
    actualTheme,
    palette,
    surface,
    backdropIntensity,
    reducedMotion,
    setTheme,
    setPalette,
    setSurface,
    setBackdropIntensity,
    setReducedMotion,
  } = useThemeStore();

  const handleMode = (mode: ThemeMode) => {
    setTheme(mode);
    const label = mode === "dark" ? "Koyu" : mode === "light" ? "Açık" : "Sistem";
    onNotify?.(`${label} görünüm modu etkinleştirildi.`);
  };

  const handlePalette = (next: ThemePalette, name: string) => {
    setPalette(next);
    onNotify?.(`${name} teması uygulandı.`);
  };

  const handleSurface = (next: SurfaceStyle, name: string) => {
    setSurface(next);
    onNotify?.(`${name} yüzey stili seçildi.`);
  };

  const handleBackdropIntensity = (next: BackdropIntensity, name: string) => {
    setBackdropIntensity(next);
    onNotify?.(`Arka plan hareket şiddeti: ${name}`);
  };

  return (
    <div className={cn("space-y-6", compact ? "pb-2" : "")}>
      {/* 1. Light / Dark / System Segmented Switcher */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--md-sys-color-on-surface-variant)]">
            Görünüm Modu
          </h4>
          <span className="text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)]">
            Şu an: {actualTheme === "dark" ? "Koyu" : "Açık"}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          {MODE_OPTIONS.map((item) => {
            const Icon = item.icon;
            const isSelected = theme === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleMode(item.id)}
                aria-pressed={isSelected}
                className={cn(
                  "flex items-center gap-2.5 px-3.5 py-3 rounded-2xl border text-left transition-all cursor-pointer active:scale-[0.98]",
                  isSelected
                    ? "bg-[var(--md-sys-color-primary-container)] border-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-surface)]"
                    : "bg-[var(--md-sys-color-surface-container)] border-[var(--lg-border)] text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-surface-container-high)] hover:text-[var(--md-sys-color-on-surface)]"
                )}
              >
                <div
                  className={cn(
                    "w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition-colors",
                    isSelected
                      ? "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]"
                      : "bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] text-[var(--md-sys-color-on-surface-variant)]"
                  )}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-[13px] font-bold leading-tight truncate">
                    {item.label}
                  </div>
                  {!compact && (
                    <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] truncate mt-0.5">
                      {item.description}
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. V90 Curated Theme Palettes */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--md-sys-color-on-surface-variant)] flex items-center gap-1.5">
            <Palette className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
            <span>Modern Temalar</span>
          </h4>
          <span className="text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)]">
            {THEME_PALETTES.length} özel palet
          </span>
        </div>

        <div className={cn("grid gap-3", compact ? "grid-cols-2 sm:grid-cols-3" : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3")}>
          {THEME_PALETTES.map((p) => {
            const isSelected = palette === p.id;
            const swatch = actualTheme === "dark" ? p.darkSwatch : p.lightSwatch;

            return (
              <button
                key={p.id}
                type="button"
                onClick={() => handlePalette(p.id, p.name)}
                aria-pressed={isSelected}
                className={cn(
                  "group relative text-left rounded-2xl border p-3 transition-all cursor-pointer flex flex-col gap-2.5 active:scale-[0.985]",
                  isSelected
                    ? "bg-[var(--md-sys-color-primary-container)] border-[var(--md-sys-color-primary)] ring-1 ring-[var(--md-sys-color-primary)]/30"
                    : "bg-[var(--md-sys-color-surface-container)] border-[var(--lg-border)] hover:border-[var(--md-sys-color-primary)]/45 hover:bg-[var(--md-sys-color-surface-container-high)]"
                )}
              >
                {/* Miniature Live UI Preview */}
                <div
                  className="w-full h-16 rounded-xl p-2 flex flex-col justify-between border overflow-hidden relative"
                  style={{
                    backgroundColor: swatch.bg,
                    borderColor: actualTheme === "dark" ? "rgba(255,255,255,0.10)" : "rgba(15,23,42,0.10)",
                  }}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: swatch.primary }}
                      />
                      <span
                        className="w-2 h-2 rounded-full opacity-75"
                        style={{ backgroundColor: swatch.accent }}
                      />
                    </div>
                    <span
                      className="w-4 h-4 rounded-full flex items-center justify-center transition-transform"
                      style={{
                        backgroundColor: isSelected ? swatch.primary : "transparent",
                        border: isSelected
                          ? `1px solid ${swatch.primary}`
                          : actualTheme === "dark"
                          ? "1px solid rgba(255,255,255,0.22)"
                          : "1px solid rgba(15,23,42,0.18)",
                        color: p.id === "monochrome" && actualTheme === "dark" ? "#0a0a0a" : "#ffffff",
                      }}
                    >
                      {isSelected && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                    </span>
                  </div>

                  <div
                    className="rounded-lg px-2 py-1.5 flex items-center justify-between gap-2 border"
                    style={{
                      backgroundColor: swatch.card,
                      borderColor: actualTheme === "dark" ? "rgba(255,255,255,0.08)" : "rgba(15,23,42,0.08)",
                    }}
                  >
                    <div className="space-y-1 flex-1">
                      <div
                        className="h-1.5 w-10 rounded-full opacity-80"
                        style={{
                          backgroundColor: actualTheme === "dark" ? "#e2e8f0" : "#1e293b",
                        }}
                      />
                      <div
                        className="h-1 w-14 rounded-full opacity-35"
                        style={{
                          backgroundColor: actualTheme === "dark" ? "#94a3b8" : "#475569",
                        }}
                      />
                    </div>
                    <div
                      className="h-3.5 w-8 rounded-full shrink-0"
                      style={{ backgroundColor: swatch.primary }}
                    />
                  </div>
                </div>

                {/* Label & Tagline */}
                <div className="min-w-0">
                  <div className="text-[13px] font-bold text-[var(--md-sys-color-on-surface)] truncate">
                    {p.name}
                  </div>
                  <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] leading-snug line-clamp-2 mt-0.5">
                    {p.tagline}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Surface Finish Selector */}
      <div className="space-y-2.5">
        <h4 className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--md-sys-color-on-surface-variant)] flex items-center gap-1.5">
          <Layers className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
          <span>Yüzey Dokusu</span>
        </h4>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {SURFACE_STYLES.map((item) => {
            const isSelected = surface === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSurface(item.id, item.name)}
                aria-pressed={isSelected}
                className={cn(
                  "p-3.5 rounded-2xl border text-left transition-all cursor-pointer active:scale-[0.985]",
                  isSelected
                    ? "bg-[var(--md-sys-color-primary-container)] border-[var(--md-sys-color-primary)]"
                    : "bg-[var(--md-sys-color-surface-container)] border-[var(--lg-border)] hover:bg-[var(--md-sys-color-surface-container-high)]"
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-bold text-[var(--md-sys-color-on-surface)]">
                    {item.name}
                  </span>
                  {isSelected && (
                    <span className="w-4 h-4 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] flex items-center justify-center shrink-0">
                      <Check className="w-2.5 h-2.5 stroke-[3]" />
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-1 leading-snug">
                  {item.description}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3.5 Background Aurora Motion Intensity */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--md-sys-color-on-surface-variant)] flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" />
            <span>Arka Plan Hareket Şiddeti</span>
          </h4>
          {reducedMotion && (
            <span className="text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)]">
              Azaltılmış harekette statik
            </span>
          )}
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          {BACKDROP_INTENSITIES.map((item) => {
            const isSelected = backdropIntensity === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleBackdropIntensity(item.id, item.name)}
                aria-pressed={isSelected}
                className={cn(
                  "p-3 rounded-2xl border text-left transition-all cursor-pointer active:scale-[0.985]",
                  isSelected
                    ? "bg-[var(--md-sys-color-primary-container)] border-[var(--md-sys-color-primary)]"
                    : "bg-[var(--md-sys-color-surface-container)] border-[var(--lg-border)] hover:bg-[var(--md-sys-color-surface-container-high)]"
                )}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="text-[13px] font-bold text-[var(--md-sys-color-on-surface)]">
                    {item.name}
                  </span>
                  {isSelected && (
                    <span className="w-4 h-4 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] flex items-center justify-center shrink-0">
                      <Check className="w-2.5 h-2.5 stroke-[3]" />
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-1 leading-snug">
                  {item.description}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. Motion Preference */}
      <div className="p-4 rounded-2xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] flex items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] flex items-center justify-center shrink-0 mt-0.5">
            <Sparkles className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
          </div>
          <div>
            <div className="text-[13.5px] font-bold text-[var(--md-sys-color-on-surface)]">
              Akıcı Geçiş ve Mikro Animasyonlar
            </div>
            <p className="text-[11.5px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5 leading-relaxed">
              Sekme geçişleri ve kart etkileşimlerinde yumuşak hareket efektlerini açık tut.
            </p>
          </div>
        </div>

        <label className="relative inline-flex items-center cursor-pointer shrink-0">
          <input
            type="checkbox"
            className="sr-only peer"
            checked={!reducedMotion}
            onChange={(e) => {
              const enableAnimations = e.target.checked;
              setReducedMotion(!enableAnimations);
              onNotify?.(
                enableAnimations
                  ? "Arayüz animasyonları etkinleştirildi."
                  : "Azaltılmış hareket modu etkinleştirildi."
              );
            }}
          />
          <div className="w-11 h-6 bg-[var(--md-sys-color-surface-container-highest)] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[var(--md-sys-color-primary)]" />
        </label>
      </div>
    </div>
  );
}

export function ThemeStudioModal() {
  const { isStudioOpen, closeThemeStudio } = useThemeStore();

  return (
    <Modal
      isOpen={isStudioOpen}
      onClose={closeThemeStudio}
      size="xl"
      title={
        <span className="inline-flex items-center gap-2">
          <Palette className="w-5 h-5 text-[var(--md-sys-color-primary)]" />
          <span>Tema Stüdyosu</span>
        </span>
      }
      description="Tüm Genç Sosyal arayüzünü anında dönüştüren modern renk paletlerini ve yüzey dokularını seçin."
    >
      <ThemeStudioContent compact />
    </Modal>
  );
}
