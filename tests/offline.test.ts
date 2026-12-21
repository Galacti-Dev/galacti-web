import { describe, expect, it } from 'vitest';
import type { HourlyForecast7d } from '../src/lib/api/openMeteo';
import { buildSevenNightsSummary } from '../src/lib/astro/bestNight';
import {
  APP_CACHE_BUSTER,
  FEED_API_CACHE_MAX_AGE_MS,
  IMG_CACHE_MAX_AGE_MS,
  SHORT_API_CACHE_MAX_AGE_MS,
  TLE_CACHE_MAX_AGE_MS,
  formatDataAge,
  getCacheMaxAgeMs,
  isDataStale,
  pruneCacheEntries,
  shouldCacheResponse,
  shouldPersistQueryKey,
  shouldUseTimeout,
} from '../src/lib/cachePolicy';

describe('Stage 7 offline cache policy', () => {
  it('exposes a non-empty app cache buster tied to version', () => {
    expect(APP_CACHE_BUSTER).toMatch(/^galacti-\d+\.\d+\.\d+/);
  });

  it('persists only the allowed network query keys', () => {
    expect(shouldPersistQueryKey(['spaceflight-news'])).toBe(true);
    expect(shouldPersistQueryKey(['nasa-apod'])).toBe(true);
    expect(shouldPersistQueryKey(['ll2-launches'])).toBe(true);
    expect(shouldPersistQueryKey(['noaa-kp'])).toBe(true);
    expect(shouldPersistQueryKey(['open-meteo-seeing', 49.68, 19.44])).toBe(true);
    expect(shouldPersistQueryKey(['open-meteo-hourly-7d', 49.68, 19.44])).toBe(true);
    expect(shouldPersistQueryKey(['celestrak-tle'])).toBe(true);

    // Excluded local/user state keys
    expect(shouldPersistQueryKey(['location'])).toBe(false);
    expect(shouldPersistQueryKey(['settings'])).toBe(false);
    expect(shouldPersistQueryKey(['favorites'])).toBe(false);
    expect(shouldPersistQueryKey(['journal'])).toBe(false);
  });

  it('guards responses against errors, auth headers, secrets, and unexpected opaque responses', () => {
    expect(shouldCacheResponse('https://api.example.com/data', { status: 200 })).toBe(true);
    expect(shouldCacheResponse('https://api.example.com/data', { status: 404 })).toBe(false);
    expect(shouldCacheResponse('https://api.example.com/data', { status: 500 })).toBe(false);
    expect(shouldCacheResponse('https://api.example.com/data', { status: 200 }, true)).toBe(false);
    expect(shouldCacheResponse('https://api.nasa.gov/planetary/apod?api_key=SECRET', { status: 200 })).toBe(false);
    expect(shouldCacheResponse('https://api.example.com/?token=abc', { status: 200 })).toBe(false);
    expect(shouldCacheResponse('https://images.example.com/a.jpg', { status: 0, type: 'opaque' }, false, false)).toBe(false);
    expect(shouldCacheResponse('https://images.example.com/a.jpg', { status: 0, type: 'opaque' }, false, true)).toBe(true);
  });

  it('assigns expected TTLs per data source', () => {
    expect(getCacheMaxAgeMs('/api/proxy/celestrak/NORAD/elements/gp.php')).toBe(TLE_CACHE_MAX_AGE_MS);
    expect(getCacheMaxAgeMs('https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json')).toBe(SHORT_API_CACHE_MAX_AGE_MS);
    expect(getCacheMaxAgeMs('https://api.open-meteo.com/v1/forecast')).toBe(SHORT_API_CACHE_MAX_AGE_MS);
    expect(getCacheMaxAgeMs('https://api.spaceflightnewsapi.net/v4/articles/')).toBe(FEED_API_CACHE_MAX_AGE_MS);
    expect(getCacheMaxAgeMs('https://cdn.example.com/cover.jpg')).toBe(IMG_CACHE_MAX_AGE_MS);
  });

  it('prunes expired and excess cache entries keeping newest items', () => {
    const now = Date.UTC(2026, 11, 21, 12, 0, 0);
    const day = 24 * 3600_000;
    const entries = [
      { url: 'expired', cachedAt: now - 31 * day },
      { url: 'old', cachedAt: now - 5 * day },
      { url: 'mid', cachedAt: now - 2 * day },
      { url: 'new', cachedAt: now - 1 * day },
    ];
    const { keep, remove } = pruneCacheEntries(entries, 2, 30 * day, now);
    expect(keep.map((e) => e.url)).toEqual(['new', 'mid']);
    expect(remove.map((e) => e.url)).toEqual(['expired', 'old']);
  });

  it('detects staleness and formats Polish data age labels', () => {
    const now = Date.UTC(2026, 11, 21, 20, 46, 0); // 21:46 CET
    const fresh = now - 2 * 60_000;
    const staleSameDay = now - 30 * 60_000; // 21:16 CET
    const stalePrevDay = now - 25 * 3600_000;

    expect(isDataStale(fresh, 5 * 60_000, now)).toBe(false);
    expect(isDataStale(staleSameDay, 5 * 60_000, now)).toBe(true);
    expect(formatDataAge(staleSameDay, now, 'Europe/Warsaw', 'dane z')).toBe('dane z: 21:16');
    expect(formatDataAge(staleSameDay, now, 'Europe/Warsaw', 'ostatni odczyt')).toBe('ostatni odczyt, 21:16');
    expect(formatDataAge(stalePrevDay, now, 'Europe/Warsaw', 'dane z')).toContain('20.12');
    expect(formatDataAge(0, now)).toBeNull();
  });

  it('handles JSON-hydrated hourly forecasts where time is serialized to ISO string', () => {
    const rawForecast: HourlyForecast7d = {
      timezone: 'Europe/Warsaw',
      fetchedAt: '2026-12-21T10:00:00.000Z',
      points: [18, 19, 20, 21, 22, 23].map((h) => {
        const dt = new Date(`2026-12-21T${String(h).padStart(2, '0')}:00:00.000Z`);
        return {
          time: dt,
          timeIso: dt.toISOString(),
          cloudCoverPct: 10,
          cloudLowPct: 5,
          cloudMidPct: 5,
          cloudHighPct: 0,
          humidityPct: 60,
          dewPointC: 1,
          temperatureC: 6,
          windSpeedKmh: 8,
          windGustsKmh: 12,
          precipProbPct: 0,
          visibilityM: 24000,
        };
      }),
    };
    const hydrated = JSON.parse(JSON.stringify(rawForecast)) as HourlyForecast7d;
    const nights = buildSevenNightsSummary(
      hydrated,
      49.68,
      19.44,
      new Date('2026-12-21T10:00:00.000Z'),
    );
    expect(nights.length).toBeGreaterThan(0);
    expect(nights[0].hours[0].time instanceof Date).toBe(true);
  });

  it('uses network timeout only when a cached fallback copy exists', () => {
    expect(shouldUseTimeout(true)).toBe(true);
    expect(shouldUseTimeout(false)).toBe(false);
  });

  it('builds deterministic calendar IndexedDB keys and round-trips event dates', async () => {
    const { hydrateEvents, makeCalendarCacheKey, serializeEvents } = await import(
      '../src/lib/astro/serialize'
    );
    const key = makeCalendarCacheKey(49.68, 19.44, '2026-12-21', 'Europe/Warsaw', 2);
    expect(key).toBe('galacti_events_v1:49.68:19.44:2026-12-21:Europe/Warsaw:2');

    const sample = [
      {
        id: 'test-1',
        category: 'moon' as const,
        icon: 'moon-phase' as const,
        titlePl: 'Nów Księżyca',
        date: new Date('2026-12-25T10:00:00.000Z'),
        descriptionPl: 'Test',
        visibilityLabel: 'Dobre',
        visibilityGrade: 'good' as const,
      },
    ];
    const cloned = JSON.parse(JSON.stringify(serializeEvents(sample)));
    const hydrated = hydrateEvents(cloned);
    expect(hydrated[0].date instanceof Date).toBe(true);
    expect(hydrated[0].date.toISOString()).toBe('2026-12-25T10:00:00.000Z');
  });
});
