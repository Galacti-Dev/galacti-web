import { Clock } from 'lucide-react';
import { useLocation } from '../../hooks/useLocation';
import { useNow } from '../../hooks/useNow';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import { formatDataAge, isDataStale } from '../../lib/cachePolicy';

interface DataAgeBadgeProps {
  dataUpdatedAt: number;
  staleTimeMs: number;
  prefix?: 'dane z' | 'ostatni odczyt';
  alwaysShowWhenOffline?: boolean;
  className?: string;
}

export function DataAgeBadge({
  dataUpdatedAt,
  staleTimeMs,
  prefix = 'dane z',
  alwaysShowWhenOffline = true,
  className = '',
}: DataAgeBadgeProps) {
  const isOnline = useOnlineStatus();
  const { location } = useLocation();
  const now = useNow(60_000);

  if (!dataUpdatedAt) return null;

  const stale = isDataStale(dataUpdatedAt, staleTimeMs, now.getTime());
  if (!stale && !(alwaysShowWhenOffline && !isOnline)) return null;

  const label = formatDataAge(
    dataUpdatedAt,
    now.getTime(),
    location.timezone ?? 'Europe/Warsaw',
    prefix,
  );
  if (!label) return null;

  return (
    <span
      className={`font-mono-tabular inline-flex max-w-full items-center gap-1 rounded-[10px] bg-[var(--g-surface-container-high)] px-2 py-0.5 text-[10px] font-medium leading-[1.25] text-[var(--g-on-surface-variant)] ${className}`}
    >
      <Clock className="h-2.5 w-2.5 shrink-0" />
      <span>{label}</span>
    </span>
  );
}
