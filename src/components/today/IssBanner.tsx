import { useQuery } from '@tanstack/react-query';
import { ChevronRight, Satellite } from 'lucide-react';
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useLocation } from '../../hooks/useLocation';
import { useNow } from '../../hooks/useNow';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import { predictIssPasses, selectBestIssPass } from '../../lib/astro/satellites';
import { formatRelativePassDay } from '../../lib/format';
import { celestrakTleQuery } from '../../lib/queries';

export function IssBanner() {
  const { location } = useLocation();
  const isOnline = useOnlineStatus();
  const now = useNow(60_000);
  const minuteMs = Math.floor(now.getTime() / 60_000) * 60_000;

  const { data: tle, isLoading, isError } = useQuery(celestrakTleQuery);

  const bestPass = useMemo(() => {
    if (!tle) return null;
    const refDate = new Date(minuteMs);
    const passes = predictIssPasses(tle, location.lat, location.lon, refDate);
    return selectBestIssPass(passes, minuteMs, 18, 15);
  }, [tle, location.lat, location.lon, minuteMs]);

  let label = 'Brak przelotu ISS ≥15° (18h)';
  if (!tle && !isOnline) {
    label = 'Brak zapisanych TLE (offline)';
  } else if (isLoading && !tle) {
    label = 'Szukam przelotów ISS…';
  } else if (isError && !tle) {
    label = 'Przeloty ISS niedostępne';
  } else if (bestPass) {
    const when = formatRelativePassDay(
      bestPass.maxTime,
      new Date(minuteMs),
      location.timezone ?? 'Europe/Warsaw',
    );
    label = `Przelot ISS ${when} • ${bestPass.maxElevationDeg}° • ${bestPass.approxMagnitude.toFixed(1)} mag`;
  }

  return (
    <Link
      to="/narzedzia?tool=satellites"
      className="flex h-11 items-center justify-between gap-1.5 rounded-full bg-[var(--g-surface-container)] px-3 transition-colors hover:bg-[var(--g-surface-container-high)] sm:h-12 sm:gap-3 sm:px-4"
    >
      <div className="flex min-w-0 items-center gap-1.5 sm:gap-2.5">
        <Satellite className="h-3.5 w-3.5 shrink-0 text-[var(--g-on-surface)] sm:h-4 sm:w-4" />
        <span className="font-mono-tabular whitespace-nowrap text-[10.5px] font-medium tracking-[-0.02em] text-[var(--g-on-surface)] sm:text-[13px] sm:tracking-normal">
          {label}
        </span>
      </div>
      <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[var(--g-on-surface-variant)] sm:h-4 sm:w-4" />
    </Link>
  );
}
