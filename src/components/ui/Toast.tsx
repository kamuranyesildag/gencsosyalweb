import React from 'react';
import { createPortal } from 'react-dom';
import { create } from 'zustand';
import { motion, AnimatePresence } from 'motion/react';
import { CheckCircle2, AlertCircle, Info, AlertTriangle, X } from 'lucide-react';
import { cn } from '../../lib/utils';
import { toastVariants } from '../../lib/motion';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface ToastMessage {
  id: string;
  title?: string;
  message: string;
  type: ToastType;
  duration?: number;
  action?: {
    label: string;
    onClick: () => void;
  };
}

interface ToastOptions {
  title?: string;
  duration?: number;
  action?: ToastMessage['action'];
}

interface ToastStore {
  toasts: ToastMessage[];
  addToast: (message: string, type: ToastType, options?: ToastOptions | number) => void;
  removeToast: (id: string) => void;
}

const recentToasts = new Map<string, number>();
const DEDUPE_INTERVAL_MS = 2000;

export const useToastStore = create<ToastStore>((set) => ({
  toasts: [],
  addToast: (message, type, options) => {
    const now = Date.now();
    const key = `${type}:${message}`;
    const lastFired = recentToasts.get(key);

    if (lastFired && now - lastFired < DEDUPE_INTERVAL_MS) {
      return;
    }
    recentToasts.set(key, now);

    if (recentToasts.size > 50) {
      for (const [k, time] of recentToasts.entries()) {
        if (now - time > 10000) recentToasts.delete(k);
      }
    }

    const opts: ToastOptions =
      typeof options === 'number'
        ? { duration: options }
        : options || {};

    let safeMessage = '';
    if (typeof message === 'string') {
      safeMessage = message;
    } else if (message && typeof message === 'object') {
      if ('message' in message && typeof (message as any).message === 'string') {
        safeMessage = (message as any).message;
      } else if ('error' in message && typeof (message as any).error === 'string') {
        safeMessage = (message as any).error;
      } else {
        safeMessage = JSON.stringify(message);
      }
    } else {
      safeMessage = String(message || 'İşlem tamamlandı');
    }

    let safeTitle: string | undefined = undefined;
    if (typeof opts.title === 'string') {
      safeTitle = opts.title;
    } else if (opts.title && typeof opts.title === 'object') {
      if ('message' in (opts.title as any) && typeof (opts.title as any).message === 'string') {
        safeTitle = (opts.title as any).message;
      } else {
        safeTitle = JSON.stringify(opts.title);
      }
    }

    const duration = opts.duration ?? (type === 'error' ? 5500 : 4000);
    const id = Math.random().toString(36).substring(2, 9);

    set((state) => {
      const existing = state.toasts.slice(-3);
      return {
        toasts: [
          ...existing,
          {
            id,
            title: safeTitle,
            message: safeMessage,
            type,
            duration,
            action: opts.action,
          },
        ],
      };
    });

    if (duration > 0) {
      setTimeout(() => {
        set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) }));
      }, duration);
    }
  },
  removeToast: (id) => {
    set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) }));
  },
}));

export const toast = {
  success: (msg: string, options?: ToastOptions | number, action?: ToastMessage['action']) => {
    const opts = typeof options === 'number' ? { duration: options, action } : options;
    useToastStore.getState().addToast(msg, 'success', opts);
  },
  error: (msg: string, options?: ToastOptions | number, action?: ToastMessage['action']) => {
    const opts = typeof options === 'number' ? { duration: options, action } : options;
    useToastStore.getState().addToast(msg, 'error', opts);
  },
  warning: (msg: string, options?: ToastOptions | number, action?: ToastMessage['action']) => {
    const opts = typeof options === 'number' ? { duration: options, action } : options;
    useToastStore.getState().addToast(msg, 'warning', opts);
  },
  info: (msg: string, options?: ToastOptions | number, action?: ToastMessage['action']) => {
    const opts = typeof options === 'number' ? { duration: options, action } : options;
    useToastStore.getState().addToast(msg, 'info', opts);
  },
};

export function showToast({ title, type }: { title: string; type?: 'success' | 'error' | 'warning' | 'info' }) {
  if (type === 'error') toast.error(title);
  else if (type === 'warning') toast.warning(title);
  else if (type === 'info') toast.info(title);
  else toast.success(title);
}

const toastConfig: Record<
  ToastType,
  {
    icon: React.ComponentType<{ className?: string }>;
    iconColor: string;
  }
> = {
  success: {
    icon: CheckCircle2,
    iconColor: 'text-emerald-400 dark:text-emerald-700',
  },
  error: {
    icon: AlertCircle,
    iconColor: 'text-rose-400 dark:text-rose-700',
  },
  warning: {
    icon: AlertTriangle,
    iconColor: 'text-amber-400 dark:text-amber-700',
  },
  info: {
    icon: Info,
    iconColor: 'text-[var(--md-sys-color-inverse-primary)]',
  },
};

export function ToastContainer() {
  const { toasts, removeToast } = useToastStore();

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      aria-live="polite"
      aria-label="Bildirimler"
      className="fixed bottom-20 md:bottom-6 right-4 md:right-6 z-[100060] flex flex-col gap-2.5 pointer-events-none max-w-sm sm:max-w-md w-[calc(100%-2rem)] sm:w-full"
    >
      <AnimatePresence mode="sync">
        {toasts.map((t) => {
          const config = toastConfig[t.type] || toastConfig.info;
          const Icon = config.icon;
          const title = t.title;

          return (
            <motion.div
              key={t.id}
              variants={toastVariants}
              initial="hidden"
              animate="visible"
              exit="exit"
              role="status"
              className="pointer-events-auto flex items-center gap-3 px-4 py-3.5 rounded-2xl shadow-[var(--md-elevation-3)] bg-[var(--md-sys-color-inverse-surface)] text-[var(--md-sys-color-inverse-on-surface)] select-none"
            >
              <Icon className={cn('w-5 h-5 shrink-0', config.iconColor)} aria-hidden="true" />

              <div className="flex-1 text-sm leading-snug break-words min-w-0">
                {title && <p className="font-semibold mb-0.5 text-sm">{title}</p>}
                <p className={cn('text-[13.5px]', !title && 'font-medium')}>{t.message}</p>
              </div>

              {t.action && (
                <button
                  type="button"
                  onClick={() => {
                    t.action?.onClick();
                    removeToast(t.id);
                  }}
                  className="shrink-0 text-xs font-bold text-[var(--md-sys-color-inverse-primary)] hover:opacity-80 px-2.5 py-1.5 rounded-full transition-opacity cursor-pointer"
                >
                  {t.action.label}
                </button>
              )}

              <button
                type="button"
                onClick={() => removeToast(t.id)}
                aria-label="Bildirimi kapat"
                className="shrink-0 w-8 h-8 rounded-full flex items-center justify-center opacity-70 hover:opacity-100 hover:bg-white/10 dark:hover:bg-black/10 transition-all cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>,
    document.body
  );
}
