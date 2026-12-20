import { useQuery } from '@tanstack/react-query';
import { useLocation } from '../../hooks/useLocation';
import { useSettings } from '../../hooks/useSettings';
import { fetchOpenMeteoSeeing } from '../../lib/api/openMeteo';
import { formatWind } from '../../lib/format';
import { Card } from '../ui/Card';
import { Skeleton } from '../ui/Skeleton';

export function SeeingCard() {
  const { location } = useLocation();
  const { settings } = useSettings();

  const { data, isLoading, isError } = useQuery({
    queryKey: ['open-meteo-seeing', location.lat, location.lon],
    queryFn: () => fetchOpenMeteoSeeing(location.lat, location.lon),
    staleTime: 10 * 60 * 1000,
    retry: 1,
  });

  return (
    <Card variant="card" className="flex flex-col justify-between p-4 sm:p-5">
      <div className="flex items-start justify-between gap-1.5">
        <span className="text-[13px] leading-tight text-[var(--g-on-surface-variant)] sm:text-[14px]">
          Seeing <span className="text-[11px] opacity-80">(szac.)</span>
        </span>
        <span className="shrink-0 rounded-full bg-[var(--g-surface-container-high)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--g-on-surface)]">
          {isLoading ? '…' : isError || !data ? '--' : data.label}
        </span>
      </div>

      <div className="mt-3">
        {isLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-8 w-20" />
            <Skeleton className="h-4 w-full" />
          </div>
        ) : isError || !data ? (
          <>
            <p className="text-[30px] font-bold leading-none text-[var(--g-on-surface)] tabular-nums">
              --&quot;
            </p>
            <p className="mt-2 text-[12px] leading-snug text-[var(--g-on-surface-variant)]">
              Brak danych Open-Meteo
            </p>
          </>
        ) : (
          <>
            <p className="text-[32px] font-bold leading-none text-[var(--g-on-surface)] tabular-nums sm:text-[36px]">
              {data.arcsec.toFixed(1)}&quot;
            </p>
            <p className="font-mono-tabular mt-2 text-[11.5px] leading-snug text-[var(--g-on-surface-variant)] sm:text-[12px]">
              Chmury {data.cloudCoverPct}% • Wiatr{' '}
              {formatWind(data.windSpeedKmh, settings.windUnit)}
            </p>
          </>
        )}
      </div>
    </Card>
  );
}
