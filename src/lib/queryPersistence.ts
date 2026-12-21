import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { del, get, set } from 'idb-keyval';
import {
  APP_CACHE_BUSTER,
  PERSIST_MAX_AGE_MS,
  shouldPersistQueryKey,
} from './cachePolicy';

export const IDB_QUERY_CACHE_KEY = 'galacti_rq_cache_v1';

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

export const asyncQueryPersister = createAsyncStoragePersister({
  storage: idbStorage,
  key: IDB_QUERY_CACHE_KEY,
  throttleTime: 1000,
});

export const persistOptions = {
  persister: asyncQueryPersister,
  maxAge: PERSIST_MAX_AGE_MS,
  buster: APP_CACHE_BUSTER,
  dehydrateOptions: {
    shouldDehydrateQuery: (query: {
      state: { status: string };
      queryKey: readonly unknown[];
    }) => query.state.status === 'success' && shouldPersistQueryKey(query.queryKey),
  },
};

export async function clearPersistedQueryCache(): Promise<void> {
  try {
    await del(IDB_QUERY_CACHE_KEY);
  } catch {
    // Ignore
  }
}
