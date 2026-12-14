import React from 'react';
import { Check } from 'lucide-react';
import { cn } from './cn';

export interface CheckboxProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: React.ReactNode;
  description?: React.ReactNode;
}

export function Checkbox({ label, description, className, id, checked, ...rest }: CheckboxProps) {
  return (
    <label
      htmlFor={id}
      className={cn(
        'flex items-start gap-3.5 min-h-[48px] p-4 rounded-[var(--pnh-radius-md)] border cursor-pointer select-none',
        'transition-[background-color,border-color] duration-[var(--pnh-duration-fast)] ease-[var(--pnh-ease)]',
        checked
          ? 'bg-[var(--pnh-surface-muted)] border-[var(--pnh-primary-strong)]'
          : 'bg-[var(--pnh-surface)] border-[var(--pnh-border)] hover:border-[var(--pnh-primary)]',
        rest.disabled && 'opacity-60 cursor-not-allowed',
        className,
      )}
    >
      <span className="relative flex items-center justify-center w-5 h-5 mt-1 shrink-0">
        <input
          id={id}
          type="checkbox"
          checked={checked}
          {...rest}
          className="peer sr-only"
        />
        <span
          aria-hidden="true"
          className={cn(
            'w-5 h-5 rounded-[6px] border flex items-center justify-center transition-colors',
            'peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--pnh-primary-strong)]',
            checked
              ? 'bg-[var(--pnh-btn-bg)] border-[var(--pnh-btn-bg)] text-[var(--pnh-btn-text)]'
              : 'bg-[var(--pnh-surface)] border-[var(--pnh-border)]',
          )}
        >
          {checked && <Check className="w-3.5 h-3.5" strokeWidth={2.4} />}
        </span>
      </span>
      <span className="flex flex-col gap-1 text-start">
        <span className="text-[15px] font-medium text-[var(--pnh-text)] leading-relaxed">{label}</span>
        {description && <span className="text-xs text-[var(--pnh-text-muted)] leading-relaxed">{description}</span>}
      </span>
    </label>
  );
}

export interface RadioProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: React.ReactNode;
  description?: React.ReactNode;
}

export function Radio({ label, description, className, checked, ...rest }: RadioProps) {
  return (
    <label
      className={cn(
        'flex items-center gap-3.5 min-h-[52px] px-4 py-3.5 rounded-[var(--pnh-radius-md)] border cursor-pointer select-none',
        'transition-[background-color,border-color] duration-[var(--pnh-duration-fast)] ease-[var(--pnh-ease)]',
        checked
          ? 'bg-[var(--pnh-surface-muted)] border-[var(--pnh-primary-strong)] shadow-[var(--pnh-shadow-sm)]'
          : 'bg-[var(--pnh-surface)] border-[var(--pnh-border)] hover:border-[var(--pnh-primary)]',
        rest.disabled && 'opacity-60 cursor-not-allowed',
        className,
      )}
    >
      <input type="radio" checked={checked} {...rest} className="sr-only peer" />
      <span
        aria-hidden="true"
        className={cn(
          'w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors',
          'peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--pnh-primary-strong)]',
          checked ? 'border-[var(--pnh-primary-strong)]' : 'border-[var(--pnh-border)]',
        )}
      >
        {checked && <span className="w-2.5 h-2.5 rounded-full bg-[var(--pnh-primary-strong)]" />}
      </span>
      <span className="flex flex-col gap-0.5 text-start">
        <span className="text-[15px] font-medium text-[var(--pnh-text)] leading-relaxed">{label}</span>
        {description && <span className="text-xs text-[var(--pnh-text-muted)]">{description}</span>}
      </span>
    </label>
  );
}

export interface ChoiceOption<T extends string | number> {
  value: T;
  label: React.ReactNode;
  description?: React.ReactNode;
}

export interface ChoiceGroupProps<T extends string | number> {
  name: string;
  legend?: string;
  options: ReadonlyArray<ChoiceOption<T>>;
  value: T | null | undefined;
  onChange: (value: T) => void;
  columns?: 1 | 2;
  className?: string;
}

export function ChoiceGroup<T extends string | number>({
  name,
  legend,
  options,
  value,
  onChange,
  columns = 1,
  className,
}: ChoiceGroupProps<T>) {
  return (
    <fieldset className={cn('border-0 p-0 m-0', className)}>
      {legend && <legend className="sr-only">{legend}</legend>}
      <div
        className={cn(
          'grid gap-3',
          columns === 2 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1',
        )}
      >
        {options.map((opt) => (
          <Radio
            key={String(opt.value)}
            name={name}
            label={opt.label}
            description={opt.description}
            checked={value === opt.value}
            onChange={() => onChange(opt.value)}
          />
        ))}
      </div>
    </fieldset>
  );
}
