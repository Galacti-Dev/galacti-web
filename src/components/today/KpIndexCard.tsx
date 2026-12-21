import { useQuery } from '@tanstack/react-query';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import { noaaKpQuery, QUERY_STALE_TIMES } from '../../lib/queries';
import { Card } from '../ui/Card';
import { DataAgeBadge } from '../ui/DataAgeBadge';
import { OfflineEmptyState } from '../ui/OfflineEmptyState';
import { Skeleton } from '../ui/Skeleton';

export function KpIndexCard() {
  const isOnline = useOnlineStatus();
  const { data, isLoading, isError, refetch, dataUpdatedAt } = useQuery(noaaKpQuery);

  const filledDots = data?.filledDots ?? 0;

  return (
    <Card variant="card" className="flex flex-col justify-between p-4 sm:p-5">
      <span className="text-[13px] text-[var(--g-on-surface-variant)] sm:text-[14px]">
        Indeks Kp
      </span>

      <div className="mt-3">
        {!data && !isOnline ? (
          <OfflineEmptyState compact />
        ) : isLoading && !data ? (
          <div className="space-y-2">
            <Skeleton className="h-8 w-20" />
            <Skeleton className="h-4 w-full" />
          </div>
        ) : isError && !data ? (
          <div className="space-y-2">
            <p className="text-[12px] font-medium leading-snug text-[var(--g-error)]">
              Błąd odczytu NOAA Kp
            </p>
            <button
              type="button"
              onClick={() => refetch()}
              className="cursor-pointer rounded-full bg-[var(--g-surface-container-high)] px-3 py-1 text-[11px] font-semibold text-[var(--g-on-surface)] transition-colors hover:bg-[var(--g-surface-container-highest)]"
            >
              Ponów
            </button>
          </div>
        ) : data ? (
          <>
            <div className="flex items-end justify-between gap-1.5">
              <p className="whitespace-nowrap text-[32px] font-bold leading-none text-[var(--g-on-surface)] tabular-nums sm:text-[36px]">
                {data.value.toFixed(1)}
              </p>
              <div
                className="mb-1.5 flex shrink-0 items-center gap-1"
                role="img"
                aria-label={`Skala Kp: ${filledDots} z 6 kropek`}
              >
                {Array.from({ length: 6 }).map((_, i) => (
                  <span
                    key={i}
                    className={`h-2 w-2 rounded-full ${
                      i < filledDots
                        ? 'bg-[var(--g-primary)]'
                        : 'bg-[var(--g-surface-container-highest)]'
                    }`}
                  />
                ))}
              </div>
            </div>
            <p className="mt-2 text-[12px] leading-snug text-[var(--g-on-surface-variant)]">
              {data.description}
            </p>
            <DataAgeBadge
              dataUpdatedAt={dataUpdatedAt}
              staleTimeMs={QUERY_STALE_TIMES.kp}
              prefix="ostatni odczyt"
              className="mt-2"
            />
          </>
        ) : null}
      </div>
    </Card>
  );
}
