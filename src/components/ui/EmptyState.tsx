import React from 'react';
import { cn } from '../../lib/utils';
import { Button } from './Button';
import {
  StateAnimation,
  type StateAnimationSize,
  type StateAnimationVariant,
} from './StateAnimation';

export interface EmptyStateProps {
  icon?: React.ReactNode;
  animation?: StateAnimationVariant;
  animationSize?: StateAnimationSize;
  title: string;
  description?: string;
  action?: {
    label: string;
    onClick: () => void;
    icon?: React.ReactNode;
  };
  secondaryAction?: {
    label: string;
    onClick: () => void;
  };
  className?: string;
}

export function EmptyState({
  icon,
  animation,
  animationSize = 'md',
  title,
  description,
  action,
  secondaryAction,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center text-center p-6 sm:p-10 rounded-2xl border border-[var(--lg-border)] bg-[var(--lg-bg)] dark:bg-[#141D1A]/75 my-4',
        className
      )}
    >
      {animation ? (
        <StateAnimation
          variant={animation}
          size={animationSize}
          className="mb-4"
        />
      ) : icon ? (
        <div className="w-12 h-12 rounded-xl bg-[var(--md-sys-color-secondary-container)] border border-[var(--lg-border)] text-[var(--md-sys-color-on-surface-variant)] flex items-center justify-center mb-4">
          {icon}
        </div>
      ) : (
        <StateAnimation
          variant="empty-feed"
          size={animationSize}
          className="mb-4"
        />
      )}

      <h4 className="text-base font-semibold text-[var(--md-sys-color-on-surface)] mb-1.5 max-w-md tracking-tight">
        {title}
      </h4>

      {description && (
        <p className="text-sm text-[var(--md-sys-color-on-surface-variant)] max-w-sm leading-relaxed mb-5 sm:mb-6">
          {description}
        </p>
      )}

      {(action || secondaryAction) && (
        <div className="flex flex-wrap items-center justify-center gap-3">
          {action && (
            <Button
              variant="primary"
              size="md"
              leftIcon={action.icon}
              onClick={action.onClick}
            >
              {action.label}
            </Button>
          )}

          {secondaryAction && (
            <Button
              variant="ghost"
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
}
