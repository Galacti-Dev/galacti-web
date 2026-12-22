import { ArrowUpRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useNgcQuery } from '../../hooks/useNgcCatalog';
import type { CatalogComputedItem } from '../../lib/astro/catalog';
import {
  NGC_GROUP_LABELS,
  NGC_PAGE_SIZE,
  spacedNgcId,
  type NgcGroup,
} from '../../lib/astro/ngc';
import { Card } from '../ui/Card';
import { FilterChip } from '../ui/FilterChip';
import { Skeleton } from '../ui/Skeleton';
import { CatalogRow } from './CatalogRow';
import { OpenNgcCredit } from './OpenNgcCredit';

interface NgcListProps {
  query: string;
  nowMs: number;
  lat: number;
  lon: number;
  isFavorite: (id: string) => boolean;
  onToggleFavorite: (id: string) => void;
  onSelect: (entry: CatalogComputedItem) => void;
}

const SELECT_CLASS =
  'h-10 w-full min-w-0 rounded-full border border-[var(--g-outline-variant)] bg-[var(--g-surface-container)] px-3 text-[13px] text-[var(--g-on-surface)] outline-none focus:border-[var(--g-primary)]';

const MAGNITUDE_LIMITS = [6, 8, 10];

/** NGC/IC section of the catalog: own filters, brightest first, 50 rows at a time. */
export function NgcList({
  query,
  nowMs,
  lat,
  lon,
  isFavorite,
  onToggleFavorite,
  onSelect,
}: NgcListProps) {
  const [group, setGroup] = useState<NgcGroup | null>(null);
  const [constellation, setConstellation] = useState<string | null>(null);
  const [maxMag, setMaxMag] = useState<number | null>(null);
  const [visibleNow, setVisibleNow] = useState(false);
  const [limit, setLimit] = useState(NGC_PAGE_SIZE);

  useEffect(() => {
    setLimit(NGC_PAGE_SIZE);
  }, [query, group, constellation, maxMag, visibleNow]);

  const { result, error } = useNgcQuery(
    { query, group, constellation, maxMag, visibleNow, ids: null },
    nowMs,
    lat,
    lon,
    limit,
  );

  return (
    <section aria-label="Katalog NGC/IC" className="space-y-3">
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        <select
          aria-label="Typ obiektu"
          value={group ?? ''}
          onChange={(e) => setGroup((e.target.value || null) as NgcGroup | null)}
          className={SELECT_CLASS}
        >
          <option value="">Każdy typ</option>
          {Object.entries(NGC_GROUP_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>

        <select
          aria-label="Gwiazdozbiór"
          value={constellation ?? ''}
          onChange={(e) => setConstellation(e.target.value || null)}
          className={SELECT_CLASS}
        >
          <option value="">Każdy gwiazdozbiór</option>
          {(result?.constellations ?? []).map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>

        <select
          aria-label="Jasność"
          value={maxMag ?? ''}
          onChange={(e) => setMaxMag(e.target.value ? Number(e.target.value) : null)}
          className={SELECT_CLASS}
        >
          <option value="">Każda jasność</option>
          {MAGNITUDE_LIMITS.map((mag) => (
            <option key={mag} value={mag}>
              do {mag} mag
            </option>
          ))}
        </select>

        <FilterChip
          active={visibleNow}
          onClick={() => setVisibleNow((v) => !v)}
          className="h-10 w-full"
        >
          Widoczne teraz
        </FilterChip>
      </div>

      {result?.redirect && (
        <Link
          to={`/katalogi/${encodeURIComponent(result.redirect.to)}`}
          className="flex items-center justify-between gap-3 rounded-[20px] bg-[var(--g-surface-container-high)] px-4 py-3 text-[14px] font-semibold text-[var(--g-on-surface)] transition-colors hover:bg-[var(--g-surface-container-highest)]"
        >
          <span>
            {spacedNgcId(result.redirect.from)} to {spacedNgcId(result.redirect.to)} w katalogu
            Galacti
          </span>
          <ArrowUpRight className="h-4 w-4 shrink-0" />
        </Link>
      )}

      {error ? (
        <Card variant="card" className="p-6 text-center" role="alert">
          <p className="text-[15px] font-semibold text-[var(--g-on-surface)]">{error}</p>
          <p className="mt-1 text-[13px] text-[var(--g-on-surface-variant)]">
            Odśwież stronę, żeby spróbować ponownie.
          </p>
        </Card>
      ) : !result ? (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2" aria-busy="true">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="h-[76px] w-full rounded-[20px]" />
          ))}
        </div>
      ) : (
        <>
          <p role="status" className="px-1 text-[13px] text-[var(--g-on-surface-variant)]">
            Znalezione obiekty: {result.total}. Od najjaśniejszych, na końcu te, które tu nie
            wschodzą.
          </p>

          {result.total === 0 && !result.redirect && (
            <Card variant="card" className="p-6 text-center">
              <p className="text-[15px] font-semibold text-[var(--g-on-surface)]">
                Brak obiektów spełniających kryteria
              </p>
              <p className="mt-1 text-[13px] text-[var(--g-on-surface-variant)]">
                Katalog obejmuje obiekty do 12 mag. Zmień filtry lub wyszukiwaną frazę.
              </p>
            </Card>
          )}

          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {result.entries.map((entry) => (
              <CatalogRow
                key={entry.item.id}
                entry={entry}
                favorite={isFavorite(entry.item.id)}
                onToggleFavorite={onToggleFavorite}
                onSelect={onSelect}
              />
            ))}
          </div>

          {result.total > result.entries.length && (
            <button
              type="button"
              onClick={() => setLimit((n) => n + NGC_PAGE_SIZE)}
              className="h-11 w-full cursor-pointer rounded-full bg-[var(--g-surface-container-high)] text-[14px] font-semibold text-[var(--g-on-surface)] transition-colors hover:bg-[var(--g-surface-container-highest)]"
            >
              Pokaż więcej ({result.entries.length} z {result.total})
            </button>
          )}
        </>
      )}

      <OpenNgcCredit />
    </section>
  );
}
