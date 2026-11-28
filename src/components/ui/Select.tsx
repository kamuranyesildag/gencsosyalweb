import React from 'react';
import { ChevronDown, Check } from 'lucide-react';
import { cn } from '../../lib/utils';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  helperText?: string;
  error?: string;
  isSuccess?: boolean;
  successMessage?: string;
  options?: SelectOption[];
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  (
    {
      label,
      helperText,
      error,
      isSuccess = false,
      successMessage,
      options,
      className,
      id,
      disabled,
      required,
      children,
      ...props
    },
    ref
  ) => {
    const generatedId = React.useId();
    const selectId = id || generatedId;
    const errorId = `${selectId}-error`;
    const helperId = `${selectId}-helper`;
    const successId = `${selectId}-success`;

    return (
      <div className="w-full flex flex-col space-y-1.5 text-left">
        {label && (
          <label
            htmlFor={selectId}
            className="text-xs sm:text-[13px] font-semibold text-[var(--md-sys-color-on-surface-variant)] select-none flex items-center gap-1 px-0.5"
          >
            {label}
            {required && <span className="text-[var(--md-sys-color-error)] font-bold">*</span>}
          </label>
        )}

        <div className="relative flex items-center">
          <select
            ref={ref}
            id={selectId}
            disabled={disabled}
            required={required}
            aria-invalid={Boolean(error)}
            aria-describedby={
              error ? errorId : isSuccess && successMessage ? successId : helperText ? helperId : undefined
            }
            className={cn(
              'w-full min-h-[46px] appearance-none pl-4 pr-10 py-2.5 bg-[var(--md-sys-color-surface-container-low)] dark:bg-[var(--md-sys-color-surface-container-high)] border rounded-2xl text-sm text-[var(--md-sys-color-on-surface)] font-medium cursor-pointer transition-all duration-150 ease-out focus:outline-none',
              error
                ? 'border-[var(--md-sys-color-error)] bg-[var(--md-sys-color-error-container)]/35 focus:ring-2 focus:ring-[var(--md-sys-color-error)]/25'
                : isSuccess
                ? 'border-emerald-500 bg-emerald-50/30 dark:bg-emerald-950/20 focus:ring-2 focus:ring-emerald-500/25'
                : 'border-[var(--md-sys-color-outline-variant)] hover:border-[var(--md-sys-color-outline)] focus:bg-[var(--md-sys-color-surface-container-lowest)] dark:focus:bg-[var(--md-sys-color-surface-container-highest)] focus:border-[var(--md-sys-color-primary)] focus:ring-2 focus:ring-[var(--md-sys-color-primary)]/20',
              disabled && 'opacity-50 cursor-not-allowed select-none',
              className
            )}
            {...props}
          >
            {options
              ? options.map((opt) => (
                  <option key={opt.value} value={opt.value} disabled={opt.disabled}>
                    {opt.label}
                  </option>
                ))
              : children}
          </select>

          <div className="absolute right-3.5 flex items-center pointer-events-none text-[var(--md-sys-color-on-surface-variant)]">
            {isSuccess ? <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" /> : <ChevronDown className="w-4 h-4" />}
          </div>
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

Select.displayName = 'Select';
