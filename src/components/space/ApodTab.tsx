import { useQuery } from '@tanstack/react-query';
import { ExternalLink } from 'lucide-react';
import { fetchNasaApod } from '../../lib/api/nasaApod';
import { Card } from '../ui/Card';
import { ErrorState } from '../ui/ErrorState';
import { Skeleton } from '../ui/Skeleton';

export function ApodTab() {
  const { data: apod, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['nasa-apod'],
    queryFn: fetchNasaApod,
    staleTime: 60 * 60 * 1000,
    retry: 1,
  });

  if (isLoading) {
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

  if (isError || !apod) {
    return (
      <ErrorState
        title="Nie udało się pobrać NASA APOD"
        message={
          error instanceof Error
            ? error.message
            : 'Sprawdź połączenie lub ustaw własny klucz VITE_NASA_API_KEY w pliku .env.'
        }
        onRetry={() => refetch()}
      />
    );
  }

  return (
    <Card variant="hero" className="overflow-hidden">
      {apod.mediaType === 'video' ? (
        <div className="aspect-[16/9] w-full bg-[var(--g-surface-container-high)]">
          <iframe
            src={apod.url}
            title={apod.title}
            allowFullScreen
            className="h-full w-full border-0"
          />
        </div>
      ) : (
        <div className="w-full overflow-hidden bg-[var(--g-surface-container-high)]">
          <img
            src={apod.url}
            alt={apod.title}
            className="max-h-[70vh] w-full object-cover"
          />
        </div>
      )}

      <div className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-mono-tabular text-[12px] text-[var(--g-on-surface-variant)]">
            NASA APOD • {apod.date}
          </p>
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
