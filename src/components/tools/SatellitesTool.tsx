import { useQuery } from '@tanstack/react-query';
import { RefreshCw, Satellite } from 'lucide-react';
import { useMemo } from 'react';
import { useLocation } from '../../hooks/useLocation';
import { fetchIssTle } from '../../lib/api/celestrak';
import { predictSatellitePasses } from '../../lib/astro/satellites';
import { azimuthToCompass, formatRelativePassDay, formatTime } from '../../lib/format';
import { Card } from '../ui/Card';
import { ErrorState } from '../ui/ErrorState';
import { Skeleton } from '../ui/Skeleton';

function formatPassDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}m ${String(s).padStart(2, '0')}s`;
}

export function SatellitesTool() {
  const { location } = useLocation();
  const timeZone = location.timezone ?? 'Europe/Warsaw';

  const { data: tle, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ['celestrak-tle'],
    queryFn: fetchIssTle,
    staleTime: 15 * 60 * 1000,
    retry: 1,
  });

  const passes = useMemo(() => {
    if (!tle) return [];
    return predictSatellitePasses(tle, location.lat, location.lon, new Date(), 48, 10, 30);
  }, [tle, location.lat, location.lon]);

  if (isLoading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-32 w-full rounded-[28px]" />
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-24 w-full rounded-[24px]" />
        ))}
      </div>
    );
  }

  if (isError || !tle) {
    return (
      <ErrorState
        message={
          error instanceof Error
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
          </Card>
        </div>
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
                    {formatRelativePassDay(pass.maxTime, new Date(), timeZone)}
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
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
