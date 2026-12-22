import { useQuery } from '@tanstack/react-query';
import { Bookmark } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useListPosition } from '../../hooks/useListPosition';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import { useSavedArticles } from '../../hooks/useSavedArticles';
import { QUERY_STALE_TIMES, spaceflightNewsQuery } from '../../lib/queries';
import { Card } from '../ui/Card';
import { DataAgeBadge } from '../ui/DataAgeBadge';
import { ErrorState } from '../ui/ErrorState';
import { OfflineEmptyState } from '../ui/OfflineEmptyState';
import { Skeleton } from '../ui/Skeleton';
import { NewsCard } from './NewsCard';

function SavedLink() {
  const count = useSavedArticles()?.size ?? 0;
  return (
    <Link
      to="/kosmos/aktualnosci/zapisane"
      className="inline-flex min-h-10 items-center gap-2 rounded-full bg-[var(--g-surface-container)] px-4 text-[13px] font-semibold text-[var(--g-on-surface)] transition-colors hover:bg-[var(--g-surface-container-high)]"
    >
      <Bookmark className="h-4 w-4" aria-hidden="true" />
      Zapisane{count > 0 && ` (${count})`}
    </Link>
  );
}

export function NewsTab() {
  const isOnline = useOnlineStatus();
  const { data: articles, isLoading, isError, error, refetch, dataUpdatedAt } = useQuery(
    spaceflightNewsQuery,
  );
  const rememberPosition = useListPosition(Boolean(articles));

  if (!articles && !isOnline) {
    return (
      <div className="space-y-3">
        <SavedLink />
        <OfflineEmptyState title="Brak pobranych aktualności" />
      </div>
    );
  }

  if (isLoading && !articles) {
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

  if (!articles) {
    return (
      <ErrorState
        message={
          isError && error instanceof Error
            ? error.message
            : 'Nie udało się pobrać aktualności kosmicznych.'
        }
        onRetry={() => refetch()}
      />
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex min-h-10 items-center justify-between gap-3">
        <SavedLink />
        <DataAgeBadge dataUpdatedAt={dataUpdatedAt} staleTimeMs={QUERY_STALE_TIMES.news} />
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">
        {articles.map((article) => (
          <NewsCard key={article.id} article={article} onOpen={rememberPosition} />
        ))}
      </div>
    </div>
  );
}
