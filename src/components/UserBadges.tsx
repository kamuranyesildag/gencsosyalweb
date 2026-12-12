import React, { useState, useEffect } from "react";
import { fetchApi } from "../lib/api";
import { Award, Crown, Sparkles, Target, Users } from "lucide-react";

interface UserBadgesProps {
  userId: number;
  compact?: boolean;
}

function renderBadgeIcon(iconUrl: string | null | undefined, sizeClass = "w-4 h-4") {
  switch (iconUrl) {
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

export function UserBadges({ userId, compact = false }: UserBadgesProps) {
  const [badges, setBadges] = useState<any[]>([]);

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

  if (compact) {
    return (
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px] text-[var(--md-sys-color-on-surface-variant)]">
        {badges.slice(0, 4).map((b) => (
          <span
            key={b.id}
            title={b.badge.description || b.badge.name}
            className="inline-flex items-center gap-1.5 font-semibold text-[var(--md-sys-color-on-surface)]"
          >
            <span aria-hidden="true" className="inline-flex items-center">
              {renderBadgeIcon(b.badge.iconUrl, "w-4 h-4")}
            </span>
            <span>{b.badge.name}</span>
          </span>
        ))}
        {badges.length > 4 && (
          <span className="text-xs font-semibold text-[var(--md-sys-color-primary)]">
            +{badges.length - 4} rozet daha
          </span>
        )}
      </div>
    );
  }

  return (
    <div className="m3-card p-5 sm:p-6 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-base font-bold text-[var(--md-sys-color-on-surface)] tracking-tight flex items-center gap-2">
          <Award className="w-5 h-5 text-[var(--md-sys-color-primary)]" />
          <span>Kazanılan Rozetler</span>
        </h4>
        <span className="text-xs sm:text-sm font-medium tabular-nums text-[var(--md-sys-color-on-surface-variant)]">
          {badges.length} rozet
        </span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {badges.map((b) => (
          <div
            key={b.id}
            className="flex items-start gap-3.5 p-4 rounded-2xl bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)]"
          >
            <div className="w-11 h-11 rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--lg-border)] flex items-center justify-center shrink-0">
              {renderBadgeIcon(b.badge.iconUrl, "w-5 h-5")}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-[var(--md-sys-color-on-surface)] truncate">
                {b.badge.name}
              </p>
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
          </div>
        ))}
      </div>
    </div>
  );
}
