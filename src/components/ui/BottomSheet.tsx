import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { X } from 'lucide-react';
import { cn } from '../../lib/utils';
import { backdropVariants, sheetVariants } from '../../lib/motion';

export interface BottomSheetProps {
  isOpen: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  description?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  showCloseButton?: boolean;
  className?: string;
  maxHeight?: string;
}

export function BottomSheet({
  isOpen,
  onClose,
  title,
  description,
  children,
  footer,
  showCloseButton = true,
  className,
  maxHeight = 'max-h-[88vh] sm:max-h-[85vh]',
}: BottomSheetProps) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };

    if (isOpen) {
      document.body.style.overflow = 'hidden';
      document.addEventListener('keydown', handleKeyDown);
    } else {
      document.body.style.overflow = '';
    }

    return () => {
      document.body.style.overflow = '';
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[9999] flex items-end justify-center sm:items-center p-0 sm:p-4 overflow-hidden">
          {/* Backdrop with frosted blur */}
          <motion.div
            variants={backdropVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            onClick={onClose}
            className="fixed inset-0 bg-black/50 dark:bg-black/72 backdrop-blur-[4px] z-[9999]"
          />

          {/* Liquid Glass Bottom Sheet Card */}
          <motion.div
            variants={sheetVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            role="dialog"
            aria-modal="true"
            aria-labelledby={title ? 'bottom-sheet-title' : undefined}
            className={cn(
              'relative w-full sm:max-w-lg liquid-glass-strong will-change-transform text-[var(--md-sys-color-on-surface)] rounded-t-[28px] sm:rounded-[28px] overflow-hidden flex flex-col z-[10000]',
              maxHeight,
              className
            )}
          >
            {/* Grab Handle */}
            <div className="pt-3 pb-1 flex justify-center items-center shrink-0">
              <div className="w-11 h-1.5 bg-[var(--md-sys-color-on-surface-variant)]/30 hover:bg-[var(--md-sys-color-on-surface-variant)]/50 transition-colors rounded-full cursor-grab active:cursor-grabbing" />
            </div>

            {/* Header */}
            {(title || showCloseButton) && (
              <div className="flex items-start justify-between px-6 pt-2 pb-3.5 border-b border-[var(--lg-border)] shrink-0">
                <div className="flex flex-col space-y-0.5 pr-4">
                  {title && (
                    <h3 id="bottom-sheet-title" className="text-lg sm:text-xl font-extrabold text-[var(--md-sys-color-on-surface)] tracking-tight">
                      {title}
                    </h3>
                  )}
                  {description && (
                    <p className="text-xs sm:text-sm text-[var(--md-sys-color-on-surface-variant)] font-normal leading-relaxed">
                      {description}
                    </p>
                  )}
                </div>

                {showCloseButton && (
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Kapat"
                    className="w-9 h-9 -mr-1 -mt-0.5 rounded-full bg-[var(--md-sys-color-surface-container)] flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container-high)] active:scale-90 transition-all shrink-0 cursor-pointer"
                  >
                    <X className="w-4.5 h-4.5" />
                  </button>
                )}
              </div>
            )}

            {/* Content */}
            <div className="px-6 py-4 overflow-y-auto flex-1 text-[var(--md-sys-color-on-surface)] min-h-0">
              {children}
            </div>

            {/* Footer */}
            {footer && (
              <div className="px-6 py-3.5 bg-[var(--md-sys-color-surface-container-low)]/60 border-t border-[var(--lg-border)] flex items-center justify-end gap-3 shrink-0">
                {footer}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
