import { afterEach, describe, expect, it, vi } from 'vitest';
import handler from '../api/proxy';
import {
  parseKpForecastPayload,
  parseNoaaTimeTag,
  parseSolarWindBz,
  parseSolarWindSpeed,
  type KpForecastSlot,
} from '../src/lib/api/noaaAurora';
import { describeKp } from '../src/lib/api/noaaKp';
import {
  assessAurora,
  describeAuroraAlert,
  distanceToOvalKm,
  formatAuroraNight,
  geomagneticLatitudeDeg,
  mayNeedAlert,
  minKpForLevel,
  pickAlertNight,
  pickBestAuroraNight,
  type AuroraConditions,
  type CloudPoint,
} from '../src/lib/astro/aurora';
import { buildAuroraNights } from '../src/lib/astro/auroraNights';
import { shouldPersistQueryKey } from '../src/lib/cachePolicy';
import vercel from '../vercel.json';
import forecastFixture from './fixtures/noaa-kp-forecast-2026-12-22.json';
import bzFixture from './fixtures/noaa-solar-wind-mag-field-2026-12-22.json';
import speedFixture from './fixtures/noaa-solar-wind-speed-2026-12-22.json';

const LAT = 49.68;
const LON = 19.44;
const TZ = 'Europe/Warsaw';
const HOUR = 3_600_000;
const NOW = Date.parse('2026-12-22T08:48:00Z');
const GEOMAG = geomagneticLatitudeDeg(LAT, LON);

function conditions(patch: Partial<AuroraConditions>): AuroraConditions {
  return {
    geomagLatDeg: GEOMAG,
    kp: 3,
    isDark: true,
    cloudPct: 10,
    moonAltitudeDeg: -10,
    moonIllumPct: 5,
    ...patch,
  };
}

/** Quiet 3-day forecast from 2026-12-22 06:00 UTC with chosen Kp values at given UTC times. */
function makeSlots(peaks: Record<string, number>): KpForecastSlot[] {
  const first = Date.parse('2026-12-22T06:00:00Z');
  return Array.from({ length: 23 }, (_, i) => {
    const startMs = first + i * 3 * HOUR;
    const kp = peaks[new Date(startMs).toISOString().slice(0, 16)] ?? 2;
    return { startMs, kp, status: 'predicted', noaaScale: null };
  });
}

function makeClouds(pct: (ms: number) => number): CloudPoint[] {
  const first = Date.parse('2026-12-22T00:00:00Z');
  return Array.from({ length: 96 }, (_, i) => {
    const ms = first + i * HOUR;
    return { timeIso: new Date(ms).toISOString(), cloudCoverPct: pct(ms) };
  });
}

describe('NOAA Kp forecast parser', () => {
  it('parses the saved live response from 2026-12-22', () => {
    const slots = parseKpForecastPayload(forecastFixture);
    expect(slots).toHaveLength(81);
    expect(slots[0]).toEqual({
      startMs: Date.parse('2026-12-15T00:00:00Z'),
      kp: 2,
      status: 'observed',
      noaaScale: null,
    });
    expect(slots.find((s) => s.startMs === Date.parse('2026-12-24T03:00:00Z'))).toEqual({
      startMs: Date.parse('2026-12-24T03:00:00Z'),
      kp: 5,
      status: 'predicted',
      noaaScale: 'G1',
    });
    expect(slots.at(-1)?.startMs).toBe(Date.parse('2026-12-25T00:00:00Z'));
    expect(slots.filter((s) => s.status === 'observed')).toHaveLength(58);
    expect(slots.filter((s) => s.status === 'estimated')).toHaveLength(6);
    expect(slots.filter((s) => s.status === 'predicted')).toHaveLength(17);
  });

  it('throws on any malformed row instead of defaulting to 0', () => {
    const good = { time_tag: '2026-12-22T21:00:00', kp: 2.33, observed: 'predicted', noaa_scale: null };
    expect(parseKpForecastPayload([good])).toHaveLength(1);

    const { kp: _kp, ...withoutKp } = good;
    const broken: unknown[] = [
      withoutKp,
      { ...good, kp: null },
      { ...good, kp: '2.33' },
      { ...good, kp: 9.5 },
      { ...good, kp: -1 },
      { ...good, time_tag: 'wkrótce' },
      { ...good, time_tag: '2026-12-22T22:00:00' },
      { ...good, observed: 'maybe' },
      { ...good, noaa_scale: 'G7' },
      ['2026-12-22T21:00:00', 2.33, 'predicted', null],
      null,
    ];
    for (const row of broken) {
      expect(() => parseKpForecastPayload([row]), JSON.stringify(row)).toThrow();
    }
    expect(() => parseKpForecastPayload([])).toThrow();
    expect(() => parseKpForecastPayload({ error: 'x' })).toThrow();
    expect(() => parseKpForecastPayload([good, good])).toThrow('uporządkowana');
    expect(() => parseKpForecastPayload([{ ...good, observed: 'observed' }])).toThrow('nie zawiera');
  });

  it('reads NOAA time tags as UTC, with or without "Z"', () => {
    expect(parseNoaaTimeTag('2026-12-22T03:00:00')).toBe(Date.UTC(2026, 11, 22, 3));
    expect(parseNoaaTimeTag('2026-12-22T08:45:00Z')).toBe(Date.UTC(2026, 11, 22, 8, 45));
  });

  it('parses solar wind summaries strictly', () => {
    expect(parseSolarWindSpeed(speedFixture)).toEqual({
      speedKmS: 318,
      speedAtMs: Date.UTC(2026, 11, 22, 8, 45),
    });
    expect(parseSolarWindBz(bzFixture)).toEqual({ bzNt: 0, bzAtMs: Date.UTC(2026, 11, 22, 8, 45) });
    expect(() => parseSolarWindSpeed([{ proton_speed: null, time_tag: '2026-12-22T08:45:00Z' }])).toThrow();
    expect(() => parseSolarWindBz([{ bt: 5, time_tag: '2026-12-22T08:45:00Z' }])).toThrow();
    expect(() => parseSolarWindBz([])).toThrow();
  });
});

describe('geomagnetic thresholds', () => {
  it('computes the geomagnetic latitude of Pewel Wielka and of the pole itself', () => {
    expect(GEOMAG).toBeCloseTo(48.29, 2);
    // NCEI gives the same pole as 80.85°N geodetic, 80.79°N geocentric.
    expect(geomagneticLatitudeDeg(80.85, -72.76)).toBeCloseTo(90, 1);
  });

  it('matches the approved table for 49.68 N', () => {
    expect(minKpForLevel(GEOMAG, 'low')).toBe(4.67);
    expect(minKpForLevel(GEOMAG, 'real')).toBe(8);
    expect(minKpForLevel(GEOMAG, 'high')).toBe(9);
    expect(distanceToOvalKm(GEOMAG, 7)).toBeCloseTo(413, 0);
    expect(distanceToOvalKm(GEOMAG, 9)).toBe(0);
  });
});

describe('assessAurora for Gdańsk', () => {
  const gdansk = geomagneticLatitudeDeg(54.35, 18.65);

  it('needs both the oval within 1000 km and Kp 4.67 for a low chance', () => {
    // The oval is already within 1000 km at Kp 2.33, but the Kp is too weak.
    expect(distanceToOvalKm(gdansk, 2.33)).toBeCloseTo(934, 0);
    expect(assessAurora(conditions({ geomagLatDeg: gdansk, kp: 2.33 }))).toEqual({
      level: 'none',
      reason: 'Kp 2,33 to za słaba aktywność, żeby liczyć tu na zorzę.',
    });
    expect(assessAurora(conditions({ geomagLatDeg: gdansk, kp: 4.33 })).level).toBe('none');
    expect(assessAurora(conditions({ geomagLatDeg: gdansk, kp: 4.67 })).level).toBe('low');
    expect(assessAurora(conditions({ geomagLatDeg: gdansk, kp: 5 })).level).toBe('low');
    expect(minKpForLevel(gdansk, 'low')).toBe(4.67);
  });
});

describe('assessAurora for 49.68 N', () => {
  it('rates Kp 3, 7 and 9 on a clear dark night', () => {
    expect(assessAurora(conditions({ kp: 3 }))).toEqual({
      level: 'none',
      reason: 'Przy Kp 3 zorza jest za daleko, ponad 1000 km na północ od Ciebie.',
    });
    expect(assessAurora(conditions({ kp: 7 })).level).toBe('low');
    expect(assessAurora(conditions({ kp: 7 })).reason).toContain('ok. 400 km');
    expect(assessAurora(conditions({ kp: 8 })).level).toBe('real');
    expect(assessAurora(conditions({ kp: 9 }))).toEqual({
      level: 'high',
      reason: 'Przy Kp 9 owal zorzy sięga nad Twoją lokalizację.',
    });
  });

  it('gives no chance in daylight, whatever the Kp', () => {
    for (const kp of [3, 7, 9]) {
      const day = assessAurora(conditions({ kp, isDark: false }));
      expect(day.level).toBe('none');
      expect(day.reason).toContain('po zmroku');
    }
  });

  it('gives no chance under full cloud; 60% still passes and 61% does not', () => {
    for (const kp of [7, 9]) {
      const overcast = assessAurora(conditions({ kp, cloudPct: 100 }));
      expect(overcast.level).toBe('none');
      expect(overcast.reason).toBe(`Chmury (100%) zasłonią niebo, mimo Kp ${kp}.`);
    }
    expect(assessAurora(conditions({ kp: 9, cloudPct: 60 })).level).toBe('high');
    expect(assessAurora(conditions({ kp: 9, cloudPct: 61 })).level).toBe('none');
    expect(assessAurora(conditions({ kp: 9, cloudPct: null })).level).toBe('high');
  });

  it('calls a low chance below Kp 6.67 a photo-only glow low in the north', () => {
    for (const kp of [4.67, 5, 6.33]) {
      const { level, reason } = assessAurora(conditions({ kp }));
      expect(level).toBe('low');
      expect(reason).toContain(
        'co najwyżej nisko nad północnym horyzontem, raczej widoczna tylko na zdjęciu',
      );
    }
    const stronger = assessAurora(conditions({ kp: 6.67 }));
    expect(stronger.level).toBe('low');
    expect(stronger.reason).not.toContain('na zdjęciu');
  });

  it('mentions a bright Moon above the horizon without changing the level', () => {
    const moonlit = assessAurora(conditions({ kp: 8, moonAltitudeDeg: 40, moonIllumPct: 98 }));
    expect(moonlit.level).toBe('real');
    expect(moonlit.reason).toContain('jasny Księżyc (98%) osłabi widoczność');
    const set = assessAurora(conditions({ kp: 8, moonAltitudeDeg: -1, moonIllumPct: 98 }));
    expect(set.reason).not.toContain('Księżyc');
  });
});

describe('buildAuroraNights', () => {
  it('assesses three nights from the saved forecast', () => {
    const nights = buildAuroraNights(parseKpForecastPayload(forecastFixture), undefined, LAT, LON, NOW);
    expect(nights.map((n) => n.level)).toEqual(['none', 'low', 'none']);
    expect(nights.map((n) => n.maxKp)).toEqual([3.67, 5, 3.33]);
    expect(nights.map((n) => formatAuroraNight(n, NOW, TZ))).toEqual([
      'dziś w nocy',
      'jutro w nocy',
      'w nocy 24/25.12',
    ]);
    // Astronomical darkness 17:43–05:38 CET.
    expect(new Date(nights[0].startMs).toISOString().slice(0, 16)).toBe('2026-12-22T16:43');
    expect(new Date(nights[0].endMs).toISOString().slice(0, 16)).toBe('2026-12-23T04:38');
    // Forecast ends at 03:00 UTC, before the third night does.
    expect(nights.map((n) => n.isPartial)).toEqual([false, false, true]);
    expect(nights.every((n) => n.missingClouds)).toBe(true);

    const best = pickBestAuroraNight(nights)!;
    expect(new Date(best.bestWindow!.startMs).toISOString().slice(0, 16)).toBe('2026-12-24T03:00');
    expect(new Date(best.bestWindow!.endMs).toISOString().slice(0, 16)).toBe('2026-12-24T04:39');
    expect(pickAlertNight(nights)).toBeNull();
  });

  it('skips cloudy hours when choosing the window', () => {
    const slots = makeSlots({ '2026-12-22T21:00': 8 });
    const cloudyUntil = Date.parse('2026-12-22T22:00:00Z');
    const nights = buildAuroraNights(
      slots,
      makeClouds((ms) => (ms < cloudyUntil ? 100 : 20)),
      LAT,
      LON,
      NOW,
    );
    expect(nights[0].level).toBe('real');
    expect(nights[0].bestWindow).toMatchObject({
      startMs: cloudyUntil,
      endMs: Date.parse('2026-12-23T00:00:00Z'),
      kp: 8,
      avgCloudPct: 20,
    });
  });

  it('starts from now during an ongoing night', () => {
    const now = Date.parse('2026-12-23T01:20:00Z');
    const nights = buildAuroraNights(makeSlots({}), undefined, LAT, LON, now);
    expect(formatAuroraNight(nights[0], now, TZ)).toBe('tej nocy');
    expect(nights[0].hours[0].startMs).toBe(now);
  });

  it('returns nothing when the saved forecast has expired', () => {
    const later = Date.parse('2026-12-28T12:00:00Z');
    expect(buildAuroraNights(makeSlots({}), undefined, LAT, LON, later)).toEqual([]);
  });
});

describe('alert on Dzisiaj', () => {
  const clear = makeClouds(() => 10);
  const alertFor = (peaks: Record<string, number>, clouds: CloudPoint[] | undefined = clear) =>
    pickAlertNight(buildAuroraNights(makeSlots(peaks), clouds, LAT, LON, NOW));

  it('appears for Kp 7 at night and honestly says the chance is low', () => {
    const night = alertFor({ '2026-12-23T21:00': 7 })!;
    expect(night.level).toBe('low');
    const alert = describeAuroraAlert(night, NOW, TZ);
    expect(alert.title).toBe('Silna burza geomagnetyczna jutro w nocy');
    expect(alert.text).toContain('Szansa na zorzę u Ciebie jest mała.');
  });

  it('stays hidden below Kp 7, in daytime and under full cloud', () => {
    expect(alertFor({ '2026-12-23T21:00': 6.67 })).toBeNull();
    expect(alertFor({ '2026-12-23T09:00': 9 })).toBeNull();
    expect(alertFor({ '2026-12-23T21:00': 7 }, makeClouds(() => 100))).toBeNull();
    expect(alertFor({ '2026-12-23T21:00': 9 }, makeClouds(() => 100))).toBeNull();
  });

  it('announces a real or high chance by its level', () => {
    const night = alertFor({ '2026-12-22T21:00': 9 })!;
    expect(describeAuroraAlert(night, NOW, TZ).title).toBe('Duża szansa na zorzę dziś w nocy');
  });

  it('pre-check ignores quiet and past intervals', () => {
    const slots = makeSlots({ '2026-12-22T21:00': 7 });
    expect(mayNeedAlert(makeSlots({}), LAT, LON, NOW)).toBe(false);
    expect(mayNeedAlert(slots, LAT, LON, NOW)).toBe(true);
    expect(mayNeedAlert(slots, LAT, LON, Date.parse('2026-12-23T00:00:00Z'))).toBe(false);
  });
});

describe('proxy, cache and Kp card', () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each([
    'products/noaa-planetary-k-index.json',
    'products/noaa-planetary-k-index-forecast.json',
    'products/summary/solar-wind-speed.json',
    'products/summary/solar-wind-mag-field.json',
  ])('routes /api/proxy/noaa/%s to the same NOAA file', async (file) => {
    const rewrite = vercel.rewrites.find((r) =>
      new RegExp(`^${r.source}$`).test(`/api/proxy/noaa/${file}`),
    )!;
    const service = new URLSearchParams(rewrite.destination.split('?')[1]).get('service')!;
    const fetchMock = vi.fn(async (_url: string) => new Response('[]', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const send = vi.fn();
    const json = vi.fn();
    await handler({ query: { service } }, { setHeader: vi.fn(), status: () => ({ send, json }) });
    expect(fetchMock.mock.calls[0][0]).toBe(`https://services.swpc.noaa.gov/${file}`);
    expect(send).toHaveBeenCalledWith('[]');
  });

  it('keeps the forecast and solar wind for offline use', () => {
    expect(shouldPersistQueryKey(['noaa-kp-forecast'])).toBe(true);
    expect(shouldPersistQueryKey(['noaa-solar-wind'])).toBe(true);
  });

  it('no longer promises aurora on the Kp card at Kp 4', () => {
    expect(describeKp(4.3).description).toBe('Aktywne pole geomagnetyczne');
  });
});
