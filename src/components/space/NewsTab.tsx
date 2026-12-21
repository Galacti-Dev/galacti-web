import { useQuery } from '@tanstack/react-query';
import { ImageOff } from 'lucide-react';
import { useState } from 'react';
import { fetchSpaceflightNews } from '../../lib/api/spaceflightNews';
import { formatRelativeHoursAgo } from '../../lib/format';
import { Card } from '../ui/Card';
import { ErrorState } from '../ui/ErrorState';
import { Skeleton } from '../ui/Skeleton';

export function NewsTab() {
  const [failedImages, setFailedImages] = useState<Record<number, boolean>>({});
  const { data: articles, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['spaceflight-news'],
    queryFn: () => fetchSpaceflightNews(20),
    staleTime: 10 * 60 * 1000,
    retry: 1,
  });

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <Card key={i} variant="card" className="overflow-hidden">
            <Skeleton className="aspect-[16/10] w-full rounded-none" />
            <div className="space-y-2.5 p-5">
              <Skeleton className="h-3.5 w-36" />
              <Skeleton className="h-6 w-full" />
              <Skeleton className="h-4 w-5/6" />
              <Skeleton className="h-4 w-2/3" />
            </div>
          </Card>
        ))}
      </div>
    );
  }

  if (isError || !articles) {
    return (
      <ErrorState
        message={
          error instanceof Error
            ? error.message
            : 'Nie udało się pobrać aktualności kosmicznych.'
        }
        onRetry={() => refetch()}
      />
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">
      {articles.map((article) => {
        const showImage = article.imageUrl && !failedImages[article.id];
        return (
          <a
            key={article.id}
            href={article.url}
            target="_blank"
            rel="noopener noreferrer"
            className="group block"
          >
            <Card
              variant="card"
              className="flex h-full flex-col overflow-hidden transition-colors hover:bg-[var(--g-surface-container-high)]"
            >
              {showImage ? (
                <div className="aspect-[16/10] w-full overflow-hidden bg-[var(--g-surface-container-high)]">
                  <img
                    src={article.imageUrl!}
                    alt={article.title}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setFailedImages((prev) => ({ ...prev, [article.id]: true }))
                    }
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                  />
                </div>
              ) : (
                <div className="flex aspect-[16/10] w-full flex-col items-center justify-center gap-2 bg-[var(--g-surface-container-high)] text-[13px] text-[var(--g-on-surface-variant)]">
                  <ImageOff className="h-5 w-5 opacity-60" />
                  <span>Zdjęcie niedostępne</span>
                </div>
              )}

            <div className="flex flex-1 flex-col p-5">
              <p className="font-mono-tabular text-[12px] text-[var(--g-on-surface-variant)]">
                {article.newsSite} • {formatRelativeHoursAgo(article.publishedAt)}
              </p>
              <h2 className="mt-2 text-[19px] font-bold leading-snug tracking-[-0.02em] text-[var(--g-on-surface)] sm:text-[20px]">
                {article.title}
              </h2>
              {article.summary && (
                <p className="mt-2 line-clamp-3 text-[14px] leading-relaxed text-[var(--g-on-surface-variant)]">
                  {article.summary}
                </p>
              )}
            </div>
          </Card>
        </a>
        );
      })}
    </div>
  );
}
