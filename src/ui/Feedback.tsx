import React from 'react';
import { AlertCircle, CheckCircle2, Info, AlertTriangle } from 'lucide-react';
import { cn } from './cn';

export type AlertTone = 'info' | 'success' | 'warning' | 'error';

const alertStyles: Record<AlertTone, string> = {
  info: 'bg-[var(--pnh-info-bg)] text-[var(--pnh-info)] border-[var(--pnh-info-border)]',
  success: 'bg-[var(--pnh-success-bg)] text-[var(--pnh-success)] border-[var(--pnh-success-border)]',
  warning: 'bg-[var(--pnh-warning-bg)] text-[var(--pnh-warning)] border-[var(--pnh-warning-border)]',
  error: 'bg-[var(--pnh-error-bg)] text-[var(--pnh-error)] border-[var(--pnh-error-border)]',
};

const alertIcons: Record<AlertTone, React.ComponentType<{ className?: string }>> = {
  info: Info,
  success: CheckCircle2,
  warning: AlertTriangle,
  error: AlertCircle,
};

export interface AlertProps {
  tone?: AlertTone;
  title?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
  children?: React.ReactNode;
}

export function Alert({
  tone = 'info',
  title,
  action,
  className,
  children,
  ...rest
}: AlertProps) {
  const Icon = alertIcons[tone];
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      {...rest}
      className={cn(
        'flex items-start gap-3 p-4 rounded-[var(--pnh-radius-md)] border text-sm leading-relaxed text-start',
        alertStyles[tone],
        className,
      )}
    >
      <Icon className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
      <div className="flex-1 min-w-0">
        {title && <p className="font-bold mb-1">{title}</p>}
        <div>{children}</div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function Toast(props: AlertProps) {
  return (
    <Alert
      {...props}
      className={cn('shadow-[var(--pnh-shadow-md)]', props.className)}
    />
  );
}

export function Skeleton({
  className,
}: {
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'animate-pulse rounded-[var(--pnh-radius-sm)] bg-[var(--pnh-surface-muted)]',
        className,
      )}
    />
  );
}

export interface EmptyStateProps {
  icon?: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center text-center px-6 py-10 rounded-[var(--pnh-radius-lg)] border border-dashed border-[var(--pnh-border)] bg-[var(--pnh-surface-elevated)]',
        className,
      )}
    >
      {icon && (
        <div className="w-12 h-12 rounded-full bg-[var(--pnh-surface-muted)] text-[var(--pnh-primary-text)] flex items-center justify-center mb-4">
          {icon}
        </div>
      )}
      <h3 className="text-base font-bold text-[var(--pnh-text)]">{title}</h3>
      {description && (
        <p className="mt-1.5 text-sm text-[var(--pnh-text-muted)] max-w-md leading-relaxed">
          {description}
        </p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
