import { Body, GeoVector, Observer } from 'astronomy-engine';
import * as satellite from 'satellite.js';
import { describe, expect, it } from 'vitest';
import { parseApodJson, parseApodRss } from '../src/lib/api/nasaApod';
import { describeKp, parseNoaaKpPayload } from '../src/lib/api/noaaKp';
import { estimateSeeing } from '../src/lib/api/openMeteo';
import {
  cleanNewsSummary,
  parseSpaceflightNewsPayload,
} from '../src/lib/api/spaceflightNews';
import {
  angularSeparationDeg,
  computeCatalogItem,
  computeDetailedCatalogItem,
  computeNightWindowBounds,
  getTargetEquatorial,
  raDecToAltAz,
} from '../src/lib/astro/catalog';
import { calculateExposure, formatExposureSeconds } from '../src/lib/astro/exposure';
import { computeMoonInfo, getPolishMoonPhaseName } from '../src/lib/astro/moon';
import { generateSessionPlan, OPTICS_PRESETS } from '../src/lib/astro/sessionPlanner';
import catalogRaw from '../src/data/catalog.json';
import type { CatalogItem } from '../src/types';
import {
  getSunAltitudeDeg,
  isSatelliteSunlit,
  predictPasses,
  predictSatellitePasses,
  selectBestIssPass,
  type SatellitePass,
} from '../src/lib/astro/satellites';
import {
  getTleAgeDays,
  parseTleEpoch,
  parseTleFromText,
} from '../src/lib/astro/tle';
import { computeAstronomicalNight } from '../src/lib/astro/twilight';
import {
  azimuthToCompass,
  formatCountdown,
  formatDuration,
  formatLaunchTitle,
  formatRelativeHoursAgo,
  formatTime,
} from '../src/lib/format';

const PEWEL_LAT = 49.68;
const PEWEL_LON = 19.44;
// 2026-12-20 21:46 CET (UTC+1)
const REF_TIME = new Date('2026-12-20T20:46:00Z');

const SAMPLE_ISS_TLE = `ISS (ZARYA)
1 25544U 98067A   26354.50000000  .00016717  00000-0  29842-3 0  9997
2 25544  51.6416 247.4627 0006703 130.5360 325.0288 15.49815350481014`;

function expectTimeWithinMinutes(actual: Date | null, expectedIso: string, toleranceMin = 2) {
  expect(actual).not.toBeNull();
  const diffMin = Math.abs(actual!.getTime() - Date.parse(expectedIso)) / 60_000;
  expect(diffMin).toBeLessThanOrEqual(toleranceMin);
}

describe('twilight engine (Pewel Wielka, 2026-12-20 21:46 CET)', () => {
  it('matches exact astronomical night window 17:42–05:37 (±2 min)', () => {
    const info = computeAstronomicalNight(REF_TIME, PEWEL_LAT, PEWEL_LON);

    expectTimeWithinMinutes(info.astroDusk, '2026-12-20T16:42:00Z', 2); // 17:42 CET
    expectTimeWithinMinutes(info.astroDawn, '2026-12-21T04:37:00Z', 2); // 05:37 CET
    expect(info.darkDurationMinutes).toBeGreaterThan(713);
    expect(info.darkDurationMinutes).toBeLessThan(717);
    expect(info.isDarkNow).toBe(true);
    expect(info.progress).toBeGreaterThan(0);
    expect(info.progress).toBeLessThan(1);
  });

  it('reports daylight state at solar noon', () => {
    const noon = new Date('2026-12-20T11:00:00Z'); // 12:00 CET
    const info = computeAstronomicalNight(noon, PEWEL_LAT, PEWEL_LON);
    expect(info.isDarkNow).toBe(false);
    expect(info.sunAltitudeDeg).toBeGreaterThan(0);
  });
});

describe('moon engine (Pewel Wielka, 2026-12-20 21:46 CET)', () => {
  it('matches moonrise 12:29, moonset 21.12 04:34 (±2 min), and illumination ~85.5%', () => {
    const moon = computeMoonInfo(REF_TIME, PEWEL_LAT, PEWEL_LON);

    expectTimeWithinMinutes(moon.moonrise, '2026-12-20T11:29:00Z', 2); // 12:29 CET
    expectTimeWithinMinutes(moon.moonset, '2026-12-21T03:34:00Z', 2); // 04:34 CET
    expect(moon.fraction * 100).toBeCloseTo(85.5, 0);
    expect(Math.abs(moon.fraction * 100 - 85.5)).toBeLessThanOrEqual(1.0);
    expect(moon.phaseName).toBe('Garb przybywający');
  });

  it('ensures moonset is strictly after moonrise', () => {
    const moon = computeMoonInfo(REF_TIME, PEWEL_LAT, PEWEL_LON);
    expect(moon.moonrise).not.toBeNull();
    expect(moon.moonset).not.toBeNull();
    expect(moon.moonset!.getTime()).toBeGreaterThan(moon.moonrise!.getTime());
  });

  it('maps phase angles to Polish names accurately', () => {
    expect(getPolishMoonPhaseName(0)).toBe('Nów');
    expect(getPolishMoonPhaseName(90)).toBe('Pierwsza kwadra');
    expect(getPolishMoonPhaseName(135)).toBe('Garb przybywający');
    expect(getPolishMoonPhaseName(180)).toBe('Pełnia');
    expect(getPolishMoonPhaseName(225)).toBe('Garb ubywający');
    expect(getPolishMoonPhaseName(270)).toBe('Ostatnia kwadra');
  });
});

describe('satellite visibility & pass prediction', () => {
  it('parses ISS TLE from CelesTrak 3-line text', () => {
    const tle = parseTleFromText(SAMPLE_ISS_TLE, 'ISS');
    expect(tle).not.toBeNull();
    expect(tle?.name).toContain('ISS');
    expect(tle?.line1.startsWith('1 25544')).toBe(true);
    expect(tle?.line2.startsWith('2 25544')).toBe(true);
  });

  it('detects Earth shadow (umbra) vs sunlit positions', () => {
    const sunVec = GeoVector(Body.Sun, REF_TIME, true);
    const norm = Math.hypot(sunVec.x, sunVec.y, sunVec.z);
    const ux = sunVec.x / norm;
    const uy = sunVec.y / norm;
    const uz = sunVec.z / norm;

    // Directly behind Earth at ISS altitude (~6780 km from center)
    const inShadow = { x: -ux * 6780, y: -uy * 6780, z: -uz * 6780 };
    expect(isSatelliteSunlit(inShadow, REF_TIME)).toBe(false);

    // Directly on the day side at ISS altitude
    const onDaySide = { x: ux * 6780, y: uy * 6780, z: uz * 6780 };
    expect(isSatelliteSunlit(onDaySide, REF_TIME)).toBe(true);
  });

  it('only returns visible passes where ISS is sunlit and Sun < -6 deg', () => {
    const tle = parseTleFromText(SAMPLE_ISS_TLE, 'ISS')!;
    const satrec = satellite.twoline2satrec(tle.line1, tle.line2);
    const observer = new Observer(PEWEL_LAT, PEWEL_LON, 0);
    const start = new Date('2026-12-20T12:00:00Z');
    const passes = predictSatellitePasses(tle, PEWEL_LAT, PEWEL_LON, start, 72, 10, 30);

    // Unfiltered passes (daytime or eclipsed) must be >= visible passes
    const allPasses = predictSatellitePasses(tle, PEWEL_LAT, PEWEL_LON, start, 72, 10, 30, 90, false);
    expect(allPasses.length).toBeGreaterThanOrEqual(passes.length);

    for (const p of passes) {
      expect(p.maxElevationDeg).toBeGreaterThanOrEqual(10);
      expect(p.endTime.getTime()).toBeGreaterThanOrEqual(p.startTime.getTime());
      expect(p.sunAltitudeDeg).toBeLessThan(-6);
      expect(getSunAltitudeDeg(p.maxTime, observer)).toBeLessThan(-6);

      const pv = satellite.propagate(satrec, p.maxTime);
      expect(pv && typeof pv.position !== 'boolean' && pv.position).toBeTruthy();
      if (pv && typeof pv.position !== 'boolean' && pv.position) {
        expect(isSatelliteSunlit(pv.position, p.maxTime)).toBe(true);
      }
    }
  });
});

describe('seeing and Kp helpers', () => {
  it('classifies seeing conditions heuristically', () => {
    expect(estimateSeeing(5, 4, 6).label).toBe('Dobry');
    expect(estimateSeeing(45, 14, 18).label).toBe('Średni');
    expect(estimateSeeing(95, 26, 40).label).toBe('Słaby');
  });

  it('describes Kp index and dot count', () => {
    expect(describeKp(1.0).description).toBe('Spokojne pole geomagnetyczne');
    expect(describeKp(1.0).filledDots).toBe(1);
    expect(describeKp(5.2).description).toContain('G1');
    expect(describeKp(9.0).filledDots).toBe(6);
  });

  it('parses both NOAA Kp response formats strictly', () => {
    // Format 1: array of arrays with header row
    const legacy = [
      ['time_tag', 'Kp', 'a_running', 'station_count'],
      ['2026-12-20 18:00:00.000', '1.33', '5', '7'],
    ];
    expect(parseNoaaKpPayload(legacy).value).toBe(1.3);
    expect(parseNoaaKpPayload(legacy).observedAt).toBe('2026-12-20 18:00:00.000');

    // Format 2: array of objects (current live NOAA format)
    const modern = [
      { time_tag: '2026-12-20T15:00:00', Kp: 1.0, a_running: 4, station_count: 7 },
      { time_tag: '2026-12-20T18:00:00', Kp: 1.33, a_running: 5, station_count: 7 },
    ];
    expect(parseNoaaKpPayload(modern).value).toBe(1.3);
    expect(parseNoaaKpPayload(modern).observedAt).toBe('2026-12-20T18:00:00');
  });

  it('throws when Kp field is missing or invalid instead of defaulting to 0', () => {
    expect(() =>
      parseNoaaKpPayload([{ time_tag: '2026-12-20T18:00:00' }]),
    ).toThrow();
    expect(() =>
      parseNoaaKpPayload([
        ['time_tag', 'a_running'],
        ['2026-12-20 18:00:00', '5'],
      ]),
    ).toThrow();
    expect(() =>
      parseNoaaKpPayload([{ time_tag: '2026-12-20T18:00:00', Kp: null }]),
    ).toThrow();
  });
});

describe('selectBestIssPass', () => {
  it('picks brightest ISS pass within 18h and >= 15 deg elevation', () => {
    const nowMs = Date.parse('2026-12-20T20:00:00Z');
    const makePass = (
      noradId: string,
      name: string,
      offsetHours: number,
      maxElevationDeg: number,
      approxMagnitude: number,
    ): SatellitePass => ({
      noradId,
      name,
      startTime: new Date(nowMs + offsetHours * 3600_000 - 120_000),
      maxTime: new Date(nowMs + offsetHours * 3600_000),
      endTime: new Date(nowMs + offsetHours * 3600_000 + 120_000),
      maxElevationDeg,
      startAzimuthDeg: 220,
      maxAzimuthDeg: 180,
      endAzimuthDeg: 90,
      durationSec: 240,
      approxMagnitude,
      sunAltitudeDeg: -15,
    });

    const passes: SatellitePass[] = [
      makePass('48274', 'CSS (TIANHE)', 2, 65, -4.0), // brighter but not ISS
      makePass('25544', 'ISS (ZARYA)', 3, 14, -3.5), // too low (< 15 deg)
      makePass('25544', 'ISS (ZARYA)', 4, 25, -1.2), // valid, dimmer
      makePass('25544', 'ISS (ZARYA)', 8, 59, -3.7), // valid, brightest ISS!
      makePass('25544', 'ISS (ZARYA)', 22, 80, -4.2), // beyond 18h window
    ];

    const best = selectBestIssPass(passes, nowMs, 18, 15);
    expect(best).not.toBeNull();
    expect(best?.name).toBe('ISS (ZARYA)');
    expect(best?.approxMagnitude).toBe(-3.7);
    expect(best?.maxElevationDeg).toBe(59);
  });
});

describe('format helpers', () => {
  it('converts azimuth to compass direction', () => {
    expect(azimuthToCompass(0)).toBe('N');
    expect(azimuthToCompass(45)).toBe('NE');
    expect(azimuthToCompass(90)).toBe('E');
    expect(azimuthToCompass(135)).toBe('SE');
    expect(azimuthToCompass(180)).toBe('S');
    expect(azimuthToCompass(225)).toBe('SW');
    expect(azimuthToCompass(270)).toBe('W');
    expect(azimuthToCompass(315)).toBe('NW');
    expect(azimuthToCompass(360)).toBe('N');
    expect(azimuthToCompass(-90)).toBe('W');
  });

  it('formats durations, countdowns, relative hours, and launch titles', () => {
    expect(formatDuration(715)).toBe('11h 55m');
    const nowMs = Date.parse('2026-12-20T21:00:00Z');
    expect(formatCountdown('2026-12-20T21:24:11Z', nowMs)).toBe('T-00:24:11');
    expect(formatRelativeHoursAgo('2026-12-20T15:00:00Z', nowMs)).toBe('6h temu');
    expect(formatLaunchTitle('Long March 8A | SatNet LEO Group')).toBe(
      'Long March 8A • SatNet LEO Group',
    );
  });
});

describe('APOD JSON and RSS parsers', () => {
  it('parses NASA APOD JSON response strictly', () => {
    const apod = parseApodJson({
      title: 'Solstice Sunsets',
      date: '2026-12-20',
      explanation: 'Monthly sunset directions.',
      url: 'https://apod.nasa.gov/apod/image/test.jpg',
      hdurl: 'https://apod.nasa.gov/apod/image/test_hd.jpg',
      media_type: 'image',
      copyright: 'Aaron Wilhelm',
    });
    expect(apod.title).toBe('Solstice Sunsets');
    expect(apod.source).toBe('nasa-api');
    expect(apod.hdurl).toContain('test_hd.jpg');
    expect(() => parseApodJson({ date: '2026-12-20' })).toThrow();
  });

  it('parses official NASA APOD Basic RSS XML feed', () => {
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:apod="https://science.nasa.gov/apod/">
  <channel>
    <item>
      <title>Solstice: A Year of California Sunsets</title>
      <pubDate>Sun, 20 Dec 2026 05:05:00 +0000</pubDate>
      <apod:hdurl>https://assets.science.nasa.gov/SunsetsCal.jpg</apod:hdurl>
      <apod:copyright><![CDATA[<a href="https://example.com">Aaron Wilhelm</a>]]></apod:copyright>
      <apod:explanation><![CDATA[<strong>Explanation:</strong> Does the Sun always set in the same direction?]]></apod:explanation>
    </item>
  </channel>
</rss>`;
    const apod = parseApodRss(xml);
    expect(apod.title).toBe('Solstice: A Year of California Sunsets');
    expect(apod.date).toBe('2026-12-20');
    expect(apod.url).toBe('https://assets.science.nasa.gov/SunsetsCal.jpg');
    expect(apod.copyright).toBe('Aaron Wilhelm');
    expect(apod.explanation).toBe('Does the Sun always set in the same direction?');
    expect(apod.source).toBe('nasa-rss');
    expect(() => parseApodRss('<rss><channel></channel></rss>')).toThrow();
  });
});

describe('catalog RA/Dec -> Alt/Az and curve calculation', () => {
  it('places Polaris near observer latitude and due North', () => {
    // Polaris J2000: RA ~2.5303h, Dec ~89.2641°
    const hor = raDecToAltAz(2.5303, 89.2641, REF_TIME, PEWEL_LAT, PEWEL_LON);
    expect(Math.abs(hor.altitudeDeg - PEWEL_LAT)).toBeLessThan(1.5);
    expect(hor.compass).toBe('N');
  });

  it('computes night altitude curve and live planet coordinates', () => {
    const m34 = computeCatalogItem(
      {
        id: 'M34',
        name: 'Gromada M34',
        objectType: 'Gromada otwarta',
        constellation: 'Perseusz',
        catalog: 'Messier',
        raHours: 2.7,
        decDegrees: 42.7833,
        magnitude: 5.5,
        angularMajorArcmin: 35,
        angularMinorArcmin: 35,
        positionAngleDeg: 0,
        defaultFavorite: false,
      },
      REF_TIME,
      PEWEL_LAT,
      PEWEL_LON,
    );
    expect(m34.curve.length).toBe(25);
    expect(m34.culminationAltDeg).toBeGreaterThanOrEqual(m34.horizontal.altitudeDeg - 1);
    expect(m34.horizontal.altitudeDeg).toBeGreaterThan(50);

    const jupiter = computeCatalogItem(
      {
        id: 'JUP',
        name: 'Jowisz',
        objectType: 'Planeta',
        constellation: 'Układ Słoneczny',
        catalog: 'SolarSystem',
        raHours: 0,
        decDegrees: 0,
        magnitude: -2.6,
        angularMajorArcmin: 0.78,
        angularMinorArcmin: 0.73,
        positionAngleDeg: 0,
        defaultFavorite: true,
        planet: 'jupiter',
      },
      REF_TIME,
      PEWEL_LAT,
      PEWEL_LON,
    );
    expect(jupiter.equatorial.raHours).toBeGreaterThan(0);
    expect(jupiter.equatorial.magnitude).toBeLessThan(0);
  });

  it('uses sunset-to-sunrise night window and dense ~5min sampling for detail view', () => {
    const { start, end } = computeNightWindowBounds(REF_TIME, PEWEL_LAT, PEWEL_LON);
    expectTimeWithinMinutes(start, '2026-12-20T14:43:00Z', 2); // 15:43 CET sunset
    expectTimeWithinMinutes(end, '2026-12-21T06:36:00Z', 2); // 07:36 CET sunrise

    const c14 = (catalogRaw as CatalogItem[]).find((c) => c.id === 'C14')!;
    const detailed = computeDetailedCatalogItem(c14, REF_TIME, PEWEL_LAT, PEWEL_LON);
    expect(detailed.curve.length).toBeGreaterThan(150);
    expect(detailed.isCircumpolar).toBe(true);
  });
});

describe('exposure calculator (1:1 port of exposure_calculator.dart)', () => {
  it('matches exact Dart formula for 24mm f/2.8 APS-C at equator (balanced 2x)', () => {
    const res = calculateExposure({
      focalLengthMm: 24,
      apertureFNumber: 2.8,
      pixelSizeUm: 3.76,
      sensorWidthMm: 23.5,
      declinationDeg: 0,
      tolerance: 'balanced',
    });

    // t_NPF = 2 * (16.9*2.8 + 0.1*24 + 13.7*3.76) / (24 * 1) = 8.436s
    expect(res.npfSeconds).toBeCloseTo(8.436, 2);
    // crop = 36 / 23.5 = 1.5319; rule500 = 500 / (24 * crop) = 13.6s
    expect(res.cropFactor).toBeCloseTo(1.5319, 3);
    expect(res.rule500Seconds).toBeCloseTo(13.6, 1);
    // scale = 206.264806 * 3.76 / 24 = 32.315"/px
    expect(res.imageScaleArcsecPerPx).toBeCloseTo(32.315, 2);
    // drift = 15.041067 * 1 * 8.436 / 32.315 = 3.927 px
    expect(res.npfTrailPixels).toBeCloseTo(3.927, 2);
  });

  it('scales NPF with sharpness tolerance and declination', () => {
    const strict = calculateExposure({
      focalLengthMm: 50,
      apertureFNumber: 1.8,
      pixelSizeUm: 5.9,
      sensorWidthMm: 36,
      declinationDeg: 0,
      tolerance: 'strict',
    });
    const relaxed = calculateExposure({
      focalLengthMm: 50,
      apertureFNumber: 1.8,
      pixelSizeUm: 5.9,
      sensorWidthMm: 36,
      declinationDeg: 0,
      tolerance: 'relaxed',
    });
    const highDec = calculateExposure({
      focalLengthMm: 50,
      apertureFNumber: 1.8,
      pixelSizeUm: 5.9,
      sensorWidthMm: 36,
      declinationDeg: 60,
      tolerance: 'strict',
    });
    expect(relaxed.npfSeconds).toBeCloseTo(strict.npfSeconds * 3, 4);
    expect(highDec.npfSeconds).toBeCloseTo(strict.npfSeconds * 2, 4);
    expect(strict.cropFactor).toBe(1);
    expect(strict.rule500Seconds).toBe(10);
  });
});

describe('session planner (port of session_planner.dart)', () => {
  it('computes angular separation accurately', () => {
    expect(
      angularSeparationDeg({ raHours: 0, decDeg: 0 }, { raHours: 6, decDeg: 0 }),
    ).toBeCloseTo(90, 4);
    expect(
      angularSeparationDeg({ raHours: 0, decDeg: 90 }, { raHours: 12, decDeg: -90 }),
    ).toBeCloseTo(180, 4);
    expect(
      angularSeparationDeg({ raHours: 5.5, decDeg: -5.4 }, { raHours: 5.5, decDeg: -5.4 }),
    ).toBeCloseTo(0, 4);
  });

  it('generates scored chronologically ordered plan for Pewel Wielka', () => {
    const plan = generateSessionPlan({
      candidates: catalogRaw as CatalogItem[],
      referenceTime: REF_TIME,
      lat: PEWEL_LAT,
      lon: PEWEL_LON,
      bortle: 4,
      mode: 'visual',
      optics: OPTICS_PRESETS[1],
      maxTargets: 12,
    });
    expect(plan.targets.length).toBeGreaterThan(0);
    expect(plan.targets.length).toBeLessThanOrEqual(12);
    expect(plan.usingNauticalFallback).toBe(false);
    for (let i = 1; i < plan.targets.length; i++) {
      expect(plan.targets[i].bestWindowEnd.getTime()).toBeGreaterThanOrEqual(
        plan.targets[i - 1].bestWindowEnd.getTime(),
      );
    }
    for (const t of plan.targets) {
      expect(t.item.isMoon).not.toBe(true);
      expect(t.score).toBeGreaterThanOrEqual(1);
      expect(t.score).toBeLessThanOrEqual(100);
      expect(t.maxAltitudeDeg).toBeGreaterThanOrEqual(20);
    }
  });
});

describe('final polish checks (A1, A3, A4, A5)', () => {
  it('computes Moon position per sample and matches rise/set via SearchRiseSet (±3 min)', () => {
    const moonItem = (catalogRaw as CatalogItem[]).find((c) => c.isMoon)!;
    const detailed = computeDetailedCatalogItem(moonItem, REF_TIME, PEWEL_LAT, PEWEL_LON);

    expectTimeWithinMinutes(detailed.riseTime, '2026-12-20T11:29:00Z', 3); // 12:29 CET
    expectTimeWithinMinutes(detailed.setTime, '2026-12-21T03:34:00Z', 3); // 21.12 04:34 CET
    expect(detailed.isCircumpolar).toBe(false);
    expect(detailed.neverRises).toBe(false);

    // Moon RA must move noticeably across the sunset -> sunrise window
    const observer = new Observer(PEWEL_LAT, PEWEL_LON, 0);
    const eqStart = getTargetEquatorial(moonItem, detailed.windowStart, observer);
    const eqEnd = getTargetEquatorial(moonItem, detailed.windowEnd, observer);
    expect(Math.abs(eqEnd.raHours - eqStart.raHours)).toBeGreaterThan(0.2);
  });

  it('rounds exposure seconds without producing 1m 60s', () => {
    expect(formatExposureSeconds(59.5)).toBe('59.5 s');
    expect(formatExposureSeconds(60)).toBe('1m 0s');
    expect(formatExposureSeconds(119.6)).toBe('2m 0s');
    expect(formatExposureSeconds(120)).toBe('2m 0s');
  });

  it('parses TLE epoch (cols 19-32) and calculates age in days', () => {
    const tle = parseTleFromText(SAMPLE_ISS_TLE, 'ISS')!;
    const epoch = parseTleEpoch(tle.line1);
    expect(epoch).not.toBeNull();
    // 26354.50000000 -> 2026-12-20 12:00:00 UTC
    expectTimeWithinMinutes(epoch, '2026-12-20T12:00:00Z', 1);

    const freshAge = getTleAgeDays(tle.line1, new Date('2026-12-22T12:00:00Z'));
    expect(freshAge).toBeCloseTo(2.0, 2);

    const staleAge = getTleAgeDays(tle.line1, new Date('2026-12-30T12:00:00Z'));
    expect(staleAge).toBeCloseTo(10.0, 2);
    expect(staleAge!).toBeGreaterThan(7);
  });

  it('formats time correctly across two different timezones', () => {
    // 2026-12-20 20:46 UTC -> 21:46 CET (Europe/Warsaw), 15:46 EST (America/New_York)
    expect(formatTime(REF_TIME, 'Europe/Warsaw')).toBe('21:46');
    expect(formatTime(REF_TIME, 'America/New_York')).toBe('15:46');
  });

  it('filters out NASA APOD articles and truncates summaries with menu text', () => {
    const cleaned = cleanNewsSummary(
      'Spacecraft captured a rare aurora over Europe. Today\'s APOD Archive Submissions Index Search Calendar RSS Education About Discuss',
    );
    expect(cleaned).toBe('Spacecraft captured a rare aurora over Europe.');

    const untouched = cleanNewsSummary('Normal summary text. With a second sentence.');
    expect(untouched).toBe('Normal summary text. With a second sentence.');

    const parsed = parseSpaceflightNewsPayload({
      results: [
        {
          id: 1,
          title: 'APOD: 2026 December 20 – Solstice: A Year of California Sunsets',
          news_site: 'NASA',
          summary: 'APOD Science APOD Archive Submissions Index Search Calendar RSS',
          url: 'https://apod.nasa.gov/apod/astropix.html',
          published_at: '2026-12-20T00:00:00Z',
        },
        {
          id: 2,
          title: 'Starship Flight 16 launch coverage',
          news_site: 'Spaceflight Now',
          summary: 'Launch is scheduled for tomorrow. Archive Submissions Index Search Calendar',
          url: 'https://spaceflightnow.com/test',
          published_at: '2026-12-20T12:00:00Z',
        },
      ],
    });
    expect(parsed).toHaveLength(1);
    expect(parsed[0].id).toBe(2);
    expect(parsed[0].summary).toBe('Launch is scheduled for tomorrow.');
  });

  it('produces identical culmination and magnitude across IssBanner and SatellitesTool calls', () => {
    const tle = parseTleFromText(SAMPLE_ISS_TLE, 'ISS')!;
    const tA = new Date('2026-12-20T20:46:12Z');
    const tB = new Date('2026-12-20T20:46:55Z');
    const passesTool = predictPasses(tle, PEWEL_LAT, PEWEL_LON, tA);
    const passesBanner = predictPasses(tle, PEWEL_LAT, PEWEL_LON, tB);
    expect(passesBanner).toEqual(passesTool);

    const best = selectBestIssPass(
      passesBanner,
      Math.floor(tB.getTime() / 60_000) * 60_000,
      18,
      15,
    );
    if (best) {
      const matching = passesTool.find(
        (p) => p.maxTime.getTime() === best.maxTime.getTime(),
      );
      expect(matching).toBeDefined();
      expect(matching!.maxElevationDeg).toBe(best.maxElevationDeg);
      expect(matching!.approxMagnitude).toBe(best.approxMagnitude);
    }
  });
});
