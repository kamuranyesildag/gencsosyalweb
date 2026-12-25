import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { motion, AnimatePresence, useReducedMotion, type PanInfo } from 'motion/react';
import { MobileSidebar } from './MobileSidebar';

export function MobileSidebarDrawer({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) onClose();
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

  const handleDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (info.offset.x < -75 || info.velocity.x < -380) {
      onClose();
    }
  };

  return typeof document !== 'undefined'
    ? createPortal(
        <AnimatePresence>
          {isOpen && (
            <div
              className="fixed inset-0 z-[9980] flex md:hidden"
              role="dialog"
              aria-modal="true"
              aria-label="Mobil Gezinme Menüsü"
            >
              {/* Scrim */}
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16, ease: 'easeOut' }}
                onClick={onClose}
                className="absolute inset-0 bg-black/48 dark:bg-black/68 backdrop-blur-[3px]"
                aria-hidden="true"
              />

              {/* Liquid Glass Navigation Drawer */}
              <motion.div
                initial={shouldReduceMotion ? { opacity: 0 } : { x: '-100%' }}
                animate={shouldReduceMotion ? { opacity: 1 } : { x: 0 }}
                exit={shouldReduceMotion ? { opacity: 0 } : { x: '-100%' }}
                transition={
                  shouldReduceMotion
                    ? { duration: 0.12 }
                    : { duration: 0.24, ease: [0.22, 1, 0.36, 1] }
                }
                drag={shouldReduceMotion ? false : 'x'}
                dragConstraints={{ left: -292, right: 0 }}
                dragElastic={{ left: 0.08, right: 0 }}
                onDragEnd={handleDragEnd}
                className="relative w-[288px] max-w-[84vw] h-full liquid-glass-strong will-change-transform text-[var(--md-sys-color-on-surface)] rounded-r-[28px] flex flex-col overflow-hidden pt-safe"
              >
                {/* Drawer Header */}
                <div className="flex items-center justify-between px-4 h-[56px] border-b border-[var(--lg-border)] shrink-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <svg
                      width="19"
                      height="19"
                      viewBox="0 0 100 100"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                      aria-hidden="true"
                      className="shrink-0"
                    >
                      <defs>
                        <linearGradient id="gs-drawer-g-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                          <stop offset="0%" stopColor="#EA4335" />
                          <stop offset="34%" stopColor="#FBBC05" />
                          <stop offset="66%" stopColor="#34A853" />
                          <stop offset="100%" stopColor="#4285F4" />
                        </linearGradient>
                      </defs>
                      <path
                        d="M 78 28 A 36 36 0 1 0 85 52 L 52 52"
                        fill="none"
                        stroke="url(#gs-drawer-g-grad)"
                        strokeWidth="15"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                    <div className="font-black text-[17.5px] tracking-[-0.03em] text-[var(--md-sys-color-on-surface)] leading-tight truncate">
                      Genç <span className="text-[var(--md-sys-color-primary)]">Sosyal</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Menüyü kapat"
                    className="flex items-center justify-center w-9 h-9 rounded-full bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container-high)] active:scale-92 transition-all cursor-pointer shrink-0"
                  >
                    <X className="w-4.5 h-4.5" />
                  </button>
                </div>

                {/* Drawer Body */}
                <div className="flex-1 min-h-0 flex flex-col pt-3">
                  <MobileSidebar onItemClick={onClose} />
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>,
        document.body
      )
    : null;
}
