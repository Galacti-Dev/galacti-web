import {
  EclipseKind,
  NextMoonQuarter,
  Observer,
  SearchGlobalSolarEclipse,
  SearchLocalSolarEclipse,
  SearchLunarEclipse,
  SearchMoonQuarter,
} from 'astronomy-engine';
import { describe, expect, it } from 'vitest';
import {
  hasDewWarning,
  pickBestWindow,
  scoreNight,
  type NightHourSample,
} from '../src/lib/astro/bestNight';
import {
  computeAstronomicalCalendar,
  describeSolarEclipseVisibility,
} from '../src/lib/astro/events';
import { buildIcsEvent } from '../src/lib/ics';

const PEWEL_LAT = 49.68;
const PEWEL_LON = 19.44;

function expectTimeWithinMinutes(actual: Date, expectedIso: string, toleranceMin = 15) {
  const diffMin = Math.abs(actual.getTime() - Date.parse(expectedIso)) / 60_000;
  expect(diffMin).toBeLessThanOrEqual(toleranceMin);
}

function makeHourSample(
  iso: string,
  overrides: Partial<NightHourSample> = {},
): NightHourSample {
  const time = new Date(iso);
  return {
    time,
    timeIso: time.toISOString(),
    cloudCoverPct: 10,
    cloudLowPct: 5,
    cloudMidPct: 5,
    cloudHighPct: 0,
    humidityPct: 60,
    dewPointC: 2,
    temperatureC: 8,
    windSpeedKmh: 8,
    windGustsKmh: 12,
    precipProbPct: 0,
    visibilityM: 24000,
    moonAltitudeDeg: -10,
    moonIllumPct: 15,
    dewRisk: false,
    ...overrides,
  };
}

describe('Stage 6A: astronomical calendar reference checks', () => {
  it('matches total lunar eclipse 2026-03-03 peak ~11:33 UTC (±15 min)', () => {
    const eclipse = SearchLunarEclipse(new Date('2026-01-01T00:00:00Z'));
    expect(eclipse.kind).toBe(EclipseKind.Total);
    expectTimeWithinMinutes(eclipse.peak.date, '2026-03-03T11:33:00Z', 15);
  });

  it('matches total solar eclipse 2026-08-12 global peak ~17:46 UTC (±15 min) and local Pewel Wielka visibility', () => {
    const global = SearchGlobalSolarEclipse(new Date('2026-08-01T00:00:00Z'));
    expect(global.kind).toBe(EclipseKind.Total);
    expectTimeWithinMinutes(global.peak.date, '2026-08-12T17:46:00Z', 15);

    const local = SearchLocalSolarEclipse(
      new Date('2026-08-01T00:00:00Z'),
      new Observer(PEWEL_LAT, PEWEL_LON, 0),
    );
    expect(local.kind).toBe(EclipseKind.Partial);
    expect(local.obscuration).toBeGreaterThan(0.8);
    expect(local.partial_begin).toBeDefined();
    expect(local.partial_end).toBeDefined();
  });

  it('verifies 2027-08-02 solar eclipse for Pewel Wielka (~40%), Madrid (~86%), and invisible observer (Sydney)', () => {
    const start = new Date('2027-07-15T00:00:00Z');

    // Pewel Wielka: partial ~39.5% (40%) at 09:21 UTC, Sun alt ~53.6°
    const pewelRaw = SearchLocalSolarEclipse(start, new Observer(PEWEL_LAT, PEWEL_LON, 0));
    expect(pewelRaw.kind).toBe(EclipseKind.Partial);
    expect(pewelRaw.obscuration).toBeGreaterThan(0.38);
    expect(pewelRaw.obscuration).toBeLessThan(0.41);
    expect(pewelRaw.peak.altitude).toBeGreaterThan(50);
    expectTimeWithinMinutes(pewelRaw.peak.time.date, '2027-08-02T09:21:00Z', 3);

    const pewelEvents = computeAstronomicalCalendar(start, PEWEL_LAT, PEWEL_LON, 'Europe/Warsaw', 2);
    const pewelEclipse = pewelEvents.find((e) => e.id === 'eclipse-solar-2027-08-02');
    expect(pewelEclipse).toBeDefined();
    expect(pewelEclipse!.visibilityLabel).toBe('Zakrycie 40%');
    expect(pewelEclipse!.titlePl).toBe('Zaćmienie Słońca (częściowe)');

    // Madrid: deep partial ~86.2% (86%) at 08:51 UTC, Sun alt ~39.8°
    const madridLat = 40.4168;
    const madridLon = -3.7038;
    const madridRaw = SearchLocalSolarEclipse(start, new Observer(madridLat, madridLon, 0));
    expect(madridRaw.kind).toBe(EclipseKind.Partial);
    expect(madridRaw.obscuration).toBeGreaterThan(0.85);
    expect(madridRaw.obscuration).toBeLessThan(0.88);
    expect(madridRaw.peak.altitude).toBeGreaterThan(38);
    expectTimeWithinMinutes(madridRaw.peak.time.date, '2027-08-02T08:51:00Z', 3);

    const madridEvents = computeAstronomicalCalendar(start, madridLat, madridLon, 'Europe/Madrid', 2);
    const madridEclipse = madridEvents.find((e) => e.id === 'eclipse-solar-2027-08-02');
    expect(madridEclipse).toBeDefined();
    expect(madridEclipse!.visibilityLabel).toBe('Zakrycie 86%');

    // Invisible cases: obscuration < 1% or Sun at/below horizon -> no percentage shown
    const grazing = describeSolarEclipseVisibility(0.008, 25);
    expect(grazing.visible).toBe(false);
    expect(grazing.visibilityLabel).toBe('Niewidoczne z Twojej lokalizacji');
    expect(grazing.visibilityLabel).not.toContain('%');
    expect(grazing.descriptionPl).not.toContain('%');

    const belowHorizon = describeSolarEclipseVisibility(0.45, -2);
    expect(belowHorizon.visible).toBe(false);
    expect(belowHorizon.visibilityLabel).toBe('Niewidoczne z Twojej lokalizacji');
    expect(belowHorizon.visibilityLabel).not.toContain('%');
    expect(belowHorizon.descriptionPl).not.toContain('%');
  });

  it('produces alternating new/full moons spaced ~14.8 days (±1 day)', () => {
    let q = SearchMoonQuarter(new Date('2027-01-01T00:00:00Z'));
    const syzygies: Array<{ quarter: number; date: Date }> = [];
    for (let i = 0; i < 24; i++) {
      if (q.quarter === 0 || q.quarter === 2) {
        syzygies.push({ quarter: q.quarter, date: q.time.date });
      }
      q = NextMoonQuarter(q);
    }

    expect(syzygies.length).toBeGreaterThanOrEqual(10);
    for (let i = 1; i < syzygies.length; i++) {
      expect(syzygies[i].quarter).not.toBe(syzygies[i - 1].quarter);
      const diffDays =
        (syzygies[i].date.getTime() - syzygies[i - 1].date.getTime()) / (24 * 3600_000);
      expect(Math.abs(diffDays - 14.8)).toBeLessThanOrEqual(1.0);
    }
  });

  it('counts 12-13 new moons and 12-13 full moons in 2027', () => {
    let q = SearchMoonQuarter(new Date('2027-01-01T00:00:00Z'));
    let newMoons = 0;
    let fullMoons = 0;
    while (q.time.date.getUTCFullYear() === 2027) {
      if (q.quarter === 0) newMoons++;
      if (q.quarter === 2) fullMoons++;
      q = NextMoonQuarter(q);
    }
    expect(newMoons).toBeGreaterThanOrEqual(12);
    expect(newMoons).toBeLessThanOrEqual(13);
    expect(fullMoons).toBeGreaterThanOrEqual(12);
    expect(fullMoons).toBeLessThanOrEqual(13);
  });

  it('generates sorted 12-month calendar events across all 4 categories', () => {
    const events = computeAstronomicalCalendar(
      new Date('2026-12-21T00:00:00Z'),
      PEWEL_LAT,
      PEWEL_LON,
      'Europe/Warsaw',
      12,
    );
    expect(events.length).toBeGreaterThan(80);
    const categories = new Set(events.map((e) => e.category));
    expect(categories.has('moon')).toBe(true);
    expect(categories.has('planets')).toBe(true);
    expect(categories.has('eclipses')).toBe(true);
    expect(categories.has('meteors')).toBe(true);

    for (let i = 1; i < events.length; i++) {
      expect(events[i].date.getTime()).toBeGreaterThanOrEqual(events[i - 1].date.getTime());
    }
  });

  it('builds a valid RFC 5545 single-event .ics payload', () => {
    const ics = buildIcsEvent({
      uid: 'test-evt-1',
      title: 'Pełnia Księżyca, test; 1',
      description: 'Opis\nDruga linia',
      start: new Date('2026-12-24T12:00:00Z'),
      location: 'Pewel Wielka',
    });
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('BEGIN:VEVENT');
    expect(ics).toContain('DTSTART:20261224T120000Z');
    expect(ics).toContain('DTEND:20261224T130000Z');
    expect(ics).toContain('SUMMARY:Pełnia Księżyca\\, test\\; 1');
    expect(ics).toContain('DESCRIPTION:Opis\\nDruga linia');
    expect(ics).toContain('END:VCALENDAR');
  });
});

describe('Stage 6B: Best Night window selection, scoring, and dew warning', () => {
  it('returns no window with reason when sky is fully overcast', () => {
    const hours = [18, 19, 20, 21, 22, 23].map((h) =>
      makeHourSample(`2026-12-21T${String(h).padStart(2, '0')}:00:00Z`, {
        cloudCoverPct: 95,
        cloudLowPct: 90,
      }),
    );
    const res = pickBestWindow(hours);
    expect(res.window).toBeNull();
    expect(res.reasonPl).toMatch(/zachmurzenie/i);
  });

  it('selects the 22:00–24:00 clear hole when surrounding hours are overcast', () => {
    const hours = [
      makeHourSample('2026-12-21T19:00:00Z', { cloudCoverPct: 90 }),
      makeHourSample('2026-12-21T20:00:00Z', { cloudCoverPct: 88 }),
      makeHourSample('2026-12-21T21:00:00Z', { cloudCoverPct: 85 }),
      makeHourSample('2026-12-21T22:00:00Z', { cloudCoverPct: 5 }),
      makeHourSample('2026-12-21T23:00:00Z', { cloudCoverPct: 8 }),
      makeHourSample('2026-12-22T00:00:00Z', { cloudCoverPct: 92 }),
      makeHourSample('2026-12-22T01:00:00Z', { cloudCoverPct: 96 }),
    ];
    const res = pickBestWindow(hours);
    expect(res.window).not.toBeNull();
    expect(res.window!.start.toISOString()).toBe('2026-12-21T22:00:00.000Z');
    expect(res.window!.end.toISOString()).toBe('2026-12-22T00:00:00.000Z');
    expect(res.window!.avgCloudPct).toBeLessThanOrEqual(10);
  });

  it('scores nights using 60% cloud / 25% Moon / 15% weather weights', () => {
    const clearNight = [
      makeHourSample('2026-12-21T21:00:00Z', {
        cloudCoverPct: 0,
        moonAltitudeDeg: -20,
        windGustsKmh: 8,
        precipProbPct: 0,
      }),
      makeHourSample('2026-12-21T22:00:00Z', {
        cloudCoverPct: 0,
        moonAltitudeDeg: -25,
        windGustsKmh: 10,
        precipProbPct: 0,
      }),
    ];
    const clearScore = scoreNight(clearNight);
    expect(clearScore.score).toBe(100);
    expect(clearScore.cloudScore).toBe(60);
    expect(clearScore.moonScore).toBe(25);
    expect(clearScore.weatherScore).toBe(15);

    const awfulNight = [
      makeHourSample('2026-12-21T21:00:00Z', {
        cloudCoverPct: 100,
        moonAltitudeDeg: 60,
        moonIllumPct: 100,
        windGustsKmh: 55,
        precipProbPct: 80,
      }),
    ];
    const awfulScore = scoreNight(awfulNight);
    expect(awfulScore.score).toBe(0);
    expect(clearScore.score).toBeGreaterThan(awfulScore.score);
  });

  it('triggers dew warning when T - dewPoint < 2 °C', () => {
    expect(hasDewWarning(5.0, 3.1)).toBe(true);
    expect(hasDewWarning(5.0, 3.0)).toBe(false);
    expect(hasDewWarning(10.0, 4.0)).toBe(false);
  });
});
