import React from 'react';
import { RotateCcw } from 'lucide-react';
import { cn } from '../../lib/utils';
import { Button } from './Button';
import { StateAnimation } from './StateAnimation';

export type ErrorVariant = 'generic' | 'network' | 'not-found' | 'server';

export interface ErrorStateProps {
  variant?: ErrorVariant;
  title?: string;
  message?: string;
  onRetry?: () => void;
  retryLabel?: string;
  secondaryAction?: {
    label: string;
    onClick: () => void;
  };
  fullPage?: boolean;
  className?: string;
}

const variantDefaults: Record<
  ErrorVariant,
  { title: string; message: string }
> = {
  generic: {
    title: 'Bir şeyler ters gitti',
    message: 'İçerik yüklenirken veya işlem gerçekleştirilirken beklenmeyen bir hata oluştu.',
  },
  network: {
    title: 'Bağlantı hatası',
    message: 'Sunucuya bağlanılamadı. Lütfen internet bağlantınızı kontrol edip tekrar deneyin.',
  },
  'not-found': {
    title: 'İçerik bulunamadı',
    message: 'Aradığınız sayfa veya içerik mevcut değil, taşınmış ya da silinmiş olabilir.',
  },
  server: {
    title: 'Sunucu hatası',
    message: 'Sunucularımızda geçici bir sorun yaşanıyor. Lütfen biraz sonra tekrar deneyin.',
  },
};

export function ErrorState({
  variant = 'generic',
  title,
  message,
  onRetry,
  retryLabel = 'Tekrar Dene',
  secondaryAction,
  fullPage = false,
  className,
}: ErrorStateProps) {
  const defaults = variantDefaults[variant] || variantDefaults.generic;
  const displayTitle = title || defaults.title;
  const displayMessage = message || defaults.message;

  const content = (
    <div
      className={cn(
        'flex flex-col items-center justify-center text-center p-6 sm:p-10 rounded-3xl bg-rose-50/40 dark:bg-[#141D1A]/85 border border-rose-200/70 dark:border-rose-500/20 max-w-md mx-auto my-4',
        className
      )}
    >
      <StateAnimation
        variant={variant === 'not-found' ? 'empty-search' : 'error'}
        size="md"
        className="mb-4"
      />

      <h4 className="text-base sm:text-lg font-bold text-[var(--md-sys-color-on-surface)] mb-1.5">
        {displayTitle}
      </h4>

      <p className="text-sm text-[var(--md-sys-color-on-surface-variant)] leading-relaxed mb-6">
        {displayMessage}
      </p>

      {(onRetry || secondaryAction) && (
        <div className="flex flex-wrap items-center justify-center gap-3">
          {onRetry && (
            <Button
              variant="danger"
              size="md"
              leftIcon={<RotateCcw className="w-4 h-4" />}
              onClick={onRetry}
            >
              {retryLabel}
            </Button>
          )}

          {secondaryAction && (
            <Button
              variant="secondary"
              size="md"
              onClick={secondaryAction.onClick}
            >
              {secondaryAction.label}
            </Button>
          )}
        </div>
      )}
    </div>
  );

  if (fullPage) {
    return (
      <div className="min-h-[30vh] sm:min-h-[50vh] w-full flex items-center justify-center p-4">
        {content}
      </div>
    );
  }

  return content;
}
