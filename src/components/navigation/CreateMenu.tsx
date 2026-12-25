import React, { useEffect } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router";
import {
  PenTool,
  Rocket,
  Users,
  Shield,
  X,
  Sparkles,
  ArrowUpRight,
  ChevronRight,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { backdropVariants, sheetVariants } from "../../lib/motion";
import { useAuthStore } from "../../context/useAuth";
import { useAuthModalStore } from "../../context/useAuthModal";
import { useStoryCreateModalStore } from "../../context/useStoryCreateModal";
import { useCreateMenuStore } from "../../context/useCreateMenu";
import { GencAiBrandMark } from "../genai/GencAiBrandMark";
import { triggerHaptic } from "../../utils/haptics";

interface CreateMenuProps {
  isOpen?: boolean;
  onClose?: () => void;
}

export function CreateMenu({ isOpen: propIsOpen, onClose: propOnClose }: CreateMenuProps = {}) {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuthStore();
  const { openModal } = useAuthModalStore();
  const { openStoryCreate } = useStoryCreateModalStore();
  const store = useCreateMenuStore();

  const isOpen = propIsOpen !== undefined ? propIsOpen : store.isOpen;
  const onClose = propOnClose || store.closeCreateMenu;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };
    if (isOpen) {
      document.body.style.overflow = "hidden";
      window.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  const handleProtectedNavigate = (path: string) => {
    triggerHaptic("selection");
    onClose();
    if (!isAuthenticated) {
      openModal();
      return;
    }
    navigate(path);
  };

  const handleOpenStory = () => {
    triggerHaptic("selection");
    onClose();
    if (!isAuthenticated) {
      openModal();
    } else {
      openStoryCreate();
    }
  };

  const createItems = [
    {
      id: "story",
      title: "Hikaye Oluştur",
      desc: "24 saatlik fotoğraf, video veya anlık paylaşım",
      badge: "24s",
      icon: Sparkles,
      iconBg: "bg-gradient-to-tr from-amber-500 via-rose-500 to-purple-600 text-white",
      onClick: handleOpenStory,
    },
    {
      id: "post",
      title: "Gönderi Oluştur",
      desc: "Fotoğraf, video, anket veya düşünceni paylaş",
      icon: PenTool,
      iconBg: "bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)]",
      onClick: () => handleProtectedNavigate("/create"),
    },
    {
      id: "project",
      title: "Proje Oluştur",
      desc: "Portfolyona yeni bir proje, fikir veya prototip ekle",
      icon: Rocket,
      iconBg: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
      onClick: () => handleProtectedNavigate("/settings?tab=projects"),
    },
    {
      id: "community",
      title: "Topluluk Oluştur",
      desc: "Ortak ilgi alanları için yeni bir topluluk kur",
      icon: Users,
      iconBg: "bg-amber-500/15 text-amber-600 dark:text-amber-400",
      onClick: () => handleProtectedNavigate("/communities?create=1"),
    },
    {
      id: "team",
      title: "Takım Oluştur",
      desc: "TEKNOFEST, yarışma veya proje ekibini kur",
      icon: Shield,
      iconBg: "bg-violet-500/15 text-violet-600 dark:text-violet-400",
      onClick: () => handleProtectedNavigate("/teams?create=1"),
    },
  ];

  return typeof document !== "undefined"
    ? createPortal(
        <AnimatePresence>
          {isOpen && (
            <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4">
              <motion.div
                variants={backdropVariants}
                initial="hidden"
                animate="visible"
                exit="exit"
                onClick={onClose}
                className="fixed inset-0 bg-black/50 dark:bg-black/70 backdrop-blur-[2px]"
              />

              <motion.div
                variants={sheetVariants}
                initial="hidden"
                animate="visible"
                exit="exit"
                role="dialog"
                aria-modal="true"
                aria-labelledby="create-sheet-title"
                className="relative z-10 w-full max-w-md mx-auto liquid-glass-strong will-change-transform rounded-t-2xl sm:rounded-2xl pb-[var(--sab,0px)] overflow-hidden max-h-[88vh] flex flex-col"
              >
                {/* Mobile Drag Handle */}
                <div className="sm:hidden w-10 h-1 bg-[var(--md-sys-color-outline-variant)] rounded-full mx-auto mt-2.5 mb-1 shrink-0" />

                {/* Header */}
                <div className="px-5 pt-3.5 sm:pt-5 pb-3 flex items-center justify-between gap-3 border-b border-[var(--lg-border)]">
                  <div>
                    <h3
                      id="create-sheet-title"
                      className="text-[17px] font-bold text-[var(--md-sys-color-on-surface)] tracking-tight"
                    >
                      Oluştur &amp; Keşfet
                    </h3>
                    <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                      Ne oluşturmak veya denemek istersin?
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Kapat"
                    className="flex items-center justify-center w-9 h-9 rounded-xl bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-surface-container-high)] hover:text-[var(--md-sys-color-on-surface)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-sys-color-primary)] cursor-pointer shrink-0"
                  >
                    <X className="w-4.5 h-4.5" />
                  </button>
                </div>

                {/* Body */}
                <div className="px-4 py-4 overflow-y-auto space-y-2">
                  {createItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={item.onClick}
                        className="w-full flex items-center gap-3.5 p-3.5 rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] hover:border-[var(--md-sys-color-outline)]/40 transition-all active:scale-[0.985] text-left cursor-pointer group"
                      >
                        <div
                          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-xs ${item.iconBg}`}
                        >
                          <Icon className="w-5 h-5 stroke-[2]" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="font-semibold text-[var(--md-sys-color-on-surface)] text-[13.5px] group-hover:text-[var(--md-sys-color-primary)] transition-colors flex items-center gap-1.5">
                            <span className="truncate">{item.title}</span>
                            {item.badge && (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-300 leading-none">
                                {item.badge}
                              </span>
                            )}
                          </div>
                          <div className="text-[11.5px] text-[var(--md-sys-color-on-surface-variant)] truncate mt-0.5">
                            {item.desc}
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)]/70 group-hover:text-[var(--md-sys-color-primary)] group-hover:translate-x-0.5 transition-all shrink-0" />
                      </button>
                    );
                  })}

                  {/* Featured: Genç AI'yı Dene */}
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => handleProtectedNavigate("/ai")}
                      className="w-full relative overflow-hidden flex items-center gap-3.5 p-3.5 rounded-xl bg-[var(--md-sys-color-primary-container)]/75 hover:bg-[var(--md-sys-color-primary-container)] border border-[var(--md-sys-color-primary)]/25 transition-all active:scale-[0.985] text-left cursor-pointer group"
                    >
                      <GencAiBrandMark size="md" />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-[14px] text-[var(--md-sys-color-on-primary-container)] tracking-tight">
                            Genç AI&apos;yı Dene
                          </span>
                          <span className="text-[9.5px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-md bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] leading-none">
                            AI
                          </span>
                        </div>
                        <p className="text-[11.5px] text-[var(--md-sys-color-on-surface-variant)] truncate mt-0.5">
                          Fikir üret, proje planla, kod yaz veya sohbet et
                        </p>
                      </div>
                      <span className="w-8 h-8 rounded-xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                        <ArrowUpRight className="w-4 h-4 stroke-[2.3]" />
                      </span>
                    </button>
                  </div>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>,
        document.body
      )
    : null;
}
