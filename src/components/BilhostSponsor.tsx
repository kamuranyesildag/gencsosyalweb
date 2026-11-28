import React, { useState } from "react";
import { ArrowUpRight, Server } from "lucide-react";
import { cn } from "../lib/utils";

const BILHOST_URL = "https://www.bilhost.com/";
const BILHOST_LOGO_URL = "https://www.bilhost.com/assets/images/logo.svg";

interface BilhostSponsorProps {
  variant?: "card" | "compact" | "inline" | "dark-inline";
  className?: string;
}

function BilhostWordmark({
  heightClass = "h-6",
  darkSurface = false,
}: {
  heightClass?: string;
  darkSurface?: boolean;
}) {
  const [imgError, setImgError] = useState(false);

  if (imgError) {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1.5 font-extrabold tracking-tight text-base",
          darkSurface ? "text-white" : "text-slate-900 dark:text-white"
        )}
      >
        <Server className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
        <span>Bilhost</span>
      </span>
    );
  }

  return (
    <img
      src={BILHOST_LOGO_URL}
      alt="Bilhost"
      referrerPolicy="no-referrer"
      onError={() => setImgError(true)}
      className={cn(
        heightClass,
        "w-auto object-contain select-none transition-opacity duration-200",
        darkSurface
          ? "brightness-0 invert opacity-90 group-hover:opacity-100"
          : "dark:brightness-0 dark:invert opacity-90 group-hover:opacity-100"
      )}
    />
  );
}

export function BilhostSponsor({ variant = "card", className }: BilhostSponsorProps) {
  if (variant === "inline" || variant === "dark-inline") {
    const isDarkSurface = variant === "dark-inline";
    return (
      <a
        href={BILHOST_URL}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Altyapı Sponsorumuz Bilhost resmi web sitesi"
        className={cn(
          "group inline-flex items-center gap-1.5 text-xs transition-colors rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600",
          isDarkSurface
            ? "text-slate-400 hover:text-white"
            : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white",
          className
        )}
      >
        <span>Altyapı Sponsorumuz</span>
        <span aria-hidden="true" className="opacity-50">
          ·
        </span>
        <span
          className={cn(
            "font-bold inline-flex items-center gap-0.5 underline-offset-4 group-hover:underline",
            isDarkSurface
              ? "text-slate-200 group-hover:text-blue-400"
              : "text-slate-800 dark:text-slate-200 group-hover:text-blue-600 dark:group-hover:text-blue-400"
          )}
        >
          Bilhost
          <ArrowUpRight className="w-3 h-3 opacity-70 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </span>
      </a>
    );
  }

  if (variant === "compact") {
    return (
      <a
        href={BILHOST_URL}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Altyapı Sponsorumuz Bilhost resmi web sitesi"
        className={cn(
          "group flex items-center justify-between gap-3 px-3.5 py-2.5 min-h-[48px] rounded-2xl bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-sys-color-primary)]",
          className
        )}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center shrink-0">
            <Server className="w-4 h-4 stroke-[1.9]" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)] leading-tight truncate">
              Altyapı Sponsorumuz
            </div>
            <div className="text-[13px] font-semibold text-[var(--md-sys-color-on-surface)] group-hover:text-[var(--md-sys-color-primary)] transition-colors leading-tight truncate mt-0.5">
              Bilhost
            </div>
          </div>
        </div>
        <ArrowUpRight className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)] group-hover:text-[var(--md-sys-color-primary)] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 shrink-0" />
      </a>
    );
  }

  // Default: "card" variant (RightSidebar)
  return (
    <a
      href={BILHOST_URL}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Altyapı Sponsorumuz Bilhost resmi web sitesi"
      className={cn(
        "group block m3-card p-4.5 hover:shadow-[var(--md-elevation-2)] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-sys-color-primary)]",
        className
      )}
    >
      <div className="flex items-center justify-between gap-2 mb-3">
        <span className="text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)]">
          Altyapı Sponsorumuz
        </span>
        <ArrowUpRight className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)] group-hover:text-[var(--md-sys-color-primary)] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 shrink-0" />
      </div>

      <div className="py-1.5">
        <BilhostWordmark heightClass="h-6" />
      </div>

      <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] leading-relaxed mt-2.5">
        Genç Sosyal&apos;in yüksek performanslı ve güvenli sunucu altyapısı{" "}
        <span className="font-semibold text-[var(--md-sys-color-on-surface)]">Bilhost</span>{" "}
        tarafından desteklenmektedir.
      </p>
    </a>
  );
}
