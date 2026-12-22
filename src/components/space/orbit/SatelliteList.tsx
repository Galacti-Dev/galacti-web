import { ChevronDown } from 'lucide-react';
import { useState } from 'react';
import { GROUP_LABELS, type OrbitCatalog, type SatGroup } from '../../../lib/orbit/catalog';
import { Card } from '../../ui/Card';

const PAGE_SIZE = 50;

interface SatelliteListProps {
  catalog: OrbitCatalog;
  groups: Uint8Array;
  indexes: number[];
  selectedIndex: number | null;
  open: boolean;
  onToggle: () => void;
  onSelect: (index: number) => void;
}

export function SatelliteList({
  catalog,
  groups,
  indexes,
  selectedIndex,
  open,
  onToggle,
  onSelect,
}: SatelliteListProps) {
  const [limit, setLimit] = useState(PAGE_SIZE);
  return (
    <Card variant="card" className="overflow-hidden">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="orbit-list"
        onClick={onToggle}
        className="flex w-full cursor-pointer items-center justify-between px-5 py-4 text-[14px] font-bold text-[var(--g-on-surface)]"
      >
        Lista obiektów
        <ChevronDown className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      <div id="orbit-list" hidden={!open}>
        {open && (
          <div className="max-h-[420px] overflow-y-auto border-t border-[var(--g-outline-variant)] px-2 py-2">
            {indexes.length === 0 && (
              <p className="px-3 py-3 text-[13px] text-[var(--g-on-surface-variant)]">
                Brak obiektów dla tego filtra i wyszukiwania.
              </p>
            )}
            <ul>
              {indexes.slice(0, limit).map((i) => (
                <li key={catalog.noradIds[i]}>
                  <button
                    type="button"
                    aria-pressed={i === selectedIndex}
                    onClick={() => onSelect(i)}
                    className={`flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 rounded-[14px] px-3 py-2 text-left ${
                      i === selectedIndex
                        ? 'bg-[var(--g-surface-container-highest)]'
                        : 'hover:bg-[var(--g-surface-container-high)]'
                    }`}
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-[13px] font-semibold text-[var(--g-on-surface)]">
                        {catalog.names[i]}
                      </span>
                      <span className="block text-[11px] text-[var(--g-on-surface-variant)]">
                        {GROUP_LABELS[groups[i] as SatGroup]}
                      </span>
                    </span>
                    <span className="font-mono-tabular shrink-0 text-[12px] text-[var(--g-on-surface-variant)]">
                      {catalog.noradIds[i]}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            {indexes.length > limit && (
              <button
                type="button"
                onClick={() => setLimit((value) => value + PAGE_SIZE)}
                className="mt-1 min-h-11 w-full cursor-pointer rounded-[14px] text-[13px] font-semibold text-[var(--g-on-surface)] hover:bg-[var(--g-surface-container-high)]"
              >
                Pokaż więcej
              </button>
            )}
          </div>
        )}
      </div>
    </Card>
  );
}
