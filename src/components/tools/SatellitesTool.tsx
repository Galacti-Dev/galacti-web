import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, Compass, RefreshCw, Satellite } from 'lucide-react';
import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useStationPassesWorker } from '../../hooks/useEventsWorker';
import { useLocation } from '../../hooks/useLocation';
import { useNow } from '../../hooks/useNow';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import { recordAgeDays, recordNoradId, type OrbitRecord } from '../../lib/astro/orbitRecord';
import type { SatellitePass } from '../../lib/astro/satellites';
import {
  findStation,
  ISS_NORAD_ID,
  matchesStationFilter,
  maxPossibleElevationDeg,
  parseStationFilter,
  STATION_FILTERS,
  stationLabel,
  TIANGONG_NORAD_ID,
  type StationFilter,
} from '../../lib/astro/stations';
import { azimuthToCompass, formatRelativePassDay, formatTime } from '../../lib/format';
import { QUERY_STALE_TIMES, stationOrbitsQuery } from '../../lib/queries';
import { Card } from '../ui/Card';
import { DataAgeBadge } from '../ui/DataAgeBadge';
import { ErrorState } from '../ui/ErrorState';
import { FilterChip } from '../ui/FilterChip';
import { OfflineEmptyState } from '../ui/OfflineEmptyState';
import { Skeleton } from '../ui/Skeleton';

function formatPassDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}m ${String(s).padStart(2, '0')}s`;
}

function formatTleAge(ageDays: number | null): string {
  if (ageDays === null) return 'Wiek danych nieznany';
  const rounded = Math.max(0, Math.floor(ageDays));
  if (rounded === 0) return 'Orbity sprzed < 1 dnia';
  if (rounded === 1) return 'Orbity sprzed 1 dnia';
  return `Orbity sprzed ${rounded} dni`;
}

function formatObjectCount(count: number): string {
  if (count === 1) return '1 obiekt';
  const few = count % 10 >= 2 && count % 10 <= 4 && (count % 100 < 12 || count % 100 > 14);
  return `${count} ${few ? 'obiekty' : 'obiektów'}`;
}

/** Oldest elements among the filtered objects. "All" goes by the two stations people look for. */
function getOldestTleAgeDays(orbits: OrbitRecord[], filter: StationFilter, now: Date): number | null {
  const relevant =
    filter === 'all'
      ? orbits.filter((orbit) => !matchesStationFilter(recordNoradId(orbit), 'other'))
      : orbits;
  const ages = relevant
    .map((orbit) => recordAgeDays(orbit, now))
    .filter((age) => age !== null);
  return ages.length > 0 ? Math.max(...ages) : null;
}

const EMPTY_TITLES: Record<StationFilter, string> = {
  all: 'Brak widocznych przelotów w ciągu najbliższych 48 h',
  iss: 'Brak widocznych przelotów ISS w ciągu najbliższych 48 h',
  tiangong: 'Brak widocznych przelotów Tiangong w ciągu najbliższych 48 h',
  other: 'Brak widocznych przelotów innych stacji w ciągu najbliższych 48 h',
};

function skyMapLink(pass: SatellitePass): string {
  const params = new URLSearchParams({
    tool: 'skymap',
    t: pass.maxTime.toISOString(),
    pass: String(pass.maxTime.getTime()),
  });
  if (pass.noradId !== ISS_NORAD_ID) params.set('sat', pass.noradId);
  return `/narzedzia?${params}`;
}

export function SatellitesTool() {
  const [searchParams, setSearchParams] = useSearchParams();
  const filter = parseStationFilter(searchParams.get('station'));
  const { location } = useLocation();
  const isOnline = useOnlineStatus();
  const now = useNow(60_000);
  const minuteMs = Math.floor(now.getTime() / 60_000) * 60_000;
  const timeZone = location.timezone ?? 'Europe/Warsaw';

  const { data: orbits, isLoading, isError, error, refetch, isFetching, dataUpdatedAt } = useQuery(
    stationOrbitsQuery,
  );
  const { result, error: passesError } = useStationPassesWorker(
    orbits,
    location.lat,
    location.lon,
    minuteMs,
  );

  const filteredOrbits = useMemo(() => {
    if (!orbits || !result) return [];
    return orbits.filter((orbit) => {
      const noradId = recordNoradId(orbit);
      return result.noradIds.includes(noradId) && matchesStationFilter(noradId, filter);
    });
  }, [orbits, result, filter]);
  const passes = useMemo(
    () => result?.passes.filter((pass) => matchesStationFilter(pass.noradId, filter)) ?? [],
    [result, filter],
  );

  const tleAgeDays = useMemo(
    () => getOldestTleAgeDays(filteredOrbits, filter, now),
    [filteredOrbits, filter, now],
  );
  const isTleStale = tleAgeDays !== null && tleAgeDays > 7;

  const tiangongMaxElevationDeg = useMemo(() => {
    const orbit = orbits && findStation(orbits, TIANGONG_NORAD_ID);
    return orbit ? maxPossibleElevationDeg(orbit, location.lat) : null;
  }, [orbits, location.lat]);

  const selectFilter = (next: StationFilter) => {
    setSearchParams(
      (prev) => {
        const params = new URLSearchParams(prev);
        if (next === 'all') params.delete('station');
        else params.set('station', next);
        return params;
      },
      { replace: true },
    );
  };

  if (!orbits && !isOnline) {
    return <OfflineEmptyState title="Brak zapisanych orbit" />;
  }

  if ((isLoading && !orbits) || (orbits && !result && !passesError)) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-32 w-full rounded-[28px]" />
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-24 w-full rounded-[24px]" />
        ))}
      </div>
    );
  }

  if (!orbits) {
    return (
      <ErrorState
        message={
          isError && error instanceof Error
            ? error.message
            : 'Nie udało się pobrać orbit z CelesTrak.'
        }
        onRetry={() => refetch()}
      />
    );
  }

  if (!result) {
    return <ErrorState message={passesError ?? 'Nie udało się obliczyć przelotów.'} />;
  }

  return (
    <div className="space-y-4">
      <Card variant="hero" className="p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-[var(--g-surface-container-high)]">
              <Satellite className="h-5 w-5 text-[var(--g-on-surface)]" />
            </div>
            <div>
              <h2 className="text-[17px] font-bold text-[var(--g-on-surface)]">
                Widoczne przeloty (48 h)
              </h2>
              <p className="text-[12px] text-[var(--g-on-surface-variant)]">
                {location.name} • Tylko oświetlone przez Słońce, Słońce &lt; -6°
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            aria-label="Odśwież orbity"
            className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[var(--g-surface-container-high)] text-[var(--g-on-surface)] hover:bg-[var(--g-surface-container-highest)]"
          >
            <RefreshCw className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <Card variant="small" tone="high" className="p-3">
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[var(--g-on-surface-variant)]">
              Widoczne przeloty
            </p>
            <p className="font-mono-tabular mt-1 text-[22px] font-bold text-[var(--g-on-surface)]">
              {passes.length}
            </p>
          </Card>
          <Card variant="small" tone="high" className="p-3">
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[var(--g-on-surface-variant)]">
              {filteredOrbits.length === 1 ? 'Obiekt' : 'Obiekty'}
            </p>
            <p className="font-mono-tabular mt-1 truncate text-[15px] font-bold text-[var(--g-on-surface)]">
              {filteredOrbits.length === 1
                ? filteredOrbits[0].name
                : formatObjectCount(filteredOrbits.length)}
            </p>
            <p className="font-mono-tabular mt-0.5 text-[11px] text-[var(--g-on-surface-variant)]">
              {formatTleAge(tleAgeDays)}
            </p>
            <DataAgeBadge
              dataUpdatedAt={dataUpdatedAt}
              staleTimeMs={QUERY_STALE_TIMES.orbits}
              prefix="dane z"
              className="mt-1.5"
            />
          </Card>
        </div>

        {isTleStale && (
          <div
            role="alert"
            className="mt-3 flex items-start gap-2.5 rounded-[14px] border border-[var(--g-outline)] bg-[var(--g-error-container)] px-3.5 py-2.5 text-[12px] text-[var(--g-on-error-container)]"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              Dane orbitalne mają ponad 7 dni ({Math.floor(tleAgeDays)} dni) — godziny
              przelotów mogą być mniej dokładne. Spróbuj odświeżyć dane.
            </p>
          </div>
        )}
      </Card>

      <div
        role="group"
        aria-label="Filtr stacji"
        className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1"
      >
        {STATION_FILTERS.map(({ id, label }) => (
          <FilterChip key={id} active={filter === id} onClick={() => selectFilter(id)}>
            {id === 'all' ? `${label} (${result.passes.length})` : label}
          </FilterChip>
        ))}
      </div>

      {filter === 'tiangong' &&
        tiangongMaxElevationDeg !== null &&
        tiangongMaxElevationDeg < 90 && (
          <p className="px-1 text-[12px] leading-relaxed text-[var(--g-on-surface-variant)]">
            {tiangongMaxElevationDeg < 10
              ? `${location.name}: Tiangong nigdy nie wznosi się powyżej 10° nad horyzontem.`
              : `${location.name}: Tiangong wznosi się najwyżej na ok. ${Math.round(tiangongMaxElevationDeg)}° nad ${location.lat > 0 ? 'południowym' : 'północnym'} horyzontem.`}
          </p>
        )}
      {filter === 'other' && (
        <p className="px-1 text-[12px] leading-relaxed text-[var(--g-on-surface-variant)]">
          Pozostałe obiekty z listy stacji CelesTrak, np. statki w drodze i małe satelity. Ich
          jasność nie jest znana, więc mogą być niewidoczne gołym okiem.
        </p>
      )}

      {passes.length === 0 ? (
        <Card variant="card" className="p-6 text-center">
          <p className="text-[15px] font-semibold text-[var(--g-on-surface)]">
            {filteredOrbits.length === 0
              ? 'Brak danych orbitalnych dla tego filtra'
              : EMPTY_TITLES[filter]}
          </p>
          <p className="mt-1.5 text-[13px] text-[var(--g-on-surface-variant)]">
            {filteredOrbits.length === 0
              ? 'Lista stacji CelesTrak nie zawiera teraz takiego obiektu.'
              : 'Przelot musi wznieść się co najmniej 10° nad horyzont i być oświetlony przez Słońce, które samo jest niżej niż 6° pod horyzontem.'}
          </p>
        </Card>
      ) : (
        <div className="space-y-3">
          {passes.map((pass) => (
            <Card
              key={`${pass.noradId}-${pass.startTime.toISOString()}`}
              variant="card"
              className="p-4 sm:p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 flex-wrap items-start gap-x-3 gap-y-2">
                  <span
                    className={`font-mono-tabular rounded-[12px] px-2.5 py-1.5 text-[12px] font-bold ${
                      pass.noradId === ISS_NORAD_ID
                        ? 'bg-[var(--g-primary)] text-[var(--g-on-primary)]'
                        : 'bg-[var(--g-surface-container-high)] text-[var(--g-on-surface)]'
                    }`}
                  >
                    {stationLabel(pass.noradId, pass.name)}
                  </span>
                  <div>
                    <p className="font-mono-tabular text-[15px] font-bold text-[var(--g-on-surface)]">
                      {formatRelativePassDay(pass.maxTime, now, timeZone)}
                    </p>
                    <p className="font-mono-tabular mt-1 text-[12px] text-[var(--g-on-surface-variant)]">
                      {formatTime(pass.startTime, timeZone)} – {formatTime(pass.endTime, timeZone)} •{' '}
                      {formatPassDuration(pass.durationSec)}
                    </p>
                  </div>
                </div>

                {pass.approxMagnitude === null ? (
                  <span className="shrink-0 text-[12px] text-[var(--g-on-surface-variant)]">
                    jasność nieznana
                  </span>
                ) : (
                  <span className="font-mono-tabular shrink-0 rounded-full bg-[var(--g-primary)] px-3 py-1 text-[12px] font-bold text-[var(--g-on-primary)]">
                    {pass.approxMagnitude.toFixed(1)} mag
                  </span>
                )}
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2 text-[12px]">
                <span className="font-mono-tabular rounded-full bg-[var(--g-surface-container-high)] px-3 py-1 text-[var(--g-on-surface)]">
                  Maks. {pass.maxElevationDeg}° ({azimuthToCompass(pass.maxAzimuthDeg)})
                </span>
                <span className="font-mono-tabular rounded-full bg-[var(--g-surface-container-high)] px-3 py-1 text-[var(--g-on-surface-variant)]">
                  {azimuthToCompass(pass.startAzimuthDeg)} → {azimuthToCompass(pass.maxAzimuthDeg)} →{' '}
                  {azimuthToCompass(pass.endAzimuthDeg)}
                </span>
                <span className="font-mono-tabular rounded-full bg-[var(--g-surface-container-high)] px-3 py-1 text-[var(--g-on-surface-variant)]">
                  Słońce {pass.sunAltitudeDeg.toFixed(0)}°
                </span>
              </div>

              <div className="mt-3 flex justify-end border-t border-[var(--g-outline-variant)] pt-3">
                <Link
                  to={skyMapLink(pass)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[var(--g-surface-container-high)] px-3.5 py-1.5 text-[12px] font-semibold text-[var(--g-on-surface)] transition-colors hover:bg-[var(--g-surface-container-highest)]"
                >
                  <Compass className="h-3.5 w-3.5" />
                  Pokaż na mapie
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
