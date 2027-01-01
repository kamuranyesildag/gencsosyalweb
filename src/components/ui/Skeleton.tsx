import React from "react";
import { cn } from "../../lib/utils";

export interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "rectangular" | "circular" | "rounded";
  className?: string;
  key?: React.Key;
}

export function Skeleton({
  variant = "rounded",
  className,
  ...props
}: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "gs-skeleton",
        variant === "circular" && "rounded-full",
        variant === "rounded" && "rounded-xl",
        variant === "rectangular" && "rounded-none",
        className
      )}
      {...props}
    />
  );
}

export function SkeletonText({
  lines = 3,
  className,
}: {
  lines?: number;
  className?: string;
}) {
  return (
    <div className={cn("space-y-2.5 w-full", className)} aria-hidden="true">
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton
          key={i}
          className={cn(
            "h-3.5 rounded-md",
            i === lines - 1 && lines > 1 ? "w-2/3" : "w-full"
          )}
        />
      ))}
    </div>
  );
}

export function SkeletonCircle({
  size = "md",
  className,
}: {
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
}) {
  const sizes = {
    sm: "w-8 h-8",
    md: "w-11 h-11",
    lg: "w-14 h-14",
    xl: "w-20 h-20",
  };

  return <Skeleton variant="circular" className={cn(sizes[size], className)} />;
}

export const SkeletonAvatar = SkeletonCircle;

export function SkeletonCard({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "m3-card rounded-2xl p-4 sm:p-5 space-y-4",
        className
      )}
    >
      <div className="flex items-center gap-3">
        <SkeletonCircle size="md" />
        <div className="space-y-2 flex-1">
          <Skeleton className="h-3.5 w-1/3 rounded-md" />
          <Skeleton className="h-3 w-1/4 rounded-md" />
        </div>
      </div>
      <SkeletonText lines={2} />
      <Skeleton className="h-40 w-full rounded-xl" />
    </div>
  );
}

export function SkeletonPost({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("m3-card rounded-2xl p-4 sm:p-5 space-y-3.5", className)}
      {...props}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <SkeletonCircle size="md" />
          <div className="space-y-2">
            <Skeleton className="h-3.5 w-28 rounded-md" />
            <Skeleton className="h-2.5 w-20 rounded-md" />
          </div>
        </div>
        <Skeleton className="h-6 w-12 rounded-full" />
      </div>
      <SkeletonText lines={3} />
      <div className="flex items-center gap-6 pt-2.5 border-t border-[var(--lg-border)]">
        <Skeleton className="h-4 w-11 rounded-md" />
        <Skeleton className="h-4 w-11 rounded-md" />
        <Skeleton className="h-4 w-11 rounded-md" />
      </div>
    </div>
  );
}

export function SkeletonList({
  count = 3,
  className,
}: {
  count?: number;
  className?: string;
}) {
  return (
    <div className={cn("space-y-4", className)}>
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonPost key={i} />
      ))}
    </div>
  );
}

/**
 * Dedicated full-screen vertical Reels/Scroll loading silhouette.
 */
export function ScrollSilhouette({ showTopBar = true }: { showTopBar?: boolean }) {
  return (
    <div
      className="relative w-full h-[100dvh] flex items-center justify-center bg-slate-950 md:bg-transparent md:py-4 overflow-hidden select-none"
      aria-label="Scroll yükleniyor"
      role="status"
    >
      <div className="relative w-full h-full md:max-w-[430px] md:h-[calc(100dvh-32px)] md:rounded-[28px] overflow-hidden bg-[#0c1018] md:border md:border-white/10 shadow-2xl">
        {/* Subtle Ambient Dark Shimmer Canvas */}
        <div className="absolute inset-0 gs-skeleton opacity-35" />
        <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-transparent to-black/80 pointer-events-none" />

        {/* Top Floating Filter Pill Silhouette */}
        {showTopBar && (
          <div className="absolute top-0 inset-x-0 flex items-center justify-between px-4 pt-[calc(12px+env(safe-area-inset-top,0px))]">
            <div className="w-9 h-9 rounded-full bg-white/10 gs-skeleton" />
            <div className="w-44 h-9 rounded-full bg-white/10 gs-skeleton" />
            <div className="w-9 h-9 rounded-full bg-white/10 gs-skeleton" />
          </div>
        )}

        {/* Right Vertical Action Rail Silhouette (aligned with slim 50px /scroll bar) */}
        <div className="absolute right-3.5 bottom-[calc(60px+env(safe-area-inset-bottom,0px))] md:bottom-8 flex flex-col items-center gap-5">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="flex flex-col items-center gap-1.5">
              <div className="w-11 h-11 rounded-full bg-white/12 gs-skeleton" />
              <div className="w-7 h-2.5 rounded-full bg-white/10 gs-skeleton" />
            </div>
          ))}
          <div className="w-10 h-10 rounded-full bg-white/14 ring-2 ring-white/15 gs-skeleton mt-1" />
        </div>

        {/* Bottom-Left Author, Caption & Music Silhouette */}
        <div className="absolute left-4 right-20 bottom-[calc(60px+env(safe-area-inset-bottom,0px))] md:bottom-8 space-y-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-full bg-white/15 ring-2 ring-white/15 gs-skeleton shrink-0" />
            <div className="space-y-1.5 flex-1 max-w-[150px]">
              <div className="h-3.5 w-28 rounded-md bg-white/15 gs-skeleton" />
              <div className="h-2.5 w-20 rounded-md bg-white/10 gs-skeleton" />
            </div>
            <div className="h-7 w-18 rounded-full bg-white/14 gs-skeleton shrink-0" />
          </div>
          <div className="space-y-2">
            <div className="h-3 w-full max-w-[240px] rounded-md bg-white/12 gs-skeleton" />
            <div className="h-3 w-3/4 max-w-[180px] rounded-md bg-white/10 gs-skeleton" />
          </div>
          <div className="h-7 w-40 rounded-full bg-white/10 gs-skeleton" />
        </div>
      </div>
    </div>
  );
}

/**
 * Route-aware skeleton silhouette displayed seamlessly during route switches.
 */
export function PageSilhouette({ pathname }: { pathname: string }) {
  // Scroll (Reels) full-screen vertical video silhouette
  if (pathname.startsWith("/scroll")) {
    return <ScrollSilhouette showTopBar />;
  }

  // Analytics Studio silhouette
  if (pathname.startsWith("/analytics") || pathname.startsWith("/analizler")) {
    return (
      <div
        className="w-full max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6"
        aria-label="Analizler yükleniyor"
        role="status"
      >
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Skeleton variant="circular" className="w-12 h-12" />
            <div className="space-y-2">
              <Skeleton className="h-3 w-36 rounded-md" />
              <Skeleton className="h-6 w-56 rounded-lg" />
            </div>
          </div>
          <Skeleton className="h-10 w-64 rounded-2xl hidden sm:block" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-36 rounded-2xl" />
          ))}
        </div>
        <Skeleton className="h-[320px] rounded-2xl" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <Skeleton className="lg:col-span-5 h-60 rounded-2xl" />
          <Skeleton className="lg:col-span-7 h-60 rounded-2xl" />
        </div>
      </div>
    );
  }

  // Profile silhouette
  if (pathname.startsWith("/profile")) {
    return (
      <div
        className="w-full max-w-3xl mx-auto px-3 sm:px-5 pt-3 pb-10 space-y-5"
        aria-label="Sayfa yükleniyor"
        role="status"
      >
        <div className="relative">
          <Skeleton className="w-full h-36 sm:h-48 rounded-[26px]" />
          <div className="flex items-end justify-between px-4 -mt-10 relative z-10">
            <Skeleton
              variant="circular"
              className="w-20 h-20 sm:w-24 sm:h-24 ring-4 ring-[var(--md-sys-color-surface)]"
            />
            <Skeleton className="h-9 w-32 rounded-full mb-1" />
          </div>
        </div>
        <div className="px-2 space-y-3">
          <Skeleton className="h-6 w-48 rounded-lg" />
          <Skeleton className="h-3.5 w-32 rounded-md" />
          <SkeletonText lines={2} className="max-w-md pt-1" />
          <div className="flex gap-2 pt-1">
            <Skeleton className="h-8 w-24 rounded-full" />
            <Skeleton className="h-8 w-36 rounded-full" />
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2 pt-2">
          <Skeleton className="h-10 rounded-xl" />
          <Skeleton className="h-10 rounded-xl" />
          <Skeleton className="h-10 rounded-xl" />
        </div>
        <SkeletonPost />
      </div>
    );
  }

  // Messages / Notifications list silhouette
  if (
    pathname.startsWith("/messages") ||
    pathname.startsWith("/notifications")
  ) {
    return (
      <div
        className="w-full max-w-3xl mx-auto px-3 sm:px-5 py-5 space-y-4"
        aria-label="Sayfa yükleniyor"
        role="status"
      >
        <div className="flex items-center justify-between">
          <Skeleton className="h-7 w-40 rounded-lg" />
          <Skeleton className="h-9 w-24 rounded-full" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-8 w-20 rounded-full" />
          <Skeleton className="h-8 w-24 rounded-full" />
          <Skeleton className="h-8 w-20 rounded-full" />
        </div>
        <div className="m3-card rounded-[24px] divide-y divide-[var(--lg-border)] overflow-hidden">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="flex items-center gap-3.5 p-4">
              <SkeletonCircle size="md" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-3.5 w-1/3 rounded-md" />
                <Skeleton className="h-3 w-3/4 rounded-md" />
              </div>
              <Skeleton className="h-3 w-10 rounded-md" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Grid / Directory silhouette (Explore, Projects, Communities, Teams)
  if (
    pathname.startsWith("/explore") ||
    pathname.startsWith("/projects") ||
    pathname.startsWith("/communities") ||
    pathname.startsWith("/teams") ||
    pathname.startsWith("/quiz")
  ) {
    return (
      <div
        className="w-full max-w-5xl mx-auto px-3 sm:px-5 py-5 space-y-5"
        aria-label="Sayfa yükleniyor"
        role="status"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="space-y-2">
            <Skeleton className="h-7 w-44 rounded-lg" />
            <Skeleton className="h-3.5 w-64 rounded-md" />
          </div>
          <Skeleton className="h-10 w-28 rounded-full hidden sm:block" />
        </div>
        <Skeleton className="h-12 w-full rounded-2xl" />
        <div className="flex gap-2 overflow-hidden">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-8 w-24 rounded-full shrink-0" />
          ))}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      </div>
    );
  }

  // Settings silhouette
  if (pathname.startsWith("/settings")) {
    return (
      <div
        className="w-full max-w-5xl mx-auto px-3 sm:px-5 py-5 grid grid-cols-1 lg:grid-cols-12 gap-5"
        aria-label="Sayfa yükleniyor"
        role="status"
      >
        <div className="lg:col-span-4 space-y-2.5">
          {[0, 1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-12 w-full rounded-2xl" />
          ))}
        </div>
        <div className="lg:col-span-8 space-y-4">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      </div>
    );
  }

  // Default / Feed silhouette
  return (
    <div
      className="w-full max-w-2xl mx-auto px-3 sm:px-4 py-4 space-y-4"
      aria-label="Sayfa yükleniyor"
      role="status"
    >
      {/* Stories strip silhouette */}
      <div className="flex items-center gap-3 overflow-hidden py-1">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="flex flex-col items-center gap-1.5 shrink-0">
            <Skeleton variant="circular" className="w-14 h-14" />
            <Skeleton className="h-2.5 w-11 rounded-md" />
          </div>
        ))}
      </div>
      <SkeletonCard />
      <SkeletonPost />
    </div>
  );
}
