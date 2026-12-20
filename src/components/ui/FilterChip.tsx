import type { ButtonHTMLAttributes, ReactNode } from 'react';

interface FilterChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean;
  children: ReactNode;
}

export function FilterChip({
  active = false,
  className = '',
  children,
  ...rest
}: FilterChipProps) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={`shrink-0 cursor-pointer whitespace-nowrap rounded-full px-4 py-2 text-[13px] transition-colors ${
        active
          ? 'bg-[var(--g-primary)] font-bold text-[var(--g-on-primary)]'
          : 'bg-[var(--g-surface-container)] font-semibold text-[var(--g-on-surface)] hover:bg-[var(--g-surface-container-high)]'
      } ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
