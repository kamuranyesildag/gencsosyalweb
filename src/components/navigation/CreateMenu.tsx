import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router';
import { PenTool, Rocket, Users, X, Sparkles } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { backdropVariants, sheetVariants } from '../../lib/motion';
import { useAuthStore } from '../../context/useAuth';
import { useAuthModalStore } from '../../context/useAuthModal';
import { useStoryCreateModalStore } from '../../context/useStoryCreateModal';

export function CreateMenu({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuthStore();
  const { openModal } = useAuthModalStore();
  const { openStoryCreate } = useStoryCreateModalStore();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  const handleNavigate = (path: string) => {
    navigate(path);
    onClose();
  };

  return typeof document !== 'undefined'
    ? createPortal(
        <AnimatePresence>
          {isOpen && (
            <div className="fixed inset-0 z-50 flex flex-col justify-end">
              <motion.div
                variants={backdropVariants}
                initial="hidden"
                animate="visible"
                exit="exit"
                onClick={onClose}
                className="fixed inset-0 bg-black/45 dark:bg-black/65"
              />

              <motion.div
                variants={sheetVariants}
                initial="hidden"
                animate="visible"
                exit="exit"
                role="dialog"
                aria-modal="true"
                aria-labelledby="create-sheet-title"
                className="relative z-10 w-full max-w-lg mx-auto liquid-glass-strong will-change-transform rounded-t-[32px] sm:rounded-[32px] pb-[var(--sab,0px)] overflow-hidden max-h-[85vh] flex flex-col"
              >
                {/* Drag Handle */}
                <div className="w-10 h-1 bg-[var(--md-sys-color-outline-variant)] rounded-full mx-auto my-2.5 shrink-0" />

                <div className="px-5 pb-6 pt-1">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h3
                        id="create-sheet-title"
                        className="text-lg font-bold text-[var(--md-sys-color-on-surface)] tracking-tight"
                      >
                        Yeni İçerik Oluştur
                      </h3>
                      <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                        Toplulukla paylaşmak istediğin türü seç
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={onClose}
                      aria-label="Kapat"
                      className="flex items-center justify-center min-w-[40px] min-h-[40px] w-10 h-10 rounded-xl bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-surface-container-high)] hover:text-[var(--md-sys-color-on-surface)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--md-sys-color-primary)] cursor-pointer"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5">
                    {/* Option 1: New Story */}
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        if (!isAuthenticated) {
                          openModal();
                        } else {
                          openStoryCreate();
                        }
                      }}
                      className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--lg-border)] transition-colors text-left cursor-pointer group"
                    >
                      <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-amber-500 via-rose-500 to-purple-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                        <Sparkles className="w-5 h-5 stroke-[2]" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="font-semibold text-[var(--md-sys-color-on-surface)] text-sm group-hover:text-rose-600 dark:group-hover:text-rose-400 transition-colors flex items-center gap-1.5">
                          <span>Hikaye Oluştur</span>
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-300">
                            24s
                          </span>
                        </div>
                        <div className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                          24 saat sonra kaybolacak fotoğraf, video veya düşünceni paylaş
                        </div>
                      </div>
                    </button>

                    {/* Option 2: New Post */}
                    <button
                      type="button"
                      onClick={() => handleNavigate('/create')}
                      className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--lg-border)] transition-colors text-left cursor-pointer group"
                    >
                      <div className="w-10 h-10 rounded-xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-primary)] flex items-center justify-center shrink-0 shadow-xs">
                        <PenTool className="w-5 h-5 stroke-[2]" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="font-semibold text-[var(--md-sys-color-on-surface)] text-sm group-hover:text-[var(--md-sys-color-primary)] transition-colors">
                          Yeni Gönderi
                        </div>
                        <div className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                          Düşüncelerini, sorularını veya güncellemelerini paylaş
                        </div>
                      </div>
                    </button>

                    {/* Option 3: New Project */}
                    <button
                      type="button"
                      onClick={() => handleNavigate('/settings?tab=projects')}
                      className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--lg-border)] transition-colors text-left cursor-pointer group"
                    >
                      <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 shadow-xs">
                        <Rocket className="w-5 h-5 stroke-[2]" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="font-semibold text-[var(--md-sys-color-on-surface)] text-sm group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                          Yeni Proje
                        </div>
                        <div className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                          Portfolyona yeni bir proje, fikir veya prototip ekle
                        </div>
                      </div>
                    </button>

                    {/* Option 4: New Community */}
                    <button
                      type="button"
                      onClick={() => handleNavigate('/communities')}
                      className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--lg-border)] transition-colors text-left cursor-pointer group"
                    >
                      <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 shadow-xs">
                        <Users className="w-5 h-5 stroke-[2]" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="font-semibold text-[var(--md-sys-color-on-surface)] text-sm group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors">
                          Yeni Topluluk
                        </div>
                        <div className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                          Ortak ilgi alanları ve çalışma grupları için topluluk kur
                        </div>
                      </div>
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
