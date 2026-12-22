import { useQuery } from '@tanstack/react-query';
import { ChevronRight, Satellite } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useIssPassWorker } from '../../hooks/useEventsWorker';
import { useLocation } from '../../hooks/useLocation';
import { useNow } from '../../hooks/useNow';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import { formatRelativePassDay } from '../../lib/format';
import { issOrbitQuery } from '../../lib/queries';

export function IssBanner() {
  const { location } = useLocation();
  const isOnline = useOnlineStatus();
  const now = useNow(60_000);
  const minuteMs = Math.floor(now.getTime() / 60_000) * 60_000;

  const { data: orbit, isLoading, isError } = useQuery(issOrbitQuery);
  const { pass: bestPass } = useIssPassWorker(orbit, location.lat, location.lon, minuteMs);

  let label = 'Brak przelotu ISS ≥15° (18h)';
  if (!orbit && !isOnline) {
    label = 'Brak zapisanych orbit (offline)';
  } else if (isLoading && !orbit) {
    label = 'Szukam przelotów ISS…';
  } else if (isError && !orbit) {
    label = 'Przeloty ISS niedostępne';
  } else if (bestPass) {
    const when = formatRelativePassDay(
      bestPass.maxTime,
      new Date(minuteMs),
      location.timezone ?? 'Europe/Warsaw',
    );
    label = `Przelot ISS ${when} • ${bestPass.maxElevationDeg}°`;
    if (bestPass.approxMagnitude !== null) {
      label += ` • ${bestPass.approxMagnitude.toFixed(1)} mag`;
    }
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
