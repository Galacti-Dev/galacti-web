import { useQuery } from '@tanstack/react-query';
import { ExternalLink, ImageOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import { nasaApodQuery, QUERY_STALE_TIMES } from '../../lib/queries';
import { Card } from '../ui/Card';
import { DataAgeBadge } from '../ui/DataAgeBadge';
import { ErrorState } from '../ui/ErrorState';
import { OfflineEmptyState } from '../ui/OfflineEmptyState';
import { Skeleton } from '../ui/Skeleton';

export function ApodTab() {
  const [imgFailed, setImgFailed] = useState(false);
  const isOnline = useOnlineStatus();
  const { data: apod, isLoading, isError, error, refetch, dataUpdatedAt } = useQuery(nasaApodQuery);

  useEffect(() => {
    setImgFailed(false);
  }, [apod?.url]);

  if (!apod && !isOnline) {
    return <OfflineEmptyState title="Brak zapisanego zdjęcia APOD" />;
  }

  if (isLoading && !apod) {
    return (
      <Card variant="hero" className="overflow-hidden">
        <Skeleton className="aspect-[16/10] w-full rounded-none" />
        <div className="space-y-3 p-6">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-7 w-3/4" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      </Card>
    );
  }

  if (!apod) {
    return (
      <ErrorState
        title="Nie udało się pobrać NASA APOD"
        message={
          isError && error instanceof Error
            ? error.message
            : 'Brak odpowiedzi z serwera NASA APOD i kanału RSS. Spróbuj ponownie za chwilę.'
        }
        onRetry={() => refetch()}
      />
    );
  }

  return (
    <Card variant="hero" className="overflow-hidden">
      {apod.mediaType === 'video' ? (
        <div className="news-photo aspect-[16/9] w-full bg-[var(--g-surface-container-high)]">
          {/\.(mp4|webm)$/i.test(apod.url) ? (
            <video
              src={apod.url}
              poster={apod.hdurl}
              aria-label={apod.title}
              controls
              playsInline
              preload="none"
              className="h-full w-full object-contain"
            />
          ) : (
            <iframe
              src={apod.url}
              title={apod.title}
              allowFullScreen
              className="h-full w-full border-0"
            />
          )}
        </div>
      ) : imgFailed ? (
        <div className="flex aspect-[16/9] w-full flex-col items-center justify-center gap-2 bg-[var(--g-surface-container-high)] px-4 text-center text-[13px] text-[var(--g-on-surface-variant)]">
          <ImageOff className="h-6 w-6 opacity-60" />
          <span>
            {isOnline
              ? 'Nie udało się wczytać zdjęcia z serwera NASA. Użyj linku „Pełna rozdzielczość”.'
              : 'Zdjęcie nie było zapisane w pamięci offline.'}
          </span>
        </div>
      ) : (
        <div className="w-full overflow-hidden bg-[var(--g-surface-container-high)]">
          <img
            src={apod.url}
            alt={apod.title}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="max-h-[70vh] w-full object-cover"
          />
        </div>
      )}

      <div className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-mono-tabular text-[12px] text-[var(--g-on-surface-variant)]">
              NASA APOD • {apod.date}
            </p>
            <DataAgeBadge
              dataUpdatedAt={dataUpdatedAt}
              staleTimeMs={QUERY_STALE_TIMES.apod}
            />
          </div>
          {apod.hdurl && (
            <a
              href={apod.hdurl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--g-surface-container-high)] px-3.5 py-1.5 text-[12px] font-semibold text-[var(--g-on-surface)] transition-colors hover:bg-[var(--g-surface-container-highest)]"
            >
              Pełna rozdzielczość
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>

        <h2 className="mt-2.5 text-[22px] font-bold leading-snug tracking-[-0.02em] text-[var(--g-on-surface)] sm:text-[26px]">
          {apod.title}
        </h2>

        {apod.copyright && (
          <p className="mt-1 text-[13px] text-[var(--g-on-surface-variant)]">
            © {apod.copyright}
          </p>
        )}

        <p className="mt-4 text-[14.5px] leading-relaxed text-[var(--g-on-surface-variant)]">
          {apod.explanation}
        </p>
      </div>
    </Card>
  );
}
