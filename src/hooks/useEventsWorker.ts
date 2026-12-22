import { get, set } from 'idb-keyval';
import { useEffect, useState } from 'react';
import type { KpForecastSlot } from '../lib/api/noaaAurora';
import type { HourlyForecast7d } from '../lib/api/openMeteo';
import type { AuroraOutlook, CloudPoint } from '../lib/astro/aurora';
import type { NightSummary } from '../lib/astro/bestNight';
import type { AstroEvent } from '../lib/astro/events';
import type { BestObservingNight } from '../lib/astro/objectInfo';
import type { OrbitRecord } from '../lib/astro/orbitRecord';
import type { SatellitePass, StationPasses } from '../lib/astro/satellites';
import {
  hydrateEvents,
  hydrateNights,
  makeCalendarCacheKey,
  type SerializedAstroEvent,
  type SerializedNightSummary,
} from '../lib/astro/serialize';
import type { CatalogItem } from '../types';
import type {
  AstroWorkerRequest,
  AstroWorkerResponse,
  SerializedSatellitePass,
} from '../workers/astroWorker';

let sharedWorker: Worker | null = null;
let nextRequestId = 1;
const pending = new Map<
  number,
  {
    resolve: (res: AstroWorkerResponse) => void;
    reject: (err: Error) => void;
  }
>();

function getAstroWorker(): Worker | null {
  if (typeof window === 'undefined' || typeof Worker === 'undefined') return null;
  if (!sharedWorker) {
    sharedWorker = new Worker(new URL('../workers/astroWorker.ts', import.meta.url), {
      type: 'module',
    });
    sharedWorker.addEventListener('message', (event: MessageEvent<AstroWorkerResponse>) => {
      const msg = event.data;
      const entry = pending.get(msg.id);
      if (!entry) return;
      pending.delete(msg.id);
      if (msg.ok) {
        entry.resolve(msg);
      } else {
        entry.reject(new Error(msg.error));
      }
    });
    sharedWorker.addEventListener('error', (err) => {
      const error = new Error(err.message || 'Błąd Web Workera astronomicznego.');
      for (const [, entry] of pending) {
        entry.reject(error);
      }
      pending.clear();
      sharedWorker = null;
    });
  }
  return sharedWorker;
}

type WithoutId<T> = T extends unknown ? Omit<T, 'id'> : never;

export function callAstroWorker(payload: WithoutId<AstroWorkerRequest>): Promise<AstroWorkerResponse> {
  const worker = getAstroWorker();
  if (!worker) {
    return Promise.reject(new Error('Web Worker niedostępny.'));
  }
  const id = nextRequestId++;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    worker.postMessage({ ...payload, id } as AstroWorkerRequest);
  });
}

export interface UseEventsWorkerOptions {
  lat: number;
  lon: number;
  timeZone: string;
  months?: number;
  dateKey?: string;
}

export interface UseEventsWorkerResult {
  events: AstroEvent[] | null;
  loading: boolean;
  error: string | null;
}

/**
 * Loads astronomical calendar events off the main thread via Web Worker,
 * caching the result in IndexedDB keyed by (lat, lon, YYYY-MM-DD, timeZone, months).
 */
export function useEventsWorker({
  lat,
  lon,
  timeZone,
  months = 2,
  dateKey,
}: UseEventsWorkerOptions): UseEventsWorkerResult {
  const resolvedDateKey = dateKey ?? new Date().toISOString().slice(0, 10);
  const [events, setEvents] = useState<AstroEvent[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const cacheKey = makeCalendarCacheKey(lat, lon, resolvedDateKey, timeZone, months);
    const startIso = `${resolvedDateKey}T00:00:00.000Z`;

    setLoading(true);
    setError(null);

    const run = async () => {
      // 1. Check IndexedDB cache first (instant repeat visits on the same day)
      try {
        const cached = await get<SerializedAstroEvent[]>(cacheKey);
        if (cached && Array.isArray(cached) && cached.length > 0) {
          if (!cancelled) {
            setEvents(hydrateEvents(cached));
            setLoading(false);
          }
          return;
        }
      } catch {
        // Ignore IDB read errors and compute fresh
      }

      // 2. Compute off main thread in Web Worker (zero network dependencies)
      try {
        const res = await callAstroWorker({
          type: 'calendar',
          startIso,
          lat,
          lon,
          timeZone,
          months,
        });
        if (res.ok && res.type === 'calendar') {
          void set(cacheKey, res.events).catch(() => {
            // Ignore IDB quota errors
          });
          if (!cancelled) {
            setEvents(hydrateEvents(res.events));
            setLoading(false);
          }
          return;
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Nie udało się obliczyć zjawisk.');
          setEvents([]);
          setLoading(false);
        }
      }
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [lat, lon, timeZone, months, resolvedDateKey]);

  return { events, loading, error };
}

/**
 * Computes 7-night observing summary and best 2-hour windows off the main thread
 * via the shared astronomical Web Worker.
 */
export function useBestNightWorker(
  forecast: HourlyForecast7d | undefined,
  lat: number,
  lon: number,
  nowMs: number,
): { nights: NightSummary[] | null; loading: boolean } {
  const [nights, setNights] = useState<NightSummary[] | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!forecast) {
      setNights(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);

    // Ensure forecast points serialize cleanly for structured clone
    const normalizedForecast: HourlyForecast7d = {
      ...forecast,
      points: forecast.points.map((pt) => ({
        ...pt,
        time: pt.time instanceof Date ? pt.time : new Date(pt.timeIso || pt.time),
      })),
    };

    callAstroWorker({
      type: 'bestNight',
      forecast: normalizedForecast,
      lat,
      lon,
      nowMs,
    })
      .then((res) => {
        if (cancelled) return;
        if (res.ok && res.type === 'bestNight') {
          setNights(hydrateNights(res.nights as SerializedNightSummary[]));
        }
        setLoading(false);
      })
      .catch(() => {
        if (!cancelled) {
          setNights([]);
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [forecast, lat, lon, nowMs]);

  return { nights, loading };
}

/**
 * Assesses the aurora chance for each night of the Kp forecast off the main thread.
 * Pass `slots` as undefined to skip the work. The previous result stays until the next arrives.
 */
export function useAuroraWorker(
  slots: KpForecastSlot[] | undefined,
  points: HourlyForecast7d['points'] | undefined,
  lat: number,
  lon: number,
  nowMs: number,
): { outlook: AuroraOutlook | null; error: string | null } {
  const [outlook, setOutlook] = useState<AuroraOutlook | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!slots) {
      setOutlook(null);
      return;
    }

    let cancelled = false;
    const clouds: CloudPoint[] | undefined = points?.map((p) => ({
      timeIso: p.timeIso,
      cloudCoverPct: p.cloudCoverPct,
    }));
    callAstroWorker({ type: 'aurora', slots, clouds, lat, lon, nowMs })
      .then((res) => {
        if (cancelled || !res.ok || res.type !== 'aurora') return;
        setOutlook(res.outlook);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Nie udało się obliczyć szansy na zorzę.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [slots, points, lat, lon, nowMs]);

  return { outlook, error };
}

function hydratePass(pass: SerializedSatellitePass): SatellitePass {
  return {
    ...pass,
    startTime: new Date(pass.startTime),
    maxTime: new Date(pass.maxTime),
    endTime: new Date(pass.endTime),
  };
}

/**
 * Predicts visible passes of every station for the next 48 h off the main thread.
 * The previous result stays until the next one arrives.
 */
export function useStationPassesWorker(
  orbits: OrbitRecord[] | undefined,
  lat: number,
  lon: number,
  minuteMs: number,
): { result: StationPasses | null; error: string | null } {
  const [result, setResult] = useState<StationPasses | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!orbits) {
      setResult(null);
      return;
    }

    let cancelled = false;
    callAstroWorker({ type: 'stationPasses', orbits, lat, lon, minuteMs })
      .then((res) => {
        if (cancelled || !res.ok || res.type !== 'stationPasses') return;
        setResult({ noradIds: res.noradIds, passes: res.passes.map(hydratePass) });
        setError(null);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Nie udało się obliczyć przelotów.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [orbits, lat, lon, minuteMs]);

  return { result, error };
}

/**
 * Predicts the best upcoming visible ISS pass (18 h, ≥15°) off the main thread
 * via the shared astronomical Web Worker.
 */
export function useIssPassWorker(
  orbit: OrbitRecord | undefined,
  lat: number,
  lon: number,
  minuteMs: number,
): { pass: SatellitePass | null; loading: boolean } {
  const [pass, setPass] = useState<SatellitePass | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!orbit) {
      setPass(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    callAstroWorker({
      type: 'issPass',
      orbit,
      lat,
      lon,
      minuteMs,
    })
      .then((res) => {
        if (cancelled) return;
        if (res.ok && res.type === 'issPass') {
          setPass(res.pass ? hydratePass(res.pass) : null);
        }
        setLoading(false);
      })
      .catch(() => {
        if (!cancelled) {
          setPass(null);
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [orbit, lat, lon, minuteMs]);

  return { pass, loading };
}

/**
 * Computes the nearest best observing night for a single catalog object
 * off the main thread via the shared astronomical Web Worker.
 */
export function useBestObservingNightWorker(
  item: CatalogItem | undefined,
  refMs: number,
  lat: number,
  lon: number,
): { bestNight: BestObservingNight | null; loading: boolean } {
  const [bestNight, setBestNight] = useState<BestObservingNight | null>(null);
  const [loading, setLoading] = useState(Boolean(item));

  useEffect(() => {
    if (!item) {
      setBestNight(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    callAstroWorker({
      type: 'bestObservingNight',
      item,
      refMs,
      lat,
      lon,
    })
      .then((res) => {
        if (cancelled) return;
        if (res.ok && res.type === 'bestObservingNight') {
          setBestNight({
            ...res.best,
            date: new Date(res.best.date),
            culminationTime: res.best.culminationTime
              ? new Date(res.best.culminationTime)
              : null,
          });
        }
        setLoading(false);
      })
      .catch(() => {
        if (!cancelled) {
          setBestNight(null);
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [item, refMs, lat, lon]);

  return { bestNight, loading };
}
