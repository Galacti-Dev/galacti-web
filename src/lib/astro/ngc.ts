/**
 * NGC/IC catalog (OpenNGC, CC BY-SA 4.0): decoding, lookup and filtering.
 * Pure functions only. `src/data/ngc-ic.json` is imported by the Web Worker alone, so the
 * dataset lives in its own lazy chunk and is never parsed on the main thread.
 */
import type { CatalogItem } from '../../types';
import { normalizeSearchText } from '../text';
import {
  computeCatalogBatch,
  computeNightWindowBounds,
  type CatalogComputedItem,
} from './catalog';

/** Faintest NGC/IC objects drawn on the sky map, and the zoom that reveals them. */
export const NGC_MAP_TIERS = [
  { minZoom: 3, maxMag: 8 },
  { minZoom: 2, maxMag: 7 },
] as const;
export const NGC_MAP_MAX_MAG = 8;
export const NGC_PAGE_SIZE = 50;

export type RawNgcObject = readonly [
  id: string,
  type: string,
  constellation: string,
  raHours: number,
  decDeg: number,
  magnitude: number | null,
  band: string,
  majorArcmin: number,
  minorArcmin: number,
  hubble: string,
  caldwell: number,
  names: readonly string[],
];

export interface RawNgcPayload {
  meta: { version: string; license: string; maxMag: number; count: number };
  constellations: Record<string, string>;
  redirects: Record<string, string>;
  objects: readonly RawNgcObject[];
}

export type NgcGroup =
  | 'galaxy'
  | 'open-cluster'
  | 'globular-cluster'
  | 'planetary-nebula'
  | 'nebula'
  | 'association';

export const NGC_GROUP_LABELS: Record<NgcGroup, string> = {
  galaxy: 'Galaktyki',
  'open-cluster': 'Gromady otwarte',
  'globular-cluster': 'Gromady kuliste',
  'planetary-nebula': 'Mgławice planetarne',
  nebula: 'Inne mgławice',
  association: 'Asocjacje gwiazd',
};

export interface NgcObject {
  item: CatalogItem;
  group: NgcGroup;
  aliases: string[];
}

export interface NgcCatalog {
  objects: NgcObject[];
  byId: Map<string, NgcObject>;
  /** Second numbers and objects listed elsewhere in the app: `NGC224` -> `M31`. */
  redirects: Record<string, string>;
  constellations: string[];
}

const TYPES: Record<string, { group: NgcGroup; label: string }> = {
  G: { group: 'galaxy', label: 'Galaktyka' },
  GPair: { group: 'galaxy', label: 'Para galaktyk' },
  GTrpl: { group: 'galaxy', label: 'Trójka galaktyk' },
  GGroup: { group: 'galaxy', label: 'Grupa galaktyk' },
  OCl: { group: 'open-cluster', label: 'Gromada otwarta' },
  GCl: { group: 'globular-cluster', label: 'Gromada kulista' },
  PN: { group: 'planetary-nebula', label: 'Mgławica planetarna' },
  HII: { group: 'nebula', label: 'Mgławica emisyjna' },
  EmN: { group: 'nebula', label: 'Mgławica emisyjna' },
  RfN: { group: 'nebula', label: 'Mgławica refleksyjna' },
  Neb: { group: 'nebula', label: 'Mgławica' },
  SNR: { group: 'nebula', label: 'Pozostałość supernowej' },
  'Cl+N': { group: 'nebula', label: 'Gromada z mgławicą' },
  '*Ass': { group: 'association', label: 'Asocjacja gwiazd' },
};

/**
 * Galaxy label from its Hubble class, using the names already present in the catalog.
 * Magellanic types (Sm) stay a plain "Galaktyka": they sit between spiral and irregular.
 */
export function galaxyLabel(hubble: string): string {
  if (/^(E-S0|S0)/.test(hubble)) return 'Galaktyka soczewkowata';
  if (hubble.startsWith('E')) return 'Galaktyka eliptyczna';
  if (/^S(A|B|AB)?[a-d]/.test(hubble)) return 'Galaktyka spiralna';
  if (hubble.startsWith('I')) return 'Galaktyka nieregularna';
  return 'Galaktyka';
}

/** `ngc 0457`, `NGC-457`, `Ngc457` -> `NGC457`; anything else -> null. */
export function normalizeNgcId(raw: string | null | undefined): string | null {
  const m = /^(NGC|IC)[\s-]*0*([1-9]\d{0,3})\s*([A-Z])?$/i.exec(raw?.trim() ?? '');
  return m ? `${m[1].toUpperCase()}${m[2]}${(m[3] ?? '').toUpperCase()}` : null;
}

/** `NGC457` -> `NGC 457` */
export function spacedNgcId(id: string): string {
  return id.replace(/^(NGC|IC)/, '$1 ');
}

/** `6.4 mag`, `5.0 mag (B)` for a blue magnitude, `brak danych` when unknown. */
export function formatMagnitude(magnitude: number, band?: 'B' | 'none'): string {
  if (band === 'none' || Number.isNaN(magnitude)) return 'brak danych';
  return `${magnitude.toFixed(1)} mag${band === 'B' ? ' (B)' : ''}`;
}

export function decodeNgcCatalog(raw: RawNgcPayload): NgcCatalog {
  const objects = raw.objects.map((row): NgcObject => {
    const [id, type, con, raHours, decDegrees, magnitude, band, major, minor, hubble, caldwell, names] =
      row;
    const spaced = spacedNgcId(id);
    const { group, label } = TYPES[type];
    return {
      group,
      item: {
        id,
        // OpenNGC has English names only; translating them would mean inventing Polish ones
        name: names.length > 0 ? `${names[0]} (ang.)` : spaced,
        objectType: type === 'G' ? galaxyLabel(hubble) : label,
        constellation: raw.constellations[con],
        catalog: 'NGC',
        raHours,
        decDegrees,
        magnitude: magnitude ?? Number.NaN,
        ...(band === 'V' ? {} : { magnitudeBand: band === 'B' ? 'B' : 'none' }),
        angularMajorArcmin: major,
        // A single dimension in the source means a round object
        angularMinorArcmin: minor || major,
        positionAngleDeg: 0,
        defaultFavorite: false,
      },
      aliases: [
        ...(names.length > 0 ? [spaced] : []),
        ...names.slice(1).map((n) => `${n} (ang.)`),
        ...(caldwell > 0 ? [`Caldwell ${caldwell}`] : []),
      ],
    };
  });
  return {
    objects,
    byId: new Map(objects.map((o) => [o.item.id, o])),
    redirects: raw.redirects,
    constellations: Object.values(raw.constellations).sort((a, b) => a.localeCompare(b, 'pl')),
  };
}

export type NgcLookup =
  | {
      status: 'found';
      item: CatalogItem;
      aliases: string[];
      prev: CatalogItem | null;
      next: CatalogItem | null;
    }
  | { status: 'redirect'; to: string }
  | { status: 'missing' };

export function lookupNgc(catalog: NgcCatalog, rawId: string): NgcLookup {
  const id = normalizeNgcId(rawId);
  if (!id) return { status: 'missing' };
  if (catalog.redirects[id]) return { status: 'redirect', to: catalog.redirects[id] };
  const object = catalog.byId.get(id);
  if (!object) return { status: 'missing' };
  const index = catalog.objects.indexOf(object);
  return {
    status: 'found',
    item: object.item,
    aliases: object.aliases,
    prev: catalog.objects[index - 1]?.item ?? null,
    next: catalog.objects[index + 1]?.item ?? null,
  };
}

export interface NgcFilters {
  query: string;
  group: NgcGroup | null;
  constellation: string | null;
  /** Leaves out fainter objects and those without a known magnitude. */
  maxMag: number | null;
  visibleNow: boolean;
  /** Only these ids (favourites). */
  ids: readonly string[] | null;
}

export interface NgcQueryResult {
  /** Matching objects, also those beyond `limit`. */
  total: number;
  entries: CatalogComputedItem[];
  /** The query is a number of an object listed elsewhere: `ngc 224` -> M31. */
  redirect: { from: string; to: string } | null;
  constellations: string[];
}

function matchesQuery({ item, aliases }: NgcObject, normalizedQuery: string): boolean {
  return [item.id, spacedNgcId(item.id), item.name, item.constellation, item.objectType, ...aliases]
    .some((field) => normalizeSearchText(field).includes(normalizedQuery));
}

/**
 * Filters the catalog, sorts it from the brightest (objects that never rise here go last) and computes
 * curves for the first `limit` rows only.
 */
export function queryNgc(
  catalog: NgcCatalog,
  filters: NgcFilters,
  now: Date,
  lat: number,
  lon: number,
  limit: number,
): NgcQueryResult {
  const { start, end } = computeNightWindowBounds(now, lat, lon);
  const q = normalizeSearchText(filters.query);
  const exactId = normalizeNgcId(filters.query);
  const ids = filters.ids ? new Set(filters.ids) : null;

  let matches = catalog.objects.filter(
    (o) =>
      (!ids || ids.has(o.item.id)) &&
      (!filters.group || o.group === filters.group) &&
      (!filters.constellation || o.item.constellation === filters.constellation) &&
      (filters.maxMag === null || o.item.magnitude <= filters.maxMag) &&
      (!q || o.item.id === exactId || matchesQuery(o, q)),
  );

  if (filters.visibleNow) {
    const positions = computeCatalogBatch(matches.map((o) => o.item), now, lat, lon, start, end, 2);
    matches = matches.filter((_, i) => positions[i].horizontal.altitudeDeg > 0);
  }

  const tier = ({ item }: NgcObject) =>
    item.id === exactId ? 0 : Math.abs(lat - item.decDegrees) >= 90 ? 2 : 1;
  matches.sort((a, b) => {
    const ma = magnitudeOrLast(a.item);
    const mb = magnitudeOrLast(b.item);
    return tier(a) - tier(b) || (ma === mb ? 0 : ma - mb);
  });

  const to = exactId ? catalog.redirects[exactId] : undefined;
  return {
    total: matches.length,
    entries: computeCatalogBatch(
      matches.slice(0, limit).map((o) => o.item),
      now,
      lat,
      lon,
      start,
      end,
      25,
    ),
    redirect: exactId && to ? { from: exactId, to } : null,
    constellations: catalog.constellations,
  };
}

function magnitudeOrLast(item: CatalogItem): number {
  return Number.isNaN(item.magnitude) ? Infinity : item.magnitude;
}

/** Only objects with a visual magnitude: blue ones would look brighter or fainter than they are. */
export function isNgcOnSkyMap(item: CatalogItem): boolean {
  return item.catalog === 'NGC' && !item.magnitudeBand && item.magnitude <= NGC_MAP_MAX_MAG;
}

export function ngcForSkyMap(catalog: NgcCatalog): CatalogItem[] {
  return catalog.objects.map((o) => o.item).filter(isNgcOnSkyMap);
}

/** Magnitude limit for NGC/IC objects at this zoom; null hides them. */
export function ngcMapMagnitudeLimit(zoom: number): number | null {
  return NGC_MAP_TIERS.find((t) => zoom >= t.minZoom)?.maxMag ?? null;
}
