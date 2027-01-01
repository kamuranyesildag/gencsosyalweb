import React, { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "../../lib/utils";
import { triggerHaptic } from "../../utils/haptics";

export const PULL_REFRESH_EVENT = "gs:pull-refresh";
export const TRIGGER_PULL_REFRESH_EVENT = "gs:trigger-pull-refresh";

export interface PullRefreshEventDetail {
  registerPromise: (promise: Promise<unknown>) => void;
}

/**
 * Programmatically triggers the Genç Sosyal logo pull-to-refresh animation
 * (used when tapping the header logo on Home or pressing the refresh shortcut).
 */
export function triggerPullToRefresh() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(TRIGGER_PULL_REFRESH_EVENT));
}

const G_PATH = "M 78 28 A 36 36 0 1 0 85 52 L 52 52";

const LOGO_LAYERS = [
  { id: "ptr-red", color: "#EA4335", offset: 0, delay: "0s" },
  { id: "ptr-yellow", color: "#FBBC05", offset: 0.08, delay: "0.10s" },
  { id: "ptr-green", color: "#34A853", offset: 0.16, delay: "0.20s" },
  { id: "ptr-blue", color: "#4285F4", offset: 0.24, delay: "0.30s" },
] as const;

const TRIGGER_THRESHOLD = 66;
const MAX_PULL_DISTANCE = 114;
const REFRESH_HOLD_HEIGHT = 76;

type PtrPhase = "idle" | "pulling" | "ready" | "refreshing" | "done";

interface PullToRefreshProps {
  children: React.ReactNode;
  disabled?: boolean;
  className?: string;
}

export function PullToRefresh({
  children,
  disabled = false,
  className,
}: PullToRefreshProps) {
  const [pullDistance, setPullDistance] = useState(0);
  const [phase, setPhase] = useState<PtrPhase>("idle");

  const phaseRef = useRef<PtrPhase>("idle");
  const pullDistanceRef = useRef(0);
  const touchStartYRef = useRef<number | null>(null);
  const touchStartXRef = useRef<number | null>(null);
  const gestureLockRef = useRef<"none" | "vertical" | "horizontal">("none");
  const hapticFiredRef = useRef(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const updatePhase = useCallback((next: PtrPhase) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);

  const updatePull = useCallback((next: number) => {
    pullDistanceRef.current = next;
    setPullDistance(next);
  }, []);

  const runRefreshCycle = useCallback(async () => {
    if (phaseRef.current === "refreshing") return;

    updatePhase("refreshing");
    updatePull(REFRESH_HOLD_HEIGHT);
    triggerHaptic("medium");

    const promises: Promise<unknown>[] = [];
    const detail: PullRefreshEventDetail = {
      registerPromise: (p) => {
        promises.push(p);
      },
    };

    window.dispatchEvent(new CustomEvent<PullRefreshEventDetail>(PULL_REFRESH_EVENT, { detail }));
    window.dispatchEvent(new CustomEvent("stories_updated"));

    const minDisplay = new Promise((resolve) => window.setTimeout(resolve, 760));
    const maxTimeout = new Promise((resolve) => window.setTimeout(resolve, 4800));

    try {
      if (promises.length > 0) {
        await Promise.race([Promise.allSettled([...promises, minDisplay]), maxTimeout]);
      } else {
        await minDisplay;
      }
    } catch {
      // ignore refresh promise rejections
    }

    updatePhase("done");
    triggerHaptic("light");

    window.setTimeout(() => {
      updatePull(0);
      window.setTimeout(() => {
        if (phaseRef.current === "done") {
          updatePhase("idle");
        }
      }, 260);
    }, 340);
  }, [updatePhase, updatePull]);

  // Listen for programmatic refresh triggers (e.g. clicking Genç Sosyal logo in header)
  useEffect(() => {
    if (disabled) return;
    const onTrigger = () => {
      if (window.scrollY > 12) {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
      runRefreshCycle();
    };
    window.addEventListener(TRIGGER_PULL_REFRESH_EVENT, onTrigger);
    return () => window.removeEventListener(TRIGGER_PULL_REFRESH_EVENT, onTrigger);
  }, [disabled, runRefreshCycle]);

  // Native-feel touch pull-to-refresh listeners
  useEffect(() => {
    if (disabled || typeof window === "undefined") return;

    const isBlockedByOverlay = () => {
      if (document.body.style.overflow === "hidden") return true;
      return false;
    };

    const hasScrollableAncestorAboveZero = (target: EventTarget | null): boolean => {
      let el = target as HTMLElement | null;
      while (el && el !== document.body && el !== document.documentElement) {
        const style = window.getComputedStyle(el);
        const overflowY = style.overflowY;
        if (
          (overflowY === "auto" || overflowY === "scroll") &&
          el.scrollHeight > el.clientHeight + 2 &&
          el.scrollTop > 0
        ) {
          return true;
        }
        el = el.parentElement;
      }
      return false;
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      if (phaseRef.current === "refreshing" || phaseRef.current === "done") return;
      if (window.scrollY > 2 || isBlockedByOverlay()) return;
      if (hasScrollableAncestorAboveZero(e.target)) return;

      touchStartYRef.current = e.touches[0].clientY;
      touchStartXRef.current = e.touches[0].clientX;
      gestureLockRef.current = "none";
      hapticFiredRef.current = false;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (touchStartYRef.current === null || touchStartXRef.current === null) return;
      if (phaseRef.current === "refreshing" || phaseRef.current === "done") return;

      const currentY = e.touches[0].clientY;
      const currentX = e.touches[0].clientX;
      const deltaY = currentY - touchStartYRef.current;
      const deltaX = currentX - touchStartXRef.current;

      if (gestureLockRef.current === "none") {
        if (Math.abs(deltaX) > 8 && Math.abs(deltaX) > Math.abs(deltaY)) {
          gestureLockRef.current = "horizontal";
          return;
        }
        if (deltaY > 8 && window.scrollY <= 2) {
          gestureLockRef.current = "vertical";
        } else if (deltaY < -4) {
          touchStartYRef.current = null;
          return;
        } else {
          return;
        }
      }

      if (gestureLockRef.current !== "vertical") return;
      if (deltaY <= 0) {
        updatePull(0);
        updatePhase("idle");
        return;
      }

      // Prevent browser native overscroll bounce while actively pulling our custom logo indicator
      if (e.cancelable) {
        e.preventDefault();
      }

      // Smooth rubber-band damping curve
      const damped =
        MAX_PULL_DISTANCE * (1 - Math.exp(-deltaY / (MAX_PULL_DISTANCE * 1.55)));
      updatePull(damped);

      if (damped >= TRIGGER_THRESHOLD) {
        if (!hapticFiredRef.current) {
          hapticFiredRef.current = true;
          triggerHaptic("selection");
        }
        if (phaseRef.current !== "ready") {
          updatePhase("ready");
        }
      } else if (phaseRef.current !== "pulling") {
        updatePhase("pulling");
      }
    };

    const onTouchEnd = () => {
      if (touchStartYRef.current === null) return;
      const locked = gestureLockRef.current;
      touchStartYRef.current = null;
      touchStartXRef.current = null;
      gestureLockRef.current = "none";

      if (locked !== "vertical") return;
      if (phaseRef.current === "refreshing" || phaseRef.current === "done") return;

      if (pullDistanceRef.current >= TRIGGER_THRESHOLD) {
        runRefreshCycle();
      } else {
        updatePull(0);
        updatePhase("idle");
      }
    };

    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: false });
    window.addEventListener("touchend", onTouchEnd, { passive: true });
    window.addEventListener("touchcancel", onTouchEnd, { passive: true });

    return () => {
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("touchcancel", onTouchEnd);
    };
  }, [disabled, runRefreshCycle, updatePhase, updatePull]);

  const progress = Math.min(1, pullDistance / TRIGGER_THRESHOLD);
  const isVisible = pullDistance > 2 || phase === "refreshing" || phase === "done";
  const isActivelyDragging = phase === "pulling" || phase === "ready";
  const isRefreshing = phase === "refreshing";
  const isDone = phase === "done";

  const statusText = isDone
    ? "Güncellendi"
    : isRefreshing
    ? "Genç Sosyal yenileniyor..."
    : phase === "ready"
    ? "Bırak ve yenile"
    : "Yenilemek için aşağı çek";

  return (
    <div ref={containerRef} className={cn("relative w-full min-w-0 flex-1 flex flex-col", className)}>
      {/* Pull-to-Refresh Stage Featuring Animated Genç Sosyal "G" Logo */}
      <div
        aria-live="polite"
        aria-hidden={!isVisible}
        style={{
          height: `${pullDistance}px`,
          transition: isActivelyDragging
            ? "none"
            : "height 320ms cubic-bezier(0.22, 1, 0.36, 1)",
        }}
        className="w-full overflow-hidden flex items-center justify-center pointer-events-none select-none"
      >
        <div
          style={{
            opacity: isRefreshing || isDone ? 1 : Math.min(1, progress * 1.25),
            transform: `translate3d(0, ${
              isRefreshing || isDone ? 0 : (1 - progress) * -10
            }px, 0) scale(${
              isDone ? 1.04 : isRefreshing ? 1 : 0.78 + progress * 0.24
            })`,
            transition: isActivelyDragging
              ? "none"
              : "transform 280ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease",
          }}
          className="gs-ptr-pill inline-flex items-center gap-2.5 pl-2.5 pr-4 py-2 rounded-full"
        >
          {/* Animated Genç Sosyal Geometric "G" Emblem with 4-Color Trail */}
          <div className="relative w-9 h-9 flex items-center justify-center shrink-0">
            {/* Ambient 4-Color Bloom Halo */}
            <div
              className={cn(
                "absolute inset-0 rounded-full pointer-events-none",
                (isRefreshing || phase === "ready") && "gs-ptr-halo-active"
              )}
              style={{
                background:
                  "radial-gradient(circle, rgba(66,133,244,0.32) 0%, rgba(52,168,83,0.18) 45%, rgba(234,67,53,0.0) 75%)",
                opacity: isRefreshing || isDone ? 0.8 : progress * 0.7,
              }}
            />

            {/* Outer Progress / Orbital Prism Ring */}
            <svg
              width="36"
              height="36"
              viewBox="0 0 36 36"
              className={cn(
                "absolute inset-0 w-9 h-9",
                isRefreshing && "gs-ptr-orbit-active"
              )}
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="gs-ptr-ring-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#EA4335" />
                  <stop offset="35%" stopColor="#FBBC05" />
                  <stop offset="68%" stopColor="#34A853" />
                  <stop offset="100%" stopColor="#4285F4" />
                </linearGradient>
              </defs>
              <circle
                cx="18"
                cy="18"
                r="16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                className="text-[var(--md-sys-color-on-surface)]/10"
              />
              <circle
                cx="18"
                cy="18"
                r="16"
                fill="none"
                stroke="url(#gs-ptr-ring-grad)"
                strokeWidth="2"
                strokeLinecap="round"
                pathLength={100}
                strokeDasharray="100"
                strokeDashoffset={
                  isDone
                    ? 0
                    : isRefreshing
                    ? 28
                    : Math.max(0, 100 - progress * 100)
                }
                transform="rotate(-90 18 18)"
              />
            </svg>

            {/* Core Genç Sosyal "G" Multi-Layer Stroke SVG */}
            <svg
              width="22"
              height="22"
              viewBox="0 0 100 100"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className="relative z-10 overflow-visible"
              style={{
                transform: isActivelyDragging
                  ? `rotate(${(1 - progress) * -28}deg)`
                  : "rotate(0deg)",
                transition: isActivelyDragging
                  ? "none"
                  : "transform 280ms cubic-bezier(0.22, 1, 0.36, 1)",
              }}
              aria-hidden="true"
            >
              {/* Faint background G silhouette */}
              <path
                d={G_PATH}
                pathLength={100}
                fill="none"
                stroke="currentColor"
                strokeWidth="15"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="text-[var(--md-sys-color-on-surface)]/12"
              />

              {/* 4-Color Genç Sosyal Brand Trail Layers */}
              {LOGO_LAYERS.map((layer) => {
                const layerProgress = Math.max(
                  0,
                  Math.min(1, (progress - layer.offset) / (1 - layer.offset))
                );
                const drawDashOffset = isDone ? 0 : (1 - layerProgress) * 105;

                return (
                  <path
                    key={layer.id}
                    d={G_PATH}
                    pathLength={100}
                    fill="none"
                    stroke={isDone && layer.id === "ptr-blue" ? "#34A853" : layer.color}
                    strokeWidth="15"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeDasharray="105"
                    strokeDashoffset={isRefreshing ? undefined : drawDashOffset}
                    className={isRefreshing ? "gs-ptr-trail-active" : undefined}
                    style={
                      isRefreshing
                        ? { animationDelay: layer.delay }
                        : {
                            opacity: isDone ? 1 : layerProgress > 0.02 ? 1 : 0,
                          }
                    }
                  />
                );
              })}
            </svg>
          </div>

          {/* Brand Wordmark + Live Pull Status */}
          <div className="flex flex-col leading-tight min-w-0">
            <span className="text-[11.5px] font-extrabold tracking-tight text-[var(--md-sys-color-on-surface)] flex items-center gap-0.5">
              <span>Genç</span>
              <span className="text-[var(--md-sys-color-primary)]">Sosyal</span>
            </span>
            <span className="text-[10.5px] font-medium text-[var(--md-sys-color-on-surface-variant)] whitespace-nowrap">
              {statusText}
            </span>
          </div>
        </div>
      </div>

      {/* Main Page Content */}
      <div className="w-full min-w-0 flex-1 flex flex-col">{children}</div>
    </div>
  );
}
