import { describe, expect, it } from 'vitest';
import { BRIGHT_STARS, CONSTELLATIONS, STARS_BY_ID } from '../src/data/stars';
import {
  computeSkyScene,
  findMeteorShowerById,
  formatTimeOffsetLabel,
  hitTestSkyObject,
  isObjectOnSkyMap,
  parseSkyMapParams,
  projectSkyPoint,
  roundToMinuteMs,
} from '../src/lib/astro/skymap';

const PEWEL_LAT = 49.68;
const PEWEL_LON = 19.44;
const REF_TIME = new Date('2026-12-20T20:46:00Z'); // 21:46 CET

describe('Stage 9: Sky Map', () => {
  describe('Star catalog integrity', () => {
    it('ports exact star and constellation counts from star_catalog.dart', () => {
      expect(BRIGHT_STARS).toHaveLength(61);
      expect(CONSTELLATIONS).toHaveLength(9);
    });

    it('has unique star IDs and every constellation segment endpoint exists in STARS_BY_ID', () => {
      const seen = new Set<string>();
      for (const star of BRIGHT_STARS) {
        expect(seen.has(star.id)).toBe(false);
        seen.add(star.id);
        expect(STARS_BY_ID[star.id]).toBe(star);
      }

      for (const con of CONSTELLATIONS) {
        expect(con.segments.length).toBeGreaterThan(0);
        for (const [a, b] of con.segments) {
          expect(STARS_BY_ID[a], `Missing star "${a}" in ${con.namePl}`).toBeDefined();
          expect(STARS_BY_ID[b], `Missing star "${b}" in ${con.namePl}`).toBeDefined();
        }
      }
    });
  });

  describe('Stereographic projection', () => {
    const cx = 200;
    const cy = 200;
    const r = 100;

    it('maps zenith (alt=90) to exact center', () => {
      const pt = projectSkyPoint({ altitudeDeg: 90, azimuthDeg: 123 }, cx, cy, r, 0);
      expect(pt.x).toBeCloseTo(cx, 5);
      expect(pt.y).toBeCloseTo(cy, 5);
    });

    it('maps horizon (alt=0) onto the outer circle and clamps negative altitudes to 0', () => {
      const h0 = projectSkyPoint({ altitudeDeg: 0, azimuthDeg: 45 }, cx, cy, r, 0);
      const hNeg = projectSkyPoint({ altitudeDeg: -15, azimuthDeg: 45 }, cx, cy, r, 0);
      expect(Math.hypot(h0.x - cx, h0.y - cy)).toBeCloseTo(r, 5);
      expect(hNeg.x).toBeCloseTo(h0.x, 5);
      expect(hNeg.y).toBeCloseTo(h0.y, 5);
    });

    it('places N top, E left, S bottom, W right at rotation 0 (looking up)', () => {
      const n = projectSkyPoint({ altitudeDeg: 0, azimuthDeg: 0 }, cx, cy, r, 0);
      const e = projectSkyPoint({ altitudeDeg: 0, azimuthDeg: 90 }, cx, cy, r, 0);
      const s = projectSkyPoint({ altitudeDeg: 0, azimuthDeg: 180 }, cx, cy, r, 0);
      const w = projectSkyPoint({ altitudeDeg: 0, azimuthDeg: 270 }, cx, cy, r, 0);

      expect(n.x).toBeCloseTo(cx, 4);
      expect(n.y).toBeCloseTo(cy - r, 4);

      expect(e.x).toBeCloseTo(cx - r, 4);
      expect(e.y).toBeCloseTo(cy, 4);

      expect(s.x).toBeCloseTo(cx, 4);
      expect(s.y).toBeCloseTo(cy + r, 4);

      expect(w.x).toBeCloseTo(cx + r, 4);
      expect(w.y).toBeCloseTo(cy, 4);
    });
  });

  describe('Polaris & sky scene computation', () => {
    it('places Polaris altitude equal to observer latitude (±1°) from Pewel Wielka', () => {
      const scene = computeSkyScene(REF_TIME, PEWEL_LAT, PEWEL_LON, { showDso: true });
      const polaris = scene.starsById['umi_pol'];
      expect(polaris).toBeDefined();
      expect(Math.abs(polaris.altitudeDeg - PEWEL_LAT)).toBeLessThanOrEqual(1.0);
      expect(scene.eclipticPoints.length).toBeGreaterThan(50);
    });

    it('hides DSO objects when showDso is false', () => {
      const withDso = computeSkyScene(REF_TIME, PEWEL_LAT, PEWEL_LON, { showDso: true });
      const withoutDso = computeSkyScene(REF_TIME, PEWEL_LAT, PEWEL_LON, { showDso: false });
      expect(withoutDso.objects.every((o) => o.kind !== 'dso')).toBe(true);
      expect(withDso.objects.length).toBeGreaterThanOrEqual(withoutDso.objects.length);
    });
  });

  describe('Hit-testing, rounding, and URL parameter parsing', () => {
    it('selects closest object within 30 px and returns null outside 30 px', () => {
      const projected = [
        { obj: { id: 'M42' }, point: { x: 100, y: 100 } },
        { obj: { id: 'JUP' }, point: { x: 112, y: 100 } },
      ];
      expect(hitTestSkyObject(projected, 110, 102)?.id).toBe('JUP');
      expect(hitTestSkyObject(projected, 80, 100)?.id).toBe('M42');
      expect(hitTestSkyObject(projected, 200, 200)).toBeNull();
    });

    it('rounds timestamps to the nearest full minute', () => {
      const base = Date.UTC(2026, 11, 20, 20, 46, 0);
      expect(roundToMinuteMs(base + 29_000)).toBe(base);
      expect(roundToMinuteMs(base + 30_000)).toBe(base + 60_000);
      expect(roundToMinuteMs(base + 45_000)).toBe(base + 60_000);
    });

    it('formats time offset labels accurately', () => {
      expect(formatTimeOffsetLabel(0)).toBe('Na żywo');
      expect(formatTimeOffsetLabel(210)).toBe('+3.5h');
      expect(formatTimeOffsetLabel(-360)).toBe('-6h');
    });

    it('recognizes objects rendered on the sky map', () => {
      expect(isObjectOnSkyMap('MOON')).toBe(true);
      expect(isObjectOnSkyMap('jup')).toBe(true);
      expect(isObjectOnSkyMap('M42')).toBe(true);
      expect(isObjectOnSkyMap('c14')).toBe(true);
      expect(isObjectOnSkyMap('M110')).toBe(false);
      expect(isObjectOnSkyMap('XYZ')).toBe(false);
    });

    it('parses valid URL params and safely ignores malformed values without throwing', () => {
      const validIso = '2026-12-20T21:00:00.000Z';
      const ok = parseSkyMapParams(
        new URLSearchParams({
          t: validIso,
          pass: '1797800400000',
          sat: '48274',
          radiant: 'PER',
          select: 'm42',
        }),
      );
      expect(ok.timeMs).toBe(Date.parse(validIso));
      expect(ok.passId).toBe('1797800400000');
      expect(ok.satId).toBe('48274');
      expect(ok.radiantId).toBe('per');
      expect(ok.selectId).toBe('M42');
      expect(findMeteorShowerById(ok.radiantId)?.namePl).toBe('Perseidy');

      const bad = parseSkyMapParams(
        new URLSearchParams({
          t: 'not-a-date',
          pass: '   ',
          sat: '48274; DROP',
          radiant: 'unknown-shower',
          select: 'XYZ',
        }),
      );
      expect(bad).toEqual({
        timeMs: null,
        passId: null,
        satId: null,
        radiantId: null,
        selectId: null,
      });

      const outOfRange = parseSkyMapParams(
        new URLSearchParams({ t: '99999999999999999' }),
      );
      expect(outOfRange.timeMs).toBeNull();
    });
  });
});
