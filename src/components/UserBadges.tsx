import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { motion } from "motion/react";
import { fetchApi } from "../lib/api";
import {
  Award,
  Calendar,
  Coffee,
  Crown,
  Info,
  Sparkles,
  Target,
  Users,
  X,
} from "lucide-react";
import {
  getCoffeeTierById,
  type ActiveSupportBadge,
} from "../constants/coffeeSupport";
import { CoffeeBadgeDetailModal } from "./CoffeeSupportBadge";

interface UserBadgesProps {
  userId: number;
  compact?: boolean;
  holderUsername?: string | null;
}

function renderBadgeIcon(iconUrl: string | null | undefined, sizeClass = "w-4 h-4") {
  switch (iconUrl) {
    case "CoffeeSmall":
      return <Coffee className={`${sizeClass} text-amber-500`} />;
    case "CoffeeMedium":
      return <Coffee className={`${sizeClass} text-orange-500`} />;
    case "CoffeeVip":
      return <Crown className={`${sizeClass} text-yellow-500`} />;
    case "ReferralSpark":
      return <Sparkles className={`${sizeClass} text-amber-500`} />;
    case "ReferralConnector":
      return <Users className={`${sizeClass} text-sky-500`} />;
    case "ReferralAmbassador":
      return <Award className={`${sizeClass} text-violet-500`} />;
    case "ReferralFounder":
      return <Crown className={`${sizeClass} text-amber-600 dark:text-amber-400`} />;
    case "Target":
      return <Target className={`${sizeClass} text-[var(--md-sys-color-primary)]`} />;
    default:
      return <Award className={`${sizeClass} text-[var(--md-sys-color-primary)]`} />;
  }
}

function GenericBadgeDetailModal({
  badgeItem,
  holderUsername,
  onClose,
}: {
  badgeItem: any;
  holderUsername?: string | null;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
      className="fixed inset-0 z-[130] bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <motion.div
        initial={{ opacity: 0, y: 16, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--lg-border)] shadow-2xl overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-[var(--lg-border)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] flex items-center justify-center shrink-0">
              {renderBadgeIcon(badgeItem.badge?.iconUrl, "w-4 h-4")}
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)]">
                Rozet Bilgisi
              </p>
              <h3 className="text-[15.5px] font-bold text-[var(--md-sys-color-on-surface)] truncate">
                {badgeItem.badge?.name}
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

        <div className="p-5 space-y-4">
          {holderUsername && (
            <div className="rounded-xl px-3.5 py-2.5 bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] flex items-center justify-between text-xs">
              <span className="text-[var(--md-sys-color-on-surface-variant)]">
                Rozet Sahibi
              </span>
              <span className="font-bold text-[var(--md-sys-color-on-surface)]">
                @{holderUsername}
              </span>
            </div>
          )}

          <p className="text-sm leading-relaxed text-[var(--md-sys-color-on-surface-variant)]">
            {badgeItem.badge?.description ||
              "Genç Sosyal topluluğundaki katkılarla kazanılmış özel başarı rozeti."}
          </p>

          {badgeItem.awardedAt && (
            <div className="rounded-xl p-3 bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 text-[var(--md-sys-color-on-surface-variant)]">
                <Calendar className="w-3.5 h-3.5" />
                <span>Kazanılma Tarihi</span>
              </span>
              <span className="font-semibold text-[var(--md-sys-color-on-surface)]">
                {new Date(badgeItem.awardedAt).toLocaleDateString("tr-TR", {
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                })}
              </span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="lg-btn-primary h-9 px-4 rounded-xl text-xs font-semibold cursor-pointer"
            >
              Tamam
            </button>
          </div>
        </div>
      </motion.div>
    </div>,
    document.body
  );
}

export function UserBadges({
  userId,
  compact = false,
  holderUsername,
}: UserBadgesProps) {
  const [badges, setBadges] = useState<any[]>([]);
  const [selectedBadge, setSelectedBadge] = useState<any | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchApi(`/gamification/badges/${userId}`)
      .then((r) => r.json())
      .then((d) => {
        if (!cancelled && d.success) setBadges(d.data || []);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [userId]);

  if (badges.length === 0) return null;

  const selectedCoffeeTier = selectedBadge
    ? getCoffeeTierById(
        selectedBadge.metadata?.productId || selectedBadge.badge?.key
      )
    : undefined;

  const selectedActiveCoffee: ActiveSupportBadge | null =
    selectedBadge && selectedCoffeeTier
      ? {
          productId: selectedCoffeeTier.id,
          badgeKey: selectedCoffeeTier.badgeKey,
          badgeTitle: selectedBadge.badge?.name || selectedCoffeeTier.badgeTitle,
          description:
            selectedBadge.badge?.description || selectedCoffeeTier.badgeDescription,
          iconUrl: selectedBadge.badge?.iconUrl,
          isPermanent: Boolean(
            selectedBadge.metadata?.isPermanent ?? selectedCoffeeTier.durationDays === null
          ),
          grantedAt: selectedBadge.awardedAt,
          expiresAt: selectedBadge.metadata?.expiresAt || null,
        }
      : null;

  return (
    <>
      {compact ? (
        <div className="flex flex-wrap items-center gap-2 text-[13px] text-[var(--md-sys-color-on-surface-variant)]">
          {badges.slice(0, 4).map((b) => (
            <button
              key={b.id}
              type="button"
              data-plain-btn="true"
              onClick={(e) => {
                e.stopPropagation();
                setSelectedBadge(b);
              }}
              title={`${b.badge.name} — Detaylar için tıkla`}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--lg-border)] font-semibold text-[var(--md-sys-color-on-surface)] transition-colors cursor-pointer"
            >
              <span aria-hidden="true" className="inline-flex items-center">
                {renderBadgeIcon(b.badge.iconUrl, "w-3.5 h-3.5")}
              </span>
              <span className="text-xs">{b.badge.name}</span>
            </button>
          ))}
          {badges.length > 4 && (
            <button
              type="button"
              data-plain-btn="true"
              onClick={() => setSelectedBadge(badges[4])}
              className="text-xs font-semibold text-[var(--md-sys-color-primary)] hover:underline cursor-pointer"
            >
              +{badges.length - 4} rozet daha
            </button>
          )}
        </div>
      ) : (
        <div className="m3-card p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-base font-bold text-[var(--md-sys-color-on-surface)] tracking-tight flex items-center gap-2">
              <Award className="w-5 h-5 text-[var(--md-sys-color-primary)]" />
              <span>Kazanılan Rozetler</span>
            </h4>
            <span className="text-xs sm:text-sm font-medium tabular-nums text-[var(--md-sys-color-on-surface-variant)]">
              {badges.length} rozet · detay için tıkla
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {badges.map((b) => (
              <button
                key={b.id}
                type="button"
                data-plain-btn="true"
                onClick={() => setSelectedBadge(b)}
                className="text-left flex items-start gap-3.5 p-4 rounded-2xl bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--lg-border)] hover:border-[var(--md-sys-color-primary)]/40 transition-all cursor-pointer group"
              >
                <div className="w-11 h-11 rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--lg-border)] flex items-center justify-center shrink-0">
                  {renderBadgeIcon(b.badge.iconUrl, "w-5 h-5")}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1.5">
                    <p className="text-sm font-bold text-[var(--md-sys-color-on-surface)] truncate group-hover:text-[var(--md-sys-color-primary)] transition-colors">
                      {b.badge.name}
                    </p>
                    <Info className="w-3.5 h-3.5 text-[var(--md-sys-color-on-surface-variant)] opacity-70 shrink-0" />
                  </div>
                  {b.badge.description && (
                    <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] line-clamp-2 mt-0.5 leading-relaxed">
                      {b.badge.description}
                    </p>
                  )}
                  <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] tabular-nums mt-1.5">
                    {new Date(b.awardedAt).toLocaleDateString("tr-TR", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {selectedBadge && selectedCoffeeTier ? (
        <CoffeeBadgeDetailModal
          isOpen={true}
          onClose={() => setSelectedBadge(null)}
          tier={selectedCoffeeTier}
          activeBadge={selectedActiveCoffee}
          holderUsername={holderUsername}
        />
      ) : selectedBadge ? (
        <GenericBadgeDetailModal
          badgeItem={selectedBadge}
          holderUsername={holderUsername}
          onClose={() => setSelectedBadge(null)}
        />
      ) : null}
    </>
  );
}
