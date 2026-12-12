import React from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '../../lib/utils';
import { tokens } from '../../lib/design-tokens';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'success';
export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  loadingText?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  fullWidth?: boolean;
  isPill?: boolean;
}

const variantStyles: Record<ButtonVariant, string> = {
  primary:
    'liquid-glass-orb hover:brightness-[1.06] active:brightness-[0.96] border border-white/20',
  secondary:
    'liquid-glass-pill text-[var(--md-sys-color-primary)] hover:brightness-95 dark:hover:brightness-110',
  outline:
    'bg-[var(--md-sys-color-surface-container-low)] border border-[var(--lg-border)] text-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-surface-container)] active:bg-[var(--md-sys-color-surface-container-high)]',
  ghost:
    'bg-transparent text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--glass-tint-hover)] border border-transparent',
  danger:
    'bg-[var(--md-sys-color-error)] text-[var(--md-sys-color-on-error)] shadow-[inset_0_1px_0_rgba(255,255,255,0.28)] hover:brightness-[1.06] border border-white/15',
  success:
    'bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-400 dark:text-emerald-950 dark:hover:bg-emerald-300 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.25)] border border-white/15',
};

const sizeStyles: Record<ButtonSize, string> = {
  sm: 'text-xs font-semibold px-4 py-1.5 min-h-[36px] gap-1.5',
  md: 'text-sm font-semibold px-5 py-2.5 min-h-[42px] gap-2',
  lg: 'text-[15px] font-semibold px-6 py-3 min-h-[48px] gap-2.5',
  icon: 'w-11 h-11 min-h-[44px] min-w-[44px] p-0 justify-center',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'primary',
      size = 'md',
      isLoading = false,
      loadingText,
      leftIcon,
      rightIcon,
      fullWidth = false,
      isPill = true,
      className,
      disabled,
      children,
      type = 'button',
      ...props
    },
    ref
  ) => {
    const isDisabled = disabled || isLoading;

    return (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        aria-busy={isLoading}
        className={cn(
          'inline-flex items-center justify-center font-medium select-none whitespace-nowrap active:scale-[0.98] transition-[background-color,color,border-color,transform,opacity] duration-150 ease-out cursor-pointer',
          isPill ? 'rounded-full' : 'rounded-2xl',
          variant === 'danger' ? tokens.focus.ringDanger : tokens.focus.ring,
          variantStyles[variant],
          sizeStyles[size],
          fullWidth && 'w-full',
          isDisabled && 'opacity-45 cursor-not-allowed pointer-events-none shadow-none active:scale-100',
          className
        )}
        {...props}
      >
        {isLoading ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
            <span>{loadingText || children}</span>
          </>
        ) : (
          <>
            {leftIcon && <span className="inline-flex shrink-0 items-center">{leftIcon}</span>}
            {children && <span>{children}</span>}
            {rightIcon && <span className="inline-flex shrink-0 items-center">{rightIcon}</span>}
          </>
        )}
      </button>
    );
  }
);

Button.displayName = 'Button';
