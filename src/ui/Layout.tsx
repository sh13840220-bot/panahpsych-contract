import React from 'react';
import { cn } from './cn';

export function Container({
  className,
  children,
  size = 'lg',
}: {
  className?: string;
  children: React.ReactNode;
  size?: 'sm' | 'md' | 'lg';
}) {
  const widths = {
    sm: 'max-w-2xl',
    md: 'max-w-4xl',
    lg: 'max-w-[1200px]',
  }[size];
  return (
    <div className={cn('w-full mx-auto px-4 sm:px-6 lg:px-8', widths, className)}>
      {children}
    </div>
  );
}

export function Section({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return <section className={cn('py-8 sm:py-12', className)}>{children}</section>;
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  className,
}: {
  eyebrow?: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex flex-col sm:flex-row sm:items-end justify-between gap-4 text-start',
        className,
      )}
    >
      <div className="space-y-2 min-w-0">
        {eyebrow && (
          <div className="text-xs font-semibold text-[var(--pnh-primary-text)]">{eyebrow}</div>
        )}
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--pnh-text)] leading-snug">
          {title}
        </h1>
        {description && (
          <p className="text-sm sm:text-base text-[var(--pnh-text-muted)] leading-relaxed max-w-2xl">
            {description}
          </p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-3 shrink-0">{actions}</div>}
    </div>
  );
}

export interface DataListColumn<T> {
  key: string;
  header: React.ReactNode;
  render: (row: T) => React.ReactNode;
}

export function DataList<T>({
  rows,
  columns,
  rowKey,
  renderMobileCard,
  className,
}: {
  rows: ReadonlyArray<T>;
  columns: ReadonlyArray<DataListColumn<T>>;
  rowKey: (row: T) => string;
  renderMobileCard?: (row: T) => React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('w-full', className)}>
      <div className="hidden md:block overflow-x-auto rounded-[var(--pnh-radius-lg)] border border-[var(--pnh-border)] bg-[var(--pnh-surface)]">
        <table className="w-full text-start border-collapse text-sm">
          <thead>
            <tr className="border-b border-[var(--pnh-divider)] bg-[var(--pnh-surface-elevated)]">
              {columns.map((col) => (
                <th
                  key={col.key}
                  className="px-4 py-3 text-start font-bold text-[var(--pnh-text)]"
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={rowKey(row)}
                className="border-b border-[var(--pnh-divider)] last:border-b-0 hover:bg-[var(--pnh-surface-elevated)]/60"
              >
                {columns.map((col) => (
                  <td key={col.key} className="px-4 py-3.5 text-[var(--pnh-text)]">
                    {col.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid gap-3 md:hidden">
        {rows.map((row) =>
          renderMobileCard ? (
            <React.Fragment key={rowKey(row)}>{renderMobileCard(row)}</React.Fragment>
          ) : (
            <div
              key={rowKey(row)}
              className="p-4 rounded-[var(--pnh-radius-md)] border border-[var(--pnh-border)] bg-[var(--pnh-surface)] space-y-2 text-start"
            >
              {columns.map((col) => (
                <div key={col.key} className="flex items-start justify-between gap-3 text-sm">
                  <span className="text-[var(--pnh-text-muted)] font-medium">{col.header}</span>
                  <span className="text-[var(--pnh-text)] text-end">{col.render(row)}</span>
                </div>
              ))}
            </div>
          ),
        )}
      </div>
    </div>
  );
}
