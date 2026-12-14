import React, { useId } from 'react';
import { cn } from './cn';

export interface FieldProps {
  label?: React.ReactNode;
  htmlFor?: string;
  hint?: React.ReactNode;
  error?: React.ReactNode;
  required?: boolean;
  className?: string;
  children: React.ReactNode;
}

export function Field({
  label,
  htmlFor,
  hint,
  error,
  required,
  className,
  children,
}: FieldProps) {
  return (
    <div className={cn('flex flex-col gap-2 text-start', className)}>
      {label && (
        <label
          htmlFor={htmlFor}
          className="text-sm font-semibold text-[var(--pnh-text)] leading-snug"
        >
          {label}
          {required && (
            <span className="ms-1 text-[var(--pnh-accent-strong)]" aria-hidden="true">
              *
            </span>
          )}
        </label>
      )}
      {children}
      {error ? (
        <p role="alert" className="text-xs font-medium text-[var(--pnh-error)] leading-relaxed">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-[var(--pnh-text-muted)] leading-relaxed">{hint}</p>
      ) : null}
    </div>
  );
}

const controlBase =
  'w-full min-h-[46px] rounded-[var(--pnh-radius-md)] border border-[var(--pnh-border)] bg-[var(--pnh-surface)] text-[var(--pnh-text)] px-4 py-2.5 text-[15px] leading-relaxed placeholder:text-[var(--pnh-text-muted)] transition-colors duration-[var(--pnh-duration-fast)] focus:border-[var(--pnh-primary-strong)] focus:outline-none pnh-focus-ring disabled:opacity-60 disabled:cursor-not-allowed';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  hasError?: boolean;
  hintId?: string;
  errorId?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(function Input(
  { hasError, hintId, errorId, className, ...rest },
  ref,
) {
  const describedBy = [rest['aria-describedby'], errorId, hintId].filter(Boolean).join(' ') || undefined;
  return (
    <input
      ref={ref}
      aria-invalid={hasError || undefined}
      aria-describedby={describedBy}
      {...rest}
      className={cn(
        controlBase,
        hasError && 'border-[var(--pnh-error)] focus:border-[var(--pnh-error)]',
        className,
      )}
    />
  );
});

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  hasError?: boolean;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { hasError, className, ...rest },
  ref,
) {
  return (
    <textarea
      ref={ref}
      aria-invalid={hasError || undefined}
      {...rest}
      className={cn(
        controlBase,
        'min-h-[104px] resize-y py-3',
        hasError && 'border-[var(--pnh-error)] focus:border-[var(--pnh-error)]',
        className,
      )}
    />
  );
});

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  hasError?: boolean;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { hasError, className, children, ...rest },
  ref,
) {
  return (
    <select
      ref={ref}
      aria-invalid={hasError || undefined}
      {...rest}
      className={cn(
        controlBase,
        'cursor-pointer',
        hasError && 'border-[var(--pnh-error)] focus:border-[var(--pnh-error)]',
        className,
      )}
    >
      {children}
    </select>
  );
});

export function useFieldIds(explicitId?: string) {
  const generated = useId();
  const id = explicitId || generated;
  return {
    id,
    hintId: `${id}-hint`,
    errorId: `${id}-error`,
  };
}
