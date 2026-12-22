import { useQuery } from '@tanstack/react-query';
import { ChevronRight, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuroraWorker } from '../../hooks/useEventsWorker';
import { useLocation } from '../../hooks/useLocation';
import { useNow } from '../../hooks/useNow';
import { describeAuroraAlert, mayNeedAlert, pickAlertNight } from '../../lib/astro/aurora';
import { formatTime } from '../../lib/format';
import { kpForecastQuery, openMeteoHourlyQuery, QUERY_STALE_TIMES } from '../../lib/queries';
import { DataAgeBadge } from '../ui/DataAgeBadge';

/** Shown only when the 3-day forecast gives a reason to look; renders nothing otherwise. */
export function AuroraAlertCard() {
  const { location } = useLocation();
  const { lat, lon } = location;
  const timeZone = location.timezone ?? 'Europe/Warsaw';
  const now = useNow(5 * 60_000);
  const nowMs = Math.floor(now.getTime() / (5 * 60_000)) * 5 * 60_000;

  const { data: slots, dataUpdatedAt } = useQuery(kpForecastQuery);
  const { data: weather, isLoading: weatherLoading } = useQuery(openMeteoHourlyQuery(lat, lon));

  // Wait for the clouds, so the alert does not flash and disappear on an overcast night.
  const relevantSlots =
    slots && !weatherLoading && mayNeedAlert(slots, lat, lon, nowMs) ? slots : undefined;
  const { outlook } = useAuroraWorker(relevantSlots, weather?.points, lat, lon, nowMs);
  const night = outlook && pickAlertNight(outlook.nights);

  if (!night) return null;

  const { title, text } = describeAuroraAlert(night, nowMs, timeZone);

  return (
    <Link
      to="/kosmos/zorza"
      className="flex items-start gap-3 rounded-[24px] border border-[var(--g-outline)] bg-[var(--g-surface-container-high)] p-4 transition-colors hover:bg-[var(--g-surface-container-highest)] sm:p-5"
    >
      <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-[var(--g-on-surface)]" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-bold text-[var(--g-on-surface)]">{title}</p>
        <p className="mt-1 text-[13px] leading-snug text-[var(--g-on-surface-variant)]">{text}</p>
        {night.bestWindow && (
          <p className="mt-1.5 text-[12.5px] text-[var(--g-on-surface)]">
            Najlepsze okno: {formatTime(new Date(night.bestWindow.startMs), timeZone)}–
            {formatTime(new Date(night.bestWindow.endMs), timeZone)}
            {night.missingClouds && ' (bez prognozy chmur)'}
          </p>
        )}
        <DataAgeBadge
          dataUpdatedAt={dataUpdatedAt}
          staleTimeMs={QUERY_STALE_TIMES.kpForecast}
          className="mt-2"
        />
      </div>
      <ChevronRight
        className="mt-0.5 h-4 w-4 shrink-0 text-[var(--g-on-surface-variant)]"
        aria-hidden="true"
      />
    </Link>
  );
}
