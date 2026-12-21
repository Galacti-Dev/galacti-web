import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, Compass, RefreshCw, Satellite } from 'lucide-react';
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useLocation } from '../../hooks/useLocation';
import { useNow } from '../../hooks/useNow';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import { predictIssPasses } from '../../lib/astro/satellites';
import { getTleAgeDays } from '../../lib/astro/tle';
import { azimuthToCompass, formatRelativePassDay, formatTime } from '../../lib/format';
import { celestrakTleQuery, QUERY_STALE_TIMES } from '../../lib/queries';
import { Card } from '../ui/Card';
import { DataAgeBadge } from '../ui/DataAgeBadge';
import { ErrorState } from '../ui/ErrorState';
import { OfflineEmptyState } from '../ui/OfflineEmptyState';
import { Skeleton } from '../ui/Skeleton';

function formatPassDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}m ${String(s).padStart(2, '0')}s`;
}

function formatTleAge(ageDays: number | null): string {
  if (ageDays === null) return 'Wiek TLE nieznany';
  const rounded = Math.max(0, Math.floor(ageDays));
  if (rounded === 0) return 'TLE sprzed < 1 dnia';
  if (rounded === 1) return 'TLE sprzed 1 dnia';
  return `TLE sprzed ${rounded} dni`;
}

export function SatellitesTool() {
  const { location } = useLocation();
  const isOnline = useOnlineStatus();
  const now = useNow(60_000);
  const minuteMs = Math.floor(now.getTime() / 60_000) * 60_000;
  const timeZone = location.timezone ?? 'Europe/Warsaw';

  const { data: tle, isLoading, isError, error, refetch, isFetching, dataUpdatedAt } = useQuery(
    celestrakTleQuery,
  );

  const passes = useMemo(() => {
    if (!tle) return [];
    return predictIssPasses(tle, location.lat, location.lon, new Date(minuteMs));
  }, [tle, location.lat, location.lon, minuteMs]);

  const tleAgeDays = useMemo(
    () => (tle ? getTleAgeDays(tle.line1, now) : null),
    [tle, now],
  );
  const isTleStale = tleAgeDays !== null && tleAgeDays > 7;

  if (!tle && !isOnline) {
    return <OfflineEmptyState title="Brak zapisanych elementów TLE" />;
  }

  if (isLoading && !tle) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-32 w-full rounded-[28px]" />
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-24 w-full rounded-[24px]" />
        ))}
      </div>
    );
  }

  if (!tle) {
    return (
      <ErrorState
        message={
          isError && error instanceof Error
            ? error.message
            : 'Nie udało się pobrać elementów TLE z CelesTrak.'
        }
        onRetry={() => refetch()}
      />
    );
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
                Widoczne przeloty ISS (48 h)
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
            aria-label="Odśwież TLE"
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
              Obiekt TLE
            </p>
            <p className="font-mono-tabular mt-1 truncate text-[15px] font-bold text-[var(--g-on-surface)]">
              {tle.name}
            </p>
            <p className="font-mono-tabular mt-0.5 text-[11px] text-[var(--g-on-surface-variant)]">
              {formatTleAge(tleAgeDays)}
            </p>
            <DataAgeBadge
              dataUpdatedAt={dataUpdatedAt}
              staleTimeMs={QUERY_STALE_TIMES.tle}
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
              Dane orbitalne TLE mają ponad 7 dni ({Math.floor(tleAgeDays)} dni) — godziny
              przelotów mogą być mniej dokładne. Spróbuj odświeżyć dane.
            </p>
          </div>
        )}
      </Card>

      {passes.length === 0 ? (
        <Card variant="card" className="p-6 text-center">
          <p className="text-[15px] font-semibold text-[var(--g-on-surface)]">
            Brak widocznych przelotów ISS w ciągu najbliższych 48 h
          </p>
          <p className="mt-1.5 text-[13px] text-[var(--g-on-surface-variant)]">
            Przelot musi być oświetlony przez Słońce poza cieniem Ziemi przy Słońcu poniżej -6° pod horyzontem.
          </p>
        </Card>
      ) : (
        <div className="space-y-3">
          {passes.map((pass) => (
            <Card key={pass.startTime.toISOString()} variant="card" className="p-4 sm:p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-mono-tabular text-[15px] font-bold text-[var(--g-on-surface)]">
                    {formatRelativePassDay(pass.maxTime, now, timeZone)}
                  </p>
                  <p className="font-mono-tabular mt-1 text-[12px] text-[var(--g-on-surface-variant)]">
                    {formatTime(pass.startTime, timeZone)} – {formatTime(pass.endTime, timeZone)} •{' '}
                    {formatPassDuration(pass.durationSec)}
                  </p>
                </div>

                <span className="font-mono-tabular rounded-full bg-[var(--g-primary)] px-3 py-1 text-[12px] font-bold text-[var(--g-on-primary)]">
                  {pass.approxMagnitude.toFixed(1)} mag
                </span>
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
                  to={`/narzedzia?tool=skymap&t=${encodeURIComponent(pass.maxTime.toISOString())}&pass=${encodeURIComponent(String(pass.maxTime.getTime()))}`}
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
