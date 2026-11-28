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
              {/* M3 Scrim */}
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2, ease: 'easeOut' }}
                onClick={onClose}
                className="absolute inset-0 bg-black/45 dark:bg-black/65"
                aria-hidden="true"
              />

              {/* M3 Modal Navigation Drawer (28px right corners, surface-container-low) */}
              <motion.div
                initial={shouldReduceMotion ? { opacity: 0 } : { x: '-100%' }}
                animate={shouldReduceMotion ? { opacity: 1 } : { x: 0 }}
                exit={shouldReduceMotion ? { opacity: 0 } : { x: '-100%' }}
                transition={
                  shouldReduceMotion
                    ? { duration: 0.14 }
                    : { type: 'spring', stiffness: 380, damping: 34, mass: 0.85 }
                }
                drag={shouldReduceMotion ? false : 'x'}
                dragConstraints={{ left: -320, right: 0 }}
                dragElastic={{ left: 0.08, right: 0 }}
                onDragEnd={handleDragEnd}
                className="relative w-[312px] max-w-[86vw] h-full bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface)] rounded-r-[28px] shadow-[var(--md-elevation-3)] flex flex-col overflow-hidden pt-safe"
              >
                {/* M3 Drawer Header */}
                <div className="flex items-center justify-between px-5 h-[64px] shrink-0">
                  <div className="min-w-0">
                    <div className="font-black text-[19px] tracking-[-0.03em] text-[var(--md-sys-color-on-surface)] leading-tight truncate">
                      Genç <span className="text-[var(--md-sys-color-primary)]">Sosyal</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Menüyü kapat"
                    className="flex items-center justify-center w-10 h-10 -mr-1 text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] rounded-full hover:bg-[var(--md-sys-color-on-surface)]/8 active:scale-95 transition-all cursor-pointer shrink-0"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Drawer Body */}
                <div className="flex-1 min-h-0 flex flex-col">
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
