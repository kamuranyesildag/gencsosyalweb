import React, { useRef, useEffect } from 'react';
import { cn } from '../../lib/utils';

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  helperText?: string;
  error?: string;
  isSuccess?: boolean;
  successMessage?: string;
  autoResize?: boolean;
  showCount?: boolean;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  (
    {
      label,
      helperText,
      error,
      isSuccess = false,
      successMessage,
      autoResize = false,
      showCount = false,
      maxLength,
      className,
      id,
      disabled,
      required,
      value,
      onChange,
      rows = 3,
      ...props
    },
    ref
  ) => {
    const internalRef = useRef<HTMLTextAreaElement | null>(null);
    const generatedId = React.useId();
    const textareaId = id || generatedId;
    const errorId = `${textareaId}-error`;
    const helperId = `${textareaId}-helper`;
    const successId = `${textareaId}-success`;

    const count = typeof value === 'string' ? value.length : 0;

    useEffect(() => {
      if (autoResize && internalRef.current) {
        internalRef.current.style.height = 'auto';
        internalRef.current.style.height = `${internalRef.current.scrollHeight}px`;
      }
    }, [value, autoResize]);

    const setMergedRef = (element: HTMLTextAreaElement | null) => {
      internalRef.current = element;
      if (typeof ref === 'function') {
        ref(element);
      } else if (ref) {
        ref.current = element;
      }
    };

    return (
      <div className="w-full flex flex-col space-y-1.5 text-left">
        <div className="flex items-center justify-between px-0.5">
          {label && (
            <label
              htmlFor={textareaId}
              className="text-xs sm:text-[13px] font-semibold text-[var(--md-sys-color-on-surface-variant)] select-none flex items-center gap-1"
            >
              {label}
              {required && (
                <span className="text-[var(--md-sys-color-error)] font-bold" aria-hidden="true">
                  *
                </span>
              )}
            </label>
          )}
          {showCount && maxLength && (
            <span
              className={cn(
                'text-xs font-medium tabular-nums',
                count >= maxLength
                  ? 'text-[var(--md-sys-color-error)] font-semibold'
                  : 'text-[var(--md-sys-color-outline)]'
              )}
            >
              {count}/{maxLength}
            </span>
          )}
        </div>

        <textarea
          ref={setMergedRef}
          id={textareaId}
          disabled={disabled}
          required={required}
          value={value}
          onChange={onChange}
          maxLength={maxLength}
          rows={rows}
          aria-invalid={Boolean(error)}
          aria-describedby={
            error ? errorId : isSuccess && successMessage ? successId : helperText ? helperId : undefined
          }
          className={cn(
            'w-full px-4 py-3 bg-[var(--md-sys-color-surface-container-low)] dark:bg-[var(--md-sys-color-surface-container-high)] border rounded-2xl text-sm text-[var(--md-sys-color-on-surface)] font-normal placeholder:text-[var(--md-sys-color-outline)] transition-all duration-150 ease-out resize-y min-h-[92px] focus:outline-none',
            error
              ? 'border-[var(--md-sys-color-error)] bg-[var(--md-sys-color-error-container)]/35 focus:ring-2 focus:ring-[var(--md-sys-color-error)]/25'
              : isSuccess
              ? 'border-emerald-500 bg-emerald-50/20 dark:bg-emerald-950/20 focus:ring-2 focus:ring-emerald-500/25'
              : 'border-[var(--md-sys-color-outline-variant)] hover:border-[var(--md-sys-color-outline)] focus:bg-[var(--md-sys-color-surface-container-lowest)] dark:focus:bg-[var(--md-sys-color-surface-container-highest)] focus:border-[var(--md-sys-color-primary)] focus:ring-2 focus:ring-[var(--md-sys-color-primary)]/20',
            disabled && 'opacity-50 cursor-not-allowed select-none',
            className
          )}
          {...props}
        />

        {error ? (
          <p id={errorId} className="text-xs text-[var(--md-sys-color-error)] font-medium leading-tight px-1">
            {error}
          </p>
        ) : isSuccess && successMessage ? (
          <p id={successId} className="text-xs text-emerald-700 dark:text-emerald-400 font-medium leading-tight px-1">
            {successMessage}
          </p>
        ) : helperText ? (
          <p id={helperId} className="text-xs text-[var(--md-sys-color-on-surface-variant)] font-normal leading-tight px-1">
            {helperText}
          </p>
        ) : null}
      </div>
    );
  }
);

Textarea.displayName = 'Textarea';
