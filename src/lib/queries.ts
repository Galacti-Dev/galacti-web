import { queryOptions, type QueryClient } from '@tanstack/react-query';
import { fetchStationOrbits } from './api/celestrak';
import { fetchUpcomingLaunches } from './api/launchLibrary';
import { fetchNasaApod } from './api/nasaApod';
import { fetchKpForecast, fetchSolarWind } from './api/noaaAurora';
import { fetchNoaaKp } from './api/noaaKp';
import { fetchOpenMeteoHourly7d, fetchOpenMeteoSeeing } from './api/openMeteo';
import { fetchSpaceflightNews } from './api/spaceflightNews';
import { isOrbitRecord, type OrbitRecord } from './astro/orbitRecord';
import { findStation, ISS_NORAD_ID, TIANGONG_NORAD_ID } from './astro/stations';

export const QUERY_STALE_TIMES = {
  news: 10 * 60 * 1000,
  apod: 60 * 60 * 1000,
  launches: 10 * 60 * 1000,
  kp: 5 * 60 * 1000,
  kpForecast: 15 * 60 * 1000,
  solarWind: 5 * 60 * 1000,
  /** CelesTrak updates every 2 hours and allows one download per update */
  orbits: 2 * 60 * 60 * 1000,
  seeing: 10 * 60 * 1000,
  hourly: 15 * 60 * 1000,
} as const;

export const spaceflightNewsQuery = queryOptions({
  queryKey: ['spaceflight-news'] as const,
  queryFn: () => fetchSpaceflightNews(20),
  staleTime: QUERY_STALE_TIMES.news,
  retry: 1,
  refetchOnWindowFocus: true,
  networkMode: 'offlineFirst',
});

export const nasaApodQuery = queryOptions({
  queryKey: ['nasa-apod'] as const,
  queryFn: fetchNasaApod,
  staleTime: QUERY_STALE_TIMES.apod,
  retry: 1,
  refetchOnWindowFocus: true,
  networkMode: 'offlineFirst',
});

export const upcomingLaunchesQuery = queryOptions({
  queryKey: ['ll2-launches'] as const,
  queryFn: fetchUpcomingLaunches,
  staleTime: QUERY_STALE_TIMES.launches,
  retry: 1,
  refetchOnWindowFocus: true,
  networkMode: 'offlineFirst',
});

export const noaaKpQuery = queryOptions({
  queryKey: ['noaa-kp'] as const,
  queryFn: fetchNoaaKp,
  staleTime: QUERY_STALE_TIMES.kp,
  retry: 1,
  networkMode: 'offlineFirst',
});

export const kpForecastQuery = queryOptions({
  queryKey: ['noaa-kp-forecast'] as const,
  queryFn: fetchKpForecast,
  staleTime: QUERY_STALE_TIMES.kpForecast,
  retry: 1,
  networkMode: 'offlineFirst',
});

export const solarWindQuery = queryOptions({
  queryKey: ['noaa-solar-wind'] as const,
  queryFn: fetchSolarWind,
  staleTime: QUERY_STALE_TIMES.solarWind,
  retry: 1,
  networkMode: 'offlineFirst',
});

/**
 * Stations read from the browser storage may still be the TLE records of an older version. Those
 * keep working until the next download. Anything else that is not orbital elements is dropped.
 */
function selectStationOrbits(saved: unknown): OrbitRecord[] {
  const records = Array.isArray(saved) ? saved.filter(isOrbitRecord) : [];
  if (!findStation(records, ISS_NORAD_ID) && !findStation(records, TIANGONG_NORAD_ID)) {
    throw new Error('Zapisane orbity stacji są nieczytelne. Pobierz je ponownie.');
  }
  return records;
}

export const stationOrbitsQuery = queryOptions({
  // Not plain ['celestrak-tle']: browsers may still hold a single ISS record saved under it
  queryKey: ['celestrak-tle', 'stations'] as const,
  queryFn: (): Promise<OrbitRecord[]> => fetchStationOrbits(),
  select: selectStationOrbits,
  staleTime: QUERY_STALE_TIMES.orbits,
  retry: false,
  networkMode: 'offlineFirst',
});

function selectIssOrbit(saved: unknown): OrbitRecord {
  const iss = findStation(selectStationOrbits(saved), ISS_NORAD_ID);
  if (!iss) throw new Error('Nie znaleziono elementów orbitalnych ISS.');
  return iss;
}

/** ISS only, from the same request and cache as `stationOrbitsQuery`. */
export const issOrbitQuery = { ...stationOrbitsQuery, select: selectIssOrbit };

export function openMeteoSeeingQuery(lat: number, lon: number) {
  return queryOptions({
    queryKey: ['open-meteo-seeing', lat, lon] as const,
    queryFn: () => fetchOpenMeteoSeeing(lat, lon),
    staleTime: QUERY_STALE_TIMES.seeing,
    retry: 1,
    networkMode: 'offlineFirst',
  });
}

export function openMeteoHourlyQuery(lat: number, lon: number) {
  return queryOptions({
    queryKey: ['open-meteo-hourly-7d', Number(lat.toFixed(3)), Number(lon.toFixed(3))] as const,
    queryFn: () => fetchOpenMeteoHourly7d(lat, lon),
    staleTime: QUERY_STALE_TIMES.hourly,
    retry: 1,
    networkMode: 'offlineFirst',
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

function scheduleImagePreload(url: string | null | undefined): void {
  if (!url || typeof window === 'undefined') return;
  const win = window as Window & {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
  };
  if (typeof win.requestIdleCallback === 'function') {
    win.requestIdleCallback(() => preloadImage(url), { timeout: 4000 });
  } else {
    window.setTimeout(() => preloadImage(url), 2500);
  }
}

/**
 * Prefetches Spaceflight News, NASA APOD, and upcoming launches into the
 * TanStack Query cache without blocking render or throwing on failure.
 * Preloads the APOD image (`url`, matching ApodTab) and the first 3 news covers
 * lazily during idle time so they never compete with initial paint on mobile.
 * Note: When hydrated from IndexedDB first, fresh data is served immediately and
 * stale entries refresh silently in the background.
 */
export async function prefetchStartupData(
  queryClient: QueryClient,
  options?: { deferImages?: boolean },
): Promise<void> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return;
  }

  const queueImage = options?.deferImages ? scheduleImagePreload : preloadImage;

  const newsTask = queryClient
    .prefetchQuery(spaceflightNewsQuery)
    .then(() => {
      const articles = queryClient.getQueryData(spaceflightNewsQuery.queryKey);
      if (articles) {
        for (const article of articles.slice(0, 3)) {
          queueImage(article.imageUrl);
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
        queueImage(apod.url);
      }
    })
    .catch(() => {});

  const launchesTask = queryClient.prefetchQuery(upcomingLaunchesQuery).catch(() => {});

  await Promise.allSettled([newsTask, apodTask, launchesTask]);
}
