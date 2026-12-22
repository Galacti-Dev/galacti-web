import { queryOptions } from '@tanstack/react-query';
import { get, set } from 'idb-keyval';
import { orbitDownloadError } from '../api/proxyError';
import { ORBITS_STORAGE_KEY } from '../queryPersistence';

const CYCLE_MS = 2 * 60 * 60 * 1000;

export interface ActiveOrbits {
  csv: string;
  /** When our proxy downloaded the list from CelesTrak */
  fetchedAt: number;
}

export interface ActiveOrbitsResult extends ActiveOrbits {
  /** The saved list is shown because a newer one could not be downloaded */
  refreshFailed: boolean;
}

export interface OrbitStorage {
  read: () => Promise<unknown>;
  write: (orbits: ActiveOrbits) => Promise<void>;
}

const browserStorage: OrbitStorage = {
  read: () => get(ORBITS_STORAGE_KEY),
  write: (orbits) => set(ORBITS_STORAGE_KEY, orbits),
};

function isActiveOrbits(value: unknown): value is ActiveOrbits {
  if (typeof value !== 'object' || value === null) return false;
  const { csv, fetchedAt } = value as Record<string, unknown>;
  return typeof csv === 'string' && csv.startsWith('OBJECT_NAME,') && Number.isFinite(fetchedAt);
}

async function download(): Promise<ActiveOrbits> {
  const res = await fetch('/api/proxy/celestrak/active');
  if (!res.ok) throw await orbitDownloadError(res, 'orbit');
  const orbits = {
    csv: await res.text(),
    fetchedAt: Date.parse(res.headers.get('X-Orbits-Fetched-At') ?? ''),
  };
  if (!isActiveOrbits(orbits)) throw new Error('Nieznany format danych z CelesTrak.');
  return orbits;
}

/**
 * The saved list while it is younger than one CelesTrak update cycle, a new one otherwise.
 * When the download fails, the saved list stays in use, however old. One attempt, no retries.
 */
export async function loadActiveOrbits(
  storage: OrbitStorage = browserStorage,
  now = Date.now(),
): Promise<ActiveOrbitsResult> {
  const stored = await storage.read().catch(() => undefined);
  const saved = isActiveOrbits(stored) ? stored : null;
  if (saved && now - saved.fetchedAt < CYCLE_MS) return { ...saved, refreshFailed: false };

  try {
    const orbits = await download();
    // Storage may be full or blocked. The view works without it.
    await storage.write(orbits).catch(() => {});
    return { ...orbits, refreshFailed: now - orbits.fetchedAt >= CYCLE_MS };
  } catch (err) {
    if (saved) return { ...saved, refreshFailed: true };
    throw err;
  }
}

/** How long until a new list may be available. After a failure, the shortest pause of the proxy. */
function msUntilNextUpdate(result: ActiveOrbitsResult | undefined): number {
  if (!result) return 0;
  if (result.refreshFailed) return 30 * 60 * 1000;
  return Math.max(60_000, result.fetchedAt + CYCLE_MS - Date.now());
}

/**
 * Used only by the Orbit tab. The list has about 2 MB, so it stays out of the shared query cache,
 * which is rewritten as a whole on every change.
 */
export const activeOrbitsQuery = queryOptions({
  queryKey: ['active-orbits'] as const,
  queryFn: () => loadActiveOrbits(),
  staleTime: (query) =>
    query.state.data
      ? query.state.data.fetchedAt + CYCLE_MS - query.state.dataUpdatedAt
      : 0,
  refetchInterval: (query) => msUntilNextUpdate(query.state.data) || false,
  refetchOnReconnect: true,
  retry: false,
  // Has to run offline too, to read the saved list
  networkMode: 'always',
});
