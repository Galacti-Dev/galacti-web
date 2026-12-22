import { dehydrate, hydrate, QueryClient, QueryObserver } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import STATIONS_CSV from './fixtures/celestrak-stations-2026-12-22.csv?raw';
import { fetchStationOrbits } from '../src/lib/api/celestrak';
import { recordNoradId } from '../src/lib/astro/orbitRecord';
import {
  computePassTrajectory,
  predictPasses,
  predictStationPasses,
  selectBestIssPass,
  selectSeparateStations,
} from '../src/lib/astro/satellites';
import {
  findStation,
  ISS_NORAD_ID,
  matchesStationFilter,
  maxPossibleElevationDeg,
  parseStationFilter,
  stationLabel,
  TIANGONG_NORAD_ID,
} from '../src/lib/astro/stations';
import { getNoradId, parseTleList } from '../src/lib/astro/tle';
import { issOrbitQuery, stationOrbitsQuery } from '../src/lib/queries';
import { asyncQueryPersister, persistOptions } from '../src/lib/queryPersistence';

const idb = vi.hoisted(() => ({ store: new Map<string, string>() }));
vi.mock('idb-keyval', () => ({
  get: async (key: string) => idb.store.get(key),
  set: async (key: string, value: string) => void idb.store.set(key, value),
  del: async (key: string) => void idb.store.delete(key),
}));

const PEWEL_LAT = 49.68;
const PEWEL_LON = 19.44;
const NOW = new Date('2026-12-20T20:46:00Z');

// Made-up elements in the real format and with realistic orbits. Not CelesTrak data.
const STATIONS_TEXT = `ISS (ZARYA)
1 25544U 98067A   26354.50000000  .00016717  00000-0  29842-3 0  9997
2 25544  51.6416 247.4627 0006703 130.5360 325.0288 15.49815350481014
CSS (TIANHE)
1 48274U 21035A   26354.50000000  .00020000  00000-0  24000-3 0  9992
2 48274  41.4700 270.0000 0005000 100.0000   0.0000 15.60000000 32005
CSS (MENGTIAN)
1 54216U 22143A   26354.50000000  .00020000  00000-0  24000-3 0  9990
2 54216  41.4700 270.0000 0005000 100.0000   0.1000 15.60000000 32005
TEST DOCKED TO ISS
1 60001U 24001A   26354.50000000  .00016717  00000-0  29842-3 0  9990
2 60001  51.6416 247.4627 0006703 130.5360 325.0288 15.49815350481010
TEST FREE FLYER
1 60002U 24002A   26354.50000000  .00016717  00000-0  29842-3 0  9990
2 60002  51.6416 247.4627 0006703 130.5360 205.0288 15.49815350481010
`;

const stations = parseTleList(STATIONS_TEXT.replace(/\n/g, '\r\n'));

describe('station list', () => {
  it('reads every object of the CelesTrak response with its catalog number', () => {
    expect(stations.map((tle) => [getNoradId(tle.line1), tle.name])).toEqual([
      ['25544', 'ISS (ZARYA)'],
      ['48274', 'CSS (TIANHE)'],
      ['54216', 'CSS (MENGTIAN)'],
      ['60001', 'TEST DOCKED TO ISS'],
      ['60002', 'TEST FREE FLYER'],
    ]);
  });

  it('returns nothing for a response without elements', () => {
    expect(parseTleList('No GP data found')).toEqual([]);
  });

  it('names an object without a name line by its number, not as the ISS', () => {
    const { line1, line2 } = findStation(stations, TIANGONG_NORAD_ID)!;
    expect(parseTleList(`${line1}\n${line2}`)[0].name).toBe('NORAD 48274');
  });

  it('skips modules and docked ships, keeps objects flying on their own', () => {
    const separate = selectSeparateStations(stations, NOW).map((tle) => recordNoradId(tle));
    expect(separate).toEqual(['25544', '48274', '60002']);
  });
});

describe('Tiangong passes over Pewel Wielka', () => {
  const tiangong = findStation(stations, TIANGONG_NORAD_ID)!;
  const passes = predictPasses(tiangong, PEWEL_LAT, PEWEL_LON, NOW);

  // Culminations computed independently with Skyfield 1.x (Python) from the same elements:
  // 21.12 15:35:12Z 17.7° az 173°, 21.12 17:11:27Z 16.3° az 190°, 22.12 16:12:55Z 18.1° az 185°.
  it('match culminations computed independently, within the 30 s step', () => {
    expect(passes).toHaveLength(3);
    const expected = [
      { time: '2026-12-21T15:35:12Z', elevation: 17.7 },
      { time: '2026-12-21T17:11:27Z', elevation: 16.3 },
      { time: '2026-12-22T16:12:55Z', elevation: 18.1 },
    ];
    passes.forEach((pass, i) => {
      const offsetSec = Math.abs(pass.maxTime.getTime() - Date.parse(expected[i].time)) / 1000;
      expect(offsetSec).toBeLessThanOrEqual(30);
      expect(Math.abs(pass.maxElevationDeg - expected[i].elevation)).toBeLessThanOrEqual(0.5);
    });
  });

  it('end early when the station enters the Earth shadow', () => {
    // Still 16° up at 17:11Z, sets below 10° only at 17:13:32Z
    expect(passes[1].endTime.toISOString()).toBe('2026-12-21T17:11:00.000Z');
  });

  it('are dimmer than the ISS: +0.3 mag at 18° and about 1035 km', () => {
    expect(passes[0].approxMagnitude).toBe(0.3);
  });
});

describe('passes of all stations', () => {
  const { noradIds, passes } = predictStationPasses(stations, PEWEL_LAT, PEWEL_LON, NOW);

  it('are sorted by time and hold each station once', () => {
    expect(noradIds).toEqual(['25544', '48274', '60002']);
    const starts = passes.map((pass) => pass.startTime.getTime());
    expect(starts).toEqual([...starts].sort((a, b) => a - b));
    expect(new Set(passes.map((pass) => `${pass.noradId}-${pass.startTime.getTime()}`)).size).toBe(
      passes.length,
    );
  });

  it('keep the ISS passes identical to the ones on the Today banner', () => {
    const iss = findStation(stations, ISS_NORAD_ID)!;
    expect(passes.filter((pass) => pass.noradId === ISS_NORAD_ID)).toEqual(
      predictPasses(iss, PEWEL_LAT, PEWEL_LON, NOW),
    );
  });

  it('give no brightness for objects where it is not known', () => {
    const others = passes.filter((pass) => matchesStationFilter(pass.noradId, 'other'));
    expect(others.length).toBeGreaterThan(0);
    expect(others.every((pass) => pass.approxMagnitude === null)).toBe(true);
  });
});

describe('station filter', () => {
  it('splits stations like the mobile app', () => {
    const idsFor = (filter: 'all' | 'iss' | 'tiangong' | 'other') =>
      ['25544', '48274', '60002'].filter((id) => matchesStationFilter(id, filter));
    expect(idsFor('all')).toEqual(['25544', '48274', '60002']);
    expect(idsFor('iss')).toEqual(['25544']);
    expect(idsFor('tiangong')).toEqual(['48274']);
    expect(idsFor('other')).toEqual(['60002']);
  });

  it('reads the URL parameter and falls back to all', () => {
    expect(parseStationFilter('tiangong')).toBe('tiangong');
    expect(parseStationFilter('mir')).toBe('all');
    expect(parseStationFilter(null)).toBe('all');
  });

  it('labels stations with their common names', () => {
    expect(stationLabel('48274', 'CSS (TIANHE)')).toBe('Tiangong');
    expect(stationLabel('25544', 'ISS (ZARYA)')).toBe('ISS');
    expect(stationLabel('60002', 'TEST FREE FLYER')).toBe('TEST FREE FLYER');
  });
});

describe('highest possible elevation', () => {
  const tiangong = findStation(stations, TIANGONG_NORAD_ID)!;
  const iss = findStation(stations, ISS_NORAD_ID)!;

  it('is about 18° for Tiangong and overhead for the ISS in Pewel Wielka', () => {
    expect(maxPossibleElevationDeg(tiangong, PEWEL_LAT)).toBeCloseTo(18.4, 0);
    expect(maxPossibleElevationDeg(iss, PEWEL_LAT)).toBe(90);
  });

  it('is the same on both hemispheres and below the horizon near the pole', () => {
    expect(maxPossibleElevationDeg(tiangong, -PEWEL_LAT)).toBe(
      maxPossibleElevationDeg(tiangong, PEWEL_LAT),
    );
    expect(maxPossibleElevationDeg(tiangong, 80)).toBeLessThan(0);
  });
});

describe('fetching stations', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('returns every object of the CSV list from one request to our proxy', async () => {
    const fetchMock = vi.fn(async (_url: string) => new Response(STATIONS_CSV));
    vi.stubGlobal('fetch', fetchMock);
    const records = await fetchStationOrbits();
    expect(records).toHaveLength(17);
    expect(fetchMock.mock.calls).toEqual([['/api/proxy/celestrak/stations']]);
    expect(issOrbitQuery.select(records).name).toBe('ISS (ZARYA)');
    // A ship that has no TLE any more, because its number has six digits
    expect(findStation(records, '100057')?.name).toBe('SOYUZ-MS 29');
  });

  it('does not ask CelesTrak directly or again after an error', async () => {
    const fetchMock = vi.fn(async (_url: string) => new Response('{}', { status: 502 }));
    vi.stubGlobal('fetch', fetchMock);
    await expect(fetchStationOrbits()).rejects.toThrow('HTTP 502');
    expect(fetchMock.mock.calls).toEqual([['/api/proxy/celestrak/stations']]);
    expect(stationOrbitsQuery.retry).toBe(false);
  });

  it('fails with a clear message when neither station is in the response', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('No GP data found')));
    await expect(fetchStationOrbits()).rejects.toThrow(
      'Nie znaleziono elementów orbitalnych ISS ani Tiangong.',
    );
  });
});

describe('stations saved in the browser by an older version', () => {
  /** What the components get from the saved query cache while offline. */
  function restore(savedData: unknown) {
    const old = new QueryClient();
    old.setQueryData(['celestrak-tle', 'stations'], savedData);
    const client = new QueryClient();
    hydrate(client, JSON.parse(JSON.stringify(dehydrate(old))));
    return {
      stations: new QueryObserver(client, { ...stationOrbitsQuery, enabled: false }).getCurrentResult(),
      iss: new QueryObserver(client, { ...issOrbitQuery, enabled: false }).getCurrentResult(),
    };
  }

  it('TLE keeps working in the passes, the ISS banner and the sky map', () => {
    const restored = restore(stations);
    const orbits = restored.stations.data!;
    expect(predictStationPasses(orbits, PEWEL_LAT, PEWEL_LON, NOW)).toEqual(
      predictStationPasses(stations, PEWEL_LAT, PEWEL_LON, NOW),
    );

    const iss = restored.iss.data!;
    const noon = new Date('2026-12-21T12:00:00Z');
    const banner = selectBestIssPass(predictPasses(iss, PEWEL_LAT, PEWEL_LON, noon), noon.getTime());
    expect(banner?.noradId).toBe(ISS_NORAD_ID);
    expect(banner?.maxTime.toISOString().slice(0, 16)).toBe('2026-12-21T15:52');
    expect(banner?.maxElevationDeg).toBe(74);

    const pass = predictPasses(findStation(orbits, TIANGONG_NORAD_ID)!, PEWEL_LAT, PEWEL_LON, NOW)[0];
    const track = computePassTrajectory(
      findStation(orbits, TIANGONG_NORAD_ID)!,
      pass.startTime,
      pass.endTime,
      PEWEL_LAT,
      PEWEL_LON,
    );
    expect(Math.max(...track.map((point) => point.altitudeDeg))).toBeCloseTo(17.7, 0);
  });

  it('stays saved with its real age when a refresh fails', async () => {
    const storage = new Map<string, string>();
    idb.store = storage;
    const client = new QueryClient();
    const savedAt = NOW.getTime() - 3 * 3_600_000;
    client.setQueryData(['celestrak-tle', 'stations'], stations, { updatedAt: savedAt });
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 502 })));
    await expect(client.fetchQuery({ ...stationOrbitsQuery, staleTime: 0 })).rejects.toThrow();

    await asyncQueryPersister.persistClient({
      buster: '',
      timestamp: 0,
      clientState: dehydrate(client, persistOptions.dehydrateOptions),
    });
    await vi.waitFor(() => expect(storage.size).toBe(1));
    const restored = new QueryClient();
    hydrate(restored, (await asyncQueryPersister.restoreClient())!.clientState);
    const observer = new QueryObserver(restored, { ...stationOrbitsQuery, enabled: false });
    expect(observer.getCurrentResult()).toMatchObject({
      status: 'success',
      data: stations,
      dataUpdatedAt: savedAt,
    });
  });

  it('drops broken records and keeps the good ones', () => {
    const { data } = restore([null, 'x', { name: 'A' }, { name: 'B', line1: '1 1', line2: '2 1' }, stations[0]]).stations;
    expect(data).toEqual([stations[0]]);
  });

  it.each([
    ['an object', { name: 'ISS' }],
    ['text', 'ISS (ZARYA)'],
    ['a list of something else', [{ id: 25544 }]],
  ])('turns %s into an error state instead of a crash', (_label, saved) => {
    const { stations: list, iss } = restore(saved);
    expect(list.data).toBeUndefined();
    expect(list.status).toBe('error');
    expect(iss.data).toBeUndefined();
    expect(iss.status).toBe('error');
  });
});
