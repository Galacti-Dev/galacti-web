import { useEffect, useState } from 'react';
import type { NgcFilters, NgcLookup, NgcQueryResult } from '../lib/astro/ngc';
import type { CatalogItem } from '../types';
import { callAstroWorker } from './useEventsWorker';

const LOAD_ERROR = 'Nie udało się wczytać katalogu NGC/IC.';

/**
 * Filtered NGC/IC list computed in the Web Worker. Pass null to skip the work.
 * The previous result stays on screen until the next one arrives.
 */
export function useNgcQuery(
  filters: NgcFilters | null,
  nowMs: number,
  lat: number,
  lon: number,
  limit: number,
): { result: NgcQueryResult | null; error: string | null } {
  const [result, setResult] = useState<NgcQueryResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Filters are plain data, so their JSON is a stable dependency
  const key = filters ? JSON.stringify(filters) : null;

  useEffect(() => {
    if (key === null) {
      setResult(null);
      setError(null);
      return;
    }
    let cancelled = false;
    callAstroWorker({
      type: 'ngcQuery',
      filters: JSON.parse(key) as NgcFilters,
      nowMs,
      lat,
      lon,
      limit,
    })
      .then((res) => {
        if (cancelled || !res.ok || res.type !== 'ngcQuery') return;
        setResult(res.result);
        setError(null);
      })
      .catch(() => {
        if (!cancelled) setError(LOAD_ERROR);
      });
    return () => {
      cancelled = true;
    };
  }, [key, nowMs, lat, lon, limit]);

  return { result, error };
}

export type NgcLookupState = NgcLookup | { status: 'idle' | 'loading' | 'error' };

/** Looks up one object by its NGC/IC number. Pass null to skip. */
export function useNgcLookup(id: string | null): NgcLookupState {
  const [state, setState] = useState<{ id: string; lookup: NgcLookupState } | null>(null);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    callAstroWorker({ type: 'ngcLookup', ngcId: id })
      .then((res) => {
        if (!cancelled && res.ok && res.type === 'ngcLookup') setState({ id, lookup: res.lookup });
      })
      .catch(() => {
        if (!cancelled) setState({ id, lookup: { status: 'error' } });
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (!id) return { status: 'idle' };
  return state?.id === id ? state.lookup : { status: 'loading' };
}

/** NGC/IC objects bright enough for the sky map; loaded once `enabled` turns true. */
export function useNgcForSkyMap(enabled: boolean): CatalogItem[] {
  const [items, setItems] = useState<CatalogItem[]>([]);
  const needed = enabled && items.length === 0;

  useEffect(() => {
    if (!needed) return;
    let cancelled = false;
    callAstroWorker({ type: 'ngcSkyMap' })
      .then((res) => {
        if (!cancelled && res.ok && res.type === 'ngcSkyMap') setItems(res.items);
      })
      .catch(() => {
        // The map works without them
      });
    return () => {
      cancelled = true;
    };
  }, [needed]);

  return items;
}
