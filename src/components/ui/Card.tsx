import React from 'react';
import { cn } from '../../lib/utils';

export type CardVariant = 'default' | 'bordered' | 'flat' | 'elevated' | 'interactive' | 'glass';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: CardVariant;
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

const variantStyles: Record<CardVariant, string> = {
  // Frosted Liquid Glass Card
  default: 'liquid-glass',
  // Outlined Frosted Glass Card
  bordered: 'liquid-glass border border-[var(--lg-border)]',
  // Subtle Translucent Glass Surface
  flat: 'liquid-glass shadow-none',
  // High-refraction Elevated Liquid Glass Card
  elevated: 'liquid-glass-strong',
  // Interactive Frosted Liquid Glass Card
  interactive:
    'liquid-glass hover:bg-white/75 dark:hover:bg-white/[0.09] hover:-translate-y-[1px] hover:shadow-[var(--lg-dock-shadow)] cursor-pointer transition-all duration-200 ease-out',
  glass: 'liquid-glass-strong',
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
        'p-5 sm:p-6 pt-3 border-t border-[var(--lg-border)] flex items-center',
        className
      )}
      {...props}
    />
  );
}
