import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import sampleCsv from './fixtures/celestrak-active-2026-12-22.csv?raw';
import reference from './fixtures/orbit-reference-2026-12-22.json';
import { OrbitDataDate } from '../src/components/space/orbit/OrbitDataDate';
import { parseOmmCsv } from '../src/lib/astro/orbitRecord';
import { loadActiveOrbits, type OrbitStorage } from '../src/lib/orbit/activeOrbits';
import {
  cameraEye,
  earthRadiusPx,
  fitDistance,
  projectPoint,
  viewProjection,
} from '../src/lib/orbit/camera';
import {
  buildCatalog,
  isGeostationary,
  markStations,
  matchesFilter,
  matchesSearch,
  orderForList,
  SatGroup,
} from '../src/lib/orbit/catalog';
import { FrameQueue, frameStepMs, interpolate, type OrbitFrame } from '../src/lib/orbit/frames';
import {
  EARTH_RADIUS_KM,
  elevationDeg,
  gmstRad,
  heightKm,
  isBehindEarth,
  observerFrame,
  type Vec3,
} from '../src/lib/orbit/geometry';
import { parseHex } from '../src/lib/orbit/globeRenderer';
import { computeFrame, computeOrbitPath, prepareOrbits, stateAt } from '../src/lib/orbit/propagation';
import { isLive, liveClock, simTime, withRate } from '../src/lib/orbit/simClock';

const records = parseOmmCsv(sampleCsv);
const orbits = prepareOrbits(records);
const catalog = buildCatalog(orbits.records);
const TIME_MS = Date.parse(reference.time);
const HOUR_MS = 3_600_000;

const indexOf = (noradId: string) => catalog.noradIds.indexOf(noradId);
const positionAt = (noradId: string, ms: number) =>
  stateAt(orbits.satrecs[indexOf(noradId)], new Date(ms))!.position;
const distanceKm = (p: Vec3, km: number[]) =>
  Math.hypot(...p.map((value, axis) => value * EARTH_RADIUS_KM - km[axis]));

describe('satellite positions', () => {
  it.each(reference.issNasa)('ISS at $time is where NASA has it, within 15 km', (nasa) => {
    expect(distanceKm(positionAt('25544', Date.parse(nasa.time)), nasa.temeKm)).toBeLessThan(15);
  });

  it('agree with Skyfield within 1 km for every kind of orbit', () => {
    expect(reference.satellites).toHaveLength(50);
    for (const satellite of reference.satellites) {
      const position = positionAt(satellite.noradId, TIME_MS);
      expect(distanceKm(position, satellite.temeKm)).toBeLessThan(1);
      expect(Math.abs(heightKm(position) - satellite.heightKm)).toBeLessThan(1);
    }
  });

  it('give the ISS a height of 417 km and a speed of 7.66 km/s at 12:00 UTC', () => {
    const state = stateAt(orbits.satrecs[indexOf('25544')], new Date(TIME_MS))!;
    expect(heightKm(state.position)).toBeCloseTo(417.5, 0);
    expect(Math.hypot(...state.velocity) * EARTH_RADIUS_KM).toBeCloseTo(7.66, 1);
  });

  it('put the geostationary ring at 35 786 km', () => {
    const heights = orbits.records
      .filter((r) => isGeostationary(r) && r.inclination < 0.1)
      .map((r) => heightKm(positionAt(r.noradId, TIME_MS)));
    expect(heights.length).toBeGreaterThanOrEqual(8);
    for (const height of heights) expect(Math.abs(height - 35_786)).toBeLessThan(20);
  });

  it('use the sidereal time of Skyfield', () => {
    expect((gmstRad(TIME_MS) * 180) / Math.PI).toBeCloseTo(reference.gmstDeg, 1);
  });

  it('close the orbit line after one revolution', () => {
    const path = computeOrbitPath(orbits.satrecs[indexOf('25544')], 92.9, TIME_MS);
    expect(path).toHaveLength(257 * 3);
    const gap = Math.hypot(...[0, 1, 2].map((axis) => path[axis] - path[256 * 3 + axis]));
    expect(gap * EARTH_RADIUS_KM).toBeLessThan(150);
  });

  it('leave out objects SGP4 cannot compute and count them', () => {
    const broken = { ...records[0], noradId: '99999', eccentricity: 1.5 };
    // So much drag that it falls out of orbit
    const decayed = { ...records[0], noradId: '99998', bstar: 5 };
    const prepared = prepareOrbits([broken, decayed, records[0]]);
    const frame = computeFrame(prepared.satrecs, TIME_MS + 30 * 24 * HOUR_MS);
    expect(prepared.skippedCount + frame.failedCount).toBe(2);
    expect(Array.from(frame.valid)).toEqual(prepared.records.map((r) => (r === records[0] ? 1 : 0)));
  });
});

describe('CelesTrak CSV', () => {
  it('reads objects with numbers from 100000', () => {
    expect(records).toHaveLength(50);
    expect(records.find((r) => r.noradId === '100001')).toEqual({
      name: 'STARLINK-38128',
      noradId: '100001',
      ...pickNumbers('100001'),
    });
    expect(positionAt('100001', TIME_MS)).toHaveLength(3);
  });

  it('accepts quotes and Windows line ends, drops broken rows', () => {
    const [header, first] = sampleCsv.split('\n');
    const fields = first.split(',');
    const quoted = [`"A ""B"", C"`, ...fields.slice(1)].join(',');
    const noMotion = fields.map((f, i) => (header.split(',')[i] === 'MEAN_MOTION' ? '' : f)).join(',');
    const parsed = parseOmmCsv([header, quoted, noMotion, 'x,y'].join('\r\n'));
    expect(parsed.map((r) => r.name)).toEqual(['A "B", C']);
  });

  it('returns nothing for a message instead of a list', () => {
    expect(parseOmmCsv('GP data has not updated since your last successful download')).toEqual([]);
  });
});

/** Values straight from the file, found by column name. */
function pickNumbers(noradId: string) {
  const [header, ...rows] = sampleCsv.trim().split('\n').map((line) => line.split(','));
  const row = rows.find((r) => r[header.indexOf('NORAD_CAT_ID')] === noradId)!;
  const value = (column: string) => row[header.indexOf(column)];
  return {
    epoch: value('EPOCH'),
    meanMotion: Number(value('MEAN_MOTION')),
    eccentricity: Number(value('ECCENTRICITY')),
    inclination: Number(value('INCLINATION')),
    raan: Number(value('RA_OF_ASC_NODE')),
    argPericenter: Number(value('ARG_OF_PERICENTER')),
    meanAnomaly: Number(value('MEAN_ANOMALY')),
    bstar: Number(value('BSTAR')),
  };
}

describe('filters', () => {
  it('"Nad moim horyzontem" keeps the satellites Skyfield sees above Pewel Wielka', () => {
    const observer = observerFrame(reference.observer.lat, reference.observer.lon, TIME_MS);
    const seen: string[] = [];
    for (const satellite of reference.satellites) {
      const elevation = elevationDeg(positionAt(satellite.noradId, TIME_MS), observer);
      expect(Math.abs(elevation - satellite.elevationDeg)).toBeLessThan(0.05);
      if (elevation > 0) seen.push(satellite.noradId);
    }
    expect(seen).toEqual(
      reference.satellites.filter((s) => s.elevationDeg > 0).map((s) => s.noradId),
    );
    const names = seen.map((id) => catalog.names[indexOf(id)]);
    // Astra 4A stands over the equator at 5° E, the ISS is over the other side of the Earth
    expect(names).toContain('ASTRA 4A');
    expect(names).not.toContain('ISS (ZARYA)');
  });

  it('tell the groups apart', () => {
    const groupOf = (name: string) => catalog.groups[catalog.names.indexOf(name)];
    expect(groupOf('NAVSTAR 48 (USA 151)')).toBe(SatGroup.Navigation);
    expect(groupOf('GSAT0101 (GALILEO-PFM)')).toBe(SatGroup.Navigation);
    expect(groupOf('COSMOS 2433 [GLONASS-M]')).toBe(SatGroup.Navigation);
    expect(groupOf('STARLINK-38128')).toBe(SatGroup.Starlink);
    expect(groupOf('INTELSAT 10-02')).toBe(SatGroup.Geostationary);
    expect(groupOf('ONEWEB-0012')).toBe(SatGroup.Other);
    expect(groupOf('CXO')).toBe(SatGroup.Other);
  });

  it('count a geostationary navigation satellite in both groups', () => {
    const i = catalog.names.indexOf('BEIDOU-2 G3');
    expect(matchesFilter('navigation', catalog.groups[i], catalog.geostationary[i])).toBe(true);
    expect(matchesFilter('geostationary', catalog.groups[i], catalog.geostationary[i])).toBe(true);
  });

  it('mark stations from their list, or only ISS and Tiangong without it', () => {
    const marked = (ids?: string[]) =>
      markStations(catalog, ids).reduce((n, group) => n + (group === SatGroup.Station ? 1 : 0), 0);
    expect(marked(['25544', '48274', '100057'])).toBe(3);
    expect(marked()).toBe(2);
  });

  it('search by name or the start of the number', () => {
    expect(matchesSearch('ISS (ZARYA)', '25544', ' zarya ')).toBe(true);
    expect(matchesSearch('ISS (ZARYA)', '25544', '255')).toBe(true);
    expect(matchesSearch('ISS (ZARYA)', '25544', '544')).toBe(false);
  });

  it('list the exact number first and stations before the rest', () => {
    const groups = markStations(catalog, ['25544', '48274']);
    const all = new Uint8Array(catalog.names.length).fill(1);
    const names = (query: string) =>
      orderForList(all, catalog, groups, query).map((i) => catalog.names[i]);
    expect(names('100001')[0]).toBe('STARLINK-38128');
    expect(names('').slice(0, 2)).toEqual(['ISS (ZARYA)', 'CSS (TIANHE)']);
  });
});

describe('movement between computed frames', () => {
  it('stays within 1 km of SGP4 at the longest step, 5 minutes', () => {
    const step = frameStepMs(600);
    expect(step).toBe(300_000);
    const from = computeFrame(orbits.satrecs, TIME_MS);
    const to = computeFrame(orbits.satrecs, TIME_MS + step);
    orbits.satrecs.forEach((satrec, i) => {
      const exact = stateAt(satrec, new Date(TIME_MS + step / 2))!;
      const { position, velocity } = interpolate({ from, to, u: 0.5 }, i);
      expect(distanceKm(position, exact.position.map((v) => v * EARTH_RADIUS_KM))).toBeLessThan(1);
      const speed = Math.hypot(...velocity) * EARTH_RADIUS_KM;
      expect(speed).toBeCloseTo(Math.hypot(...exact.velocity) * EARTH_RADIUS_KM, 1);
    });
  });

  it('asks for each frame once, one step ahead, and waits when it is late', () => {
    const requested: number[] = [];
    const queue = new FrameQueue((ms) => requested.push(ms));
    const frame = (timeMs: number): OrbitFrame => ({
      timeMs,
      states: new Float32Array(6),
      valid: new Uint8Array(1),
      failedCount: 0,
      sun: [1, 0, 0],
    });
    expect(queue.at(90_000, 1)).toBeNull();
    expect(queue.at(91_000, 1)).toBeNull();
    expect(requested).toEqual([60_000, 120_000, 180_000]);
    queue.add(frame(60_000));
    queue.add(frame(120_000));
    expect(queue.at(90_000, 1)?.u).toBe(0.5);
    // 180 000 has not arrived yet
    expect(queue.at(125_000, 1)).toMatchObject({ to: { timeMs: 120_000 }, u: 1 });
    queue.add(frame(180_000));
    expect(queue.at(135_000, 1)).toMatchObject({ from: { timeMs: 120_000 }, u: 0.25 });
  });
});

describe('simulated time', () => {
  it('runs 600 times faster, stops and returns to now', () => {
    const start = Date.parse('2026-12-22T12:00:00Z');
    const live = liveClock(start);
    expect(isLive(live)).toBe(true);
    const fast = withRate(live, 600, start + 1000);
    expect(new Date(simTime(fast, start + 7000)).toISOString()).toBe('2026-12-22T13:00:01.000Z');
    const paused = withRate(fast, 0, start + 7000);
    expect(new Date(simTime(paused, start + 99_000)).toISOString()).toBe('2026-12-22T13:00:01.000Z');
    expect(isLive(withRate(paused, 1, start + 99_000))).toBe(false);
  });
});

describe('camera', () => {
  const camera = { lon: 0.3, lat: 0.6, distance: 5 };

  it('shows the near side of the Earth in the middle and hides the far side', () => {
    const m = viewProjection(camera, 390 / 360);
    const eye = cameraEye(camera);
    const near = eye.map((value) => value / 5) as Vec3;
    const point = projectPoint(m, near, 390, 360)!;
    expect(point.x).toBeCloseTo(195, 3);
    expect(point.y).toBeCloseTo(180, 3);
    expect(isBehindEarth(eye, near.map((v) => v * 1.05) as Vec3)).toBe(false);
    expect(isBehindEarth(eye, near.map((v) => v * -1.05) as Vec3)).toBe(true);
  });

  it('puts the north pole above the centre', () => {
    const pole = projectPoint(viewProjection(camera, 1), [0, 0, 1], 300, 300)!;
    expect(pole.x).toBeCloseTo(150, 3);
    expect(pole.y).toBeLessThan(150);
  });

  it('fits the geostationary ring on a 358 × 360 px view', () => {
    const distance = fitDistance(6.61, 358 / 360);
    expect(distance).toBeLessThan(60);
    const ring = projectPoint(
      viewProjection({ lon: 0, lat: 0, distance }, 358 / 360),
      [0, 6.61, 0],
      358,
      360,
    )!;
    expect(ring.x).toBeLessThan(358);
    expect(earthRadiusPx(distance, 360)).toBeGreaterThan(20);
  });
});

describe('globe colours', () => {
  it('reads theme tokens also in the short form of the production build', () => {
    expect(parseHex(' #111111')).toEqual(parseHex('#111'));
    expect(parseHex('#ff2e2e')).toEqual([1, 46 / 255, 46 / 255]);
  });
});

describe('list of active satellites', () => {
  afterEach(() => vi.unstubAllGlobals());

  const NOW = Date.parse('2026-12-22T13:00:00Z');
  const saved = (ageHours: number) => ({ csv: sampleCsv, fetchedAt: NOW - ageHours * HOUR_MS });
  const storage = (value: unknown) => ({
    read: vi.fn(async () => value),
    write: vi.fn(async () => {}),
  });
  const respond = (fetchedAt: number, init: ResponseInit = {}) => {
    const mock = vi.fn(async (_url: string) =>
      new Response(sampleCsv, {
        headers: { 'X-Orbits-Fetched-At': new Date(fetchedAt).toISOString() },
        ...init,
      }),
    );
    vi.stubGlobal('fetch', mock);
    return mock;
  };

  it('is not downloaded again within 2 hours', async () => {
    const fetchMock = respond(NOW);
    const result = await loadActiveOrbits(storage(saved(1.9)), NOW);
    expect(result).toEqual({ ...saved(1.9), refreshFailed: false });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('is downloaded through the proxy after 2 hours and saved with the CelesTrak time', async () => {
    const fetchMock = respond(NOW - HOUR_MS);
    const store = storage(saved(2.1));
    const result = await loadActiveOrbits(store, NOW);
    expect(fetchMock.mock.calls).toEqual([['/api/proxy/celestrak/active']]);
    expect(result.fetchedAt).toBe(NOW - HOUR_MS);
    expect(store.write).toHaveBeenCalledWith({ csv: sampleCsv, fetchedAt: NOW - HOUR_MS });
  });

  it('falls back to the saved list, however old, after a single failed attempt', async () => {
    const fetchMock = respond(NOW, { status: 502 });
    const result = await loadActiveOrbits(storage(saved(24 * 30)), NOW);
    expect(result).toEqual({ ...saved(24 * 30), refreshFailed: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('is shown with its date, and with a note only when a refresh failed', async () => {
    const shown = async (ageHours: number) => {
      const { fetchedAt, refreshFailed } = await loadActiveOrbits(storage(saved(ageHours)), NOW);
      return renderToStaticMarkup(
        createElement(OrbitDataDate, { fetchedAt, refreshFailed, timeZone: 'Europe/Warsaw' }),
      ).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
    };
    const fetchMock = respond(NOW, { status: 502 });
    expect(await shown(5)).toBe('dane z: 22.12, 09:00 nie udało się odświeżyć');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    // Young enough, so nothing was downloaded and nothing failed
    expect(await shown(1)).toBe('dane z: 22.12, 13:00');
    respond(NOW);
    expect(await shown(5)).toBe('dane z: 22.12, 14:00');
  });

  it('tells why CelesTrak refused and when the proxy asks again', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Response.json({ error: 'CelesTrak: timeout' }, { status: 502, headers: { 'Retry-After': '1800' } }),
      ),
    );
    await expect(loadActiveOrbits(storage(undefined), NOW)).rejects.toThrow(
      /^Nie udało się pobrać orbit z CelesTrak \(HTTP 502, CelesTrak: timeout\)\. Serwer zapyta ponownie po \d\d:\d\d\.$/,
    );
  });

  it('fails with a message when there is nothing saved, or something unreadable', async () => {
    respond(NOW, { status: 502 });
    const unreadable: OrbitStorage = storage({ csv: 5 });
    await expect(loadActiveOrbits(unreadable, NOW)).rejects.toThrow('HTTP 502');
  });
});
