import { recordEpoch, type OmmRecord } from '../astro/orbitRecord';
import { ISS_NORAD_ID, TIANGONG_NORAD_ID } from '../astro/stations';

/** Decides the shape and brightness of a point. The values go to the point shader as they are. */
export const SatGroup = {
  Other: 0,
  Starlink: 1,
  Geostationary: 2,
  Navigation: 3,
  Station: 4,
} as const;
export type SatGroup = (typeof SatGroup)[keyof typeof SatGroup];

export const GROUP_LABELS: Record<SatGroup, string> = {
  [SatGroup.Other]: 'Pozostałe',
  [SatGroup.Starlink]: 'Starlink',
  [SatGroup.Geostationary]: 'Geostacjonarne',
  [SatGroup.Navigation]: 'Nawigacja',
  [SatGroup.Station]: 'Stacje',
};

export type OrbitFilter =
  | 'all'
  | 'stations'
  | 'starlink'
  | 'navigation'
  | 'geostationary'
  | 'horizon';

export const ORBIT_FILTERS: ReadonlyArray<{ id: OrbitFilter; label: string }> = [
  { id: 'all', label: 'Wszystkie' },
  { id: 'stations', label: 'Stacje' },
  { id: 'starlink', label: 'Starlink' },
  { id: 'navigation', label: 'Nawigacja' },
  { id: 'geostationary', label: 'Geostacjonarne' },
  { id: 'horizon', label: 'Nad moim horyzontem' },
];

/** One entry per satellite in every array, in the order of the CelesTrak list. */
export interface OrbitCatalog {
  names: string[];
  noradIds: string[];
  epochsMs: Float64Array;
  periodsMin: Float64Array;
  groups: Uint8Array;
  /** 1 for geostationary orbits, also of navigation satellites, which have their own group */
  geostationary: Uint8Array;
}

const EARTH_MU_KM3_S2 = 398600.4418;
export const GEO_RADIUS_KM = 42164;

/** GPS, Galileo, BeiDou, GLONASS, QZSS and NavIC, as CelesTrak names them. */
const NAVIGATION_NAME = /^NAVSTAR|^GSAT0\d|^BEIDOU|GLONASS|^QZS-|^IRNSS|^NVS-/;

/** Within 200 km of the geostationary height and 15° of the equator, nearly circular. */
export function isGeostationary(record: OmmRecord): boolean {
  const radPerSec = (record.meanMotion * 2 * Math.PI) / 86_400;
  const semiMajorAxisKm = Math.cbrt(EARTH_MU_KM3_S2 / (radPerSec * radPerSec));
  return (
    Math.abs(semiMajorAxisKm - GEO_RADIUS_KM) < 200 &&
    record.inclination <= 15 &&
    record.eccentricity < 0.01
  );
}

/** Stations cannot be told from names or orbits. `markStations` adds them from their own list. */
export function classify(record: OmmRecord): SatGroup {
  if (NAVIGATION_NAME.test(record.name)) return SatGroup.Navigation;
  if (record.name.startsWith('STARLINK')) return SatGroup.Starlink;
  if (isGeostationary(record)) return SatGroup.Geostationary;
  return SatGroup.Other;
}

export function buildCatalog(records: OmmRecord[]): OrbitCatalog {
  return {
    names: records.map((r) => r.name),
    noradIds: records.map((r) => r.noradId),
    epochsMs: Float64Array.from(records, (r) => recordEpoch(r)?.getTime() ?? Number.NaN),
    periodsMin: Float64Array.from(records, (r) => 1440 / r.meanMotion),
    groups: Uint8Array.from(records, classify),
    geostationary: Uint8Array.from(records, (r) => (isGeostationary(r) ? 1 : 0)),
  };
}

/** Without the station list only the two stations known by number are marked. */
export function markStations(catalog: OrbitCatalog, stationIds: string[] | undefined): Uint8Array {
  const ids = new Set(stationIds ?? [ISS_NORAD_ID, TIANGONG_NORAD_ID]);
  return catalog.groups.map((group, i) =>
    ids.has(catalog.noradIds[i]) ? SatGroup.Station : group,
  );
}

export function matchesFilter(
  filter: Exclude<OrbitFilter, 'horizon'>,
  group: number,
  geostationary: number,
): boolean {
  switch (filter) {
    case 'all':
      return true;
    case 'stations':
      return group === SatGroup.Station;
    case 'starlink':
      return group === SatGroup.Starlink;
    case 'navigation':
      return group === SatGroup.Navigation;
    case 'geostationary':
      return geostationary === 1;
  }
}

export function matchesSearch(name: string, noradId: string, query: string): boolean {
  const q = query.trim().toUpperCase();
  return q === '' || noradId.startsWith(q) || name.toUpperCase().includes(q);
}

/** Exact number first, then names starting with the query, then stations, then the list order. */
export function orderForList(
  visible: Uint8Array,
  catalog: OrbitCatalog,
  groups: Uint8Array,
  query: string,
): number[] {
  const q = query.trim().toUpperCase();
  const ranked: number[][] = [[], [], [], []];
  visible.forEach((isVisible, i) => {
    if (!isVisible) return;
    let rank = groups[i] === SatGroup.Station ? 2 : 3;
    if (q && catalog.names[i].toUpperCase().startsWith(q)) rank = 1;
    if (q && catalog.noradIds[i] === q) rank = 0;
    ranked[rank].push(i);
  });
  return ranked.flat();
}
