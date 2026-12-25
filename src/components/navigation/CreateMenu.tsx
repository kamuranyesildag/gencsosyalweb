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
  Camera,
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

  const secondaryItems = [
    {
      id: "project",
      title: "Proje Ekle",
      desc: "Portfolyona yeni bir proje, fikir veya prototip ekle",
      icon: Rocket,
      iconClass:
        "bg-gradient-to-br from-emerald-500 to-teal-500 text-white shadow-sm shadow-emerald-500/20",
      onClick: () => handleProtectedNavigate("/settings?tab=projects"),
    },
    {
      id: "community",
      title: "Topluluk Kur",
      desc: "Ortak ilgi alanları için yeni bir topluluk oluştur",
      icon: Users,
      iconClass:
        "bg-gradient-to-br from-amber-500 to-orange-500 text-white shadow-sm shadow-amber-500/20",
      onClick: () => handleProtectedNavigate("/communities?create=1"),
    },
    {
      id: "team",
      title: "Takım Oluştur",
      desc: "TEKNOFEST, yarışma veya proje ekibini kur",
      icon: Shield,
      iconClass:
        "bg-gradient-to-br from-sky-500 to-indigo-600 text-white shadow-sm shadow-sky-500/20",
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
                className="fixed inset-0 bg-black/50 dark:bg-black/72 backdrop-blur-[4px]"
              />

              <motion.div
                variants={sheetVariants}
                initial="hidden"
                animate="visible"
                exit="exit"
                role="dialog"
                aria-modal="true"
                aria-labelledby="create-sheet-title"
                className="relative z-10 w-full max-w-md mx-auto liquid-glass-strong will-change-transform rounded-t-[28px] sm:rounded-[28px] pb-[var(--sab,0px)] overflow-hidden max-h-[90vh] flex flex-col"
              >
                {/* Mobile Drag Handle */}
                <div className="sm:hidden w-11 h-1.5 bg-[var(--md-sys-color-on-surface-variant)]/30 rounded-full mx-auto mt-3 mb-1 shrink-0" />

                {/* Header */}
                <div className="px-5 pt-3 sm:pt-5 pb-3.5 flex items-center justify-between gap-3 border-b border-[var(--lg-border)]">
                  <div>
                    <h3
                      id="create-sheet-title"
                      className="text-[17.5px] font-extrabold text-[var(--md-sys-color-on-surface)] tracking-tight"
                    >
                      Yeni İçerik Oluştur
                    </h3>
                    <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                      Hızlıca paylaşım yap, proje ekle veya topluluk kur
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Kapat"
                    className="flex items-center justify-center w-9 h-9 rounded-full bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-surface-container-high)] hover:text-[var(--md-sys-color-on-surface)] transition-colors active:scale-92 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-sys-color-primary)] cursor-pointer shrink-0"
                  >
                    <X className="w-4.5 h-4.5" />
                  </button>
                </div>

                {/* Body */}
                <div className="px-4 py-4 overflow-y-auto space-y-3">
                  {/* Top Featured 2-Column Quick Actions: Hikaye & Gönderi */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={handleOpenStory}
                      className="group relative overflow-hidden flex flex-col justify-between gap-3 p-4 rounded-[20px] bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] hover:border-rose-500/35 transition-all active:scale-[0.97] text-left cursor-pointer"
                    >
                      <div className="flex items-center justify-between w-full">
                        <span className="w-11 h-11 rounded-[14px] bg-gradient-to-tr from-amber-500 via-rose-500 to-fuchsia-600 text-white flex items-center justify-center shadow-md shadow-rose-500/25 group-hover:scale-105 transition-transform">
                          <Camera className="w-5 h-5 stroke-[2.1]" />
                        </span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-500/14 text-rose-500 dark:text-rose-300">
                          24s
                        </span>
                      </div>
                      <div>
                        <div className="font-bold text-[14px] text-[var(--md-sys-color-on-surface)] group-hover:text-[var(--md-sys-color-primary)] transition-colors">
                          Hikaye Ekle
                        </div>
                        <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5 leading-snug">
                          Anlık fotoğraf, video veya müzik
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleProtectedNavigate("/create")}
                      className="group relative overflow-hidden flex flex-col justify-between gap-3 p-4 rounded-[20px] bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--lg-border)] hover:border-[var(--md-sys-color-primary)]/40 transition-all active:scale-[0.97] text-left cursor-pointer"
                    >
                      <div className="flex items-center justify-between w-full">
                        <span className="w-11 h-11 rounded-[14px] gs-rainbow-plus-btn flex items-center justify-center group-hover:scale-105 transition-transform">
                          <PenTool className="w-5 h-5 stroke-[2.1]" />
                        </span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)]">
                          Akış
                        </span>
                      </div>
                      <div>
                        <div className="font-bold text-[14px] text-[var(--md-sys-color-on-surface)] group-hover:text-[var(--md-sys-color-primary)] transition-colors">
                          Gönderi Paylaş
                        </div>
                        <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5 leading-snug">
                          Metin, medya, anket veya fikir
                        </p>
                      </div>
                    </button>
                  </div>

                  {/* Secondary Creation Rows */}
                  <div className="rounded-[20px] bg-[var(--md-sys-color-surface-container-lowest)]/80 border border-[var(--lg-border)] divide-y divide-[var(--lg-border)] overflow-hidden">
                    {secondaryItems.map((item) => {
                      const Icon = item.icon;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={item.onClick}
                          className="w-full flex items-center gap-3.5 px-3.5 py-3 hover:bg-[var(--md-sys-color-surface-container)] transition-colors active:scale-[0.99] text-left cursor-pointer group"
                        >
                          <div
                            className={`w-10 h-10 rounded-[13px] flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 ${item.iconClass}`}
                          >
                            <Icon className="w-[18px] h-[18px] stroke-[2.1]" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="font-semibold text-[var(--md-sys-color-on-surface)] text-[13.5px] group-hover:text-[var(--md-sys-color-primary)] transition-colors truncate">
                              {item.title}
                            </div>
                            <div className="text-[11.5px] text-[var(--md-sys-color-on-surface-variant)] truncate mt-0.5">
                              {item.desc}
                            </div>
                          </div>
                          <ChevronRight className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)]/65 group-hover:text-[var(--md-sys-color-primary)] group-hover:translate-x-0.5 transition-all shrink-0" />
                        </button>
                      );
                    })}
                  </div>

                  {/* Featured: Genç AI Spotlight */}
                  <button
                    type="button"
                    onClick={() => handleProtectedNavigate("/ai")}
                    className="w-full relative overflow-hidden flex items-center gap-3.5 p-3.5 rounded-[20px] bg-[var(--md-sys-color-primary-container)]/75 hover:bg-[var(--md-sys-color-primary-container)] border border-[var(--md-sys-color-primary)]/28 transition-all active:scale-[0.985] text-left cursor-pointer group"
                  >
                    <GencAiBrandMark size="md" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)] shrink-0" />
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
                    <span className="w-8 h-8 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                      <ArrowUpRight className="w-4 h-4 stroke-[2.3]" />
                    </span>
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>,
        document.body
      )
    : null;
}
