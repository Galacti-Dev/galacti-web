import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, Search } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from '../../../hooks/useLocation';
import { useOnlineStatus } from '../../../hooks/useOnlineStatus';
import { recordNoradId } from '../../../lib/astro/orbitRecord';
import { activeOrbitsQuery } from '../../../lib/orbit/activeOrbits';
import {
  GROUP_LABELS,
  markStations,
  matchesFilter,
  matchesSearch,
  ORBIT_FILTERS,
  orderForList,
  type OrbitFilter,
  type SatGroup,
} from '../../../lib/orbit/catalog';
import { interpolate } from '../../../lib/orbit/frames';
import {
  EARTH_RADIUS_KM,
  elevationDeg,
  heightKm,
  observerFrame,
} from '../../../lib/orbit/geometry';
import { liveClock, simTime, withRate, type SimClock } from '../../../lib/orbit/simClock';
import { stationOrbitsQuery } from '../../../lib/queries';
import { Card } from '../../ui/Card';
import { ErrorState } from '../../ui/ErrorState';
import { FilterChip } from '../../ui/FilterChip';
import { OfflineEmptyState } from '../../ui/OfflineEmptyState';
import { GlobeView, START_RADIUS, type GlobeHandle } from './GlobeView';
import { SatelliteCard, type SatelliteDetails } from './SatelliteCard';
import { SatelliteList } from './SatelliteList';
import { TimeControls } from './TimeControls';
import { useOrbitEngine } from './useOrbitEngine';

const HOUR_MS = 3_600_000;
const OLD_DATA_MS = 24 * HOUR_MS;
const UNCERTAIN_TIME_MS = 72 * HOUR_MS;

/** Radius that has to fit in the view, in Earth radii */
const FILTER_RADIUS: Record<OrbitFilter, number> = {
  all: START_RADIUS,
  stations: START_RADIUS,
  starlink: START_RADIUS,
  navigation: 4.8,
  geostationary: 7,
  horizon: START_RADIUS,
};

const LEGEND = [
  ['✛', 'moje miejsce'],
  ['○', 'stacje'],
  ['△', 'nawigacja'],
  ['◆', 'geostacjonarne'],
  ['·', 'Starlink'],
  ['•', 'pozostałe'],
];

function formatDateTime(ms: number, timeZone: string): string {
  return new Date(ms).toLocaleString('pl-PL', {
    timeZone,
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function Warning({ children }: { children: string }) {
  return (
    <p
      role="status"
      className="flex items-start gap-2.5 rounded-[14px] border border-[var(--g-outline)] bg-[var(--g-error-container)] px-3.5 py-2.5 text-[12px] leading-relaxed text-[var(--g-on-error-container)]"
    >
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
      {children}
    </p>
  );
}

export function OrbitTab() {
  const { location } = useLocation();
  const isOnline = useOnlineStatus();
  const timeZone = location.timezone ?? 'Europe/Warsaw';
  const { data: orbits, error, isFetching, refetch } = useQuery(activeOrbitsQuery);
  const { data: stationOrbits } = useQuery(stationOrbitsQuery);
  const engine = useOrbitEngine(orbits?.csv);
  const { catalog, framesAt, requestPath, path } = engine;

  const [clock, setClock] = useState<SimClock>(() => liveClock(Date.now()));
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [filter, setFilter] = useState<OrbitFilter>('all');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [listOpen, setListOpen] = useState(
    () => window.matchMedia('(min-width: 1024px)').matches,
  );
  const [webglMissing, setWebglMissing] = useState(false);
  const globeRef = useRef<GlobeHandle>(null);
  const globeBoxRef = useRef<HTMLDivElement>(null);

  // Numbers and the horizon filter follow the clock. The globe reads the time by itself.
  useEffect(() => {
    const tick = () => {
      if (!document.hidden) setNowMs(Date.now());
    };
    tick();
    const id = window.setInterval(tick, clock.rate > 1 ? 500 : 1000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [clock.rate]);

  const simMs = simTime(clock, Math.max(nowMs, clock.realMs));
  const pair = framesAt(simMs, clock.rate);
  const framesNow = useCallback(() => {
    const current = simTime(clock, Date.now());
    return { pair: framesAt(current, clock.rate), simMs: current, rate: clock.rate };
  }, [clock, framesAt]);

  const stationIds = useMemo(() => stationOrbits?.map(recordNoradId), [stationOrbits]);
  const groups = useMemo(
    () => catalog && markStations(catalog, stationIds),
    [catalog, stationIds],
  );

  const matching = useMemo(() => {
    if (!catalog || !groups) return null;
    const orbitFilter = filter === 'horizon' ? 'all' : filter;
    return groups.map((group, i) =>
      matchesFilter(orbitFilter, group, catalog.geostationary[i]) &&
      matchesSearch(catalog.names[i], catalog.noradIds[i], search)
        ? 1
        : 0,
    );
  }, [catalog, groups, filter, search]);

  // Only the horizon filter changes from second to second
  const horizonMs = filter === 'horizon' ? simMs : null;
  const valid = pair?.from.valid;
  const visible = useMemo(() => {
    if (!matching || !valid) return null;
    if (horizonMs === null) return matching.map((match, i) => match & valid[i]);
    const current = framesAt(horizonMs, clock.rate);
    if (!current) return null;
    const observer = observerFrame(location.lat, location.lon, horizonMs);
    return matching.map((match, i) =>
      match && valid[i] && elevationDeg(interpolate(current, i).position, observer) > 0 ? 1 : 0,
    );
  }, [matching, valid, horizonMs, framesAt, clock.rate, location.lat, location.lon]);

  const visibleCount = useMemo(() => visible?.reduce((sum, v) => sum + v, 0) ?? null, [visible]);
  const isListOpen = listOpen || webglMissing || search.trim() !== '';
  const listed = useMemo(
    () =>
      isListOpen && visible && catalog && groups
        ? orderForList(visible, catalog, groups, search)
        : [],
    [isListOpen, visible, catalog, groups, search],
  );

  const foundIndex = selectedId && catalog ? catalog.noradIds.indexOf(selectedId) : -1;
  const selectedIndex = foundIndex >= 0 ? foundIndex : null;
  const selectedPath = path && path.index === selectedIndex ? path : null;

  // The plane of an orbit turns slowly, so the line is refreshed every half a revolution
  const pathTimeRef = useRef<{ index: number; timeMs: number } | null>(null);
  useEffect(() => {
    if (selectedIndex === null || !catalog) {
      pathTimeRef.current = null;
      return;
    }
    const last = pathTimeRef.current;
    const halfPeriodMs = catalog.periodsMin[selectedIndex] * 30_000;
    if (last?.index === selectedIndex && Math.abs(simMs - last.timeMs) < halfPeriodMs) return;
    pathTimeRef.current = { index: selectedIndex, timeMs: simMs };
    requestPath(selectedIndex, simMs);
  }, [catalog, requestPath, selectedIndex, simMs]);

  let details: SatelliteDetails | null = null;
  if (catalog && groups && selectedIndex !== null) {
    const state = pair && valid?.[selectedIndex] ? interpolate(pair, selectedIndex) : null;
    details = {
      name: catalog.names[selectedIndex],
      noradId: catalog.noradIds[selectedIndex],
      group: GROUP_LABELS[groups[selectedIndex] as SatGroup],
      periodMin: catalog.periodsMin[selectedIndex],
      epochMs: catalog.epochsMs[selectedIndex],
      current: state && {
        heightKm: heightKm(state.position),
        speedKmS: Math.hypot(...state.velocity) * EARTH_RADIUS_KM,
      },
    };
  }

  const selectOnGlobe = useCallback(
    (index: number) => setSelectedId(catalog?.noradIds[index] ?? null),
    [catalog],
  );
  const selectFromList = (index: number) => {
    selectOnGlobe(index);
    if (pair && valid?.[index]) globeRef.current?.lookAt(interpolate(pair, index).position);
    globeBoxRef.current?.scrollIntoView({ block: 'nearest' });
  };
  const selectFilter = (next: OrbitFilter) => {
    setFilter(next);
    if (FILTER_RADIUS[next] !== FILTER_RADIUS[filter]) globeRef.current?.fit(FILTER_RADIUS[next]);
  };
  const changeRate = (rate: number) => {
    const realMs = Date.now();
    setNowMs(realMs);
    setClock((current) => withRate(current, rate, realMs));
  };
  const goToNow = () => {
    const realMs = Date.now();
    setNowMs(realMs);
    setClock(liveClock(realMs));
  };

  if (!orbits && error) {
    return isOnline ? (
      <ErrorState message={error.message} onRetry={() => void refetch()} />
    ) : (
      <OfflineEmptyState title="Brak zapisanych orbit" />
    );
  }

  let status: string | null = null;
  if (engine.error) status = engine.error;
  else if (!orbits && isFetching) status = 'Pobieram orbity…';
  else if (!visible) status = 'Obliczam pozycje…';

  const dataAgeMs = orbits ? nowMs - orbits.fetchedAt : 0;
  const failedCount = engine.skippedCount + (pair?.from.failedCount ?? 0);

  return (
    <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_380px] lg:grid-rows-[auto_1fr] lg:gap-x-4">
      <h1 className="sr-only">Orbita: satelity na żywo</h1>
      <div className="min-w-0 space-y-3 lg:col-start-2 lg:row-start-1">
        <label className="flex h-12 items-center gap-2.5 rounded-[14px] bg-[var(--g-surface-container)] px-4 text-[var(--g-on-surface-variant)] focus-within:outline-2 focus-within:outline-[var(--g-primary)]">
          <Search className="h-4 w-4 shrink-0" />
          <span className="sr-only">Szukaj satelity</span>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Szukaj po nazwie lub numerze NORAD"
            className="h-full w-full min-w-0 bg-transparent text-[14px] text-[var(--g-on-surface)] outline-none placeholder:text-[var(--g-on-surface-variant)]"
          />
        </label>
        <div
          role="group"
          aria-label="Filtr satelitów"
          className="no-scrollbar flex gap-2 overflow-x-auto pb-1 lg:flex-wrap"
        >
          {ORBIT_FILTERS.map(({ id, label }) => (
            <FilterChip key={id} active={filter === id} onClick={() => selectFilter(id)}>
              {label}
            </FilterChip>
          ))}
        </div>
        <p className="flex justify-between gap-3 px-1 text-[12px] text-[var(--g-on-surface-variant)]">
          <span>
            Widoczne:{' '}
            <span
              data-testid="orbit-count"
              className="font-mono-tabular font-semibold text-[var(--g-on-surface)]"
            >
              {visibleCount === null ? '…' : visibleCount.toLocaleString('pl-PL')}
            </span>
          </span>
          {orbits && (
            <span>
              dane z:{' '}
              <span className="font-mono-tabular font-semibold text-[var(--g-on-surface)]">
                {formatDateTime(orbits.fetchedAt, timeZone)}
              </span>
            </span>
          )}
        </p>
        {orbits && dataAgeMs > OLD_DATA_MS && (
          <Warning>
            {`Orbity pobrano ponad ${Math.floor(dataAgeMs / HOUR_MS)} h temu, więc pozycje mogą być niedokładne.`}
          </Warning>
        )}
        {Math.abs(simMs - nowMs) > UNCERTAIN_TIME_MS && (
          <Warning>
            Pokazany czas odbiega od teraz o ponad 3 dni. Pozycje są tylko przybliżone.
          </Warning>
        )}
      </div>

      <div
        ref={globeBoxRef}
        className="min-w-0 space-y-3 lg:col-start-1 lg:row-span-2 lg:row-start-1"
      >
        {webglMissing ? (
          <Card variant="card" className="p-6 text-center">
            <p className="text-[15px] font-bold text-[var(--g-on-surface)]">
              Ta przeglądarka nie pokaże globu 3D
            </p>
            <p className="mt-1.5 text-[13px] leading-relaxed text-[var(--g-on-surface-variant)]">
              Brakuje obsługi WebGL 2 albo jest wyłączona. Lista obiektów, wyszukiwarka i filtry
              działają bez zmian.
            </p>
          </Card>
        ) : (
          <GlobeView
            ref={globeRef}
            framesNow={framesNow}
            groups={groups}
            visible={visible}
            selectedIndex={selectedIndex}
            path={selectedPath?.points ?? null}
            lat={location.lat}
            lon={location.lon}
            onSelect={selectOnGlobe}
            onUnsupported={() => setWebglMissing(true)}
          >
            {status && (
              <p
                role="status"
                className="pointer-events-none absolute bottom-3 left-3 rounded-full bg-[var(--g-surface-container-high)] px-3 py-1.5 text-[12px] font-semibold text-[var(--g-on-surface)]"
              >
                {status}
              </p>
            )}
          </GlobeView>
        )}
        <TimeControls
          clock={clock}
          simMs={simMs}
          timeZone={timeZone}
          onRate={changeRate}
          onNow={goToNow}
        />
        {/* On a phone the smaller globe and no legend leave room for the card */}
        {!webglMissing && (
          <ul
            aria-label="Oznaczenia na globie"
            className={`flex-wrap gap-x-3.5 gap-y-1 px-1 text-[11.5px] text-[var(--g-on-surface-variant)] ${
              details ? 'hidden lg:flex' : 'flex'
            }`}
          >
            {LEGEND.map(([symbol, label]) => (
              <li key={label} className="whitespace-nowrap">
                <span aria-hidden="true">{symbol}</span> {label}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="min-w-0 space-y-3 lg:col-start-2 lg:row-start-2">
        <p role="status" className="sr-only">
          {details ? `Wybrano: ${details.name}` : ''}
        </p>
        {details && (
          <SatelliteCard details={details} nowMs={nowMs} onClose={() => setSelectedId(null)} />
        )}
        {catalog && groups && (
          <SatelliteList
            key={`${filter}:${search}`}
            catalog={catalog}
            groups={groups}
            indexes={listed}
            selectedIndex={selectedIndex}
            open={isListOpen}
            onToggle={() => setListOpen(!isListOpen)}
            onSelect={selectFromList}
          />
        )}
        <p className="px-1 text-[11.5px] leading-relaxed text-[var(--g-on-surface-variant)]">
          Orbity:{' '}
          <a
            href="https://celestrak.org/"
            target="_blank"
            rel="noreferrer"
            className="underline underline-offset-2"
          >
            CelesTrak
          </a>
          . Kontury lądów: Natural Earth. Pominięte z powodu błędu obliczeń:{' '}
          <span className="font-mono-tabular">{failedCount}</span>.
        </p>
      </div>
    </div>
  );
}
