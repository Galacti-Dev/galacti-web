import { Observer, Horizon } from 'astronomy-engine';
import { describe, expect, it } from 'vitest';
import starsExtendedRaw from '../src/data/stars-extended.json';
import { BRIGHT_STARS } from '../src/data/stars';
import {
  computeSkyScene,
  magnitudeLimit,
  starLabelLimit,
} from '../src/lib/astro/skymap';
import { decodeExtendedStarCatalog } from '../src/lib/astro/starsExtended';

const catalog = decodeExtendedStarCatalog(
  starsExtendedRaw as unknown as Parameters<typeof decodeExtendedStarCatalog>[0],
);

const PEWEL_LAT = 49.68;
const PEWEL_LON = 19.44;
const REF_TIME = new Date('2026-12-20T21:00:00Z');

describe('Stage 9b: Extended star & constellation catalog', () => {
  it('passes full schema and coordinate integrity checks', () => {
    expect(catalog.stars.length).toBeGreaterThanOrEqual(1000);
    expect(catalog.constellations.length).toBe(88);

    const seenIds = new Set<string>();
    for (const s of catalog.stars) {
      expect(seenIds.has(s.id)).toBe(false);
      seenIds.add(s.id);
      expect(s.raHours).toBeGreaterThanOrEqual(0);
      expect(s.raHours).toBeLessThan(24);
      expect(s.decDeg).toBeGreaterThanOrEqual(-90);
      expect(s.decDeg).toBeLessThanOrEqual(90);
      expect(s.magnitude).toBeGreaterThan(-2);
      expect(s.magnitude).toBeLessThan(7);
    }

    for (const con of catalog.constellations) {
      expect(con.segments.length).toBeGreaterThan(0);
      for (const [a, b] of con.segments) {
        expect(catalog.starsById[a], `Missing star ${a} in ${con.id}`).toBeDefined();
        expect(catalog.starsById[b], `Missing star ${b} in ${con.id}`).toBeDefined();
      }
    }
  });

  it('has monotonically non-decreasing magnitudeLimit(zoom) and starLabelLimit(zoom)', () => {
    const zooms = [0.8, 1.0, 1.25, 1.5, 2.0, 2.5, 3.0, 4.5, 6.0];
    for (let i = 1; i < zooms.length; i++) {
      expect(magnitudeLimit(zooms[i])).toBeGreaterThanOrEqual(magnitudeLimit(zooms[i - 1]));
      expect(starLabelLimit(zooms[i])).toBeGreaterThanOrEqual(starLabelLimit(zooms[i - 1]));
    }
    expect(magnitudeLimit(1.0)).toBe(4.5);
    expect(magnitudeLimit(2.0)).toBe(5.0);
    expect(magnitudeLimit(3.0)).toBe(5.5);
    expect(starLabelLimit(1.0)).toBe(25);
  });

  it('preserves Polish names for bright reference stars', () => {
    const byName = new Map(catalog.stars.filter((s) => s.name).map((s) => [s.name, s]));
    expect(byName.get('Syriusz')).toBeDefined();
    expect(byName.get('Wega')).toBeDefined();
    expect(byName.get('Betelgeza')).toBeDefined();
    expect(byName.get('Kapella')).toBeDefined();
    expect(byName.get('Arktur')).toBeDefined();
    expect(byName.get('Polaris')).toBeDefined();
  });

  it('contains all 61 original app stars via legacyIds within 0.01° tolerance', () => {
    expect(Object.keys(catalog.legacyIds)).toHaveLength(BRIGHT_STARS.length);
    for (const orig of BRIGHT_STARS) {
      const hip = catalog.legacyIds[orig.id];
      expect(hip, `Missing legacyId for ${orig.id}`).toBeDefined();
      const ext = catalog.starsById[hip];
      expect(ext, `Missing extended star for HIP ${hip} (${orig.id})`).toBeDefined();

      let dRaDeg = Math.abs(ext.raHours - orig.raHours) * 15;
      if (dRaDeg > 180) dRaDeg = 360 - dRaDeg;
      const dDec = ext.decDeg - orig.decDeg;
      const cosDec = Math.cos((orig.decDeg * Math.PI) / 180);
      const angDist = Math.hypot(dRaDeg * cosDec, dDec);

      expect(angDist, `${orig.id} (${orig.name}) shifted by ${angDist.toFixed(4)}°`).toBeLessThanOrEqual(0.01);
      expect(ext.name).toBe(orig.name);
    }
  });

  it('places Polaris, Sirius, and Vega accurately against astronomy-engine', () => {
    const scene = computeSkyScene(REF_TIME, PEWEL_LAT, PEWEL_LON, {
      showDso: true,
      starCatalog: catalog,
    });
    const observer = new Observer(PEWEL_LAT, PEWEL_LON, 0);

    const polaris = scene.starsById[catalog.legacyIds['umi_pol']];
    expect(Math.abs(polaris.altitudeDeg - PEWEL_LAT)).toBeLessThanOrEqual(1.0);

    const siriusData = catalog.starsById[catalog.legacyIds['cma_sir']];
    expect(Math.abs(siriusData.raHours - 6.75)).toBeLessThanOrEqual(0.02);
    expect(Math.abs(siriusData.decDeg - -16.72)).toBeLessThanOrEqual(0.02);
    const siriusRef = Horizon(REF_TIME, observer, siriusData.raHours, siriusData.decDeg, 'normal');
    const siriusScene = scene.starsById[catalog.legacyIds['cma_sir']];
    expect(Math.abs(siriusScene.altitudeDeg - siriusRef.altitude)).toBeLessThanOrEqual(0.5);

    const vegaData = catalog.starsById[catalog.legacyIds['lyr_veg']];
    expect(Math.abs(vegaData.raHours - 18.6156)).toBeLessThanOrEqual(0.02);
    expect(Math.abs(vegaData.decDeg - 38.7837)).toBeLessThanOrEqual(0.02);
  });
});
