import { useQuery } from '@tanstack/react-query';
import { Bell, BellRing } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useLocation } from '../../hooks/useLocation';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import { useReminders } from '../../hooks/useReminders';
import { useSettings } from '../../hooks/useSettings';
import { formatCountdown, formatDateShort, formatLaunchTitle } from '../../lib/format';
import { QUERY_STALE_TIMES, upcomingLaunchesQuery } from '../../lib/queries';
import { Card } from '../ui/Card';
import { DataAgeBadge } from '../ui/DataAgeBadge';
import { ErrorState } from '../ui/ErrorState';
import { OfflineEmptyState } from '../ui/OfflineEmptyState';
import { Skeleton } from '../ui/Skeleton';

export function LaunchesTab() {
  const { location } = useLocation();
  const { settings } = useSettings();
  const { hasReminder, toggleReminder, feedback } = useReminders();
  const isOnline = useOnlineStatus();
  const [nowMs, setNowMs] = useState(() => Date.now());

  const { data: launches, isLoading, isError, error, refetch, dataUpdatedAt } = useQuery(
    upcomingLaunchesQuery,
  );

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  if (!launches && !isOnline) {
    return <OfflineEmptyState title="Brak zapisanych startów" />;
  }

  if (isLoading && !launches) {
    return (
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <Card key={i} variant="card" className="space-y-3 p-5">
            <div className="flex justify-between">
              <Skeleton className="h-6 w-14 rounded-full" />
              <Skeleton className="h-5 w-24" />
            </div>
            <Skeleton className="h-6 w-5/6" />
            <Skeleton className="h-4 w-3/4" />
            <div className="flex items-center justify-between pt-2">
              <Skeleton className="h-7 w-32" />
              <Skeleton className="h-10 w-32 rounded-full" />
            </div>
          </Card>
        ))}
      </div>
    );
  }

  if (!launches) {
    return (
      <ErrorState
        message={
          isError && error instanceof Error
            ? error.message
            : 'Nie udało się pobrać nadchodzących startów z Launch Library 2.'
        }
        onRetry={() => refetch()}
      />
    );
  }

  const timeZone = location.timezone ?? 'Europe/Warsaw';

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[12px] text-[var(--g-on-surface-variant)]">
          Przypomnienie działa na każdym ekranie, gdy Galacti jest otwarta, i uwzględnia zmianę
          godziny startu.
        </p>
        <DataAgeBadge
          dataUpdatedAt={dataUpdatedAt}
          staleTimeMs={QUERY_STALE_TIMES.launches}
        />
      </div>

      {feedback && (
        <div
          role="status"
          className="rounded-[14px] border border-[var(--g-outline-variant)] bg-[var(--g-surface-container)] px-4 py-2.5 text-[13px] text-[var(--g-on-surface)]"
        >
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {launches.map((launch) => {
          const active = hasReminder(launch.id);
          const status = launch.statusAbbrev.toUpperCase();
          const isGo = status === 'GO';
          const padLine = [launch.padName, launch.locationName]
            .filter(Boolean)
            .join(', ');

          return (
            <Card
              key={launch.id}
              variant="card"
              className="flex flex-col justify-between p-5"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`rounded-full px-3 py-1 text-[11px] font-bold uppercase ${
                      isGo
                        ? 'bg-[var(--g-primary)] text-[var(--g-on-primary)]'
                        : 'bg-[var(--g-surface-container-high)] text-[var(--g-on-surface)]'
                    }`}
                  >
                    {status}
                  </span>
                  <span className="font-mono-tabular text-[13px] text-[var(--g-on-surface-variant)]">
                    {formatDateShort(new Date(launch.net), timeZone)}
                  </span>
                </div>

                <h2 className="mt-3 text-[19px] font-bold leading-snug tracking-[-0.02em] text-[var(--g-on-surface)]">
                  {formatLaunchTitle(launch.name)}
                </h2>
                {padLine && (
                  <p className="mt-1.5 text-[13px] leading-snug text-[var(--g-on-surface-variant)]">
                    {padLine}
                  </p>
                )}
              </div>

              <div className="mt-5 flex items-center justify-between gap-3">
                <span className="font-mono-tabular text-[22px] font-semibold tracking-[0.03em] text-[var(--g-on-surface)]">
                  {formatCountdown(launch.net, nowMs)}
                </span>

                <button
                  type="button"
                  onClick={() =>
                    toggleReminder(launch, settings.defaultReminderMinutes)
                  }
                  aria-pressed={active}
                  className={`inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-full px-4 py-2.5 text-[13px] font-semibold transition-colors ${
                    active
                      ? 'bg-[var(--g-primary)] text-[var(--g-on-primary)]'
                      : 'bg-[var(--g-surface-container-high)] text-[var(--g-on-surface)] hover:bg-[var(--g-surface-container-highest)]'
                  }`}
                >
                  {active ? (
                    <>
                      <BellRing className="h-4 w-4" />
                      Ustawiono
                    </>
                  ) : (
                    <>
                      <Bell className="h-4 w-4" />
                      Przypomnij
                    </>
                  )}
                </button>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
