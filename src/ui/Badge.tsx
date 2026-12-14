import React from 'react';
import { cn } from './cn';

export type BadgeTone =
  | 'neutral'
  | 'primary'
  | 'accent'
  | 'success'
  | 'warning'
  | 'error'
  | 'info'
  | 'confirmed'
  | 'pending'
  | 'cancelled';

const toneClasses: Record<BadgeTone, string> = {
  neutral:
    'bg-[var(--pnh-surface-muted)] text-[var(--pnh-text)] border-[var(--pnh-border)]',
  primary:
    'bg-[var(--pnh-surface-muted)] text-[var(--pnh-primary-text)] border-[var(--pnh-primary)]',
  accent:
    'bg-[var(--pnh-warning-bg)] text-[var(--pnh-accent-strong)] border-[var(--pnh-warning-border)]',
  success:
    'bg-[var(--pnh-success-bg)] text-[var(--pnh-success)] border-[var(--pnh-success-border)]',
  warning:
    'bg-[var(--pnh-warning-bg)] text-[var(--pnh-warning)] border-[var(--pnh-warning-border)]',
  error:
    'bg-[var(--pnh-error-bg)] text-[var(--pnh-error)] border-[var(--pnh-error-border)]',
  info:
    'bg-[var(--pnh-info-bg)] text-[var(--pnh-info)] border-[var(--pnh-info-border)]',
  confirmed:
    'bg-[var(--pnh-success-bg)] text-[var(--pnh-success)] border-[var(--pnh-success-border)]',
  pending:
    'bg-[var(--pnh-warning-bg)] text-[var(--pnh-warning)] border-[var(--pnh-warning-border)]',
  cancelled:
    'bg-[var(--pnh-surface-muted)] text-[var(--pnh-text-muted)] border-[var(--pnh-border)]',
};

export interface BadgeProps {
  tone?: BadgeTone;
  className?: string;
  children?: React.ReactNode;
}

export function Badge({ tone = 'neutral', className, children, ...rest }: BadgeProps) {
  return (
    <span
      {...rest}
      className={cn(
        'inline-flex items-center gap-1.5 px-3 py-1 rounded-[var(--pnh-radius-pill)] border text-xs font-semibold leading-snug whitespace-nowrap',
        toneClasses[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function StatusPill({
  tone = 'neutral',
  dot = true,
  className,
  children,
  ...rest
}: BadgeProps & { dot?: boolean }) {
  return (
    <Badge tone={tone} className={className} {...rest}>
      {dot && (
        <span
          aria-hidden="true"
          className="w-1.5 h-1.5 rounded-full bg-current shrink-0 opacity-85"
        />
      )}
      {children}
    </Badge>
  );
}
