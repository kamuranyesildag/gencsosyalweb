import React, { useEffect } from 'react';
import { create } from 'zustand';
import { motion, AnimatePresence } from 'motion/react';
import { AlertTriangle, AlertCircle, Info } from 'lucide-react';
import { Button, type ButtonVariant } from './Button';
import { backdropVariants, modalVariants } from '../../lib/motion';
import { cn } from '../../lib/utils';

export interface ConfirmDialogOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'primary' | 'warning';
}

interface ConfirmDialogState {
  isOpen: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'primary' | 'warning';
  onConfirm: () => void;
  onCancel: () => void;
  showConfirm: (
    titleOrOptions: string | ConfirmDialogOptions,
    message?: string,
    onConfirm?: () => void,
    onCancel?: () => void
  ) => void;
  close: () => void;
}

export const useConfirmStore = create<ConfirmDialogState>((set) => ({
  isOpen: false,
  title: '',
  message: '',
  confirmLabel: 'Onayla',
  cancelLabel: 'İptal',
  variant: 'danger',
  onConfirm: () => {},
  onCancel: () => {},
  showConfirm: (titleOrOptions, message = '', onConfirm = () => {}, onCancel = () => {}) => {
    if (typeof titleOrOptions === 'object') {
      set({
        isOpen: true,
        title: titleOrOptions.title,
        message: titleOrOptions.message,
        confirmLabel: titleOrOptions.confirmLabel || 'Onayla',
        cancelLabel: titleOrOptions.cancelLabel || 'İptal',
        variant: titleOrOptions.variant || 'danger',
        onConfirm,
        onCancel,
      });
    } else {
      set({
        isOpen: true,
        title: titleOrOptions,
        message,
        confirmLabel: 'Onayla',
        cancelLabel: 'İptal',
        variant: 'danger',
        onConfirm,
        onCancel,
      });
    }
  },
  close: () => set({ isOpen: false }),
}));

export const confirmDialog = (
  titleOrOptions: string | ConfirmDialogOptions,
  message?: string
): Promise<boolean> => {
  return new Promise<boolean>((resolve) => {
    useConfirmStore.getState().showConfirm(
      titleOrOptions,
      message,
      () => {
        useConfirmStore.getState().close();
        resolve(true);
      },
      () => {
        useConfirmStore.getState().close();
        resolve(false);
      }
    );
  });
};

export interface DeclarativeConfirmDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'primary' | 'warning';
  isLoading?: boolean;
}

export function ConfirmDialog({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Onayla',
  cancelLabel = 'İptal',
  variant = 'danger',
  isLoading = false,
}: DeclarativeConfirmDialogProps) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen && !isLoading) {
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
  }, [isOpen, isLoading, onClose]);

  const buttonVariant: ButtonVariant =
    variant === 'danger' ? 'danger' : variant === 'warning' ? 'secondary' : 'primary';

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[9999] flex items-end justify-center sm:items-center p-0 sm:p-4 overflow-hidden">
          <motion.div
            variants={backdropVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            onClick={() => {
              if (!isLoading) onClose();
            }}
            className="fixed inset-0 bg-black/45 dark:bg-black/65"
          />

          <motion.div
            variants={modalVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
            aria-describedby="confirm-desc"
            className="relative w-full sm:max-w-md liquid-glass-strong will-change-transform text-[var(--md-sys-color-on-surface)] rounded-t-[32px] sm:rounded-[32px] overflow-hidden z-10 p-5 sm:p-6"
          >
            {/* Grab Handle */}
            <div className="pt-1 pb-3 flex justify-center items-center sm:hidden">
              <div className="w-12 h-1.5 bg-[var(--md-sys-color-on-surface-variant)]/35 rounded-full" />
            </div>

            <div className="flex items-start gap-4 mb-4">
              <div
                className={cn(
                  'w-11 h-11 sm:w-12 sm:h-12 rounded-2xl flex items-center justify-center shrink-0',
                  variant === 'danger'
                    ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/25'
                    : variant === 'warning'
                    ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/25'
                    : 'liquid-glass-pill text-[var(--md-sys-color-primary)]'
                )}
              >
                {variant === 'danger' ? (
                  <AlertCircle className="w-6 h-6" />
                ) : variant === 'warning' ? (
                  <AlertTriangle className="w-6 h-6" />
                ) : (
                  <Info className="w-6 h-6" />
                )}
              </div>
              <div className="flex-1">
                <h3 id="confirm-title" className="text-lg sm:text-xl font-bold text-[var(--md-sys-color-on-surface)] tracking-tight">
                  {title}
                </h3>
                <p id="confirm-desc" className="text-[var(--md-sys-color-on-surface-variant)] text-xs sm:text-sm leading-relaxed mt-1">
                  {message}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 mt-6 pt-3.5 border-t border-[var(--lg-border)]">
              <Button
                variant="outline"
                size="md"
                disabled={isLoading}
                onClick={onClose}
              >
                {cancelLabel}
              </Button>
              <Button
                variant={buttonVariant}
                size="md"
                isLoading={isLoading}
                onClick={onConfirm}
              >
                {confirmLabel}
              </Button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export function ConfirmDialogContainer() {
  const { isOpen, title, message, confirmLabel, cancelLabel, variant, onConfirm, onCancel, close } =
    useConfirmStore();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onCancel();
        close();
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
  }, [isOpen, onCancel, close]);

  const buttonVariant: ButtonVariant =
    variant === 'danger' ? 'danger' : variant === 'warning' ? 'secondary' : 'primary';

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[9999] flex items-end justify-center sm:items-center p-0 sm:p-4 overflow-hidden">
          <motion.div
            variants={backdropVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            onClick={() => {
              onCancel();
              close();
            }}
            className="fixed inset-0 bg-black/45 dark:bg-black/65"
          />

          <motion.div
            variants={modalVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
            aria-describedby="confirm-desc"
            className="relative w-full sm:max-w-md liquid-glass-strong will-change-transform text-[var(--md-sys-color-on-surface)] rounded-t-[32px] sm:rounded-[32px] overflow-hidden z-10 p-5 sm:p-6"
          >
            {/* Grab Handle */}
            <div className="pt-1 pb-3 flex justify-center items-center sm:hidden">
              <div className="w-12 h-1.5 bg-[var(--md-sys-color-on-surface-variant)]/35 rounded-full" />
            </div>

            <div className="flex items-start gap-4 mb-4">
              <div
                className={cn(
                  'w-11 h-11 sm:w-12 sm:h-12 rounded-2xl flex items-center justify-center shrink-0',
                  variant === 'danger'
                    ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/25'
                    : variant === 'warning'
                    ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/25'
                    : 'liquid-glass-pill text-[var(--md-sys-color-primary)]'
                )}
              >
                {variant === 'danger' ? (
                  <AlertCircle className="w-6 h-6" />
                ) : variant === 'warning' ? (
                  <AlertTriangle className="w-6 h-6" />
                ) : (
                  <Info className="w-6 h-6" />
                )}
              </div>
              <div className="flex-1">
                <h3 id="confirm-title" className="text-lg sm:text-xl font-bold text-[var(--md-sys-color-on-surface)] tracking-tight">
                  {title}
                </h3>
                <p id="confirm-desc" className="text-[var(--md-sys-color-on-surface-variant)] text-xs sm:text-sm leading-relaxed mt-1">
                  {message}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 mt-6 pt-3.5 border-t border-[var(--lg-border)]">
              <Button
                variant="outline"
                size="md"
                onClick={() => {
                  onCancel();
                  close();
                }}
              >
                {cancelLabel || 'İptal'}
              </Button>
              <Button
                variant={buttonVariant}
                size="md"
                onClick={() => {
                  onConfirm();
                  close();
                }}
              >
                {confirmLabel || 'Onayla'}
              </Button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
