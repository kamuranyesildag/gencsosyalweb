import React from 'react';
import { X, Check } from 'lucide-react';
import { cn } from '../../lib/utils';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  helperText?: string;
  error?: string;
  isSuccess?: boolean;
  successMessage?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  clearable?: boolean;
  onClear?: () => void;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  (
    {
      label,
      helperText,
      error,
      isSuccess = false,
      successMessage,
      leftIcon,
      rightIcon,
      clearable = false,
      onClear,
      className,
      id,
      disabled,
      required,
      value,
      onChange,
      ...props
    },
    ref
  ) => {
    const generatedId = React.useId();
    const inputId = id || generatedId;
    const errorId = `${inputId}-error`;
    const helperId = `${inputId}-helper`;
    const successId = `${inputId}-success`;

    const hasValue = value !== undefined && value !== '' && value !== null;

    return (
      <div className="w-full flex flex-col space-y-1.5 text-left">
        {label && (
          <label
            htmlFor={inputId}
            className="text-xs sm:text-[13px] font-semibold text-[var(--md-sys-color-on-surface-variant)] select-none flex items-center gap-1 px-0.5"
          >
            {label}
            {required && (
              <span className="text-[var(--md-sys-color-error)] font-bold" aria-hidden="true">
                *
              </span>
            )}
          </label>
        )}

        <div className="relative flex items-center">
          {leftIcon && (
            <div className="absolute left-3.5 flex items-center pointer-events-none text-[var(--md-sys-color-on-surface-variant)]">
              {leftIcon}
            </div>
          )}

          <input
            ref={ref}
            id={inputId}
            disabled={disabled}
            required={required}
            value={value}
            onChange={onChange}
            aria-invalid={Boolean(error)}
            aria-describedby={
              error ? errorId : isSuccess && successMessage ? successId : helperText ? helperId : undefined
            }
            className={cn(
              'w-full min-h-[46px] px-4 py-2.5 bg-[var(--md-sys-color-surface-container-low)] dark:bg-[var(--md-sys-color-surface-container-high)] border rounded-2xl text-sm text-[var(--md-sys-color-on-surface)] font-normal placeholder:text-[var(--md-sys-color-outline)] transition-all duration-150 ease-out focus:outline-none',
              leftIcon ? 'pl-11' : 'pl-4',
              rightIcon || (clearable && hasValue) || isSuccess ? 'pr-11' : 'pr-4',
              error
                ? 'border-[var(--md-sys-color-error)] bg-[var(--md-sys-color-error-container)]/35 focus:ring-2 focus:ring-[var(--md-sys-color-error)]/25'
                : isSuccess
                ? 'border-emerald-500 bg-emerald-50/30 dark:bg-emerald-950/20 focus:ring-2 focus:ring-emerald-500/25'
                : 'border-[var(--md-sys-color-outline-variant)] hover:border-[var(--md-sys-color-outline)] focus:bg-[var(--md-sys-color-surface-container-lowest)] dark:focus:bg-[var(--md-sys-color-surface-container-highest)] focus:border-[var(--md-sys-color-primary)] focus:ring-2 focus:ring-[var(--md-sys-color-primary)]/20',
              disabled && 'opacity-50 cursor-not-allowed select-none',
              className
            )}
            {...props}
          />

          {clearable && hasValue && !disabled && (
            <button
              type="button"
              onClick={onClear}
              aria-label="Metni temizle"
              className="absolute right-3 p-1.5 rounded-full text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-on-surface)]/10 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}

          {isSuccess && !rightIcon && !(clearable && hasValue) && (
            <div className="absolute right-3.5 flex items-center pointer-events-none text-emerald-600 dark:text-emerald-400">
              <Check className="w-4 h-4" />
            </div>
          )}

          {rightIcon && (!clearable || !hasValue) && !isSuccess && (
            <div className="absolute right-3.5 flex items-center pointer-events-none text-[var(--md-sys-color-on-surface-variant)]">
              {rightIcon}
            </div>
          )}
        </div>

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

Input.displayName = 'Input';
