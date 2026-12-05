import React, { useEffect, useState, useCallback, useRef } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, ArrowRight, CheckCircle2, X } from "lucide-react";
import { GencAiBrandMark } from "./GencAiBrandMark";

export interface SpotlightTourStep {
  id: string;
  targetSelectors: string[]; // Ordered fallback selectors for desktop/mobile responsive targets
  title: string;
  description: string;
}

export const GENAI_TOUR_STEPS: SpotlightTourStep[] = [
  {
    id: "brand",
    targetSelectors: ['[data-tour="genai-brand"]'],
    title: "Genç AI ile tanış",
    description:
      "Burası Genç Sosyal içindeki kişisel yapay zekâ çalışma alanın. Ders çalışma, proje geliştirme, kodlama ve yazma konularında destek alabilirsin.",
  },
  {
    id: "profile",
    targetSelectors: ['[data-tour="genai-profile"]'],
    title: "Yanıt modunu seç",
    description:
      "Günlük ve kısa sorular için Hızlı Yanıt, daha kapsamlı planlama ve detaylı açıklamalar için Derin Yanıt modunu seçebilirsin.",
  },
  {
    id: "input",
    targetSelectors: ['[data-tour="genai-input"]'],
    title: "Mesajını yaz",
    description:
      "Sorunu veya fikrini buraya yaz. Masaüstünde Enter ile gönderebilir, Shift+Enter ile yeni satıra geçebilirsin.",
  },
  {
    id: "send",
    targetSelectors: ['[data-tour="genai-send"]'],
    title: "Gönder ve durdur",
    description:
      "Mesajını bu düğmeyle gönderebilirsin. Yanıt üretilirken aynı düğme Durdur seçeneğine dönüşür ve akışı istediğin anda kesebilirsin.",
  },
  {
    id: "history",
    targetSelectors: ['[data-tour="genai-history"]', '[data-tour="genai-history-mobile"]'],
    title: "Sohbet geçmişin",
    description:
      "Yeni sohbet başlatabilir, önceki konuşmalarında arama yapabilir; sohbetlerini sabitleyebilir, arşivleyebilir veya kalıcı olarak silebilirsin.",
  },
];

interface TargetRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

interface GencAiSpotlightTourProps {
  isOpen: boolean;
  onSkip: () => void;
  onComplete: (hideForever: boolean) => void;
}

function findVisibleTarget(selectors: string[]): HTMLElement | null {
  for (const selector of selectors) {
    const els = document.querySelectorAll<HTMLElement>(selector);
    for (const el of els) {
      const rect = el.getBoundingClientRect();
      const style = window.getComputedStyle(el);
      if (
        rect.width > 0 &&
        rect.height > 0 &&
        style.display !== "none" &&
        style.visibility !== "hidden" &&
        style.opacity !== "0"
      ) {
        return el;
      }
    }
  }
  return null;
}

export function GencAiSpotlightTour({
  isOpen,
  onSkip,
  onComplete,
}: GencAiSpotlightTourProps) {
  const [availableSteps, setAvailableSteps] = useState<SpotlightTourStep[]>([]);
  const [stepIndex, setStepIndex] = useState(0);
  const [isCompletionView, setIsCompletionView] = useState(false);
  const [hideForever, setHideForever] = useState(true);
  const [targetRect, setTargetRect] = useState<TargetRect | null>(null);
  const [viewport, setViewport] = useState({ w: 1200, h: 800 });
  const cardRef = useRef<HTMLDivElement | null>(null);

  // Filter steps dynamically to targets that genuinely exist & are visible in the current layout
  const resolveAvailableSteps = useCallback(() => {
    const valid = GENAI_TOUR_STEPS.filter((step) => Boolean(findVisibleTarget(step.targetSelectors)));
    return valid.length > 0 ? valid : GENAI_TOUR_STEPS;
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setIsCompletionView(false);
    setStepIndex(0);
    setHideForever(true);
    setViewport({ w: window.innerWidth, h: window.innerHeight });

    const timer = setTimeout(() => {
      setAvailableSteps(resolveAvailableSteps());
    }, 80);

    return () => clearTimeout(timer);
  }, [isOpen, resolveAvailableSteps]);

  const measureCurrentTarget = useCallback(() => {
    if (!isOpen || isCompletionView || availableSteps.length === 0) {
      setTargetRect(null);
      return;
    }

    const current = availableSteps[stepIndex];
    if (!current) {
      setTargetRect(null);
      return;
    }

    const el = findVisibleTarget(current.targetSelectors);
    if (!el) {
      // Safely skip missing target without crashing
      if (stepIndex < availableSteps.length - 1) {
        setStepIndex((prev) => prev + 1);
      } else {
        setIsCompletionView(true);
      }
      return;
    }

    const rect = el.getBoundingClientRect();
    setViewport({ w: window.innerWidth, h: window.innerHeight });

    // Scroll gently if element is outside visible viewport
    if (rect.top < 24 || rect.bottom > window.innerHeight - 24) {
      el.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
    }

    const pad = 6;
    setTargetRect({
      top: Math.max(4, rect.top - pad),
      left: Math.max(4, rect.left - pad),
      width: Math.min(window.innerWidth - 8, rect.width + pad * 2),
      height: Math.min(window.innerHeight - 8, rect.height + pad * 2),
    });
  }, [isOpen, isCompletionView, availableSteps, stepIndex]);

  useEffect(() => {
    if (!isOpen) return;
    measureCurrentTarget();
    const t = setTimeout(measureCurrentTarget, 180);

    const onUpdate = () => measureCurrentTarget();
    window.addEventListener("resize", onUpdate);
    window.addEventListener("scroll", onUpdate, true);

    return () => {
      clearTimeout(t);
      window.removeEventListener("resize", onUpdate);
      window.removeEventListener("scroll", onUpdate, true);
    };
  }, [isOpen, measureCurrentTarget]);

  // Keyboard support: Escape to skip, Left/Right arrows
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onSkip();
      } else if (e.key === "ArrowRight" && !isCompletionView) {
        e.preventDefault();
        if (stepIndex < availableSteps.length - 1) {
          setStepIndex((i) => i + 1);
        } else {
          setIsCompletionView(true);
        }
      } else if (e.key === "ArrowLeft" && !isCompletionView && stepIndex > 0) {
        e.preventDefault();
        setStepIndex((i) => i - 1);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, isCompletionView, stepIndex, availableSteps.length, onSkip]);

  if (!isOpen || typeof document === "undefined") return null;

  const totalSteps = availableSteps.length;
  const currentStep = availableSteps[stepIndex];

  // Calculate smart non-overlapping tooltip coordinates
  const cardWidth = Math.min(340, viewport.w - 24);
  const estimatedCardHeight = 205;
  let cardStyle: React.CSSProperties = {
    width: cardWidth,
    top: "50%",
    left: "50%",
    transform: "translate(-50%, -50%)",
  };
  let arrowSide: "top" | "bottom" | "none" = "none";

  if (!isCompletionView && targetRect) {
    const spaceBelow = viewport.h - (targetRect.top + targetRect.height);
    const spaceAbove = targetRect.top;
    const idealLeft = targetRect.left + targetRect.width / 2 - cardWidth / 2;
    const clampedLeft = Math.max(12, Math.min(viewport.w - cardWidth - 12, idealLeft));

    if (spaceBelow >= estimatedCardHeight + 18) {
      cardStyle = {
        width: cardWidth,
        top: targetRect.top + targetRect.height + 14,
        left: clampedLeft,
      };
      arrowSide = "top";
    } else if (spaceAbove >= estimatedCardHeight + 18) {
      cardStyle = {
        width: cardWidth,
        top: Math.max(12, targetRect.top - estimatedCardHeight - 14),
        left: clampedLeft,
      };
      arrowSide = "bottom";
    } else {
      // Narrow screen fallback: dock safely at top or bottom away from target center
      const targetCenterY = targetRect.top + targetRect.height / 2;
      const placeAtTop = targetCenterY > viewport.h / 2;
      cardStyle = {
        width: cardWidth,
        top: placeAtTop ? 16 : Math.max(16, viewport.h - estimatedCardHeight - 16),
        left: clampedLeft,
      };
      arrowSide = "none";
    }
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[9990]"
      role="dialog"
      aria-modal="true"
      aria-label="Genç AI İlk Kullanım Rehberi"
    >
      {/* Click-blocking semi-transparent spotlight overlay */}
      {!isCompletionView && targetRect ? (
        <>
          {/* 4 dimmed panes around target so the spotlighted component stays crystal clear & unclickable */}
          <div
            className="fixed inset-x-0 top-0 bg-slate-950/60 transition-all duration-200"
            style={{ height: targetRect.top }}
            aria-hidden="true"
          />
          <div
            className="fixed left-0 bg-slate-950/60 transition-all duration-200"
            style={{
              top: targetRect.top,
              width: targetRect.left,
              height: targetRect.height,
            }}
            aria-hidden="true"
          />
          <div
            className="fixed right-0 bg-slate-950/60 transition-all duration-200"
            style={{
              top: targetRect.top,
              left: targetRect.left + targetRect.width,
              height: targetRect.height,
            }}
            aria-hidden="true"
          />
          <div
            className="fixed inset-x-0 bottom-0 bg-slate-950/60 transition-all duration-200"
            style={{ top: targetRect.top + targetRect.height }}
            aria-hidden="true"
          />
          {/* Transparent shield over the spotlight cutout so user can't accidentally click background buttons during tour */}
          <div
            className="fixed rounded-2xl ring-2 ring-blue-400 shadow-[0_0_0_4px_rgba(59,130,246,0.28)] pointer-events-auto transition-all duration-200"
            style={{
              top: targetRect.top,
              left: targetRect.left,
              width: targetRect.width,
              height: targetRect.height,
            }}
            aria-hidden="true"
          />
        </>
      ) : (
        <div className="fixed inset-0 bg-slate-950/65 backdrop-blur-[2px]" aria-hidden="true" />
      )}

      {/* Coachmark Tooltip / Completion Card */}
      <div
        ref={cardRef}
        style={cardStyle}
        className="fixed z-10 rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)] shadow-[var(--md-elevation-3)] p-4 sm:p-5 transition-all duration-200"
      >
        {!isCompletionView && arrowSide === "top" && (
          <div
            aria-hidden="true"
            className="absolute -top-2 left-1/2 -translate-x-1/2 w-3.5 h-3.5 rotate-45 bg-[var(--md-sys-color-surface-container-lowest)] border-l border-t border-[var(--md-sys-color-outline-variant)]"
          />
        )}
        {!isCompletionView && arrowSide === "bottom" && (
          <div
            aria-hidden="true"
            className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-3.5 h-3.5 rotate-45 bg-[var(--md-sys-color-surface-container-lowest)] border-r border-b border-[var(--md-sys-color-outline-variant)]"
          />
        )}

        {isCompletionView ? (
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-base font-bold tracking-tight">
                  Tamamlandı, artık Genç AI&apos;ı kullanabilirsin
                </h3>
                <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-1 leading-relaxed">
                  İstediğin zaman Ayarlar veya sol menüden tanıtımı yeniden başlatabilirsin.
                </p>
              </div>
            </div>

            <label className="flex items-center gap-2.5 text-xs text-[var(--md-sys-color-on-surface-variant)] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={hideForever}
                onChange={(e) => setHideForever(e.target.checked)}
                className="w-4 h-4 rounded accent-[var(--md-sys-color-primary)]"
              />
              <span>Bir daha gösterme</span>
            </label>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => onComplete(hideForever)}
                className="inline-flex items-center justify-center gap-1.5 px-4 h-9 rounded-xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-xs font-semibold hover:opacity-95 transition-opacity cursor-pointer"
              >
                <span>Kullanmaya Başla</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ) : currentStep ? (
          <div className="space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <GencAiBrandMark size="sm" />
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] tabular-nums">
                  {stepIndex + 1} / {totalSteps}
                </span>
              </div>

              <button
                type="button"
                onClick={onSkip}
                aria-label="Rehberi atla ve kapat"
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] px-2 py-1 rounded-lg hover:bg-[var(--glass-tint-hover)] transition-colors cursor-pointer"
              >
                <span>Atla</span>
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div>
              <h3 className="text-sm sm:text-[15px] font-bold tracking-tight text-[var(--md-sys-color-on-surface)]">
                {currentStep.title}
              </h3>
              <p className="text-xs sm:text-[13px] text-[var(--md-sys-color-on-surface-variant)] mt-1 leading-relaxed">
                {currentStep.description}
              </p>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1 border-t border-[var(--md-sys-color-outline-variant)]">
              <button
                type="button"
                onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
                disabled={stepIndex === 0}
                className="inline-flex items-center gap-1 px-3 h-8 rounded-xl text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--glass-tint-hover)] disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Geri</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (stepIndex < totalSteps - 1) {
                    setStepIndex((i) => i + 1);
                  } else {
                    setIsCompletionView(true);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-4 h-8 rounded-xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-xs font-semibold hover:opacity-95 transition-opacity cursor-pointer"
              >
                <span>{stepIndex === totalSteps - 1 ? "Bitir" : "İleri"}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>,
    document.body
  );
}
