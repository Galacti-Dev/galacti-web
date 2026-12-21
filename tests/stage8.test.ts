import { describe, expect, it } from 'vitest';
import aliasesRaw from '../src/data/aliases.json';
import catalogRaw from '../src/data/catalog.json';
import descriptionsRaw from '../src/data/descriptions.json';
import {
  computeBestObservingNight,
  findCatalogItemById,
  formatRelativeToMoonSize,
  getCatalogNeighbors,
  getSolarSystemLiveDetails,
  matchesCatalogQuery,
} from '../src/lib/astro/objectInfo';
import type { CatalogItem } from '../src/types';

interface DescriptionEntry {
  description: string;
  facts: string[];
  tip: string;
}

const catalogItems = catalogRaw as CatalogItem[];
const aliasesMap = aliasesRaw as Record<string, string[]>;
const descriptionsMap = descriptionsRaw as Record<string, DescriptionEntry>;

const PEWEL_LAT = 49.68;
const PEWEL_LON = 19.44;

describe('Stage 8: object pages, Polish descriptions, aliases, and best observing night', () => {
  it('matches catalog IDs case-insensitively and rejects unknown IDs', () => {
    expect(findCatalogItemById(catalogItems, 'm42')?.id).toBe('M42');
    expect(findCatalogItemById(catalogItems, 'M42')?.id).toBe('M42');
    expect(findCatalogItemById(catalogItems, 'c14')?.id).toBe('C14');
    expect(findCatalogItemById(catalogItems, 'moon')?.id).toBe('MOON');
    expect(findCatalogItemById(catalogItems, 'jup')?.id).toBe('JUP');
    expect(findCatalogItemById(catalogItems, 'XYZ')).toBeUndefined();
    expect(findCatalogItemById(catalogItems, '')).toBeUndefined();
  });

  it('finds objects by aliases with and without Polish diacritics', () => {
    const m31 = findCatalogItemById(catalogItems, 'M31')!;
    const m45 = findCatalogItemById(catalogItems, 'M45')!;
    const m44 = findCatalogItemById(catalogItems, 'M44')!;
    const m20 = findCatalogItemById(catalogItems, 'M20')!;
    const m42 = findCatalogItemById(catalogItems, 'M42')!;

    expect(matchesCatalogQuery(m31, aliasesMap.M31, 'Andromeda')).toBe(true);
    expect(matchesCatalogQuery(m31, aliasesMap.M31, 'ngc 224')).toBe(true);
    expect(matchesCatalogQuery(m45, aliasesMap.M45, 'plejady')).toBe(true);
    expect(matchesCatalogQuery(m45, aliasesMap.M45, 'siedem siostr')).toBe(true);
    expect(matchesCatalogQuery(m44, aliasesMap.M44, 'zlobek')).toBe(true);
    expect(matchesCatalogQuery(m20, aliasesMap.M20, 'trojlistna')).toBe(true);
    expect(matchesCatalogQuery(m42, aliasesMap.M42, 'Wielka Mgławica Oriona')).toBe(true);
    expect(matchesCatalogQuery(m42, aliasesMap.M42, 'Andromeda')).toBe(false);
  });

  it('enforces full integrity and quality rules on descriptions.json and aliases.json', () => {
    const catalogIds = catalogItems.map((i) => i.id);
    const descKeys = Object.keys(descriptionsMap);
    const aliasKeys = Object.keys(aliasesMap);

    expect(descKeys.length).toBe(catalogIds.length);
    expect(aliasKeys.length).toBe(catalogIds.length);

    for (const id of catalogIds) {
      expect(descriptionsMap[id], `Missing description for ${id}`).toBeDefined();
      expect(aliasesMap[id], `Missing aliases entry for ${id}`).toBeDefined();

      const entry = descriptionsMap[id];
      expect(entry.description.trim().length, `${id} description empty`).toBeGreaterThan(20);
      expect(entry.description.length, `${id} description > 500 chars`).toBeLessThanOrEqual(500);
      expect(entry.facts.length, `${id} facts count`).toBeGreaterThanOrEqual(2);
      expect(entry.facts.length, `${id} facts count`).toBeLessThanOrEqual(4);
      expect(entry.tip.trim().length, `${id} tip empty`).toBeGreaterThan(15);

      for (const text of [entry.description, entry.tip, ...entry.facts]) {
        expect(text, `${id} double space`).not.toContain('  ');
        expect(text, `${id} placeholder`).not.toMatch(/\b(TODO|TBD|FIXME|lorem|ipsum)\b|\?\?\?|\ufffd/i);
      }
    }

    const catalogIdSet = new Set(catalogIds);
    for (const k of descKeys) {
      expect(catalogIdSet.has(k), `Orphan description key ${k}`).toBe(true);
    }
    for (const k of aliasKeys) {
      expect(catalogIdSet.has(k), `Orphan alias key ${k}`).toBe(true);
    }
  });

  it('returns proper prev/next neighbors within the same catalog including boundaries', () => {
    const m1 = findCatalogItemById(catalogItems, 'M1')!;
    const m110 = findCatalogItemById(catalogItems, 'M110')!;
    const c14 = findCatalogItemById(catalogItems, 'C14')!;
    const c65 = findCatalogItemById(catalogItems, 'C65')!;

    expect(getCatalogNeighbors(catalogItems, m1).prev).toBeNull();
    expect(getCatalogNeighbors(catalogItems, m1).next?.id).toBe('M2');
    expect(getCatalogNeighbors(catalogItems, m110).prev?.id).toBe('M109');
    expect(getCatalogNeighbors(catalogItems, m110).next).toBeNull();

    expect(getCatalogNeighbors(catalogItems, c14).prev).toBeNull();
    expect(getCatalogNeighbors(catalogItems, c14).next?.id).toBe('C19');
    expect(getCatalogNeighbors(catalogItems, c65).next).toBeNull();
  });

  it('formats angular size relative to the Moon sensibly', () => {
    expect(formatRelativeToMoonSize(178)).toContain('Księżyca');
    expect(formatRelativeToMoonSize(85)).toContain('2,7');
    expect(formatRelativeToMoonSize(31.1)).toBe('ok. 1 tarcza Księżyca');
    expect(formatRelativeToMoonSize(1.4)).toBeNull();
  });

  it('computes best observing night for M42 and M31 from Pewel Wielka using astronomy-engine', () => {
    const refDate = new Date('2026-12-21T12:00:00Z');

    const m42 = findCatalogItemById(catalogItems, 'M42')!;
    const bestM42 = computeBestObservingNight(m42, refDate, PEWEL_LAT, PEWEL_LON);
    // Orion Nebula (Dec -5.4°) culminates around 90 - 49.68 - 5.4 ≈ 35° in Pewel Wielka
    expect(bestM42.altitudeDeg).toBeGreaterThanOrEqual(30);
    expect(bestM42.altitudeDeg).toBeLessThanOrEqual(40);
    expect(['Świetnie', 'Dobrze']).toContain(bestM42.grade);
    expect(bestM42.moonSeparationDeg).not.toBeNull();

    const m31 = findCatalogItemById(catalogItems, 'M31')!;
    const bestM31 = computeBestObservingNight(m31, refDate, PEWEL_LAT, PEWEL_LON);
    // Andromeda (Dec +41.3°) culminates high (>75°) in Pewel Wielka
    expect(bestM31.altitudeDeg).toBeGreaterThanOrEqual(70);
    expect(bestM31.altitudeDeg).toBeLessThanOrEqual(90);
    expect(bestM31.grade).toBe('Świetnie');
  });

  it('computes live distance and phase details for Moon and Jupiter', () => {
    const refDate = new Date('2026-12-21T12:00:00Z');
    const moon = findCatalogItemById(catalogItems, 'MOON')!;
    const jup = findCatalogItemById(catalogItems, 'JUP')!;

    const moonDetails = getSolarSystemLiveDetails(moon, refDate, PEWEL_LAT, PEWEL_LON)!;
    expect(moonDetails.distanceKm).toBeGreaterThan(350_000);
    expect(moonDetails.distanceKm).toBeLessThan(415_000);
    expect(moonDetails.distanceLabel).toContain('km');
    expect(moonDetails.phasePct).toBeGreaterThanOrEqual(0);
    expect(moonDetails.phasePct).toBeLessThanOrEqual(100);

    const jupDetails = getSolarSystemLiveDetails(jup, refDate, PEWEL_LAT, PEWEL_LON)!;
    expect(jupDetails.distanceAu).toBeGreaterThan(3.5);
    expect(jupDetails.distanceAu).toBeLessThan(7.0);
    expect(jupDetails.distanceLabel).toContain('j.a.');
  });
});
