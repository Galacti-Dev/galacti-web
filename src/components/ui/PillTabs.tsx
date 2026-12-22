import { useEffect, useRef } from 'react';

export interface PillTabOption<T extends string> {
  value: T;
  label: string;
}

interface PillTabsProps<T extends string> {
  options: PillTabOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel?: string;
  className?: string;
}

export function PillTabs<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  className = '',
}: PillTabsProps<T>) {
  const listRef = useRef<HTMLDivElement>(null);

  // On narrow screens the tabs scroll sideways, so the active one has to be brought into view
  useEffect(() => {
    const list = listRef.current;
    const active = list?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!list || !active || list.scrollWidth <= list.clientWidth) return;
    list.scrollLeft = active.offsetLeft - (list.clientWidth - active.offsetWidth) / 2;
  }, [value]);

  return (
    <div
      ref={listRef}
      role="tablist"
      aria-label={ariaLabel}
      className={`no-scrollbar relative flex w-full items-center overflow-x-auto rounded-full bg-[var(--g-surface-container)] ${className}`}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.value)}
            className={`flex-1 cursor-pointer whitespace-nowrap rounded-full px-1.5 py-2.5 text-[12px] transition-colors sm:px-3 sm:py-3 sm:text-[13px] ${
              active
                ? 'bg-[var(--g-primary)] font-bold text-[var(--g-on-primary)]'
                : 'font-semibold text-[var(--g-on-surface-variant)] hover:text-[var(--g-on-surface)]'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
