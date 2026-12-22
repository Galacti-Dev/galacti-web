import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import sampleCsv from './fixtures/celestrak-active-2026-12-22.csv?raw';

// The Runtime Cache of Vercel, which outlives a function instance
const runtimeCache = vi.hoisted(() => ({
  entries: new Map<string, { value: unknown; expires: number }>(),
  broken: false,
}));
vi.mock('@vercel/functions', () => ({
  getCache: () => ({
    get: async (key: string) => {
      if (runtimeCache.broken) throw new Error('unavailable');
      const entry = runtimeCache.entries.get(key);
      return entry && entry.expires > Date.now() ? entry.value : undefined;
    },
    set: async (key: string, value: unknown, { ttl }: { ttl: number }) => {
      if (runtimeCache.broken) throw new Error('unavailable');
      runtimeCache.entries.set(key, { value, expires: Date.now() + ttl * 1000 });
    },
  }),
}));

import handler, { reduceOrbitCsv, resetInstanceMemory } from '../api/proxy';
import { parseOmmCsv } from '../src/lib/astro/orbitRecord';

const START = Date.parse('2026-12-22T13:00:00Z');
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

async function request(service: string) {
  const headers: Record<string, string> = {};
  let status = 0;
  let body: unknown;
  await handler(
    { query: { service } },
    {
      setHeader: (name, value) => {
        headers[name] = value;
      },
      status: (code) => {
        status = code;
        return {
          json: (value) => {
            body = value;
          },
          send: (value) => {
            body = value;
          },
        };
      },
    },
  );
  return { status, headers, body };
}

let celestrak: ReturnType<typeof vi.fn<(url: string, init: RequestInit) => Promise<Response>>>;

beforeEach(() => {
  vi.useFakeTimers({ now: START, toFake: ['Date', 'setTimeout', 'clearTimeout'] });
  vi.spyOn(console, 'error').mockImplementation(() => {});
  runtimeCache.entries.clear();
  runtimeCache.broken = false;
  resetInstanceMemory();
  celestrak = vi.fn(async () => new Response(sampleCsv));
  vi.stubGlobal('fetch', celestrak);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('CelesTrak proxy', () => {
  it('asks for CSV and returns only the needed columns', async () => {
    const { status, body, headers } = await request('celestrak-active');
    expect(status).toBe(200);
    expect(celestrak.mock.calls[0][0]).toBe(
      'https://celestrak.org/NORAD/elements/gp.php?GROUP=active&FORMAT=csv',
    );
    expect(String(body).split('\n')[0]).toBe(
      'OBJECT_NAME,NORAD_CAT_ID,EPOCH,MEAN_MOTION,ECCENTRICITY,INCLINATION,RA_OF_ASC_NODE,ARG_OF_PERICENTER,MEAN_ANOMALY,BSTAR',
    );
    expect(parseOmmCsv(String(body))).toEqual(parseOmmCsv(sampleCsv));
    expect(headers['X-Orbits-Fetched-At']).toBe('2026-12-22T13:00:00.000Z');
    expect(headers['Cache-Control']).toBe('public, s-maxage=7200');
  });

  it.each(['celestrak-active', 'celestrak-stations'])(
    'downloads %s once per 2 hours, also after a new deployment',
    async (service) => {
      await request(service);
      vi.setSystemTime(START + 2 * HOUR - MINUTE);
      resetInstanceMemory();
      const late = await request(service);
      expect(late.headers['Cache-Control']).toBe('public, s-maxage=60');
      expect(celestrak).toHaveBeenCalledTimes(1);
      vi.setSystemTime(START + 2 * HOUR);
      await request(service);
      expect(celestrak).toHaveBeenCalledTimes(2);
    },
  );

  it('shares one download between simultaneous requests', async () => {
    await Promise.all([1, 2, 3].map(() => request('celestrak-active')));
    expect(celestrak).toHaveBeenCalledTimes(1);
  });

  it.each([
    [500, 30],
    [503, 30],
    [403, 120],
    [404, 120],
    [301, 120],
    [502, 120],
  ])('after HTTP %i waits %i minutes, for both lists', async (code, minutes) => {
    celestrak.mockImplementation(async () => new Response('', { status: code }));
    const failed = await request('celestrak-active');
    expect(failed.status).toBe(502);
    expect(failed.headers['Retry-After']).toBe(String(minutes * 60));

    vi.setSystemTime(START + minutes * MINUTE - 1000);
    resetInstanceMemory();
    expect((await request('celestrak-active')).status).toBe(502);
    expect((await request('celestrak-stations')).status).toBe(502);
    expect(celestrak).toHaveBeenCalledTimes(1);

    vi.setSystemTime(START + minutes * MINUTE);
    celestrak.mockImplementation(async () => new Response(sampleCsv));
    expect((await request('celestrak-active')).status).toBe(200);
    expect(celestrak).toHaveBeenCalledTimes(2);
  });

  it('waits 30 minutes after a timeout', async () => {
    celestrak.mockImplementation(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init.signal!.addEventListener('abort', () => reject(new Error('aborted')));
        }),
    );
    const pending = request('celestrak-active');
    await vi.advanceTimersByTimeAsync(20_000);
    const { status, headers } = await pending;
    expect(status).toBe(502);
    expect(headers['Retry-After']).toBe('1800');
  });

  it('waits 2 hours after a message instead of a list or a lost connection', async () => {
    celestrak.mockImplementation(async () => new Response('No GP data found'));
    expect((await request('celestrak-active')).headers['Retry-After']).toBe('7200');
    vi.setSystemTime(START + 2 * HOUR);
    celestrak.mockImplementation(async () => {
      throw new TypeError('fetch failed');
    });
    expect((await request('celestrak-active')).headers['Retry-After']).toBe('7200');
  });

  it('serves the last good list with its date for 7 days while CelesTrak fails', async () => {
    const good = await request('celestrak-active');
    celestrak.mockImplementation(async () => new Response('', { status: 503 }));

    vi.setSystemTime(START + 7 * 24 * HOUR - HOUR);
    resetInstanceMemory();
    const old = await request('celestrak-active');
    expect(old.status).toBe(200);
    expect(old.body).toBe(good.body);
    expect(old.headers['X-Orbits-Fetched-At']).toBe('2026-12-22T13:00:00.000Z');
    // The CDN asks again when the pause ends
    expect(old.headers['Cache-Control']).toBe('public, s-maxage=1800');

    vi.setSystemTime(START + 7 * 24 * HOUR + MINUTE);
    resetInstanceMemory();
    expect((await request('celestrak-active')).status).toBe(502);
  });

  it('keeps to the limits in memory when the Runtime Cache is unavailable', async () => {
    runtimeCache.broken = true;
    await request('celestrak-active');
    expect((await request('celestrak-active')).status).toBe(200);
    expect(celestrak).toHaveBeenCalledTimes(1);
  });

  it('keeps quoted names whole', () => {
    const [header, first] = sampleCsv.split('\n');
    const quoted = ['"A, B"', ...first.split(',').slice(1)].join(',');
    expect(parseOmmCsv(reduceOrbitCsv(`${header}\n${quoted}`))[0].name).toBe('A, B');
  });
});
