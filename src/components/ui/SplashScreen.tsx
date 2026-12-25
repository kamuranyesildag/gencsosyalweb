import React, { useEffect, useRef, useState } from "react";

const SPLASH_SESSION_KEY = "gencsosyal_splash_shown";

const BOT_UA_PATTERN =
  /bot|crawler|spider|googlebot|bingbot|yandex|duckduckbot|baiduspider|facebookexternalhit|twitterbot|rogerbot|linkedinbot|embedly|quora|pinterest|slackbot|whatsapp|telegrambot|applebot|lighthouse|pagespeed|headlesschrome/i;

function isSearchCrawler(): boolean {
  if (typeof window === "undefined") return true;
  try {
    return BOT_UA_PATTERN.test(navigator.userAgent || "");
  } catch {
    return false;
  }
}

function hasShownSplashInSession(): boolean {
  if (typeof window === "undefined") return true;
  try {
    return window.sessionStorage.getItem(SPLASH_SESSION_KEY) === "1";
  } catch {
    return false;
  }
}

function prefersReducedMotionNow(): boolean {
  if (typeof window === "undefined") return false;
  try {
    if (document.documentElement.getAttribute("data-motion") === "reduced") {
      return true;
    }
    return Boolean(
      window.matchMedia &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  } catch {
    return false;
  }
}

// Continuous single-stroke geometric "G" path matching Genç Sosyal's brand mark
const G_STROKE_PATH = "M 78 28 A 36 36 0 1 0 85 52 L 52 52";

/**
 * Threads-inspired frame-accurate launch splash for Genç Sosyal:
 *  - 0ms–800ms:    Crisp static lockup ("[G] Genç Sosyal") + bottom "from Genç One" on #0C1311
 *  - 800ms–1300ms: Right-to-left clip wipe on "Genç Sosyal" (logo locked in place)
 *  - 1300ms–1600ms: Reverse stroke-dashoffset unwind on the "G" SVG emblem until vanished
 *  - 1600ms–1750ms: Only bottom "from Genç One" remains on dark pine canvas (150ms)
 *  - 1750ms–2130ms: Cross-fade (opacity 1 -> 0, pointer-events: none) revealing live feed, then unmount
 */
export function SplashScreen({ onComplete }: { onComplete?: () => void }) {
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const [mounted, setMounted] = useState<boolean>(() => {
    if (isSearchCrawler()) return false;
    if (hasShownSplashInSession()) return false;
    return true;
  });

  const [reducedMotion] = useState<boolean>(() => prefersReducedMotionNow());
  const [fadingOut, setFadingOut] = useState<boolean>(false);

  useEffect(() => {
    // Preserve silent setup-mode check without blocking UI
    if (typeof window !== "undefined" && window.location.pathname !== "/setup") {
      fetch("/api/v1/health")
        .then((res) => res.json())
        .then((data) => {
          if (data?.data?.database === "setup_mode") {
            window.location.href = "/setup";
          }
        })
        .catch(() => {});
    }

    if (!mounted) {
      onCompleteRef.current?.();
      return;
    }

    try {
      window.sessionStorage.setItem(SPLASH_SESSION_KEY, "1");
    } catch {
      // ignore storage errors in restricted browsing contexts
    }

    if (reducedMotion) {
      const fadeTimer = window.setTimeout(() => {
        setFadingOut(true);
      }, 140);
      const unmountTimer = window.setTimeout(() => {
        setMounted(false);
        onCompleteRef.current?.();
      }, 380);
      return () => {
        window.clearTimeout(fadeTimer);
        window.clearTimeout(unmountTimer);
      };
    }

    // 1750ms: start 380ms cross-fade (after 800ms hold + 500ms text wipe + 300ms logo unwind + 150ms signature hold)
    const fadeTimer = window.setTimeout(() => {
      setFadingOut(true);
    }, 1750);

    // 2150ms: remove completely from DOM once cross-fade has settled
    const unmountTimer = window.setTimeout(() => {
      setMounted(false);
      onCompleteRef.current?.();
    }, 2150);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(unmountTimer);
    };
  }, [mounted, reducedMotion]);

  if (!mounted) return null;

  return (
    <div
      role="status"
      aria-label="Genç Sosyal açılıyor"
      className={`fixed inset-0 z-[9999] flex flex-col items-center justify-center overflow-hidden select-none ${
        fadingOut ? "pointer-events-none" : "pointer-events-auto"
      }`}
      style={{
        backgroundColor: "#0C1311",
        opacity: fadingOut ? 0 : 1,
        transition: reducedMotion
          ? "opacity 220ms ease-out"
          : "opacity 380ms cubic-bezier(0.22, 1, 0.36, 1)",
        willChange: "opacity",
      }}
    >
      <style>{`
        @keyframes gsSplashWordmarkWipe {
          0% {
            clip-path: inset(0 0% 0 0);
            -webkit-clip-path: inset(0 0% 0 0);
          }
          100% {
            clip-path: inset(0 100% 0 0);
            -webkit-clip-path: inset(0 100% 0 0);
          }
        }

        @keyframes gsSplashLogoUnwind {
          0% {
            stroke-dashoffset: 0;
          }
          100% {
            stroke-dashoffset: 102;
          }
        }

        @keyframes gsSplashLogoDissolve {
          0% {
            opacity: 1;
            transform: scale(1);
          }
          78% {
            opacity: 1;
            transform: scale(0.97);
          }
          100% {
            opacity: 0;
            transform: scale(0.92);
          }
        }

        .gs-splash-wordmark {
          clip-path: inset(0 0% 0 0);
          -webkit-clip-path: inset(0 0% 0 0);
          animation: gsSplashWordmarkWipe 500ms cubic-bezier(0.65, 0, 0.35, 1) 800ms forwards;
          will-change: clip-path;
        }

        .gs-splash-logo-wrap {
          animation: gsSplashLogoDissolve 300ms cubic-bezier(0.65, 0, 0.35, 1) 1300ms forwards;
          will-change: transform, opacity;
        }

        .gs-splash-logo-stroke {
          stroke-dasharray: 102;
          stroke-dashoffset: 0;
          animation: gsSplashLogoUnwind 300ms cubic-bezier(0.65, 0, 0.35, 1) 1300ms forwards;
          will-change: stroke-dashoffset;
        }
      `}</style>

      {/* Center Horizontal Brand Lockup: [G Emblem] Genç Sosyal */}
      <div className="relative z-10 flex items-center justify-center gap-3.5 sm:gap-4 px-6">
        {/* Left: Continuous-stroke Genç Sosyal "G" SVG Emblem */}
        <div
          className={`shrink-0 flex items-center justify-center ${
            reducedMotion ? "" : "gs-splash-logo-wrap"
          }`}
          style={{ width: 48, height: 48 }}
        >
          <svg
            width="48"
            height="48"
            viewBox="0 0 100 100"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
            className="overflow-visible"
          >
            <path
              d={G_STROKE_PATH}
              pathLength={100}
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="13.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className={reducedMotion ? undefined : "gs-splash-logo-stroke"}
            />
          </svg>
        </div>

        {/* Right: Crisp White Italic Wordmark — Wipes Right-to-Left (800ms–1300ms) */}
        <div className={reducedMotion ? undefined : "gs-splash-wordmark"}>
          <span
            className="block text-[30px] sm:text-[34px] font-extrabold italic tracking-[-0.03em] leading-none text-white whitespace-nowrap pr-1"
            style={{
              fontFamily:
                "system-ui, -apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Segoe UI', Roboto, sans-serif",
            }}
          >
            Genç Sosyal
          </span>
        </div>
      </div>

      {/* Bottom Signature: "from" + "Genç One" (safe-area aware) */}
      <div
        className="absolute inset-x-0 flex flex-col items-center justify-center gap-0.5 pointer-events-none"
        style={{
          bottom: "calc(28px + env(safe-area-inset-bottom, 0px))",
        }}
      >
        <span className="text-[12px] font-medium tracking-[0.04em] text-[#8A9F97]/75 leading-tight">
          from
        </span>
        <div className="flex items-center gap-1.5 text-[16px] font-bold tracking-[-0.02em] leading-tight">
          <span className="text-white">Genç</span>
          <span style={{ color: "#4ADE80" }}>One</span>
        </div>
      </div>
    </div>
  );
}
