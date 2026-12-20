import { useQuery } from '@tanstack/react-query';
import { ChevronRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLocation } from '../../hooks/useLocation';
import { fetchUpcomingLaunches } from '../../lib/api/launchLibrary';
import { fetchSpaceflightNews } from '../../lib/api/spaceflightNews';
import { formatDateShort, formatLaunchTitle, formatRelativeHoursAgo } from '../../lib/format';
import { Card } from '../ui/Card';
import { Skeleton } from '../ui/Skeleton';

function useIsDesktop(): boolean {
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 1024px)').matches : false,
  );

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return isDesktop;
}

export function TodayFeedCards() {
  const isDesktop = useIsDesktop();
  if (!isDesktop) return null;
  return <TodayFeedCardsInner />;
}

function TodayFeedCardsInner() {
  const { location } = useLocation();
  const timeZone = location.timezone ?? 'Europe/Warsaw';

  const { data: articles, isLoading: newsLoading } = useQuery({
    queryKey: ['spaceflight-news'],
    queryFn: () => fetchSpaceflightNews(20),
    staleTime: 10 * 60 * 1000,
    retry: 1,
  });

  const { data: launches, isLoading: launchesLoading } = useQuery({
    queryKey: ['ll2-launches'],
    queryFn: fetchUpcomingLaunches,
    staleTime: 10 * 60 * 1000,
    retry: 1,
  });

  const topNews = articles?.slice(0, 3) ?? [];
  const topLaunches = launches?.slice(0, 3) ?? [];

  return (
    <div className="grid grid-cols-2 gap-4">
      {/* Latest news preview card */}
      <Card variant="card" className="flex flex-col p-5 sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 className="text-[16px] font-bold text-[var(--g-on-surface)]">
            Najnowsze aktualności
          </h2>
          <Link
            to="/kosmos/aktualnosci"
            className="inline-flex items-center gap-1 rounded-full bg-[var(--g-surface-container-high)] px-3 py-1.5 text-[12px] font-semibold text-[var(--g-on-surface)] transition-colors hover:bg-[var(--g-surface-container-highest)]"
          >
            Wszystkie
            <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {newsLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-14 w-full" />
            ))}
          </div>
        ) : topNews.length === 0 ? (
          <p className="text-[13px] text-[var(--g-on-surface-variant)]">
            Brak aktualności do wyświetlenia.
          </p>
        ) : (
          <div className="divide-y divide-[var(--g-outline-variant)]">
            {topNews.map((article) => (
              <a
                key={article.id}
                href={article.url}
                target="_blank"
                rel="noopener noreferrer"
                className="block py-3 transition-opacity first:pt-0 last:pb-0 hover:opacity-80"
              >
                <p className="font-mono-tabular text-[11.5px] text-[var(--g-on-surface-variant)]">
                  {article.newsSite} • {formatRelativeHoursAgo(article.publishedAt)}
                </p>
                <p className="mt-1 line-clamp-2 text-[14px] font-semibold leading-snug text-[var(--g-on-surface)]">
                  {article.title}
                </p>
              </a>
            ))}
          </div>
        )}
      </Card>

      {/* Upcoming launches preview card */}
      <Card variant="card" className="flex flex-col p-5 sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 className="text-[16px] font-bold text-[var(--g-on-surface)]">
            Najbliższe starty
          </h2>
          <Link
            to="/kosmos/starty"
            className="inline-flex items-center gap-1 rounded-full bg-[var(--g-surface-container-high)] px-3 py-1.5 text-[12px] font-semibold text-[var(--g-on-surface)] transition-colors hover:bg-[var(--g-surface-container-highest)]"
          >
            Wszystkie
            <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {launchesLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-14 w-full" />
            ))}
          </div>
        ) : topLaunches.length === 0 ? (
          <p className="text-[13px] text-[var(--g-on-surface-variant)]">
            Brak danych o najbliższych startach.
          </p>
        ) : (
          <div className="divide-y divide-[var(--g-outline-variant)]">
            {topLaunches.map((launch) => (
              <Link
                key={launch.id}
                to="/kosmos/starty"
                className="flex items-center justify-between gap-3 py-3 transition-opacity first:pt-0 last:pb-0 hover:opacity-80"
              >
                <div className="min-w-0">
                  <p className="truncate text-[14px] font-semibold text-[var(--g-on-surface)]">
                    {formatLaunchTitle(launch.name)}
                  </p>
                  <p className="font-mono-tabular mt-0.5 text-[11.5px] text-[var(--g-on-surface-variant)]">
                    {formatDateShort(new Date(launch.net), timeZone)}
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-[var(--g-surface-container-high)] px-2.5 py-0.5 text-[10.5px] font-bold uppercase text-[var(--g-on-surface)]">
                  {launch.statusAbbrev.toUpperCase()}
                </span>
              </Link>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
