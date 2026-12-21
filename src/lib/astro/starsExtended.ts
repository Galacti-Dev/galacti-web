/**
 * Lazy loader and decoder for `src/data/stars-extended.json`
 * (generated offline from `d3-celestial`, BSD-3-Clause, Olaf Frohn).
 * Kept separate from `skymap.ts` so Vite places the JSON in its own lazy chunk.
 */

export type RawStarTuple = readonly [
  id: string,
  raHours: number,
  decDeg: number,
  mag: number,
  name: string,
  conCode: string,
  flags: number,
];

interface RawExtendedConstellation {
  id: string;
  name: string;
  ra: number;
  dec: number;
  rank: number;
  priority: number;
  segments: ReadonlyArray<readonly [string, string]>;
}

interface RawExtendedStarPayload {
  meta: {
    source: string;
    maxMag: number;
    baseMag: number;
    starCount: number;
    namedStarCount: number;
    constellationCount: number;
    segmentCount: number;
    unmatchedSegments: number;
  };
  legacyIds: Record<string, string>;
  stars: RawStarTuple[];
  constellations: RawExtendedConstellation[];
}

export interface ExtendedStar {
  id: string;
  raHours: number;
  decDeg: number;
  magnitude: number;
  name: string;
  constellation: string;
  /** True for original 17 priority labeled stars from the mobile app */
  showLabel: boolean;
  /** True if star has a proper name (eligible for zoom-dependent labeling) */
  isNamed: boolean;
  /** True if referenced by any constellation stick-line segment */
  isLineStar: boolean;
}

export interface ExtendedConstellation {
  id: string;
  namePl: string;
  labelRaHours: number;
  labelDecDeg: number;
  rank: number;
  priority: boolean;
  segments: ReadonlyArray<readonly [string, string]>;
}

export interface ExtendedStarCatalog {
  meta: RawExtendedStarPayload['meta'];
  legacyIds: Record<string, string>;
  stars: ExtendedStar[];
  starsById: Record<string, ExtendedStar>;
  constellations: ExtendedConstellation[];
}

let cachedCatalog: ExtendedStarCatalog | null = null;
let loadPromise: Promise<ExtendedStarCatalog> | null = null;

/**
 * Decodes raw JSON payload (useful in both browser lazy loader and Vitest tests).
 */
export function decodeExtendedStarCatalog(raw: RawExtendedStarPayload): ExtendedStarCatalog {
  const lineStarIds = new Set<string>();
  const constellations: ExtendedConstellation[] = raw.constellations.map((c) => {
    for (const [a, b] of c.segments) {
      lineStarIds.add(a);
      lineStarIds.add(b);
    }
    return {
      id: c.id,
      namePl: c.name,
      labelRaHours: c.ra,
      labelDecDeg: c.dec,
      rank: c.rank,
      priority: c.priority === 1,
      segments: c.segments,
    };
  });

  const starsById: Record<string, ExtendedStar> = {};
  const stars: ExtendedStar[] = raw.stars.map(([id, raHours, decDeg, mag, name, conCode, flags]) => {
    const entry: ExtendedStar = {
      id,
      raHours,
      decDeg,
      magnitude: mag,
      name,
      constellation: conCode,
      showLabel: (flags & 1) !== 0,
      isNamed: (flags & 2) !== 0,
      isLineStar: lineStarIds.has(id),
    };
    starsById[id] = entry;
    return entry;
  });

  return {
    meta: raw.meta,
    legacyIds: raw.legacyIds,
    stars,
    starsById,
    constellations,
  };
}

/**
 * Lazily loads `src/data/stars-extended.json` in a separate Vite chunk.
 * Cached in memory after the first load.
 */
export function loadExtendedStarCatalog(): Promise<ExtendedStarCatalog> {
  if (cachedCatalog) return Promise.resolve(cachedCatalog);
  if (!loadPromise) {
    loadPromise = import('../../data/stars-extended.json').then((mod) => {
      const payload = (mod.default ?? mod) as unknown as RawExtendedStarPayload;
      cachedCatalog = decodeExtendedStarCatalog(payload);
      return cachedCatalog;
    });
  }
  return loadPromise;
}
