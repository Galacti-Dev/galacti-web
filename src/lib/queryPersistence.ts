import type { DehydratedState } from '@tanstack/react-query';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { del, get, set } from 'idb-keyval';
import {
  APP_CACHE_BUSTER,
  PERSIST_MAX_AGE_MS,
  shouldPersistQueryKey,
} from './cachePolicy';

export const IDB_QUERY_CACHE_KEY = 'galacti_rq_cache_v1';
/** Orbits of all active satellites, saved by the Orbit tab */
export const ORBITS_STORAGE_KEY = 'galacti_active_orbits_v1';

const idbStorage = {
  getItem: async (key: string): Promise<string | null> => {
    try {
      const value = await get<string>(key);
      return typeof value === 'string' ? value : null;
    } catch {
      return null;
    }
  },
  setItem: async (key: string, value: string): Promise<void> => {
    try {
      await set(key, value);
    } catch {
      // Ignore quota or private-mode IndexedDB errors
    }
  },
  removeItem: async (key: string): Promise<void> => {
    try {
      await del(key);
    } catch {
      // Ignore
    }
  },
};

/** A failed refresh keeps the older data, so it is saved as it was after the last success. */
function asLastSuccess(query: DehydratedState['queries'][number]) {
  if (query.state.status !== 'error') return query;
  return {
    ...query,
    state: {
      ...query.state,
      status: 'success' as const,
      error: null,
      fetchFailureCount: 0,
      fetchFailureReason: null,
    },
  };
}

export const asyncQueryPersister = createAsyncStoragePersister({
  storage: idbStorage,
  key: IDB_QUERY_CACHE_KEY,
  throttleTime: 1000,
  serialize: (client) =>
    JSON.stringify({
      ...client,
      clientState: { ...client.clientState, queries: client.clientState.queries.map(asLastSuccess) },
    }),
});

export const persistOptions = {
  persister: asyncQueryPersister,
  maxAge: PERSIST_MAX_AGE_MS,
  buster: APP_CACHE_BUSTER,
  dehydrateOptions: {
    shouldDehydrateQuery: (query: {
      state: { data: unknown };
      queryKey: readonly unknown[];
    }) => query.state.data !== undefined && shouldPersistQueryKey(query.queryKey),
  },
};

export async function clearPersistedQueryCache(): Promise<void> {
  try {
    await del(IDB_QUERY_CACHE_KEY);
    await del(ORBITS_STORAGE_KEY);
  } catch {
    // Ignore
  }
}
