import React from 'react';
import { cn } from '../../lib/utils';

export type CardVariant = 'default' | 'bordered' | 'flat' | 'elevated' | 'interactive' | 'glass';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: CardVariant;
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

const variantStyles: Record<CardVariant, string> = {
  // M3 Filled Container Card
  default:
    'bg-[var(--md-sys-color-surface-container-lowest)] dark:bg-[var(--md-sys-color-surface-container)] shadow-[var(--md-elevation-1)] dark:shadow-none',
  // M3 Outlined Card
  bordered:
    'bg-[var(--md-sys-color-surface-container-lowest)] dark:bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)]/75 shadow-none',
  // M3 Tonal Surface Card
  flat:
    'bg-[var(--md-sys-color-surface-container-low)] dark:bg-[var(--md-sys-color-surface-container)] shadow-none',
  // M3 Elevated Card
  elevated:
    'bg-[var(--md-sys-color-surface-container-lowest)] dark:bg-[var(--md-sys-color-surface-container-high)] shadow-[var(--md-elevation-2)]',
  // M3 Interactive Card with tonal state layer
  interactive:
    'bg-[var(--md-sys-color-surface-container-lowest)] dark:bg-[var(--md-sys-color-surface-container)] shadow-[var(--md-elevation-1)] dark:shadow-none hover:bg-[var(--md-sys-color-surface-container-low)] dark:hover:bg-[var(--md-sys-color-surface-container-high)] hover:shadow-[var(--md-elevation-2)] cursor-pointer transition-all duration-150 ease-out',
  glass:
    'bg-[var(--md-sys-color-surface-container-low)]/95 dark:bg-[var(--md-sys-color-surface-container)]/95 backdrop-blur-md shadow-[var(--md-elevation-1)]',
};

const paddingStyles = {
  none: 'p-0',
  sm: 'p-4',
  md: 'p-5',
  lg: 'p-6',
};

export const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ variant = 'default', padding = 'none', className, children, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn(
          'rounded-[24px] overflow-hidden transition-colors',
          variantStyles[variant],
          paddingStyles[padding],
          className
        )}
        {...props}
      >
        {children}
      </div>
    );
  }
);

Card.displayName = 'Card';

export function CardHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('p-5 sm:p-6 pb-2 sm:pb-3 flex flex-col space-y-1.5', className)} {...props} />;
}

export function CardTitle({ className, children, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h3
      className={cn(
        'text-base sm:text-lg font-semibold text-[var(--md-sys-color-on-surface)] tracking-tight leading-snug',
        className
      )}
      {...props}
    >
      {children}
    </h3>
  );
}

export function CardDescription({ className, ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p
      className={cn('text-sm text-[var(--md-sys-color-on-surface-variant)] font-normal leading-relaxed', className)}
      {...props}
    />
  );
}

export function CardContent({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('p-5 sm:p-6 pt-0 sm:pt-0', className)} {...props} />;
}

export function CardFooter({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'p-5 sm:p-6 pt-3 border-t border-[var(--md-sys-color-outline-variant)]/40 flex items-center',
        className
      )}
      {...props}
    />
  );
}
