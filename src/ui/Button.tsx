import React from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from './cn';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'link';
export type ButtonSize = 'sm' | 'md' | 'lg';

type BaseProps = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
  className?: string;
  children?: React.ReactNode;
};

export type ButtonProps<T extends React.ElementType = 'button'> = BaseProps & {
  as?: T;
} & Omit<React.ComponentPropsWithoutRef<T>, keyof BaseProps | 'as'>;

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-[var(--pnh-btn-bg)] text-[var(--pnh-btn-text)] border border-transparent shadow-[var(--pnh-shadow-sm)] hover:opacity-92',
  secondary:
    'bg-[var(--pnh-surface)] text-[var(--pnh-text)] border border-[var(--pnh-border)] hover:border-[var(--pnh-primary)] hover:bg-[var(--pnh-surface-elevated)]',
  ghost:
    'bg-transparent text-[var(--pnh-text)] border border-transparent hover:bg-[var(--pnh-surface-muted)]',
  link:
    'bg-transparent text-[var(--pnh-primary-text)] border border-transparent underline-offset-4 hover:underline px-1 min-h-[44px]',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'min-h-[44px] px-4 py-2 text-sm gap-2 rounded-[var(--pnh-radius-pill)]',
  md: 'min-h-[46px] px-6 py-2.5 text-[15px] gap-2.5 rounded-[var(--pnh-radius-pill)]',
  lg: 'min-h-[52px] px-7 py-3 text-base gap-3 rounded-[var(--pnh-radius-pill)]',
};

export function Button<T extends React.ElementType = 'button'>({
  as,
  variant = 'primary',
  size = 'md',
  loading = false,
  fullWidth = false,
  className,
  children,
  ...rest
}: ButtonProps<T>) {
  const Component = (as || 'button') as React.ElementType;
  const isNativeButton = Component === 'button';
  const restProps = rest as Record<string, unknown>;
  const disabled = Boolean(restProps.disabled) || loading;

  return (
    <Component
      {...(isNativeButton ? { type: restProps.type || 'button', disabled } : { 'aria-disabled': disabled || undefined })}
      {...rest}
      className={cn(
        'inline-flex items-center justify-center font-semibold leading-snug select-none cursor-pointer',
        'transition-[opacity,background-color,border-color,transform] duration-[var(--pnh-duration-fast)] ease-[var(--pnh-ease)]',
        'pnh-focus-ring disabled:opacity-55 disabled:cursor-not-allowed',
        variant !== 'link' ? sizeClasses[size] : 'text-sm font-semibold',
        variantClasses[variant],
        fullWidth && 'w-full',
        className,
      )}
    >
      {loading && <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />}
      {children}
    </Component>
  );
}

export interface IconButtonProps {
  label: string;
  variant?: 'surface' | 'ghost' | 'primary';
  size?: 'sm' | 'md';
  type?: 'button' | 'submit' | 'reset';
  disabled?: boolean;
  onClick?: React.MouseEventHandler<HTMLButtonElement>;
  className?: string;
  children?: React.ReactNode;
  'aria-expanded'?: boolean;
  'aria-pressed'?: boolean;
}

export function IconButton({
  label,
  variant = 'surface',
  size = 'md',
  className,
  children,
  type = 'button',
  ...rest
}: IconButtonProps) {
  const styles = {
    surface:
      'bg-[var(--pnh-surface)] text-[var(--pnh-text)] border border-[var(--pnh-border)] hover:border-[var(--pnh-primary)]',
    ghost:
      'bg-transparent text-[var(--pnh-text)] border border-transparent hover:bg-[var(--pnh-surface-muted)]',
    primary:
      'bg-[var(--pnh-btn-bg)] text-[var(--pnh-btn-text)] border border-transparent hover:opacity-92',
  }[variant];

  const dims = size === 'sm' ? 'w-11 h-11' : 'w-12 h-12';

  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      {...rest}
      className={cn(
        'inline-flex items-center justify-center rounded-full shrink-0 cursor-pointer',
        'transition-[background-color,border-color,opacity] duration-[var(--pnh-duration-fast)] ease-[var(--pnh-ease)]',
        'pnh-focus-ring disabled:opacity-50 disabled:cursor-not-allowed',
        dims,
        styles,
        className,
      )}
    >
      {children}
    </button>
  );
}
