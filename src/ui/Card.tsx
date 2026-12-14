import React from 'react';
import { cn } from './cn';

export interface CardProps {
  key?: React.Key;
  as?: 'div' | 'section' | 'article' | 'aside';
  variant?: 'surface' | 'glass' | 'subtle';
  interactive?: boolean;
  padding?: 'none' | 'sm' | 'md' | 'lg';
  id?: string;
  className?: string;
  style?: React.CSSProperties;
  children?: React.ReactNode;
}

const variantMap = {
  surface:
    'bg-[var(--pnh-surface)] border border-[var(--pnh-border)] shadow-[var(--pnh-shadow-sm)]',
  glass: 'pnh-glass',
  subtle:
    'bg-[var(--pnh-surface-elevated)] border border-[var(--pnh-border)]',
};

const padMap = {
  none: '',
  sm: 'p-4 sm:p-5',
  md: 'p-5 sm:p-6',
  lg: 'p-6 sm:p-8',
};

export function Card({
  as = 'div',
  variant = 'surface',
  interactive = false,
  padding = 'md',
  className,
  children,
  ...rest
}: CardProps) {
  const Tag = as;
  return (
    <Tag
      {...rest}
      className={cn(
        'rounded-[var(--pnh-radius-lg)] text-[var(--pnh-text)]',
        'transition-[border-color,box-shadow,background-color] duration-[var(--pnh-duration-base)] ease-[var(--pnh-ease)]',
        variantMap[variant],
        padMap[padding],
        interactive && 'hover:border-[var(--pnh-primary)] hover:shadow-[var(--pnh-shadow-md)]',
        className,
      )}
    >
      {children}
    </Tag>
  );
}
