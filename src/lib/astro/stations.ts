import { getNoradId, type TleRecord } from './tle';

/** NORAD catalog numbers, the same ones the mobile app filters by. */
export const ISS_NORAD_ID = '25544';
export const TIANGONG_NORAD_ID = '48274';

export type StationFilter = 'all' | 'iss' | 'tiangong' | 'other';

export const STATION_FILTERS: ReadonlyArray<{ id: StationFilter; label: string }> = [
  { id: 'all', label: 'Wszystkie' },
  { id: 'iss', label: 'ISS' },
  { id: 'tiangong', label: 'Tiangong' },
  { id: 'other', label: 'Inne stacje' },
];

/** Reads the `station` URL parameter. Anything unknown means no filter. */
export function parseStationFilter(value: string | null): StationFilter {
  return STATION_FILTERS.find((f) => f.id === value)?.id ?? 'all';
}

export function matchesStationFilter(noradId: string, filter: StationFilter): boolean {
  switch (filter) {
    case 'all':
      return true;
    case 'iss':
      return noradId === ISS_NORAD_ID;
    case 'tiangong':
      return noradId === TIANGONG_NORAD_ID;
    case 'other':
      return noradId !== ISS_NORAD_ID && noradId !== TIANGONG_NORAD_ID;
  }
}

/** Short name for badges. CelesTrak lists Tiangong under its core module, `CSS (TIANHE)`. */
export function stationLabel(noradId: string, name: string): string {
  if (noradId === ISS_NORAD_ID) return 'ISS';
  if (noradId === TIANGONG_NORAD_ID) return 'Tiangong';
  return name;
}

export function findStation(tles: TleRecord[], noradId: string): TleRecord | undefined {
  return tles.find((tle) => getNoradId(tle.line1) === noradId);
}

const EARTH_RADIUS_KM = 6371;
const EARTH_MU_KM3_S2 = 398600.4418;

/**
 * Highest elevation the satellite can ever reach for an observer at `latDeg`, in degrees.
 * 90 when the orbit passes overhead, negative when it never rises. Assumes a round Earth and
 * a circular orbit, which is accurate to about a degree for space stations.
 */
export function maxPossibleElevationDeg(tle: TleRecord, latDeg: number): number | null {
  const inclinationDeg = Number.parseFloat(tle.line2.slice(8, 16));
  const revsPerDay = Number.parseFloat(tle.line2.slice(52, 63));
  if (!Number.isFinite(inclinationDeg) || !(revsPerDay > 0)) return null;

  const maxGroundLat = Math.min(inclinationDeg, 180 - inclinationDeg);
  const gapDeg = Math.abs(latDeg) - maxGroundLat;
  if (gapDeg <= 0) return 90;

  const n = (revsPerDay * 2 * Math.PI) / 86_400;
  const orbitRadiusKm = Math.cbrt(EARTH_MU_KM3_S2 / (n * n));
  const gap = (gapDeg * Math.PI) / 180;
  const elevation = Math.atan2(Math.cos(gap) - EARTH_RADIUS_KM / orbitRadiusKm, Math.sin(gap));
  return (elevation * 180) / Math.PI;
}
