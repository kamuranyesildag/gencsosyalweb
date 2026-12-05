import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  ExternalLink,
  ArrowRight,
  ArrowLeft,
  ArrowUpRight,
  Sparkles,
  MapPin,
  CheckCircle2,
  ListChecks,
} from 'lucide-react';
import { Button } from '../ui/Button';
import { toast } from '../ui/Toast';
import { FeatureAnimationStage } from './FeatureAnimationStage';
import type {
  AnnouncementTourMeta,
  AnnouncementTourStep,
  AnnouncementAccentColor,
} from '../../lib/announcementTemplates';
import { cn } from '../../lib/utils';

export interface AnnouncementItem {
  id?: number;
  title: string;
  content: string;
  imageUrl?: string | null;
  buttonText?: string | null;
  buttonUrl?: string | null;
  startsAt?: string | null;
  tourMeta?: AnnouncementTourMeta | null;
}

interface AnnouncementModalContentProps {
  announcement: AnnouncementItem;
  onClose: () => void;
  onCtaClick?: () => void;
  isPreview?: boolean;
  queuedCount?: number;
}

const ACCENT_BADGE_CLASSES: Record<AnnouncementAccentColor, string> = {
  sky: 'bg-sky-50 dark:bg-sky-500/15 border-sky-200/80 dark:border-sky-400/25 text-sky-700 dark:text-sky-300',
  emerald: 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200/80 dark:border-emerald-400/25 text-emerald-700 dark:text-emerald-300',
  violet: 'bg-violet-50 dark:bg-violet-500/15 border-violet-200/80 dark:border-violet-400/25 text-violet-700 dark:text-violet-300',
  amber: 'bg-amber-50 dark:bg-amber-500/15 border-amber-200/80 dark:border-amber-400/25 text-amber-700 dark:text-amber-300',
  rose: 'bg-rose-50 dark:bg-rose-500/15 border-rose-200/80 dark:border-rose-400/25 text-rose-700 dark:text-rose-300',
};

const ACCENT_PROGRESS_CLASSES: Record<AnnouncementAccentColor, string> = {
  sky: 'bg-sky-500',
  emerald: 'bg-emerald-500',
  violet: 'bg-violet-500',
  amber: 'bg-amber-500',
  rose: 'bg-rose-500',
};

function isSafeSafeUrl(raw?: string | null): boolean {
  if (!raw) return false;
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return false;
  if (trimmed.startsWith('javascript:') || trimmed.startsWith('data:') || trimmed.startsWith('vbscript:')) {
    return false;
  }
  return true;
}

export function AnnouncementModalContent({
  announcement,
  onClose,
  onCtaClick,
  isPreview = false,
  queuedCount = 1,
}: AnnouncementModalContentProps) {
  const navigate = useNavigate();
  const [imageError, setImageError] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [slideDirection, setSlideDirection] = useState<1 | -1>(1);

  // Reset step state whenever the displayed announcement changes
  useEffect(() => {
    setStepIndex(0);
    setSlideDirection(1);
    setImageError(false);
  }, [announcement.id, announcement.title, announcement.tourMeta]);

  const resolvedSteps = useMemo<AnnouncementTourStep[]>(() => {
    const meta = announcement.tourMeta;
    if (!meta) return [];

    if (Array.isArray(meta.steps) && meta.steps.length > 0) {
      return meta.steps;
    }

    if (meta.locationPath || meta.animationKey || (meta.howToSteps && meta.howToSteps.length > 0)) {
      return [
        {
          id: 'single-tour-step',
          badgeText: meta.badgeLabel || 'Yeni Özellik',
          title: announcement.title,
          description: announcement.content,
          locationPath: meta.locationPath || 'Ana Menü',
          locationRoute: meta.locationRoute || announcement.buttonUrl || undefined,
          howToSteps: meta.howToSteps || [],
          animationKey: meta.animationKey || 'spotlight',
          accentColor: meta.accentColor || 'sky',
        },
      ];
    }

    return [];
  }, [announcement]);

  const isInteractiveTour = resolvedSteps.length > 0;
  const safeStepIndex = Math.min(stepIndex, Math.max(0, resolvedSteps.length - 1));
  const currentStep = isInteractiveTour ? resolvedSteps[safeStepIndex] : null;
  const isFirstStep = safeStepIndex === 0;
  const isLastStep = !isInteractiveTour || safeStepIndex === resolvedSteps.length - 1;

  const activeAccent: AnnouncementAccentColor =
    currentStep?.accentColor || announcement.tourMeta?.accentColor || 'sky';

  const handleInternalNavigate = (rawRoute: string, triggerCta: boolean) => {
    if (!isSafeSafeUrl(rawRoute)) return;
    const trimmed = rawRoute.trim();
    const cleanRoute = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;

    if (isPreview) {
      toast.info(`Önizleme hedef sayfası: ${cleanRoute}`);
      onClose();
      return;
    }

    if (triggerCta && onCtaClick) {
      onCtaClick();
    }
    navigate(cleanRoute);
    onClose();
  };

  const handleFinalCta = () => {
    if (onCtaClick) {
      onCtaClick();
    }

    const url = announcement.buttonUrl?.trim();
    if (!url || !isSafeSafeUrl(url)) {
      onClose();
      return;
    }

    if (url.startsWith('http://') || url.startsWith('https://')) {
      // External links are rendered via native <a> element; fallback close here
      onClose();
      return;
    }

    handleInternalNavigate(url, false);
  };

  const handleNextStep = () => {
    if (safeStepIndex < resolvedSteps.length - 1) {
      setSlideDirection(1);
      setStepIndex((prev) => prev + 1);
    }
  };

  const handlePrevStep = () => {
    if (safeStepIndex > 0) {
      setSlideDirection(-1);
      setStepIndex((prev) => prev - 1);
    }
  };

  const handleJumpStep = (targetIdx: number) => {
    if (targetIdx === safeStepIndex) return;
    setSlideDirection(targetIdx > safeStepIndex ? 1 : -1);
    setStepIndex(targetIdx);
  };

  const rawButtonUrl = announcement.buttonUrl?.trim() || '';
  const isExternalUrl =
    isSafeSafeUrl(rawButtonUrl) &&
    (rawButtonUrl.startsWith('http://') || rawButtonUrl.startsWith('https://'));
  const hasImage = !isInteractiveTour && Boolean(announcement.imageUrl && !imageError);

  return (
    <div className="relative w-full max-w-[460px] bg-white dark:bg-[#070B12] rounded-3xl border border-slate-200/90 dark:border-white/[0.1] shadow-2xl shadow-slate-950/30 overflow-hidden flex flex-col mx-auto select-none">
      {/* Top Progress Strip for Multi-Step Tours */}
      {isInteractiveTour && resolvedSteps.length > 1 && (
        <div className="absolute top-2.5 left-3.5 right-14 z-30 flex items-center gap-1.5">
          {resolvedSteps.map((step, idx) => {
            const isPastOrCurrent = idx <= safeStepIndex;
            return (
              <button
                key={step.id || idx}
                type="button"
                onClick={() => handleJumpStep(idx)}
                aria-label={`${idx + 1}. Adım`}
                className="flex-1 h-1.5 rounded-full bg-white/25 overflow-hidden transition-transform hover:scale-y-125 focus:outline-none"
              >
                <motion.div
                  initial={false}
                  animate={{ width: isPastOrCurrent ? '100%' : '0%' }}
                  transition={{ duration: 0.25, ease: 'easeOut' }}
                  className={cn(
                    'h-full rounded-full',
                    idx === safeStepIndex
                      ? ACCENT_PROGRESS_CLASSES[activeAccent]
                      : 'bg-white/80'
                  )}
                />
              </button>
            );
          })}
        </div>
      )}

      {/* Always Accessible Close Button */}
      <button
        type="button"
        onClick={onClose}
        aria-label="Kapat"
        className={cn(
          'absolute top-3 right-3 z-30 w-8 h-8 rounded-full flex items-center justify-center transition-all active:scale-95',
          isInteractiveTour || hasImage
            ? 'bg-black/50 hover:bg-black/75 backdrop-blur-md text-white border border-white/15 shadow-sm'
            : 'bg-slate-100 dark:bg-white/[0.08] hover:bg-slate-200 dark:hover:bg-white/[0.14] text-slate-600 dark:text-slate-300'
        )}
      >
        <X className="w-4 h-4 stroke-[2.5]" />
      </button>

      {/* INTERACTIVE ANIMATED MULTI-STEP TOUR MODE */}
      {isInteractiveTour && currentStep ? (
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={`${announcement.id || 'tour'}-${currentStep.id}-${safeStepIndex}`}
            initial={{ opacity: 0, x: slideDirection * 22 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: slideDirection * -22 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="flex flex-col"
          >
            {/* Animated Illustration Stage */}
            <div className="pt-0 shrink-0 border-b border-slate-200/70 dark:border-white/[0.08]">
              <FeatureAnimationStage
                animationKey={currentStep.animationKey}
                accentColor={activeAccent}
                locationBadge={currentStep.locationPath}
              />
            </div>

            {/* Body */}
            <div className="p-5 sm:p-6 flex flex-col space-y-3.5 text-left">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className={cn(
                    'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-bold tracking-wide',
                    ACCENT_BADGE_CLASSES[activeAccent]
                  )}
                >
                  <Sparkles className="w-3 h-3 shrink-0" />
                  <span>
                    {currentStep.badgeText ||
                      announcement.tourMeta?.badgeLabel ||
                      'Yeni Özellik Turu'}
                  </span>
                </span>

                <div className="flex items-center gap-1.5">
                  {isPreview && (
                    <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded-md bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/25">
                      Önizleme
                    </span>
                  )}
                  {resolvedSteps.length > 1 && (
                    <span className="text-[11px] font-bold text-slate-400 dark:text-slate-500 tabular-nums">
                      {safeStepIndex + 1} / {resolvedSteps.length}
                    </span>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <h3
                  id="announcement-title"
                  className="text-lg sm:text-xl font-black text-slate-900 dark:text-slate-100 tracking-tight leading-snug break-words"
                >
                  {currentStep.title}
                </h3>

                <p className="text-[13.5px] text-slate-600 dark:text-slate-300 leading-relaxed break-words select-text">
                  {currentStep.description}
                </p>
              </div>

              {/* Location Card ("Sayfada Nerede?") */}
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.08] flex items-center justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <div className="w-7 h-7 rounded-xl bg-sky-500/15 border border-sky-500/25 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0 mt-0.5">
                    <MapPin className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                      Sayfada Nerede?
                    </div>
                    <div className="text-xs font-bold text-slate-800 dark:text-slate-100 break-words">
                      {currentStep.locationPath}
                    </div>
                  </div>
                </div>

                {currentStep.locationRoute &&
                  currentStep.locationRoute.startsWith('/') && (
                    <button
                      type="button"
                      onClick={() => handleInternalNavigate(currentStep.locationRoute!, true)}
                      className="shrink-0 px-2.5 py-1.5 rounded-xl bg-white dark:bg-white/[0.07] hover:bg-slate-100 dark:hover:bg-white/[0.12] border border-slate-200 dark:border-white/[0.1] text-[11px] font-bold text-sky-600 dark:text-sky-400 inline-flex items-center gap-1 transition-colors"
                    >
                      <span>Oraya Git</span>
                      <ArrowUpRight className="w-3 h-3" />
                    </button>
                  )}
              </div>

              {/* How-To Guide ("Nasıl Kullanılır?") */}
              {currentStep.howToSteps && currentStep.howToSteps.length > 0 && (
                <div className="space-y-2 pt-0.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <ListChecks className="w-3.5 h-3.5 text-emerald-500" />
                    <span>Nasıl Kullanılır?</span>
                  </div>
                  <ul className="space-y-1.5 max-h-36 overflow-y-auto pr-1 scrollbar-thin">
                    {currentStep.howToSteps.map((stepText, idx) => (
                      <motion.li
                        key={`${safeStepIndex}-how-${idx}`}
                        initial={{ opacity: 0, y: 5 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.06 * idx, duration: 0.2 }}
                        className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-200 leading-relaxed"
                      >
                        <span className="w-4 h-4 rounded-full bg-slate-900 dark:bg-white/15 text-white text-[10px] font-black flex items-center justify-center shrink-0 mt-0.5">
                          {idx + 1}
                        </span>
                        <span className="select-text">{stepText}</span>
                      </motion.li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Tour Navigation Footer */}
              <div className="pt-2 flex items-center gap-2.5">
                {!isFirstStep && (
                  <Button
                    type="button"
                    variant="outline"
                    size="md"
                    onClick={handlePrevStep}
                    leftIcon={<ArrowLeft className="w-4 h-4" />}
                    className="shrink-0 font-semibold"
                  >
                    Önceki
                  </Button>
                )}

                {!isLastStep ? (
                  <Button
                    type="button"
                    variant="primary"
                    size="lg"
                    onClick={handleNextStep}
                    className="w-full justify-center font-bold shadow-md active:scale-[0.98] transition-transform"
                    rightIcon={<ArrowRight className="w-4 h-4 shrink-0" />}
                  >
                    Sıradaki ({safeStepIndex + 2}/{resolvedSteps.length})
                  </Button>
                ) : announcement.buttonText && isExternalUrl ? (
                  <a
                    href={rawButtonUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => {
                      onCtaClick?.();
                      onClose();
                    }}
                    className="w-full inline-flex items-center justify-center gap-2 h-11 px-5 rounded-2xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm shadow-md transition-all active:scale-[0.98]"
                  >
                    <span>{announcement.buttonText}</span>
                    <ExternalLink className="w-4 h-4 shrink-0" />
                  </a>
                ) : (
                  <Button
                    type="button"
                    variant="primary"
                    size="lg"
                    onClick={handleFinalCta}
                    className="w-full justify-center font-bold shadow-md active:scale-[0.98] transition-transform"
                    rightIcon={
                      announcement.buttonText ? (
                        <ArrowRight className="w-4 h-4 shrink-0" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                      )
                    }
                  >
                    {announcement.buttonText || 'Harika, Anladım'}
                  </Button>
                )}
              </div>

              {queuedCount > 1 && (
                <div className="text-center text-[11px] font-medium text-slate-400 dark:text-slate-500">
                  Sırada {queuedCount - 1} yeni özellik duyurusu daha var
                </div>
              )}
            </div>
          </motion.div>
        </AnimatePresence>
      ) : (
        /* CLASSIC ANNOUNCEMENT MODE (Backwards-compatible) */
        <>
          {hasImage ? (
            <div className="relative w-full aspect-video sm:h-52 bg-slate-100 dark:bg-slate-900 overflow-hidden shrink-0">
              <img
                src={announcement.imageUrl!}
                alt={announcement.title}
                onError={() => setImageError(true)}
                className="w-full h-full object-cover transition-transform duration-300 hover:scale-105"
                loading="eager"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/40 via-transparent to-black/20 pointer-events-none" />
            </div>
          ) : (
            <div className="flex items-center justify-between px-6 pt-6 pb-2 pr-14">
              <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950/50 border border-blue-100 dark:border-blue-900/40 text-blue-600 dark:text-blue-400 text-xs font-semibold tracking-wide">
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>Genç Sosyal Duyurusu</span>
              </div>
            </div>
          )}

          <div className="p-6 flex flex-col space-y-3.5 text-left">
            {isPreview && (
              <div className="inline-block self-start px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider rounded-md bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                Önizleme Modu
              </div>
            )}

            <h3
              id="announcement-title"
              className="text-xl font-bold text-slate-900 dark:text-slate-100 tracking-tight leading-snug break-words"
            >
              {announcement.title}
            </h3>

            <div className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed break-words whitespace-pre-line max-h-52 overflow-y-auto pr-1 select-text scrollbar-thin">
              {announcement.content}
            </div>

            <div className="pt-2 flex flex-col sm:flex-row gap-2.5">
              {announcement.buttonText && isExternalUrl ? (
                <a
                  href={rawButtonUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    onCtaClick?.();
                    onClose();
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 h-11 px-5 rounded-2xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-sm shadow-md transition-all active:scale-[0.98]"
                >
                  <span>{announcement.buttonText}</span>
                  <ExternalLink className="w-4 h-4 shrink-0" />
                </a>
              ) : announcement.buttonText ? (
                <Button
                  type="button"
                  variant="primary"
                  size="lg"
                  onClick={handleFinalCta}
                  className="w-full justify-center font-semibold shadow-md active:scale-[0.98] transition-transform"
                  rightIcon={<ArrowRight className="w-4 h-4 shrink-0" />}
                >
                  {announcement.buttonText}
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  onClick={onClose}
                  className="w-full justify-center font-semibold"
                >
                  Anladım
                </Button>
              )}
            </div>

            {queuedCount > 1 && (
              <div className="text-center text-[11px] font-medium text-slate-400 dark:text-slate-500">
                Sırada {queuedCount - 1} duyuru daha var
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
