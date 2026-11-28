import React from 'react';
import { Check } from 'lucide-react';
import { cn } from '../../lib/utils';

export type BadgeVariant =
  | 'default'
  | 'primary'
  | 'secondary'
  | 'neutral'
  | 'brand'
  | 'success'
  | 'warning'
  | 'danger'
  | 'info'
  | 'verified'
  | 'outline';

export type BadgeSize = 'sm' | 'md' | 'lg';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  size?: BadgeSize;
  dot?: boolean;
  icon?: React.ReactNode;
  isPill?: boolean;
}

const variantStyles: Record<BadgeVariant, { bg: string; dot: string }> = {
  default: {
    bg: 'bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface-variant)] border-transparent',
    dot: 'bg-[var(--md-sys-color-outline)]',
  },
  neutral: {
    bg: 'bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface-variant)] border-transparent',
    dot: 'bg-[var(--md-sys-color-outline)]',
  },
  primary: {
    bg: 'bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] border-transparent',
    dot: 'bg-[var(--md-sys-color-primary)]',
  },
  brand: {
    bg: 'bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] border-transparent',
    dot: 'bg-[var(--md-sys-color-primary)]',
  },
  secondary: {
    bg: 'bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)] border-transparent',
    dot: 'bg-[var(--md-sys-color-secondary)]',
  },
  success: {
    bg: 'bg-emerald-100/80 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200 border-transparent',
    dot: 'bg-emerald-600 dark:bg-emerald-400',
  },
  warning: {
    bg: 'bg-amber-100/80 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 border-transparent',
    dot: 'bg-amber-600 dark:bg-amber-400',
  },
  danger: {
    bg: 'bg-[var(--md-sys-color-error-container)] text-[var(--md-sys-color-on-error-container)] border-transparent',
    dot: 'bg-[var(--md-sys-color-error)]',
  },
  info: {
    bg: 'bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)] border-transparent',
    dot: 'bg-[var(--md-sys-color-secondary)]',
  },
  verified: {
    bg: 'bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] border-transparent font-semibold',
    dot: 'bg-[var(--md-sys-color-primary)]',
  },
  outline: {
    bg: 'bg-transparent text-[var(--md-sys-color-on-surface-variant)] border-[var(--md-sys-color-outline-variant)]',
    dot: 'bg-[var(--md-sys-color-outline)]',
  },
};

const sizeStyles: Record<BadgeSize, string> = {
  sm: 'text-[11px] font-semibold px-2.5 py-0.5 gap-1',
  md: 'text-xs font-semibold px-3 py-1 gap-1.5',
  lg: 'text-sm font-semibold px-3.5 py-1 gap-2',
};

export const Badge = React.forwardRef<HTMLSpanElement, BadgeProps>(
  (
    {
      variant = 'default',
      size = 'md',
      dot = false,
      icon,
      isPill = false,
      className,
      children,
      ...props
    },
    ref
  ) => {
    const currentVariant = variantStyles[variant] || variantStyles.default;

    return (
      <span
        ref={ref}
        className={cn(
          'inline-flex items-center justify-center border font-medium whitespace-nowrap select-none shrink-0 transition-colors',
          isPill ? 'rounded-full' : 'rounded-lg',
          currentVariant.bg,
          sizeStyles[size],
          className
        )}
        {...props}
      >
        {variant === 'verified' && !icon && (
          <span className="inline-flex shrink-0 items-center justify-center w-3.5 h-3.5 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] mr-0.5">
            <Check className="w-2.5 h-2.5 stroke-[3]" />
          </span>
        )}
        {dot && (
          <span
            className={cn('w-1.5 h-1.5 rounded-full shrink-0', currentVariant.dot)}
            aria-hidden="true"
          />
        )}
        {icon && <span className="inline-flex shrink-0 items-center">{icon}</span>}
        <span>{children}</span>
      </span>
    );
  }
);

Badge.displayName = 'Badge';
