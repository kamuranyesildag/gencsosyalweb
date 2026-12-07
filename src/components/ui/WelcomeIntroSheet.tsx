import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation, useNavigate } from "react-router";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  type PanInfo,
} from "motion/react";
import {
  ArrowRight,
  Compass,
  PlaySquare,
  Rocket,
  Sparkles,
  X,
} from "lucide-react";
import { useAuthStore } from "../../context/useAuth";
import { GencAiBrandMark } from "../genai/GencAiBrandMark";

const WELCOME_STORAGE_KEY = "gencsosyal_welcome_intro_v2";

const PLATFORM_HIGHLIGHTS = [
  {
    id: "feed-stories",
    title: "Akış & Hikâyeler",
    description:
      "Müzikli hikâyeler, öne çıkanlar ve gündem akışıyla topluluktan anlık haberdar ol.",
    icon: Compass,
    accentClass: "text-blue-600 dark:text-blue-400 bg-blue-500/10",
  },
  {
    id: "scroll-communities",
    title: "Scroll & Topluluklar",
    description:
      "Kısa dikey videoları keşfet, üniversite kulüplerine ve teknoloji topluluklarına katıl.",
    icon: PlaySquare,
    accentClass: "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10",
  },
  {
    id: "projects",
    title: "Projeler & TEKNOFEST",
    description:
      "Ürettiğin projeleri sergile, ekip arkadaşı bul ve yarışmalara birlikte hazırlan.",
    icon: Rocket,
    accentClass: "text-amber-600 dark:text-amber-400 bg-amber-500/10",
  },
  {
    id: "genc-ai",
    title: "Bağımsız Genç AI",
    description:
      "Huwen 1.1 & 1.9 ile tam ekran sohbet et; gönderi, hikâye ve biyografini saniyeler içinde yaz.",
    icon: Sparkles,
    accentClass: "text-indigo-600 dark:text-indigo-400 bg-indigo-500/10",
  },
];

export function WelcomeIntroSheet() {
  const prefersReducedMotion = useReducedMotion();
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated, user } = useAuthStore();

  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    // Never interrupt admin, settings, or active chat threads
    const path = location.pathname;
    if (
      path.startsWith("/admin") ||
      path.startsWith("/settings") ||
      path.startsWith("/messages/")
    ) {
      return;
    }

    try {
      if (window.localStorage.getItem(WELCOME_STORAGE_KEY) === "dismissed") {
        return;
      }
    } catch {
      return;
    }

    const timer = window.setTimeout(() => {
      setIsOpen(true);
    }, 420);

    return () => window.clearTimeout(timer);
  }, [location.pathname]);

  const dismiss = () => {
    setIsOpen(false);
    try {
      window.localStorage.setItem(WELCOME_STORAGE_KEY, "dismissed");
    } catch {
      // Ignore storage failures in private browsing modes
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        dismiss();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen]);

  const handleDragEnd = (
    _event: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo
  ) => {
    if (info.offset.y > 85 || info.velocity.y > 420) {
      dismiss();
    }
  };

  const handleTryGenAi = () => {
    dismiss();
    if (isAuthenticated) {
      navigate("/ai");
    } else {
      navigate("/login");
    }
  };

  if (typeof document === "undefined") return null;

  const firstName = (user?.displayName || user?.username || "").split(" ")[0];

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-[10020] flex items-end justify-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="welcome-intro-title"
        >
          {/* Animated Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReducedMotion ? 0.1 : 0.24 }}
            onClick={dismiss}
            className="fixed inset-0 bg-black/55 backdrop-blur-sm"
          />

          {/* Bottom-Up Entrance & Downward Exit Sheet */}
          <motion.div
            initial={
              prefersReducedMotion
                ? { opacity: 0 }
                : { y: "100%", opacity: 0.92 }
            }
            animate={
              prefersReducedMotion
                ? { opacity: 1 }
                : { y: 0, opacity: 1 }
            }
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : {
                    y: "100%",
                    opacity: 0.65,
                    transition: {
                      duration: 0.28,
                      ease: [0.32, 0.72, 0, 1],
                    },
                  }
            }
            transition={{
              type: "spring",
              damping: 31,
              stiffness: 330,
              mass: 0.9,
            }}
            drag={prefersReducedMotion ? false : "y"}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.04, bottom: 0.55 }}
            onDragEnd={handleDragEnd}
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 w-full max-w-[560px] max-h-[88dvh] flex flex-col rounded-t-[28px] sm:rounded-[28px] bg-[var(--md-sys-color-surface)] text-[var(--md-sys-color-on-surface)] border-t sm:border border-[var(--md-sys-color-outline-variant)]/55 shadow-2xl overflow-hidden touch-pan-y"
          >
            {/* Drag Handle */}
            <div className="flex justify-center pt-3 pb-1 shrink-0 cursor-grab active:cursor-grabbing">
              <div className="w-11 h-1.5 rounded-full bg-[var(--md-sys-color-on-surface-variant)]/25" />
            </div>

            {/* Header */}
            <div className="px-5 sm:px-6 pt-2 pb-4 flex items-start justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-blue-600 via-blue-500 to-indigo-600 text-white flex items-center justify-center font-black text-xl shadow-sm shrink-0 select-none">
                  G
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--md-sys-color-primary)]">
                    Genç Sosyal Platformu
                  </p>
                  <h2
                    id="welcome-intro-title"
                    className="text-[19px] sm:text-[21px] font-extrabold tracking-tight leading-snug"
                  >
                    {firstName
                      ? `Hoş Geldin, ${firstName}`
                      : "Genç Sosyal’e Hoş Geldin"}
                  </h2>
                </div>
              </div>

              <button
                type="button"
                onClick={dismiss}
                aria-label="Karşılama penceresini kapat"
                className="w-10 h-10 rounded-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-surface-container-high)] transition-colors shrink-0 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Body */}
            <div className="px-5 sm:px-6 pb-5 overflow-y-auto space-y-4">
              <p className="text-[13.5px] sm:text-[14px] leading-relaxed text-[var(--md-sys-color-on-surface-variant)]">
                Türkiye’nin genç üreticileri, öğrencileri ve teknoloji meraklıları için
                tasarlanan yeni nesil sosyal platformda neler yapabileceğine kısaca göz at:
              </p>

              {/* 4 Platform Highlights */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {PLATFORM_HIGHLIGHTS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.id}
                      className="rounded-2xl border border-[var(--md-sys-color-outline-variant)]/45 bg-[var(--md-sys-color-surface-container-low)] p-3.5 flex items-start gap-3"
                    >
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${item.accentClass}`}
                      >
                        {item.id === "genc-ai" ? (
                          <GencAiBrandMark size="xs" />
                        ) : (
                          <Icon className="w-4.5 h-4.5" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-[13.5px] font-bold leading-snug text-[var(--md-sys-color-on-surface)]">
                          {item.title}
                        </h3>
                        <p className="text-[12px] leading-relaxed text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                          {item.description}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Actions */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-2 pb-[env(safe-area-inset-bottom,0px)]">
                <button
                  type="button"
                  onClick={dismiss}
                  className="flex-1 min-h-[46px] px-5 rounded-2xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] font-bold text-[14px] flex items-center justify-center gap-2 shadow-sm hover:brightness-105 active:scale-[0.99] transition-all cursor-pointer"
                >
                  <span>Keşfetmeye Başla</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={handleTryGenAi}
                  className="min-h-[46px] px-4 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] font-semibold text-[13.5px] flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Sparkles className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
                  <span>Genç AI’ı Dene</span>
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
