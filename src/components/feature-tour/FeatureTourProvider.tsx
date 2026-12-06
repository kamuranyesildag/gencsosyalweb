import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, ArrowRight, CheckCircle2, Sparkles, X } from 'lucide-react';
import { fetchApi } from '../../lib/api';
import { useAuthStore } from '../../context/useAuth';
import {
  type FeatureAnnouncement,
  type FeatureAnnouncementStep,
  type FeatureSpotlightAnimationType,
} from '../../lib/featureTourTemplates';
import { cn } from '../../lib/utils';

const GUEST_SEEN_STORAGE_KEY = 'gencsosyal_seen_feature_tours_v1';

interface TargetRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

interface CardPlacement {
  top: number;
  left: number;
  width: number;
}

export type PreviewTourInput = Omit<FeatureAnnouncement, 'id' | 'createdAt'> & {
  id?: number;
  createdAt?: string;
};

interface FeatureTourContextValue {
  activeTour: FeatureAnnouncement | null;
  isOpen: boolean;
  isPreviewMode: boolean;
  currentStepIndex: number;
  startPreviewTour: (tour: PreviewTourInput) => void;
  closeTour: (markSeen?: boolean) => Promise<void>;
  refreshActiveTour: () => Promise<void>;
}

const FeatureTourContext = createContext<FeatureTourContextValue>({
  activeTour: null,
  isOpen: false,
  isPreviewMode: false,
  currentStepIndex: 0,
  startPreviewTour: () => {},
  closeTour: async () => {},
  refreshActiveTour: async () => {},
});

export function useFeatureTour() {
  return useContext(FeatureTourContext);
}

function getGuestSeenIds(): number[] {
  try {
    const raw = localStorage.getItem(GUEST_SEEN_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((v) => Number(v)).filter((n) => Number.isFinite(n) && n > 0);
  } catch {
    return [];
  }
}

function markGuestSeenId(id: number): void {
  if (!Number.isFinite(id) || id <= 0) return;
  try {
    const existing = getGuestSeenIds();
    if (!existing.includes(id)) {
      localStorage.setItem(GUEST_SEEN_STORAGE_KEY, JSON.stringify([...existing, id]));
    }
  } catch {
    // Storage quota or privacy mode fallback
  }
}

function isSafePreviewMediaUrl(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/')) {
    return trimmed.startsWith('//') ? null : trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return trimmed;
    }
  } catch {
    return null;
  }
  return null;
}

function resolveSelectorCandidates(rawSelector: string): string[] {
  const trimmed = rawSelector.trim();
  if (!trimmed) return [];
  const candidates: string[] = [];
  // Bare token (e.g. "story-music-btn") maps to [data-tour="story-music-btn"]
  if (/^[a-zA-Z0-9_-]+$/.test(trimmed)) {
    candidates.push(`[data-tour="${trimmed}"]`);
    candidates.push(`#${trimmed}`);
  }
  candidates.push(trimmed);
  return candidates;
}

function isElementVisible(el: Element): el is HTMLElement {
  if (!(el instanceof HTMLElement)) return false;
  const style = window.getComputedStyle(el);
  if (
    style.display === 'none' ||
    style.visibility === 'hidden' ||
    Number.parseFloat(style.opacity || '1') === 0
  ) {
    return false;
  }
  const rect = el.getBoundingClientRect();
  return rect.width > 1 && rect.height > 1;
}

function findVisibleTargetElement(rawSelector: string): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  const candidates = resolveSelectorCandidates(rawSelector);
  for (const selector of candidates) {
    try {
      const matches = document.querySelectorAll(selector);
      for (let i = 0; i < matches.length; i += 1) {
        const el = matches[i];
        if (isElementVisible(el)) {
          return el;
        }
      }
    } catch {
      // Invalid CSS selector never crashes UI; fallback modal handles it gracefully
    }
  }
  return null;
}

function computeSmartCardPlacement(
  rect: TargetRect | null,
  cardWidth: number,
  cardHeight: number,
  vw: number,
  vh: number
): CardPlacement {
  const edgePadding = vw < 640 ? 12 : 18;
  const clampedWidth = Math.min(cardWidth, Math.max(260, vw - edgePadding * 2));
  const safeHeight = Math.min(cardHeight || 280, vh - edgePadding * 2);

  if (!rect) {
    return {
      width: clampedWidth,
      left: Math.max(edgePadding, (vw - clampedWidth) / 2),
      top: Math.max(edgePadding, (vh - safeHeight) / 2),
    };
  }

  const gap = 16;
  const pad = 8;
  const spotlightTop = rect.top - pad;
  const spotlightBottom = rect.top + rect.height + pad;
  const spotlightLeft = rect.left - pad;
  const spotlightRight = rect.left + rect.width + pad;

  const spaceBelow = vh - spotlightBottom - edgePadding;
  const spaceAbove = spotlightTop - edgePadding;
  const spaceRight = vw - spotlightRight - edgePadding;
  const spaceLeft = spotlightLeft - edgePadding;

  const clampX = (x: number) =>
    Math.min(Math.max(x, edgePadding), Math.max(edgePadding, vw - clampedWidth - edgePadding));
  const clampY = (y: number) =>
    Math.min(Math.max(y, edgePadding), Math.max(edgePadding, vh - safeHeight - edgePadding));

  const targetCenterX = rect.left + rect.width / 2;
  const targetCenterY = rect.top + rect.height / 2;

  // 1. Prefer below target
  if (spaceBelow >= safeHeight + gap) {
    return {
      width: clampedWidth,
      left: clampX(targetCenterX - clampedWidth / 2),
      top: clampY(spotlightBottom + gap),
    };
  }

  // 2. Prefer above target
  if (spaceAbove >= safeHeight + gap) {
    return {
      width: clampedWidth,
      left: clampX(targetCenterX - clampedWidth / 2),
      top: clampY(spotlightTop - gap - safeHeight),
    };
  }

  // 3. On desktop/tablet, try right or left if room allows
  if (vw >= 640 && spaceRight >= clampedWidth + gap) {
    return {
      width: clampedWidth,
      left: clampX(spotlightRight + gap),
      top: clampY(targetCenterY - safeHeight / 2),
    };
  }

  if (vw >= 640 && spaceLeft >= clampedWidth + gap) {
    return {
      width: clampedWidth,
      left: clampX(spotlightLeft - gap - clampedWidth),
      top: clampY(targetCenterY - safeHeight / 2),
    };
  }

  // 4. Tight viewport fallback: pick side with more vertical space and clamp cleanly
  if (spaceBelow >= spaceAbove) {
    return {
      width: clampedWidth,
      left: clampX(targetCenterX - clampedWidth / 2),
      top: clampY(spotlightBottom + gap),
    };
  }

  return {
    width: clampedWidth,
    left: clampX(targetCenterX - clampedWidth / 2),
    top: clampY(spotlightTop - gap - safeHeight),
  };
}

function getAnimationFrameProps(animationType: FeatureSpotlightAnimationType) {
  switch (animationType) {
    case 'bounce':
      return {
        initial: { opacity: 0, y: 12, scale: 0.96 },
        animate: { opacity: 1, y: 0, scale: 1 },
        exit: { opacity: 0, y: 8, scale: 0.96 },
        transition: { type: 'spring' as const, stiffness: 380, damping: 24 },
      };
    case 'slide-up':
      return {
        initial: { opacity: 0, y: 24 },
        animate: { opacity: 1, y: 0 },
        exit: { opacity: 0, y: 16 },
        transition: { duration: 0.28, ease: [0.22, 1, 0.36, 1] as const },
      };
    case 'glow':
      return {
        initial: { opacity: 0, scale: 0.95 },
        animate: { opacity: 1, scale: 1 },
        exit: { opacity: 0, scale: 0.96 },
        transition: { duration: 0.24, ease: [0.22, 1, 0.36, 1] as const },
      };
    case 'pulse':
    default:
      return {
        initial: { opacity: 0, scale: 0.97, y: 6 },
        animate: { opacity: 1, scale: 1, y: 0 },
        exit: { opacity: 0, scale: 0.97, y: 4 },
        transition: { duration: 0.22, ease: [0.22, 1, 0.36, 1] as const },
      };
  }
}

export function FeatureTourProvider({ children }: { children: React.ReactNode }) {
  const { user, isAuthenticated, isLoading: authLoading } = useAuthStore();
  const location = useLocation();

  const [queue, setQueue] = useState<FeatureAnnouncement[]>([]);
  const [previewTour, setPreviewTour] = useState<FeatureAnnouncement | null>(null);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [isOpen, setIsOpen] = useState(false);

  const [targetRect, setTargetRect] = useState<TargetRect | null>(null);
  const [viewport, setViewport] = useState<{ vw: number; vh: number }>({
    vw: typeof window !== 'undefined' ? window.innerWidth : 1280,
    vh: typeof window !== 'undefined' ? window.innerHeight : 800,
  });
  const [cardSize, setCardSize] = useState<{ width: number; height: number }>({
    width: 392,
    height: 300,
  });
  const [mediaLoadFailed, setMediaLoadFailed] = useState(false);

  const cardRef = useRef<HTMLDivElement | null>(null);
  const activeElementRef = useRef<HTMLElement | null>(null);

  const activeTour = previewTour || queue[0] || null;
  const isPreviewMode = Boolean(previewTour);
  const steps = activeTour?.steps || [];
  const currentStep: FeatureAnnouncementStep | null = steps[currentStepIndex] || null;

  const refreshActiveTour = useCallback(async () => {
    try {
      const res = await fetchApi('/feature-announcements/active');
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        const guestSeen = isAuthenticated ? [] : getGuestSeenIds();
        const available = (json.data as FeatureAnnouncement[]).filter(
          (item) =>
            item.isActive &&
            Array.isArray(item.steps) &&
            item.steps.length > 0 &&
            (isAuthenticated || !guestSeen.includes(item.id))
        );
        setQueue(available);
        if (available.length > 0 && !previewTour) {
          setCurrentStepIndex(0);
          setIsOpen(true);
        }
      }
    } catch {
      // Fail silently on network hiccups so main app never breaks
    }
  }, [isAuthenticated, previewTour]);

  useEffect(() => {
    if (authLoading) return;
    // Skip auto-popping tours on auth/error/onboarding isolated flows
    const suppressedPrefixes = ['/login', '/register', '/forgot-password', '/reset-password', '/verify-email', '/onboarding', '/account-suspended'];
    if (suppressedPrefixes.some((p) => location.pathname.startsWith(p))) {
      return;
    }
    refreshActiveTour();
  }, [authLoading, user?.id, isAuthenticated, location.pathname, refreshActiveTour]);

  const startPreviewTour = useCallback((tour: PreviewTourInput) => {
    const sortedSteps = [...(tour.steps || [])].sort((a, b) => a.stepOrder - b.stepOrder);
    if (sortedSteps.length === 0) return;
    setPreviewTour({
      id: tour.id ?? -1,
      title: tour.title || 'Özellik Önizlemesi',
      versionTag: tour.versionTag || 'Önizleme',
      isActive: tour.isActive ?? true,
      createdAt: tour.createdAt || new Date().toISOString(),
      steps: sortedSteps,
    });
    setCurrentStepIndex(0);
    setMediaLoadFailed(false);
    setIsOpen(true);
  }, []);

  const closeTour = useCallback(
    async (markSeen = true) => {
      const closingTour = previewTour || queue[0] || null;
      const wasPreview = Boolean(previewTour);

      setIsOpen(false);
      setTargetRect(null);
      activeElementRef.current = null;

      if (wasPreview) {
        setPreviewTour(null);
        setCurrentStepIndex(0);
        return;
      }

      if (closingTour && markSeen) {
        markGuestSeenId(closingTour.id);
        if (isAuthenticated && closingTour.id > 0) {
          try {
            await fetchApi(`/feature-announcements/${closingTour.id}/seen`, {
              method: 'POST',
            });
          } catch {
            // Non-blocking seen persistence
          }
        }
      }

      setQueue((prev) => {
        const nextQueue = prev.slice(1);
        if (nextQueue.length > 0) {
          setTimeout(() => {
            setCurrentStepIndex(0);
            setIsOpen(true);
          }, 260);
        } else {
          setCurrentStepIndex(0);
        }
        return nextQueue;
      });
    },
    [isAuthenticated, previewTour, queue]
  );

  // Measure target element on step change, resize, and scroll
  const syncTargetPosition = useCallback((scrollIntoCenter: boolean) => {
    if (!isOpen || !currentStep) {
      setTargetRect(null);
      activeElementRef.current = null;
      return;
    }

    setViewport({
      vw: window.innerWidth,
      vh: window.innerHeight,
    });

    const el = findVisibleTargetElement(currentStep.targetSelector);
    activeElementRef.current = el;

    if (!el) {
      setTargetRect(null);
      return;
    }

    if (scrollIntoCenter) {
      try {
        el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
      } catch {
        el.scrollIntoView();
      }
    }

    const rect = el.getBoundingClientRect();
    if (rect.width > 1 && rect.height > 1) {
      setTargetRect({
        top: rect.top,
        left: rect.left,
        width: rect.width,
        height: rect.height,
      });
    } else {
      setTargetRect(null);
    }
  }, [isOpen, currentStep]);

  useEffect(() => {
    setMediaLoadFailed(false);
    if (!isOpen || !currentStep) return;

    const rafId = window.requestAnimationFrame(() => {
      syncTargetPosition(true);
    });

    // Re-sync after smooth scroll finishes
    const settleTimer = window.setTimeout(() => {
      syncTargetPosition(false);
    }, 360);

    const handleReposition = () => syncTargetPosition(false);
    window.addEventListener('resize', handleReposition, { passive: true });
    window.addEventListener('scroll', handleReposition, { capture: true, passive: true });

    let resizeObserver: ResizeObserver | null = null;
    const foundEl = findVisibleTargetElement(currentStep.targetSelector);
    if (foundEl && typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => syncTargetPosition(false));
      resizeObserver.observe(foundEl);
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(settleTimer);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, { capture: true });
      resizeObserver?.disconnect();
    };
  }, [isOpen, currentStep, location.pathname, syncTargetPosition]);

  // Measure rendered card size for exact viewport clamping
  useLayoutEffect(() => {
    if (!isOpen || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      setCardSize((prev) =>
        Math.abs(prev.width - rect.width) > 2 || Math.abs(prev.height - rect.height) > 2
          ? { width: rect.width, height: rect.height }
          : prev
      );
    }
  }, [isOpen, currentStepIndex, targetRect, viewport.vw, viewport.vh]);

  // Keyboard navigation
  useEffect(() => {
    if (!isOpen || !activeTour) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeTour(true);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (currentStepIndex < steps.length - 1) {
          setCurrentStepIndex((idx) => idx + 1);
        } else {
          closeTour(true);
        }
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (currentStepIndex > 0) {
          setCurrentStepIndex((idx) => idx - 1);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, activeTour, currentStepIndex, steps.length, closeTour]);

  const cardPlacement = useMemo(() => {
    const preferredWidth = viewport.vw < 640 ? viewport.vw - 24 : 400;
    return computeSmartCardPlacement(
      targetRect,
      preferredWidth,
      cardSize.height,
      viewport.vw,
      viewport.vh
    );
  }, [targetRect, cardSize.height, viewport.vw, viewport.vh]);

  const safeMediaUrl = useMemo(
    () => (mediaLoadFailed ? null : isSafePreviewMediaUrl(currentStep?.mediaUrl)),
    [currentStep?.mediaUrl, mediaLoadFailed]
  );

  const contextValue = useMemo<FeatureTourContextValue>(
    () => ({
      activeTour,
      isOpen,
      isPreviewMode,
      currentStepIndex,
      startPreviewTour,
      closeTour,
      refreshActiveTour,
    }),
    [activeTour, isOpen, isPreviewMode, currentStepIndex, startPreviewTour, closeTour, refreshActiveTour]
  );

  const isFirstStep = currentStepIndex === 0;
  const isLastStep = currentStepIndex >= steps.length - 1;
  const animationType: FeatureSpotlightAnimationType = currentStep?.animationType || 'pulse';
  const motionProps = getAnimationFrameProps(animationType);

  const spotlightPad = 8;
  const holeX = targetRect ? Math.max(0, targetRect.left - spotlightPad) : 0;
  const holeY = targetRect ? Math.max(0, targetRect.top - spotlightPad) : 0;
  const holeW = targetRect ? targetRect.width + spotlightPad * 2 : 0;
  const holeH = targetRect ? targetRect.height + spotlightPad * 2 : 0;

  return (
    <FeatureTourContext.Provider value={contextValue}>
      {children}

      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {isOpen && activeTour && currentStep && (
              <div
                className="fixed inset-0 z-[120] pointer-events-auto"
                role="dialog"
                aria-modal="true"
                aria-labelledby="feature-tour-step-title"
              >
                {/* 1. Dimmed Backdrop — SVG Spotlight Cutout when target found, blurred scrim when centered fallback */}
                {targetRect ? (
                  <motion.svg
                    key="spotlight-scrim"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.22 }}
                    className="fixed inset-0 w-full h-full pointer-events-auto"
                    onClick={() => closeTour(true)}
                  >
                    <defs>
                      <mask id="feature-tour-spotlight-mask">
                        <rect x="0" y="0" width="100%" height="100%" fill="white" />
                        <motion.rect
                          initial={false}
                          animate={{
                            x: holeX,
                            y: holeY,
                            width: holeW,
                            height: holeH,
                          }}
                          transition={{ type: 'spring', stiffness: 340, damping: 30 }}
                          rx="18"
                          ry="18"
                          fill="black"
                        />
                      </mask>
                    </defs>
                    <rect
                      x="0"
                      y="0"
                      width="100%"
                      height="100%"
                      fill="rgba(4, 10, 24, 0.68)"
                      mask="url(#feature-tour-spotlight-mask)"
                    />
                  </motion.svg>
                ) : (
                  <motion.div
                    key="fallback-scrim"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.22 }}
                    onClick={() => closeTour(true)}
                    className="fixed inset-0 bg-slate-950/65 backdrop-blur-md"
                  />
                )}

                {/* 2. Animated Target Spotlight Ring */}
                {targetRect && (
                  <motion.div
                    key={`ring-${currentStepIndex}-${animationType}`}
                    initial={false}
                    animate={{
                      top: holeY,
                      left: holeX,
                      width: holeW,
                      height: holeH,
                    }}
                    transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                    className="fixed pointer-events-none rounded-[18px]"
                  >
                    {animationType === 'pulse' && (
                      <>
                        <span className="absolute -inset-1.5 rounded-[22px] border-2 border-sky-400/70 animate-pulse" />
                        <span className="absolute inset-0 rounded-[18px] ring-2 ring-white/90 shadow-[0_0_24px_rgba(56,189,248,0.55)]" />
                      </>
                    )}

                    {animationType === 'glow' && (
                      <span className="absolute -inset-1 rounded-[20px] ring-2 ring-sky-300 shadow-[0_0_32px_6px_rgba(56,189,248,0.58)] bg-sky-400/[0.06]" />
                    )}

                    {animationType === 'bounce' && (
                      <motion.span
                        animate={{ y: [0, -5, 0] }}
                        transition={{ repeat: Infinity, duration: 1.5, ease: 'easeInOut' }}
                        className="block w-full h-full rounded-[18px] ring-2 ring-sky-400 shadow-[0_8px_28px_rgba(56,189,248,0.48)]"
                      />
                    )}

                    {animationType === 'slide-up' && (
                      <motion.span
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.3 }}
                        className="block w-full h-full rounded-[18px] ring-2 ring-indigo-300 shadow-[0_0_24px_rgba(99,102,241,0.5)]"
                      />
                    )}
                  </motion.div>
                )}

                {/* 3. Material Design 3 Expressive Pop-up Card */}
                <motion.div
                  ref={cardRef}
                  key={`card-${activeTour.id}-${currentStepIndex}`}
                  initial={motionProps.initial}
                  animate={{
                    ...motionProps.animate,
                    top: cardPlacement.top,
                    left: cardPlacement.left,
                    width: cardPlacement.width,
                  }}
                  exit={motionProps.exit}
                  transition={motionProps.transition}
                  onClick={(e) => e.stopPropagation()}
                  style={{ position: 'fixed' }}
                  className={cn(
                    'rounded-3xl border border-[var(--lg-border)] shadow-[0_24px_60px_-14px_rgba(2,6,23,0.42)]',
                    'bg-[var(--md-sys-color-surface-container-high)]/92 backdrop-blur-md',
                    'text-[var(--md-sys-color-on-surface)] overflow-hidden'
                  )}
                >
                  {/* Subtle Top Expressive Gradient Hairline */}
                  <div className="h-1 w-full bg-gradient-to-r from-[var(--md-sys-color-primary)] via-sky-400 to-indigo-500" />

                  <div className="p-5 sm:p-6 space-y-4">
                    {/* Header Row: Unboxed Metadata Typography + Close */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 text-xs font-semibold text-[var(--md-sys-color-primary)]">
                          <Sparkles className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{activeTour.versionTag}</span>
                          <span className="text-[var(--md-sys-color-on-surface-variant)]">·</span>
                          <span className="tabular-nums text-[var(--md-sys-color-on-surface-variant)] shrink-0">
                            {currentStepIndex + 1} / {steps.length}
                          </span>
                          {isPreviewMode && (
                            <>
                              <span className="text-[var(--md-sys-color-on-surface-variant)]">·</span>
                              <span className="text-amber-600 dark:text-amber-300 shrink-0">
                                Önizleme
                              </span>
                            </>
                          )}
                        </div>
                        <p className="text-xs font-medium text-[var(--md-sys-color-on-surface-variant)] truncate">
                          {activeTour.title}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => closeTour(true)}
                        aria-label="Anladım ve Kapat"
                        className="w-8 h-8 -mt-1 -mr-1 rounded-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-on-surface)]/10 transition-colors cursor-pointer shrink-0"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Optional Safe Visual Media */}
                    {safeMediaUrl && (
                      <div className="rounded-2xl overflow-hidden border border-[var(--lg-border)] bg-black/20">
                        <img
                          src={safeMediaUrl}
                          alt={currentStep.stepTitle}
                          referrerPolicy="no-referrer"
                          onError={() => setMediaLoadFailed(true)}
                          className="w-full max-h-40 object-cover"
                        />
                      </div>
                    )}

                    {/* Step Title & Clear Explanation */}
                    <div className="space-y-1.5">
                      <h2
                        id="feature-tour-step-title"
                        className="text-lg font-extrabold tracking-tight text-[var(--md-sys-color-on-surface)] leading-snug"
                      >
                        {currentStep.stepTitle}
                      </h2>
                      <p className="text-sm text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                        {currentStep.description}
                      </p>
                    </div>

                    {/* Admin Preview Hint when target is on another page */}
                    {isPreviewMode && !targetRect && (
                      <p className="text-[11px] font-medium text-amber-700 dark:text-amber-300/90 leading-snug">
                        Hedef öğe ({currentStep.targetSelector}) bu sayfada görünür olmadığından kart otomatik merkezde gösteriliyor.
                      </p>
                    )}

                    {/* Interactive Step Progress Bar */}
                    {steps.length > 1 && (
                      <div className="flex items-center gap-1.5 pt-0.5">
                        {steps.map((s, idx) => {
                          const isCurrent = idx === currentStepIndex;
                          const isVisited = idx < currentStepIndex;
                          return (
                            <button
                              key={`${s.stepOrder}-${idx}`}
                              type="button"
                              onClick={() => setCurrentStepIndex(idx)}
                              aria-label={`${idx + 1}. adıma git`}
                              className={cn(
                                'h-1.5 rounded-full transition-all duration-200 cursor-pointer',
                                isCurrent
                                  ? 'flex-[2.2] bg-[var(--md-sys-color-primary)]'
                                  : isVisited
                                  ? 'flex-1 bg-[var(--md-sys-color-primary)]/45 hover:bg-[var(--md-sys-color-primary)]/70'
                                  : 'flex-1 bg-[var(--md-sys-color-on-surface)]/15 hover:bg-[var(--md-sys-color-on-surface)]/30'
                              )}
                            />
                          );
                        })}
                      </div>
                    )}

                    {/* Footer Controls */}
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <div className="flex items-center gap-1.5">
                        {!isFirstStep ? (
                          <button
                            type="button"
                            onClick={() => setCurrentStepIndex((idx) => Math.max(0, idx - 1))}
                            className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-full text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-on-surface)]/8 transition-colors cursor-pointer"
                          >
                            <ArrowLeft className="w-3.5 h-3.5" />
                            <span>Geri</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => closeTour(true)}
                            className="px-3 h-9 rounded-full text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-on-surface)]/8 transition-colors cursor-pointer"
                          >
                            Anladım / Kapat
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        {!isFirstStep && !isLastStep && (
                          <button
                            type="button"
                            onClick={() => closeTour(true)}
                            className="px-3 h-9 rounded-full text-xs font-medium text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] transition-colors cursor-pointer"
                          >
                            Kapat
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => {
                            if (isLastStep) {
                              closeTour(true);
                            } else {
                              setCurrentStepIndex((idx) => Math.min(steps.length - 1, idx + 1));
                            }
                          }}
                          className="inline-flex items-center gap-1.5 px-4 h-9 rounded-full text-xs font-bold bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] hover:brightness-110 active:scale-[0.98] shadow-sm transition-all cursor-pointer"
                        >
                          {isLastStep ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Harika, Başla!</span>
                            </>
                          ) : (
                            <>
                              <span>Sıradaki</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                </motion.div>
              </div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </FeatureTourContext.Provider>
  );
}
