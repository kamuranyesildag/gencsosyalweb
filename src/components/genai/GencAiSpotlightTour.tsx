import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, X } from "lucide-react";

export interface SpotlightTourStep {
  id: string;
  target: string; // matches [data-tour="..."]
  title: string;
  description: string;
}

export const GENAI_TOUR_STEPS: SpotlightTourStep[] = [
  {
    id: "brand",
    target: "genai-brand",
    title: "Genç AI ile tanış",
    description:
      "Genç Sosyal hesabınla çalışan yapay zekâ asistanın. Ders, proje fikri, kodlama ve yazı düzenleme süreçlerinde yanında olur.",
  },
  {
    id: "profile",
    target: "genai-profile",
    title: "Modunu seç",
    description:
      "Günlük hızlı sorular için Hızlı Yanıt, detaylı planlama ve kapsamlı açıklamalar için Derin Yanıt modunu seçebilirsin.",
  },
  {
    id: "composer",
    target: "genai-composer",
    title: "Mesajını yaz",
    description:
      "Sorunu, kodunu veya fikrini buraya yaz. Masaüstünde Enter gönderir, Shift+Enter yeni satıra geçer.",
  },
  {
    id: "attachments",
    target: "genai-attachments",
    title: "Dosya ve ek bilgisi",
    description:
      "Yalnızca aktif modun desteklediği giriş türleri eklenebilir. Mevcut modda dosya veya görsel desteği kapalıysa buradan güncel durumu görebilirsin.",
  },
  {
    id: "send",
    target: "genai-send",
    title: "Gönder ve durdur",
    description:
      "Mesajını bu düğmeyle gönder. Yanıt üretilirken aynı düğme Durdur'a dönüşür ve akışı istediğin an durdurabilirsin.",
  },
  {
    id: "history",
    target: "genai-history",
    title: "Sohbet geçmişin",
    description:
      "Önceki konuşmalarını arayabilir, sabitleyebilir, arşivleyebilir, yeniden adlandırabilir veya yeni bir sohbet başlatabilirsin.",
  },
];

interface TargetRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

interface GencAiSpotlightTourProps {
  open: boolean;
  onComplete: (options: { hideTourForever: boolean }) => void;
  onSkip: (options: { hideTourForever: boolean }) => void;
}

function findVisibleTarget(targetName: string): HTMLElement | null {
  const candidates = Array.from(
    document.querySelectorAll<HTMLElement>(`[data-tour="${targetName}"]`)
  );
  for (const el of candidates) {
    const style = window.getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden" || Number(style.opacity) === 0) {
      continue;
    }
    const rect = el.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      return el;
    }
  }
  return null;
}

export function GencAiSpotlightTour({
  open,
  onComplete,
  onSkip,
}: GencAiSpotlightTourProps) {
  const [availableSteps, setAvailableSteps] = useState<SpotlightTourStep[]>([]);
  const [stepIndex, setStepIndex] = useState(0);
  const [isCompletedView, setIsCompletedView] = useState(false);
  const [hideTourForever, setHideTourForever] = useState(false);
  const [targetRect, setTargetRect] = useState<TargetRect | null>(null);
  const [viewport, setViewport] = useState({ width: 1280, height: 800 });
  const cardRef = useRef<HTMLDivElement>(null);

  // Discover available target elements when tour opens
  useEffect(() => {
    if (!open) {
      setIsCompletedView(false);
      setStepIndex(0);
      setTargetRect(null);
      return;
    }

    const resolveSteps = () => {
      const present = GENAI_TOUR_STEPS.filter((step) => findVisibleTarget(step.target) !== null);
      setAvailableSteps(present);
      setStepIndex(0);
      setIsCompletedView(present.length === 0);
      setViewport({ width: window.innerWidth, height: window.innerHeight });
    };

    // Wait a frame so layout has settled
    const raf = window.requestAnimationFrame(resolveSteps);
    return () => window.cancelAnimationFrame(raf);
  }, [open]);

  const activeStep = useMemo(() => {
    if (isCompletedView || availableSteps.length === 0) return null;
    return availableSteps[Math.min(stepIndex, availableSteps.length - 1)] || null;
  }, [availableSteps, stepIndex, isCompletedView]);

  const measureCurrentTarget = useCallback(() => {
    setViewport({ width: window.innerWidth, height: window.innerHeight });
    if (!activeStep) {
      setTargetRect(null);
      return;
    }
    const el = findVisibleTarget(activeStep.target);
    if (!el) {
      // Gracefully skip missing step if target disappeared on resize
      if (stepIndex + 1 < availableSteps.length) {
        setStepIndex((prev) => prev + 1);
      } else {
        setIsCompletedView(true);
      }
      return;
    }
    const r = el.getBoundingClientRect();
    setTargetRect({
      top: r.top,
      left: r.left,
      width: r.width,
      height: r.height,
    });
  }, [activeStep, availableSteps.length, stepIndex]);

  // Scroll target into view and measure on step change / resize / scroll
  useEffect(() => {
    if (!open || !activeStep) return;

    const el = findVisibleTarget(activeStep.target);
    if (el) {
      const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      el.scrollIntoView({
        behavior: reducedMotion ? "auto" : "smooth",
        block: "nearest",
        inline: "nearest",
      });
    }

    measureCurrentTarget();
    const timer = window.setTimeout(measureCurrentTarget, 220);

    const onViewportChange = () => measureCurrentTarget();
    window.addEventListener("resize", onViewportChange);
    window.addEventListener("scroll", onViewportChange, true);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("resize", onViewportChange);
      window.removeEventListener("scroll", onViewportChange, true);
    };
  }, [open, activeStep, measureCurrentTarget]);

  // Focus card & keyboard navigation (Escape, ArrowRight, ArrowLeft)
  useEffect(() => {
    if (!open) return;

    cardRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        if (isCompletedView) {
          onComplete({ hideTourForever });
        } else {
          onSkip({ hideTourForever });
        }
      } else if (e.key === "ArrowRight" && !isCompletedView) {
        e.preventDefault();
        if (stepIndex + 1 < availableSteps.length) {
          setStepIndex((prev) => prev + 1);
        } else {
          setIsCompletedView(true);
        }
      } else if (e.key === "ArrowLeft" && !isCompletedView && stepIndex > 0) {
        e.preventDefault();
        setStepIndex((prev) => prev - 1);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, isCompletedView, stepIndex, availableSteps.length, hideTourForever, onComplete, onSkip]);

  if (!open) return null;

  const pad = 8;
  const spotX = targetRect ? Math.max(4, targetRect.left - pad) : 0;
  const spotY = targetRect ? Math.max(4, targetRect.top - pad) : 0;
  const spotW = targetRect ? Math.min(viewport.width - spotX - 4, targetRect.width + pad * 2) : 0;
  const spotH = targetRect ? Math.min(viewport.height - spotY - 4, targetRect.height + pad * 2) : 0;

  // Responsive card placement so it NEVER overlaps the highlighted element
  const cardWidth = Math.min(352, viewport.width - 24);
  const estimatedCardHeight = 228;
  const gap = 16;

  let cardStyle: React.CSSProperties = {
    width: cardWidth,
    left: Math.max(12, Math.round((viewport.width - cardWidth) / 2)),
    top: Math.max(16, Math.round((viewport.height - estimatedCardHeight) / 2)),
  };
  let pointerPlacement: "top" | "bottom" | "none" = "none";
  let pointerLeftPx = Math.round(cardWidth / 2);

  if (!isCompletedView && targetRect) {
    const spaceBelow = viewport.height - (spotY + spotH);
    const spaceAbove = spotY;
    const centerX = spotX + spotW / 2;
    const clampedLeft = Math.max(
      12,
      Math.min(viewport.width - cardWidth - 12, Math.round(centerX - cardWidth / 2))
    );

    if (spaceBelow >= estimatedCardHeight + gap) {
      cardStyle = {
        width: cardWidth,
        left: clampedLeft,
        top: Math.round(spotY + spotH + gap),
      };
      pointerPlacement = "top";
      pointerLeftPx = Math.max(20, Math.min(cardWidth - 20, Math.round(centerX - clampedLeft)));
    } else if (spaceAbove >= estimatedCardHeight + gap) {
      cardStyle = {
        width: cardWidth,
        left: clampedLeft,
        bottom: Math.round(viewport.height - spotY + gap),
      };
      pointerPlacement = "bottom";
      pointerLeftPx = Math.max(20, Math.min(cardWidth - 20, Math.round(centerX - clampedLeft)));
    } else {
      // Narrow screen fallback: dock opposite vertical half from target
      const targetIsInTopHalf = spotY + spotH / 2 < viewport.height / 2;
      cardStyle = targetIsInTopHalf
        ? { width: cardWidth, left: clampedLeft, bottom: 16 }
        : { width: cardWidth, left: clampedLeft, top: 16 };
      pointerPlacement = "none";
    }
  }

  return (
    <div
      className="fixed inset-0 z-[90]"
      role="dialog"
      aria-modal="true"
      aria-label="Genç AI ilk kullanım rehberi"
    >
      {/* Translucent backdrop with SVG spotlight cutout + click shield */}
      <svg
        className="fixed inset-0 w-full h-full pointer-events-auto"
        onClick={(e) => e.stopPropagation()}
        aria-hidden="true"
      >
        <defs>
          <mask id="genai-tour-spotlight-mask">
            <rect x="0" y="0" width="100%" height="100%" fill="white" />
            {!isCompletedView && targetRect && (
              <rect
                x={spotX}
                y={spotY}
                width={spotW}
                height={spotH}
                rx={16}
                ry={16}
                fill="black"
              />
            )}
          </mask>
        </defs>
        <rect
          x="0"
          y="0"
          width="100%"
          height="100%"
          fill="rgba(7, 12, 24, 0.64)"
          mask="url(#genai-tour-spotlight-mask)"
        />
      </svg>

      {/* Highlight ring around target element (non-interactive shield) */}
      {!isCompletedView && targetRect && (
        <div
          aria-hidden="true"
          style={{
            position: "fixed",
            top: spotY,
            left: spotX,
            width: spotW,
            height: spotH,
          }}
          className="rounded-2xl ring-2 ring-blue-400 shadow-[0_0_0_4px_rgba(59,130,246,0.22)] pointer-events-none transition-all duration-200"
        />
      )}

      {/* Coachmark Card */}
      <div
        ref={cardRef}
        tabIndex={-1}
        style={{ position: "fixed", ...cardStyle }}
        className="z-[95] rounded-2xl bg-[var(--md-sys-color-surface)] text-[var(--md-sys-color-on-surface)] border border-[var(--lg-border)] shadow-2xl p-4 sm:p-5 focus:outline-none"
      >
        {/* Pointer arrow toward highlighted element */}
        {pointerPlacement === "top" && (
          <div
            aria-hidden="true"
            style={{ left: pointerLeftPx - 7 }}
            className="absolute -top-[7px] w-3.5 h-3.5 rotate-45 bg-[var(--md-sys-color-surface)] border-l border-t border-[var(--lg-border)]"
          />
        )}
        {pointerPlacement === "bottom" && (
          <div
            aria-hidden="true"
            style={{ left: pointerLeftPx - 7 }}
            className="absolute -bottom-[7px] w-3.5 h-3.5 rotate-45 bg-[var(--md-sys-color-surface)] border-r border-b border-[var(--lg-border)]"
          />
        )}

        {isCompletedView ? (
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="text-base font-bold tracking-tight">
                  Tamamlandı, artık Genç AI&apos;ı kullanabilirsin
                </h2>
                <p className="text-xs sm:text-[13px] text-[var(--md-sys-color-on-surface-variant)] mt-1 leading-relaxed">
                  İstediğin zaman üst menüdeki Yardım veya Ayarlar bölümünden bu tanıtımı yeniden başlatabilirsin.
                </p>
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-[var(--md-sys-color-on-surface-variant)] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={hideTourForever}
                onChange={(e) => setHideTourForever(e.target.checked)}
                className="rounded border-[var(--lg-border)] text-[var(--md-sys-color-primary)] focus:ring-[var(--md-sys-color-primary)]"
              />
              <span>Bir daha gösterme</span>
            </label>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => onComplete({ hideTourForever })}
                className="inline-flex items-center justify-center gap-1.5 px-4 h-9 rounded-xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-xs font-semibold hover:opacity-95 transition-opacity cursor-pointer"
              >
                <span>Genç AI&apos;ı Kullan</span>
              </button>
            </div>
          </div>
        ) : activeStep ? (
          <div className="space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold tracking-wide text-[var(--md-sys-color-primary)] tabular-nums">
                {stepIndex + 1} / {availableSteps.length}
              </span>
              <button
                type="button"
                onClick={() => onSkip({ hideTourForever })}
                aria-label="Turu atla"
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container)] transition-colors cursor-pointer"
              >
                <span>Atla</span>
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div>
              <h2 className="text-[15px] font-bold tracking-tight text-[var(--md-sys-color-on-surface)]">
                {activeStep.title}
              </h2>
              <p className="text-xs sm:text-[13px] text-[var(--md-sys-color-on-surface-variant)] mt-1 leading-relaxed">
                {activeStep.description}
              </p>
            </div>

            <label className="flex items-center gap-2 text-[11.5px] text-[var(--md-sys-color-on-surface-variant)] cursor-pointer select-none pt-0.5">
              <input
                type="checkbox"
                checked={hideTourForever}
                onChange={(e) => setHideTourForever(e.target.checked)}
                className="rounded border-[var(--lg-border)] text-[var(--md-sys-color-primary)] focus:ring-[var(--md-sys-color-primary)]"
              />
              <span>Bir daha gösterme</span>
            </label>

            <div className="flex items-center justify-between gap-2 pt-1 border-t border-[var(--lg-border)]/70">
              <button
                type="button"
                disabled={stepIndex === 0}
                onClick={() => setStepIndex((prev) => Math.max(0, prev - 1))}
                className="inline-flex items-center gap-1 px-3 h-9 rounded-xl text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container)] disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Geri</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (stepIndex + 1 < availableSteps.length) {
                    setStepIndex((prev) => prev + 1);
                  } else {
                    setIsCompletedView(true);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-4 h-9 rounded-xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-xs font-semibold hover:opacity-95 transition-opacity cursor-pointer"
              >
                <span>{stepIndex + 1 < availableSteps.length ? "İleri" : "Bitir"}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
