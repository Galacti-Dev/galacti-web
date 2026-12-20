import { describe, expect, it } from 'vitest';
import { describeKp } from '../src/lib/api/noaaKp';
import { estimateSeeing } from '../src/lib/api/openMeteo';
import { computeMoonInfo, getPolishMoonPhaseName } from '../src/lib/astro/moon';
import { parseTleFromText, predictSatellitePasses } from '../src/lib/astro/satellites';
import { computeAstronomicalNight } from '../src/lib/astro/twilight';
import {
  azimuthToCompass,
  formatCountdown,
  formatDuration,
  formatRelativeHoursAgo,
} from '../src/lib/format';

const PEWEL_LAT = 49.68;
const PEWEL_LON = 19.44;

const SAMPLE_ISS_TLE = `ISS (ZARYA)
1 25544U 98067A   26354.50000000  .00016717  00000-0  29842-3 0  9997
2 25544  51.6416 247.4627 0006703 130.5360 325.0288 15.49815350481014`;

describe('twilight engine (Pewel Wielka)', () => {
  it('computes winter astronomical night window around 11-12h', () => {
    const winterNight = new Date('2026-12-20T20:46:00Z'); // 21:46 CET
    const info = computeAstronomicalNight(winterNight, PEWEL_LAT, PEWEL_LON);

    expect(info.sunset).not.toBeNull();
    expect(info.sunrise).not.toBeNull();
    expect(info.astroDusk).not.toBeNull();
    expect(info.astroDawn).not.toBeNull();
    expect(info.darkDurationMinutes).toBeGreaterThan(600);
    expect(info.darkDurationMinutes).toBeLessThan(800);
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

describe('moon engine', () => {
  it('returns valid illumination percentage and Polish phase name', () => {
    const date = new Date('2026-12-20T20:46:00Z');
    const moon = computeMoonInfo(date, PEWEL_LAT, PEWEL_LON);
    expect(moon.illuminationPct).toBeGreaterThanOrEqual(0);
    expect(moon.illuminationPct).toBeLessThanOrEqual(100);
    expect(moon.phaseName.length).toBeGreaterThan(2);
    expect(moon.moonrise).not.toBeNull();
    expect(moon.moonset).not.toBeNull();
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

describe('satellite pass prediction', () => {
  it('parses ISS TLE from CelesTrak 3-line text', () => {
    const tle = parseTleFromText(SAMPLE_ISS_TLE, 'ISS');
    expect(tle).not.toBeNull();
    expect(tle?.name).toContain('ISS');
    expect(tle?.line1.startsWith('1 25544')).toBe(true);
    expect(tle?.line2.startsWith('2 25544')).toBe(true);
  });

  it('predicts upcoming ISS passes over 48 hours', () => {
    const tle = parseTleFromText(SAMPLE_ISS_TLE, 'ISS')!;
    const start = new Date('2026-12-20T12:00:00Z');
    const passes = predictSatellitePasses(tle, PEWEL_LAT, PEWEL_LON, start, 48, 10, 30);
    expect(passes.length).toBeGreaterThan(0);
    for (const p of passes) {
      expect(p.maxElevationDeg).toBeGreaterThanOrEqual(10);
      expect(p.endTime.getTime()).toBeGreaterThan(p.startTime.getTime());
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
});

describe('format helpers', () => {
  it('converts azimuth to compass direction', () => {
    expect(azimuthToCompass(0)).toBe('N');
    expect(azimuthToCompass(90)).toBe('E');
    expect(azimuthToCompass(180)).toBe('S');
    expect(azimuthToCompass(270)).toBe('W');
    expect(azimuthToCompass(315)).toBe('NW');
  });

  it('formats durations, countdowns, and relative hours', () => {
    expect(formatDuration(715)).toBe('11h 55m');
    const nowMs = Date.parse('2026-12-20T21:00:00Z');
    expect(formatCountdown('2026-12-20T21:24:11Z', nowMs)).toBe('T-00:24:11');
    expect(formatRelativeHoursAgo('2026-12-20T15:00:00Z', nowMs)).toBe('6h temu');
  });
});
