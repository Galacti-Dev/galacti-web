import { Search, Star } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Card } from '../components/ui/Card';
import { FilterChip } from '../components/ui/FilterChip';
import { PillTabs } from '../components/ui/PillTabs';
import catalogRaw from '../data/catalog.json';
import type { CatalogItem } from '../types';

type CatalogTab = 'katalog' | 'dziennik';
type CatalogFilter = 'visible' | 'Messier' | 'Caldwell' | 'SolarSystem' | 'favorites';

const catalogItems = catalogRaw as CatalogItem[];

export function CatalogsPage() {
  const [tab, setTab] = useState<CatalogTab>('katalog');
  const [filter, setFilter] = useState<CatalogFilter>('Messier');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return catalogItems.filter((item) => {
      if (filter === 'Messier' && item.catalog !== 'Messier') return false;
      if (filter === 'Caldwell' && item.catalog !== 'Caldwell') return false;
      if (filter === 'SolarSystem' && item.catalog !== 'SolarSystem') return false;
      if (filter === 'favorites' && !item.defaultFavorite) return false;
      if (q) {
        return (
          item.id.toLowerCase().includes(q) ||
          item.name.toLowerCase().includes(q) ||
          item.constellation.toLowerCase().includes(q) ||
          item.objectType.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [filter, query]);

  return (
    <div className="space-y-4">
      <PillTabs
        ariaLabel="Sekcje Katalogi"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'katalog', label: 'Katalog Obiektów' },
          { value: 'dziennik', label: 'Dziennik Obserwacji' },
        ]}
      />

      {tab === 'katalog' ? (
        <>
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2 text-[var(--g-on-surface-variant)]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Szukaj obiektu (np. M45, Orion, Jowisz)..."
              aria-label="Szukaj obiektu"
              className="h-12 w-full rounded-full bg-[var(--g-surface-container)] pr-4 pl-12 text-[15px] text-[var(--g-on-surface)] placeholder:text-[var(--g-on-surface-variant)] outline-none focus:ring-2 focus:ring-[var(--g-outline)]"
            />
          </div>

          <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
            <FilterChip
              active={filter === 'visible'}
              onClick={() => setFilter('visible')}
            >
              Widoczne teraz
            </FilterChip>
            <FilterChip
              active={filter === 'Messier'}
              onClick={() => setFilter('Messier')}
            >
              Messier
            </FilterChip>
            <FilterChip
              active={filter === 'Caldwell'}
              onClick={() => setFilter('Caldwell')}
            >
              Caldwell
            </FilterChip>
            <FilterChip
              active={filter === 'SolarSystem'}
              onClick={() => setFilter('SolarSystem')}
            >
              Układ słoneczny
            </FilterChip>
            <FilterChip
              active={filter === 'favorites'}
              onClick={() => setFilter('favorites')}
            >
              Ulubione
            </FilterChip>
          </div>

          <p className="font-mono-tabular text-[12px] text-[var(--g-on-surface-variant)]">
            {filtered.length} / {catalogItems.length} obiektów (efemerydy Alt/Az i wykresy w Etapie 4)
          </p>

          <div className="space-y-3">
            {filtered.slice(0, 12).map((item) => (
              <Card
                key={item.id}
                variant="list"
                className="flex items-center gap-3.5 px-4 py-3.5"
              >
                <div className="font-mono-tabular flex h-12 w-14 shrink-0 items-center justify-center rounded-[14px] bg-[var(--g-surface-container-high)] text-[14px] font-semibold text-[var(--g-on-surface)]">
                  {item.id}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[16px] font-bold text-[var(--g-on-surface)]">
                    {item.name}
                  </p>
                  <p className="truncate text-[13px] text-[var(--g-on-surface-variant)]">
                    {item.objectType} • {item.constellation}
                  </p>
                </div>
                <div className="hidden shrink-0 text-right sm:block">
                  <p className="font-mono-tabular text-[13px] text-[var(--g-on-surface)]">
                    {item.magnitude.toFixed(1)} mag
                  </p>
                  <p className="text-[11px] text-[var(--g-on-surface-variant)]">
                    RA {item.raHours.toFixed(1)}h
                  </p>
                </div>
                <Star
                  className={`h-5 w-5 shrink-0 ${
                    item.defaultFavorite
                      ? 'fill-[var(--g-on-surface)] text-[var(--g-on-surface)]'
                      : 'text-[var(--g-on-surface-variant)]'
                  }`}
                />
              </Card>
            ))}
          </div>
        </>
      ) : (
        <Card variant="card" className="p-6">
          <h2 className="text-[18px] font-bold text-[var(--g-on-surface)]">
            Dziennik Obserwacji
          </h2>
          <p className="mt-2 text-[14px] text-[var(--g-on-surface-variant)]">
            Pełny dziennik obserwacji z zapisem w localStorage (dodawanie, edycja, filtrowanie, eksport JSON) zostanie wdrożony w Etapie 4.
          </p>
        </Card>
      )}
    </div>
  );
}
