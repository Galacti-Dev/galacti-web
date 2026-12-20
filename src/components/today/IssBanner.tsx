import { useQuery } from '@tanstack/react-query';
import { ChevronRight, Satellite } from 'lucide-react';
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useLocation } from '../../hooks/useLocation';
import { fetchIssTle } from '../../lib/api/celestrak';
import { predictSatellitePasses } from '../../lib/astro/satellites';
import { formatRelativePassDay } from '../../lib/format';

export function IssBanner() {
  const { location } = useLocation();

  const { data: tle, isLoading, isError } = useQuery({
    queryKey: ['celestrak-tle'],
    queryFn: fetchIssTle,
    staleTime: 15 * 60 * 1000,
    retry: 1,
  });

  const nextPass = useMemo(() => {
    if (!tle) return null;
    const passes = predictSatellitePasses(
      tle,
      location.lat,
      location.lon,
      new Date(),
      48,
      10,
      30,
    );
    return passes[0] ?? null;
  }, [tle, location.lat, location.lon]);

  let label = 'Przeloty ISS — brak przelotu >10° w 48h';
  if (isLoading) {
    label = 'Obliczanie najbliższego przelotu ISS…';
  } else if (isError) {
    label = 'Przeloty ISS — chwilowo niedostępne';
  } else if (nextPass) {
    const when = formatRelativePassDay(
      nextPass.maxTime,
      new Date(),
      location.timezone ?? 'Europe/Warsaw',
    );
    label = `Przelot ISS ${when} • ${nextPass.maxElevationDeg}° • ${nextPass.approxMagnitude.toFixed(1)} mag`;
  }

  return (
    <Link
      to="/narzedzia?tool=satellites"
      className="flex h-11 items-center justify-between gap-2 rounded-full bg-[var(--g-surface-container)] px-3.5 transition-colors hover:bg-[var(--g-surface-container-high)] sm:h-12 sm:gap-3 sm:px-4"
    >
      <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
        <Satellite className="h-4 w-4 shrink-0 text-[var(--g-on-surface)]" />
        <span className="font-mono-tabular truncate text-[11.5px] font-medium text-[var(--g-on-surface)] sm:text-[13px]">
          {label}
        </span>
      </div>
      <ChevronRight className="h-4 w-4 shrink-0 text-[var(--g-on-surface-variant)]" />
    </Link>
  );
}
