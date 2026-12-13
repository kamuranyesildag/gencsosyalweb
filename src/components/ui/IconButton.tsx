import React from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '../../lib/utils';
import { tokens } from '../../lib/design-tokens';
import { type ButtonVariant } from './Button';

export type IconButtonSize = 'sm' | 'md' | 'lg';

export interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  'aria-label': string;
  variant?: ButtonVariant;
  size?: IconButtonSize;
  isLoading?: boolean;
  isRounded?: boolean;
}

const variantStyles: Record<ButtonVariant, string> = {
  primary: 'lg-btn-primary',
  secondary: 'lg-btn-secondary',
  outline: 'lg-btn-outline',
  ghost: 'lg-btn-ghost',
  danger: 'lg-btn-danger',
  success: 'lg-btn-success',
};

const sizeStyles: Record<IconButtonSize, string> = {
  sm: 'w-9 h-9 min-w-[36px] min-h-[36px] p-2 text-sm',
  md: 'w-11 h-11 min-w-[44px] min-h-[44px] p-2.5 text-base',
  lg: 'w-12 h-12 min-w-[48px] min-h-[48px] p-3 text-lg',
};

export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
  (
    {
      'aria-label': ariaLabel,
      variant = 'ghost',
      size = 'md',
      isLoading = false,
      isRounded = true,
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
        aria-label={ariaLabel}
        disabled={isDisabled}
        aria-busy={isLoading}
        className={cn(
          'inline-flex items-center justify-center shrink-0 select-none relative cursor-pointer',
          variant === 'danger' ? tokens.focus.ringDanger : tokens.focus.ring,
          isRounded ? tokens.radius.pill : 'rounded-2xl',
          variantStyles[variant],
          sizeStyles[size],
          isDisabled && 'opacity-50 cursor-not-allowed pointer-events-none shadow-none',
          className
        )}
        {...props}
      >
        {isLoading ? (
          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
        ) : (
          children
        )}
      </button>
    );
  }
);

IconButton.displayName = 'IconButton';
