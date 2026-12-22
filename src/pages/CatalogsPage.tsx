import { Search } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CatalogRow } from '../components/catalogs/CatalogRow';
import { CatalogTabs } from '../components/catalogs/CatalogTabs';
import { JournalTab } from '../components/catalogs/JournalTab';
import { NgcList } from '../components/catalogs/NgcList';
import { ObjectDetailModal } from '../components/catalogs/ObjectDetailModal';
import { Card } from '../components/ui/Card';
import { FilterChip } from '../components/ui/FilterChip';
import aliasesRaw from '../data/aliases.json';
import catalogRaw from '../data/catalog.json';
import { useFavorites } from '../hooks/useFavorites';
import { useLocation } from '../hooks/useLocation';
import { useNgcLookup, useNgcQuery } from '../hooks/useNgcCatalog';
import { useNow } from '../hooks/useNow';
import {
  computeCatalogBatch,
  computeNightWindowBounds,
  type CatalogComputedItem,
} from '../lib/astro/catalog';
import { normalizeNgcId, type NgcFilters } from '../lib/astro/ngc';
import { findCatalogItemById, matchesCatalogQuery } from '../lib/astro/objectInfo';
import type { CatalogItem } from '../types';

type CatalogTab = 'katalog' | 'dziennik';
type CatalogFilter = 'visible' | 'Messier' | 'Caldwell' | 'NGC' | 'SolarSystem' | 'favorites';

const catalogItems = catalogRaw as CatalogItem[];
const aliasesMap = aliasesRaw as Record<string, string[]>;

function isValidFilter(value: string | null): value is CatalogFilter {
  return (
    value === 'visible' ||
    value === 'Messier' ||
    value === 'Caldwell' ||
    value === 'NGC' ||
    value === 'SolarSystem' ||
    value === 'favorites'
  );
}

export function CatalogsPage() {
  const [searchParams] = useSearchParams();
  const { location } = useLocation();
  const { favoriteIds, isFavorite, toggleFavorite } = useFavorites();

  const initialTab = searchParams.get('tab') === 'dziennik' ? 'dziennik' : 'katalog';
  const rawFilter = searchParams.get('filter');
  const initialFilter: CatalogFilter = isValidFilter(rawFilter) ? rawFilter : 'visible';

  const [tab, setTab] = useState<CatalogTab>(initialTab);
  const [filter, setFilter] = useState<CatalogFilter>(initialFilter);
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedNgc, setSelectedNgc] = useState<CatalogComputedItem | null>(null);
  const [prefillObject, setPrefillObject] = useState<{ id: string; name: string } | null>(() => {
    const objParam = searchParams.get('object');
    const found = findCatalogItemById(catalogItems, objParam ?? undefined);
    return found ? { id: found.id, name: found.name } : null;
  });
  const now = useNow(60_000);

  useEffect(() => {
    const t = searchParams.get('tab');
    if (t === 'dziennik' || t === 'katalog') setTab(t);
    const f = searchParams.get('filter');
    if (isValidFilter(f)) setFilter(f);
    const obj = searchParams.get('object');
    if (obj) {
      const found = findCatalogItemById(catalogItems, obj);
      if (found) setPrefillObject({ id: found.id, name: found.name });
    }
  }, [searchParams]);

  // "Dodaj do dziennika" on an NGC/IC page: the object comes from the worker
  const objectParam = searchParams.get('object');
  const ngcParam = findCatalogItemById(catalogItems, objectParam ?? undefined)
    ? null
    : normalizeNgcId(objectParam);
  const ngcLookup = useNgcLookup(ngcParam);
  const ngcPrefill = ngcLookup.status === 'found' ? ngcLookup.item : null;
  useEffect(() => {
    if (ngcPrefill) setPrefillObject({ id: ngcPrefill.id, name: ngcPrefill.name });
  }, [ngcPrefill]);

  const minuteBucket = Math.floor(now.getTime() / 60_000);

  const ngcFavoriteFilters = useMemo((): NgcFilters | null => {
    const ids = favoriteIds.filter((id) => normalizeNgcId(id) !== null);
    if (filter !== 'favorites' || ids.length === 0) return null;
    return { query, group: null, constellation: null, maxMag: null, visibleNow: false, ids };
  }, [favoriteIds, filter, query]);
  const { result: ngcFavorites } = useNgcQuery(
    ngcFavoriteFilters,
    minuteBucket * 60_000,
    location.lat,
    location.lon,
    favoriteIds.length,
  );

  const computedCatalog = useMemo(() => {
    const refDate = new Date(minuteBucket * 60_000);
    const { start, end } = computeNightWindowBounds(refDate, location.lat, location.lon);
    return computeCatalogBatch(catalogItems, refDate, location.lat, location.lon, start, end, 25);
  }, [minuteBucket, location.lat, location.lon]);

  const filtered = useMemo(() => {
    const list = computedCatalog.filter((entry) => {
      const { item, horizontal } = entry;
      if (filter === 'visible' && horizontal.altitudeDeg <= 0) return false;
      if (filter === 'Messier' && item.catalog !== 'Messier') return false;
      if (filter === 'Caldwell' && item.catalog !== 'Caldwell') return false;
      if (filter === 'SolarSystem' && item.catalog !== 'SolarSystem') return false;
      if (filter === 'favorites' && !isFavorite(item.id)) return false;

      if (query.trim()) {
        return matchesCatalogQuery(item, aliasesMap[item.id], query);
      }
      return true;
    });

    // Sort "Widoczne teraz" descending by current altitude (matches 04-katalogi.png)
    if (filter === 'visible' || filter === 'favorites') {
      return [...list, ...(ngcFavorites?.entries ?? [])].sort(
        (a, b) => b.horizontal.altitudeDeg - a.horizontal.altitudeDeg,
      );
    }

    return list;
  }, [computedCatalog, filter, query, isFavorite, ngcFavorites]);

  const selectedEntry = useMemo(
    () =>
      (selectedId ? computedCatalog.find((e) => e.item.id === selectedId) : null) ?? selectedNgc,
    [selectedId, computedCatalog, selectedNgc],
  );

  const handleSelect = useCallback((entry: CatalogComputedItem) => {
    if (entry.item.catalog === 'NGC') setSelectedNgc(entry);
    else setSelectedId(entry.item.id);
  }, []);

  const closeDetails = useCallback(() => {
    setSelectedId(null);
    setSelectedNgc(null);
  }, []);

  const handleLogObservation = useCallback((objectId: string, objectName: string) => {
    closeDetails();
    setPrefillObject({ id: objectId, name: objectName });
    setTab('dziennik');
  }, [closeDetails]);

  return (
    <div className="space-y-4">
      <CatalogTabs value={tab} onSelect={setTab} />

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
            <FilterChip active={filter === 'NGC'} onClick={() => setFilter('NGC')}>
              NGC/IC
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

          {filter === 'NGC' ? (
            <NgcList
              query={query}
              nowMs={minuteBucket * 60_000}
              lat={location.lat}
              lon={location.lon}
              isFavorite={isFavorite}
              onToggleFavorite={toggleFavorite}
              onSelect={handleSelect}
            />
          ) : filtered.length === 0 ? (
            <Card variant="card" className="p-6 text-center">
              <p className="text-[15px] font-semibold text-[var(--g-on-surface)]">
                Brak obiektów spełniających kryteria
              </p>
              <p className="mt-1 text-[13px] text-[var(--g-on-surface-variant)]">
                Spróbuj zmienić filtr lub wyszukiwaną frazę.
              </p>
              {query.trim() && (
                <button
                  type="button"
                  onClick={() => setFilter('NGC')}
                  className="mt-4 cursor-pointer rounded-full bg-[var(--g-primary)] px-5 py-2.5 text-[13.5px] font-bold text-[var(--g-on-primary)] transition-opacity hover:opacity-90"
                >
                  Szukaj w NGC/IC
                </button>
              )}
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
              {filtered.map((entry) => (
                <CatalogRow
                  key={entry.item.id}
                  entry={entry}
                  favorite={isFavorite(entry.item.id)}
                  onToggleFavorite={toggleFavorite}
                  onSelect={handleSelect}
                />
              ))}
            </div>
          )}

          <ObjectDetailModal
            entry={selectedEntry}
            now={now}
            lat={location.lat}
            lon={location.lon}
            timeZone={location.timezone ?? 'Europe/Warsaw'}
            favorite={selectedEntry ? isFavorite(selectedEntry.item.id) : false}
            onClose={closeDetails}
            onToggleFavorite={toggleFavorite}
            onLogObservation={handleLogObservation}
          />
        </>
      ) : (
        <JournalTab
          prefillObject={prefillObject}
          onClearPrefill={() => setPrefillObject(null)}
        />
      )}
    </div>
  );
}
