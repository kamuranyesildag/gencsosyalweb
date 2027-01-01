import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { motion } from "motion/react";
import {
  Award,
  Calendar,
  CheckCircle2,
  Coffee,
  Crown,
  Download,
  ShieldCheck,
  Smartphone,
  Sparkles,
  X,
} from "lucide-react";
import {
  COFFEE_TIERS,
  getCoffeeTierById,
  type ActiveSupportBadge,
  type CoffeeTierWebSpec,
} from "../constants/coffeeSupport";
import { GOOGLE_PLAY_URL } from "../constants/appDownloads";
import { cn } from "../lib/utils";

interface CoffeeBadgeDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  tier: CoffeeTierWebSpec;
  activeBadge?: ActiveSupportBadge | null;
  holderUsername?: string | null;
  onRequestPurchase?: (tier: CoffeeTierWebSpec) => void;
}

export function CoffeeBadgeDetailModal({
  isOpen,
  onClose,
  tier,
  activeBadge,
  holderUsername,
  onRequestPurchase,
}: CoffeeBadgeDetailModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  if (!isOpen || typeof document === "undefined") return null;

  const grantedText = activeBadge?.grantedAt
    ? new Date(activeBadge.grantedAt).toLocaleDateString("tr-TR", {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : null;

  const expiresText =
    activeBadge && !activeBadge.isPermanent && activeBadge.expiresAt
      ? new Date(activeBadge.expiresAt).toLocaleDateString("tr-TR", {
          day: "numeric",
          month: "long",
          year: "numeric",
        })
      : null;

  return createPortal(
    <div
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
      className="fixed inset-0 z-[130] bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 14, scale: 0.97 }}
        transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--lg-border)] shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[var(--lg-border)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className={cn(
                "w-9 h-9 rounded-xl border flex items-center justify-center text-lg shrink-0",
                tier.accentBgClass,
                tier.accentBorderClass
              )}
            >
              {tier.emoji}
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)]">
                Destekçi Rozeti Bilgisi
              </p>
              <h3 className="text-[15.5px] font-bold text-[var(--md-sys-color-on-surface)] truncate">
                {tier.badgeTitle}
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="w-8 h-8 rounded-full hover:bg-[var(--glass-tint-hover)] flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {holderUsername && (
            <div className="rounded-xl px-3.5 py-2.5 bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] flex items-center justify-between gap-2 text-xs">
              <span className="text-[var(--md-sys-color-on-surface-variant)]">
                Rozet Sahibi
              </span>
              <span className="font-bold text-[var(--md-sys-color-on-surface)]">
                @{holderUsername}
              </span>
            </div>
          )}

          {/* Meta Chips */}
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={cn(
                "inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-semibold",
                tier.badgePillClass
              )}
            >
              {tier.durationDays === null ? (
                <Crown className="w-3.5 h-3.5" />
              ) : (
                <Award className="w-3.5 h-3.5" />
              )}
              <span>Süre: {tier.durationLabel}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-[var(--lg-border)] bg-[var(--md-sys-color-surface-container)] text-xs font-semibold text-[var(--md-sys-color-on-surface)]">
              <Coffee className="w-3.5 h-3.5 text-amber-500" />
              <span>
                {tier.title} · {tier.priceLabel}
              </span>
            </span>
          </div>

          <p className="text-sm leading-relaxed text-[var(--md-sys-color-on-surface-variant)]">
            {tier.badgeDescription}
          </p>

          {(grantedText || expiresText) && (
            <div className="rounded-xl p-3 bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] space-y-1.5 text-xs">
              {grantedText && (
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[var(--md-sys-color-on-surface-variant)]">
                    <Calendar className="w-3.5 h-3.5" />
                    <span>Kazanılma Tarihi</span>
                  </span>
                  <span className="font-semibold text-[var(--md-sys-color-on-surface)]">
                    {grantedText}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--md-sys-color-on-surface-variant)]">
                  Geçerlilik
                </span>
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                  {activeBadge?.isPermanent
                    ? "Kalıcı (Süresiz)"
                    : expiresText
                    ? `${expiresText} tarihine kadar`
                    : tier.durationLabel}
                </span>
              </div>
            </div>
          )}

          {/* Perks */}
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)]">
              Bu Rozet Neyi İfade Eder?
            </p>
            <ul className="space-y-2">
              {tier.perks.map((perk) => (
                <li
                  key={perk}
                  className="flex items-start gap-2 text-xs sm:text-[13px] text-[var(--md-sys-color-on-surface)] leading-relaxed"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 mt-0.5 shrink-0" />
                  <span>{perk}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Mobile App Purchase Note */}
          <div className="rounded-xl p-3.5 bg-[var(--md-sys-color-primary-container)]/50 border border-[var(--md-sys-color-primary)]/20 flex items-start gap-2.5 text-xs text-[var(--md-sys-color-on-surface)]">
            <Smartphone className="w-4 h-4 text-[var(--md-sys-color-primary)] mt-0.5 shrink-0" />
            <p className="leading-relaxed">
              Kahve ikramı ve destekçi rozetleri Google Play Faturalandırma güvencesiyle{" "}
              <strong>Genç Sosyal Android mobil uygulaması</strong> üzerinden alınır.
            </p>
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            {onRequestPurchase ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onRequestPurchase(tier);
                }}
                className="flex-1 lg-btn-primary inline-flex items-center justify-center gap-2 h-10 px-4 rounded-xl text-sm font-semibold cursor-pointer"
              >
                <Smartphone className="w-4 h-4" />
                <span>Mobil Uygulamadan Al</span>
              </button>
            ) : (
              <a
                href={GOOGLE_PLAY_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 lg-btn-primary inline-flex items-center justify-center gap-2 h-10 px-4 rounded-xl text-sm font-semibold"
              >
                <Download className="w-4 h-4" />
                <span>Google Play&apos;den İndir</span>
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              className="lg-btn-outline inline-flex items-center justify-center h-10 px-4 rounded-xl text-sm font-semibold cursor-pointer"
            >
              Kapat
            </button>
          </div>
        </div>
      </motion.div>
    </div>,
    document.body
  );
}

interface CoffeeSupportBadgeProps {
  badge?: ActiveSupportBadge | null;
  holderUsername?: string | null;
  compact?: boolean;
  className?: string;
}

/**
 * Clickable Coffee Supporter Badge rendered next to usernames on Profile & PostCards.
 * Clicking opens the interactive `CoffeeBadgeDetailModal`.
 */
export function CoffeeSupportBadge({
  badge,
  holderUsername,
  compact = false,
  className,
}: CoffeeSupportBadgeProps) {
  const [open, setOpen] = useState(false);

  if (!badge) return null;
  const tier = getCoffeeTierById(badge.productId || badge.badgeKey) || COFFEE_TIERS[0];

  return (
    <>
      <button
        type="button"
        data-plain-btn="true"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen(true);
        }}
        title={`${tier.badgeTitle} — Bilgi için tıkla`}
        className={cn(
          "inline-flex items-center gap-1 rounded-full border font-semibold transition-all active:scale-95 cursor-pointer shrink-0",
          tier.badgePillClass,
          compact ? "px-1.5 py-0.5 text-[10.5px]" : "px-2.5 py-1 text-xs",
          className
        )}
      >
        <span aria-hidden="true" className={compact ? "text-[11px] leading-none" : "text-xs leading-none"}>
          {tier.emoji}
        </span>
        {!compact && <span className="truncate">{tier.badgeShortLabel}</span>}
        {compact && (
          <Sparkles className="w-2.5 h-2.5 opacity-80" />
        )}
      </button>

      <CoffeeBadgeDetailModal
        isOpen={open}
        onClose={() => setOpen(false)}
        tier={tier}
        activeBadge={badge}
        holderUsername={holderUsername}
      />
    </>
  );
}

/**
 * Utility badge metadata helper for UserBadges.tsx to also open modals cleanly.
 */
export function isCoffeeBadgeKey(key?: string | null): boolean {
  if (!key) return false;
  return Boolean(getCoffeeTierById(key));
}

export function CoffeeSafetyFooterNote() {
  return (
    <div className="flex items-start gap-2 text-xs text-[var(--md-sys-color-on-surface-variant)]">
      <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
      <p className="leading-relaxed">
        Tüm kahve ikramları Google Play Faturalandırma güvencesiyle Android uygulaması üzerinden
        işlenir. Destek tamamen gönüllüdür; Genç Sosyal&apos;in tüm özellikleri ücretsizdir.
      </p>
    </div>
  );
}
