import React from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '../../lib/utils';
import { BrandGLogoAnimation } from './BrandGLogoAnimation';

export interface LoadingStateProps {
  text?: string;
  size?: 'sm' | 'md' | 'lg';
  fullPage?: boolean;
  className?: string;
}

export function Spinner({
  size = 'md',
  className,
}: {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const sizes = {
    sm: 'w-4 h-4',
    md: 'w-6 h-6',
    lg: 'w-8 h-8',
  };
  return (
    <Loader2
      className={cn('animate-spin text-[var(--md-sys-color-primary)]', sizes[size], className)}
      aria-hidden="true"
    />
  );
}

export function LoadingState({
  text = 'Yükleniyor...',
  size = 'md',
  fullPage = false,
  className,
}: LoadingStateProps) {
  const sizeConfig = {
    sm: { logo: 34, text: 'text-xs' },
    md: { logo: 52, text: 'text-sm' },
    lg: { logo: 72, text: 'text-base' },
  };

  const config = sizeConfig[size];

  const content = (
    <div className={cn('flex flex-col items-center justify-center gap-3 p-6 select-none', className)}>
      <BrandGLogoAnimation size={config.logo} mode="loop" showWordmark={false} />
      {text && (
        <p className={cn('font-semibold text-[var(--md-sys-color-on-surface-variant)] tracking-tight', config.text)}>
          {text}
        </p>
      )}
    </div>
  );

  if (fullPage) {
    return (
      <div className="min-h-[50vh] w-full flex items-center justify-center">
        {content}
      </div>
    );
  }

  return content;
}

export function LoadingOverlay({
  text,
  className,
}: {
  text?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'absolute inset-0 bg-[var(--lg-bg-strong)] backdrop-blur-md flex items-center justify-center z-30 rounded-inherit',
        className
      )}
    >
      <LoadingState text={text} size="md" />
    </div>
  );
}
