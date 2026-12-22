import type { QueryKey } from '@tanstack/react-query';

export const APP_VERSION = '0.1.0';
export const APP_CACHE_BUSTER = `galacti-${APP_VERSION}`;

export const PERSIST_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
export const IMG_CACHE_MAX_ENTRIES = 60;
export const IMG_CACHE_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
export const TLE_CACHE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
export const SHORT_API_CACHE_MAX_AGE_MS = 24 * 60 * 60 * 1000; // 24h fallback for Kp/weather
export const FEED_API_CACHE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days for news/apod/launches

export const PERSISTED_QUERY_ROOT_KEYS = [
  'spaceflight-news',
  'nasa-apod',
  'll2-launches',
  'noaa-kp',
  'noaa-kp-forecast',
  'noaa-solar-wind',
  'open-meteo-seeing',
  'open-meteo-hourly-7d',
  'celestrak-tle',
] as const;

const SECRET_QUERY_PARAM_RE = /(?:^|[?&])(api_key|token|access_token|secret|key|auth)=/i;

export interface CacheMetaEntry {
  url: string;
  cachedAt: number;
}

export interface ResponseLike {
  status: number;
  type?: string;
  ok?: boolean;
}

/**
 * Checks whether a TanStack Query key should be persisted in IndexedDB.
 * Location, settings, favorites, and journal have their own storage and are excluded.
 */
export function shouldPersistQueryKey(queryKey: QueryKey): boolean {
  const root = queryKey[0];
  if (typeof root !== 'string') return false;
  return (PERSISTED_QUERY_ROOT_KEYS as readonly string[]).includes(root);
}

/**
 * Guards SW caching:
 * - Never cache requests carrying an Authorization header.
 * - Never cache URLs containing secret query parameters (api_key, token, etc.).
 * - For normal responses, only cache HTTP 200.
 * - For opaque image responses (cross-origin no-cors images), allow only when `allowOpaque` is true.
 */
export function shouldCacheResponse(
  requestUrl: string,
  response: ResponseLike,
  hasAuthHeader = false,
  allowOpaque = false,
): boolean {
  if (hasAuthHeader) return false;
  if (SECRET_QUERY_PARAM_RE.test(requestUrl)) return false;
  if (response.type === 'opaque') {
    return allowOpaque;
  }
  return response.status === 200;
}

/**
 * Use a network timeout only when a cached fallback copy already exists.
 * Without a cached copy, allow a normal fetch without cutting off slow connections.
 */
export function shouldUseTimeout(hasCached: boolean): boolean {
  return Boolean(hasCached);
}

/**
 * Returns the maximum cache retention window (in ms) for a given URL.
 */
export function getCacheMaxAgeMs(url: string): number {
  const lower = url.toLowerCase();
  if (lower.includes('celestrak')) return TLE_CACHE_MAX_AGE_MS;
  if (lower.includes('noaa') || lower.includes('open-meteo')) {
    return SHORT_API_CACHE_MAX_AGE_MS;
  }
  if (
    lower.includes('spaceflightnewsapi') ||
    lower.includes('/api/nasa-article') ||
    lower.includes('ll2') ||
    lower.includes('thespacedevs') ||
    lower.includes('apod')
  ) {
    return FEED_API_CACHE_MAX_AGE_MS;
  }
  return IMG_CACHE_MAX_AGE_MS;
}

/**
 * Pure pruning algorithm for bounded SW caches (e.g. max 60 images, max 30 days).
 * Drops expired entries first, then oldest entries beyond `maxEntries`.
 */
export function pruneCacheEntries(
  entries: CacheMetaEntry[],
  maxEntries: number,
  maxAgeMs: number,
  nowMs = Date.now(),
): { keep: CacheMetaEntry[]; remove: CacheMetaEntry[] } {
  const keep: CacheMetaEntry[] = [];
  const remove: CacheMetaEntry[] = [];

  const fresh: CacheMetaEntry[] = [];
  for (const entry of entries) {
    if (!Number.isFinite(entry.cachedAt) || nowMs - entry.cachedAt > maxAgeMs) {
      remove.push(entry);
    } else {
      fresh.push(entry);
    }
  }

  // Sort newest first so excess oldest items are removed
  fresh.sort((a, b) => b.cachedAt - a.cachedAt);
  for (let i = 0; i < fresh.length; i++) {
    if (i < maxEntries) {
      keep.push(fresh[i]);
    } else {
      remove.push(fresh[i]);
    }
  }

  return { keep, remove };
}

/**
 * Returns true if cached data is older than its normal `staleTimeMs`.
 */
export function isDataStale(
  updatedAtMs: number | undefined | null,
  staleTimeMs: number,
  nowMs = Date.now(),
): boolean {
  if (!updatedAtMs || !Number.isFinite(updatedAtMs) || updatedAtMs <= 0) return false;
  return nowMs - updatedAtMs > staleTimeMs;
}

/**
 * Formats a cached timestamp into a concise Polish age label.
 * Same day: `ostatni odczyt, HH:MM` (or `dane z: HH:MM`).
 * Older day: `dane z: DD.MM, HH:MM`.
 */
export function formatDataAge(
  updatedAtMs: number | undefined | null,
  nowMs = Date.now(),
  timeZone = 'Europe/Warsaw',
  prefix: 'dane z' | 'ostatni odczyt' = 'dane z',
): string | null {
  if (!updatedAtMs || !Number.isFinite(updatedAtMs) || updatedAtMs <= 0) return null;
  const date = new Date(updatedAtMs);
  const now = new Date(nowMs);
  try {
    const fmtDay = (d: Date) =>
      new Intl.DateTimeFormat('pl-PL', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        timeZone,
      }).format(d);
    const hhmm = new Intl.DateTimeFormat('pl-PL', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone,
    }).format(date);

    if (fmtDay(date) === fmtDay(now)) {
      return prefix === 'ostatni odczyt'
        ? `ostatni odczyt, ${hhmm}`
        : `dane z: ${hhmm}`;
    }

    const dm = new Intl.DateTimeFormat('pl-PL', {
      day: '2-digit',
      month: '2-digit',
      timeZone,
    }).format(date);
    return prefix === 'ostatni odczyt'
      ? `ostatni odczyt, ${dm} ${hhmm}`
      : `dane z: ${dm}, ${hhmm}`;
  } catch {
    return `${prefix}: ${date.toISOString().slice(11, 16)}`;
  }
}
