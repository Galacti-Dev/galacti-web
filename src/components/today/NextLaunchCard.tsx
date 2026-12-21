import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLocation } from '../../hooks/useLocation';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import { formatCountdown, formatDateShort, formatLaunchTitle } from '../../lib/format';
import { QUERY_STALE_TIMES, upcomingLaunchesQuery } from '../../lib/queries';
import { Card } from '../ui/Card';
import { DataAgeBadge } from '../ui/DataAgeBadge';
import { Skeleton } from '../ui/Skeleton';

export function NextLaunchCard() {
  const { location } = useLocation();
  const isOnline = useOnlineStatus();
  const [nowMs, setNowMs] = useState(() => Date.now());

  const { data: launches, isLoading, isError, dataUpdatedAt } = useQuery(
    upcomingLaunchesQuery,
  );

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const nextLaunch =
    launches?.find((l) => Date.parse(l.net) > nowMs - 60 * 60 * 1000) ?? launches?.[0];

  return (
    <Link to="/kosmos/starty" className="block lg:col-span-12">
      <Card
        variant="card"
        className="p-5 transition-colors hover:bg-[var(--g-surface-container-high)] sm:p-6"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[13px] text-[var(--g-on-surface-variant)] sm:text-[14px]">
              Najbliższy start
            </span>
            <DataAgeBadge
              dataUpdatedAt={dataUpdatedAt}
              staleTimeMs={QUERY_STALE_TIMES.launches}
            />
          </div>
          <span className="rounded-full bg-[var(--g-primary)] px-3 py-1 text-[11px] font-bold uppercase text-[var(--g-on-primary)]">
            {!nextLaunch ? (isLoading && isOnline ? '…' : '--') : (nextLaunch.statusAbbrev ?? 'TBD').toUpperCase()}
          </span>
        </div>

        {!nextLaunch && !isOnline ? (
          <p className="mt-2 text-[14px] font-medium text-[var(--g-on-surface-variant)]">
            Brak zapisanych danych. Połącz się z internetem, żeby je pobrać.
          </p>
        ) : isLoading && !nextLaunch ? (
          <div className="mt-3 space-y-2">
            <Skeleton className="h-6 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
          </div>
        ) : (isError && !nextLaunch) || !nextLaunch ? (
          <p className="mt-2 text-[13.5px] font-medium text-[var(--g-on-surface-variant)]">
            Brak danych o najbliższym starcie (Launch Library 2)
          </p>
        ) : (
          <>
            <p className="mt-2 line-clamp-2 text-[19px] font-bold leading-snug tracking-[-0.02em] text-[var(--g-on-surface)] sm:text-[21px]">
              {formatLaunchTitle(nextLaunch.name)}
            </p>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[13px] text-[var(--g-on-surface-variant)]">
              <span className="font-mono-tabular font-semibold text-[var(--g-on-surface)]">
                {formatCountdown(nextLaunch.net, nowMs)}
              </span>
              <span className="font-mono-tabular">
                {formatDateShort(
                  new Date(nextLaunch.net),
                  location.timezone ?? 'Europe/Warsaw',
                )}
              </span>
            </div>
          </>
        )}
      </Card>
    </Link>
  );
}
