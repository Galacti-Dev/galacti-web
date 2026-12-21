import { queryOptions, type QueryClient } from '@tanstack/react-query';
import { fetchUpcomingLaunches } from './api/launchLibrary';
import { fetchNasaApod } from './api/nasaApod';
import { fetchOpenMeteoHourly7d } from './api/openMeteo';
import { fetchSpaceflightNews } from './api/spaceflightNews';

export const spaceflightNewsQuery = queryOptions({
  queryKey: ['spaceflight-news'] as const,
  queryFn: () => fetchSpaceflightNews(20),
  staleTime: 10 * 60 * 1000,
  retry: 1,
  refetchOnWindowFocus: true,
});

export const nasaApodQuery = queryOptions({
  queryKey: ['nasa-apod'] as const,
  queryFn: fetchNasaApod,
  staleTime: 60 * 60 * 1000,
  retry: 1,
  refetchOnWindowFocus: true,
});

export const upcomingLaunchesQuery = queryOptions({
  queryKey: ['ll2-launches'] as const,
  queryFn: fetchUpcomingLaunches,
  staleTime: 10 * 60 * 1000,
  retry: 1,
  refetchOnWindowFocus: true,
});

export function openMeteoHourlyQuery(lat: number, lon: number) {
  return queryOptions({
    queryKey: ['open-meteo-hourly-7d', Number(lat.toFixed(3)), Number(lon.toFixed(3))] as const,
    queryFn: () => fetchOpenMeteoHourly7d(lat, lon),
    staleTime: 15 * 60 * 1000,
    retry: 1,
  });
}

const preloadedImageUrls = new Set<string>();

/**
 * Starts a silent browser image preload using no-referrer policy.
 * Safe no-op in non-browser environments (e.g. Vitest Node runner).
 */
export function preloadImage(url: string | null | undefined): void {
  if (!url || typeof Image === 'undefined' || preloadedImageUrls.has(url)) return;
  preloadedImageUrls.add(url);
  try {
    const img = new Image();
    img.referrerPolicy = 'no-referrer';
    img.src = url;
  } catch {
    // Ignore preload errors silently
  }
}

/**
 * Prefetches Spaceflight News, NASA APOD, and upcoming launches into the
 * TanStack Query cache without blocking render or throwing on failure.
 * Also preloads the APOD image (`url`, matching ApodTab) and the first 3 news covers.
 */
export async function prefetchStartupData(queryClient: QueryClient): Promise<void> {
  const newsTask = queryClient
    .prefetchQuery(spaceflightNewsQuery)
    .then(() => {
      const articles = queryClient.getQueryData(spaceflightNewsQuery.queryKey);
      if (articles) {
        for (const article of articles.slice(0, 3)) {
          preloadImage(article.imageUrl);
        }
      }
    })
    .catch(() => {});

  const apodTask = queryClient
    .prefetchQuery(nasaApodQuery)
    .then(() => {
      const apod = queryClient.getQueryData(nasaApodQuery.queryKey);
      if (apod && apod.mediaType !== 'video') {
        // Use the exact same `url` field that ApodTab renders in <img>
        preloadImage(apod.url);
      }
    })
    .catch(() => {});

  const launchesTask = queryClient.prefetchQuery(upcomingLaunchesQuery).catch(() => {});

  await Promise.allSettled([newsTask, apodTask, launchesTask]);
}
