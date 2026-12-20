import { useQuery } from '@tanstack/react-query';
import { fetchNoaaKp } from '../../lib/api/noaaKp';
import { Card } from '../ui/Card';
import { Skeleton } from '../ui/Skeleton';

export function KpIndexCard() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['noaa-kp'],
    queryFn: fetchNoaaKp,
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });

  const filledDots = data?.filledDots ?? 0;

  return (
    <Card variant="card" className="flex flex-col justify-between p-4 sm:p-5">
      <span className="text-[13px] text-[var(--g-on-surface-variant)] sm:text-[14px]">
        Indeks Kp
      </span>

      <div className="mt-3">
        {isLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-8 w-20" />
            <Skeleton className="h-4 w-full" />
          </div>
        ) : isError || !data ? (
          <>
            <div className="flex items-end justify-between gap-1.5">
              <p className="whitespace-nowrap text-[30px] font-bold leading-none text-[var(--g-on-surface)] tabular-nums">
                --
              </p>
              <div className="mb-1 flex shrink-0 items-center gap-1">
                {Array.from({ length: 6 }).map((_, i) => (
                  <span
                    key={i}
                    className="h-2 w-2 rounded-full bg-[var(--g-surface-container-highest)]"
                  />
                ))}
              </div>
            </div>
            <p className="mt-2 text-[12px] leading-snug text-[var(--g-on-surface-variant)]">
              Brak danych NOAA
            </p>
          </>
        ) : (
          <>
            <div className="flex items-end justify-between gap-1.5">
              <p className="whitespace-nowrap text-[32px] font-bold leading-none text-[var(--g-on-surface)] tabular-nums sm:text-[36px]">
                {data.value.toFixed(1)}
              </p>
              <div
                className="mb-1.5 flex shrink-0 items-center gap-1"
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
          </>
        )}
      </div>
    </Card>
  );
}
