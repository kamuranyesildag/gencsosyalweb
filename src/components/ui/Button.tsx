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
  // M3 Filled Button
  primary:
    'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] hover:shadow-sm hover:brightness-[1.06] active:brightness-[0.96] border border-transparent',
  // M3 Filled Tonal Button
  secondary:
    'bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)] hover:shadow-xs hover:brightness-[0.97] dark:hover:brightness-[1.08] border border-transparent',
  // M3 Outlined Button
  outline:
    'bg-transparent border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)]/8 active:bg-[var(--md-sys-color-primary)]/14',
  // M3 Text Button
  ghost:
    'bg-transparent text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-on-surface)]/8 active:bg-[var(--md-sys-color-on-surface)]/12 border border-transparent',
  // M3 Error Filled Button
  danger:
    'bg-[var(--md-sys-color-error)] text-[var(--md-sys-color-on-error)] hover:shadow-sm hover:brightness-[1.05] border border-transparent',
  // M3 Success Filled Button
  success:
    'bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-400 dark:text-emerald-950 dark:hover:bg-emerald-300 text-white hover:shadow-sm border border-transparent',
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
          'inline-flex items-center justify-center font-medium select-none whitespace-nowrap active:scale-[0.98] transition-all duration-150 ease-out cursor-pointer',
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
