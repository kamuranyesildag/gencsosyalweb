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
  // Liquid Glass Specular Primary Button
  primary:
    'liquid-glass-orb hover:brightness-[1.06] active:brightness-[0.96] border border-white/25',
  // Frosted Liquid Glass Tonal Button
  secondary:
    'liquid-glass-pill text-[var(--md-sys-color-primary)] hover:bg-white/75 dark:hover:bg-white/[0.14]',
  // Frosted Outlined Glass Button (no nested backdrop-filter over cards)
  outline:
    'bg-white/55 dark:bg-white/[0.06] border border-[var(--lg-border)] text-[var(--md-sys-color-primary)] hover:bg-white/80 dark:hover:bg-white/[0.12] active:bg-white/90 dark:active:bg-white/[0.16]',
  // Translucent Text Button
  ghost:
    'bg-transparent text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-white/45 dark:hover:bg-white/[0.08] active:bg-white/60 dark:active:bg-white/[0.12] border border-transparent',
  // Specular Error Button
  danger:
    'bg-[var(--md-sys-color-error)] text-[var(--md-sys-color-on-error)] shadow-[inset_0_1px_0_rgba(255,255,255,0.28)] hover:brightness-[1.06] border border-white/15',
  // Specular Success Button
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
