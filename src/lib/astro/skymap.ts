import { Body, Equator, Horizon, Observer, SiderealTime } from 'astronomy-engine';
import catalogRaw from '../../data/catalog.json';
import meteorShowersRaw from '../../data/meteor-showers.json';
import { BRIGHT_STARS, CONSTELLATIONS } from '../../data/stars';
import type { CatalogItem } from '../../types';
import { azimuthToCompass } from '../format';
import { titleWithId } from '../text';
import type { MeteorShowerEntry } from './events';
import { normalizeNgcId } from './ngc';
import { getSolarSystemLiveDetails } from './objectInfo';
import type { ExtendedStarCatalog } from './starsExtended';

export const SKY_MAP_DSO_CODES = [
  'M31',
  'M42',
  'M45',
  'M13',
  'M57',
  'M81',
  'M1',
  'M27',
  'M44',
  'M51',
  'C14',
] as const;

const SKY_MAP_DSO_SET = new Set<string>(SKY_MAP_DSO_CODES);
const CATALOG_ITEMS = catalogRaw as CatalogItem[];
const METEOR_SHOWERS = meteorShowersRaw as MeteorShowerEntry[];

export const SKY_MAP_ZOOM_MIN = 0.8;
export const SKY_MAP_ZOOM_MAX = 6.0;
export const SKY_MAP_HIT_RADIUS_PX = 30;
export const SKY_MAP_SLIDER_MIN_MIN = -720; // -12h
export const SKY_MAP_SLIDER_MAX_MIN = 720; // +12h

const SOLAR_SYSTEM_SKY_IDS = new Set([
  'SUN',
  'MOON',
  'MER',
  'VEN',
  'MAR',
  'JUP',
  'SAT',
  'URA',
  'NEP',
]);

export type SkyObjectKind = 'sun' | 'moon' | 'planet' | 'dso';

export interface SkyHorizontalCoords {
  altitudeDeg: number;
  azimuthDeg: number;
}

export interface SkyPoint2D {
  x: number;
  y: number;
}

export interface SkyMapObject {
  id: string;
  label: string;
  subtitle: string;
  kind: SkyObjectKind;
  altitudeDeg: number;
  azimuthDeg: number;
  compass: string;
  compassPl: string;
  magnitude: number;
  distanceLabel?: string;
  phasePct?: number | null;
  phaseNamePl?: string | null;
  catalogItem: CatalogItem | null;
}

export interface ComputedSkyStar {
  id: string;
  name: string;
  magnitude: number;
  showLabel: boolean;
  isNamed: boolean;
  isLineStar: boolean;
  altitudeDeg: number;
  azimuthDeg: number;
}

export interface ComputedConstellationLabel {
  id: string;
  nameUpper: string;
  priority: boolean;
  rank: number;
  altitudeDeg: number;
  azimuthDeg: number;
}

export interface ComputedSkyScene {
  timeMs: number;
  lstHours: number;
  stars: ComputedSkyStar[];
  starsById: Record<string, ComputedSkyStar>;
  constellations: ReadonlyArray<{
    id: string;
    priority: boolean;
    segments: ReadonlyArray<readonly [string, string]>;
  }>;
  constellationLabels: ComputedConstellationLabel[];
  eclipticPoints: SkyHorizontalCoords[];
  objects: SkyMapObject[];
}

export interface ParsedSkyMapParams {
  timeMs: number | null;
  passId: string | null;
  /** NORAD number of the satellite on that pass; the ISS when absent */
  satId: string | null;
  radiantId: string | null;
  selectId: string | null;
}

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

const COMPASS_NAMES_PL: Record<string, string> = {
  N: 'północ',
  NE: 'północny wschód',
  E: 'wschód',
  SE: 'południowy wschód',
  S: 'południe',
  SW: 'południowy zachód',
  W: 'zachód',
  NW: 'północny zachód',
};

export function azimuthToCompassPl(azimuthDeg: number): string {
  const code = azimuthToCompass(azimuthDeg);
  return `${code} (${COMPASS_NAMES_PL[code] ?? code})`;
}

/**
 * Checks whether a catalog object ID is rendered on the interactive sky map
 * (and therefore supports the "Pokaż na mapie" button on its detail page).
 */
export function isObjectOnSkyMap(id: string | undefined): boolean {
  if (!id) return false;
  const upper = id.trim().toUpperCase();
  return SOLAR_SYSTEM_SKY_IDS.has(upper) || SKY_MAP_DSO_SET.has(upper);
}

/**
 * Rounds an epoch timestamp (ms) to the nearest full minute.
 */
export function roundToMinuteMs(ms: number): number {
  if (!Number.isFinite(ms)) return Math.round(Date.now() / 60_000) * 60_000;
  return Math.round(ms / 60_000) * 60_000;
}

/**
 * Clamps zoom to the interactive sky map bounds [0.8, 6.0].
 */
export function clampSkyZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) return 1.0;
  return Math.max(SKY_MAP_ZOOM_MIN, Math.min(SKY_MAP_ZOOM_MAX, zoom));
}

/**
 * Stereographic projection matching `sky_map_screen.dart` 1:1:
 * - Zenith (alt = 90°) maps to `(centerX, centerY)`.
 * - Horizon (alt = 0°) maps to circle of `radius`.
 * - Looking up at rotation 0: N is top, E is left, S is bottom, W is right.
 * - Altitudes below 0° are clamped to 0°.
 */
export function projectSkyPoint(
  coords: SkyHorizontalCoords,
  centerX: number,
  centerY: number,
  radius: number,
  rotationRad = 0,
): SkyPoint2D {
  const altClamped = Math.max(0, Math.min(90, coords.altitudeDeg));
  const r = radius * Math.tan(((90 - altClamped) / 2) * DEG_TO_RAD);
  const azRad = coords.azimuthDeg * DEG_TO_RAD;
  const angle = -Math.PI / 2 - azRad + rotationRad;
  return {
    x: centerX + r * Math.cos(angle),
    y: centerY + r * Math.sin(angle),
  };
}

/**
 * Returns the closest projected sky object within `maxDistPx` (default 30 px), or null.
 */
export function hitTestSkyObject<T extends { id: string }>(
  projected: ReadonlyArray<{ obj: T; point: SkyPoint2D }>,
  x: number,
  y: number,
  maxDistPx = SKY_MAP_HIT_RADIUS_PX,
): T | null {
  let best: T | null = null;
  let bestDist = maxDistPx;

  for (const entry of projected) {
    const dist = Math.hypot(entry.point.x - x, entry.point.y - y);
    if (dist < bestDist) {
      bestDist = dist;
      best = entry.obj;
    }
  }

  return best;
}

/**
 * Formats slider offset (in minutes) into a concise Polish HUD label.
 */
export function formatTimeOffsetLabel(offsetMinutes: number): string {
  const rounded = Math.round(offsetMinutes);
  if (rounded === 0) return 'Na żywo';
  const sign = rounded > 0 ? '+' : '-';
  const hours = Math.abs(rounded) / 60;
  const formatted = Number.isInteger(hours) ? hours.toFixed(0) : hours.toFixed(1);
  return `${sign}${formatted}h`;
}

/**
 * Formats Local Sidereal Time in hours as `HH:MM`.
 */
export function formatLstHours(lstHours: number): string {
  const norm = ((lstHours % 24) + 24) % 24;
  const h = Math.floor(norm);
  const m = Math.floor((norm - h) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/**
 * Computes Local Sidereal Time (hours, [0, 24)) for a given date and longitude.
 */
export function computeLocalSiderealHours(date: Date, lonDeg: number): number {
  const gmstHours = SiderealTime(date);
  return ((gmstHours + lonDeg / 15) % 24 + 24) % 24;
}

/**
 * Mean obliquity of the ecliptic (degrees) using the IAU J2000 polynomial.
 */
export function meanObliquityDeg(date: Date): number {
  const jd = date.getTime() / 86_400_000 + 2440587.5;
  const t = (jd - 2451545.0) / 36525.0;
  return 23.43929111 - 0.013004167 * t - 1.638889e-7 * t * t + 5.036111e-7 * t * t * t;
}

/**
 * Converts ecliptic coordinates (degrees) to equatorial (RA hours, Dec degrees).
 */
export function eclipticToEquatorial(
  lambdaDeg: number,
  betaDeg: number,
  obliquityDeg: number,
): { raHours: number; decDeg: number } {
  const lam = lambdaDeg * DEG_TO_RAD;
  const bet = betaDeg * DEG_TO_RAD;
  const eps = obliquityDeg * DEG_TO_RAD;

  const sinDec = Math.sin(bet) * Math.cos(eps) + Math.cos(bet) * Math.sin(eps) * Math.sin(lam);
  const dec = Math.asin(Math.max(-1, Math.min(1, sinDec)));

  const y = Math.sin(lam) * Math.cos(eps) - Math.tan(bet) * Math.sin(eps);
  const x = Math.cos(lam);
  const raDeg = ((Math.atan2(y, x) * RAD_TO_DEG) % 360 + 360) % 360;

  return { raHours: raDeg / 15, decDeg: dec * RAD_TO_DEG };
}

/**
 * Returns the meteor shower metadata for a given ID (case-insensitive), or null.
 */
export function findMeteorShowerById(id: string | null | undefined): MeteorShowerEntry | null {
  if (!id) return null;
  const target = id.trim().toLowerCase();
  if (!target) return null;
  return METEOR_SHOWERS.find((s) => s.id.toLowerCase() === target) ?? null;
}

/**
 * Computes the nearest upcoming (or just-passed within 30 days) UTC peak date for a meteor shower.
 */
export function getShowerPeakDate(shower: MeteorShowerEntry, refDate: Date): Date {
  const [month, day] = shower.peakDate.split('-').map(Number);
  const year = refDate.getUTCFullYear();
  const candidates = [
    new Date(Date.UTC(year - 1, month - 1, day, 22, 0, 0)),
    new Date(Date.UTC(year, month - 1, day, 22, 0, 0)),
    new Date(Date.UTC(year + 1, month - 1, day, 22, 0, 0)),
  ];
  const refMs = refDate.getTime();
  // Prefer upcoming peak; if last peak was within 7 days, use it
  const upcoming = candidates.find((d) => d.getTime() >= refMs - 7 * 86_400_000);
  return upcoming ?? candidates[1];
}

/**
 * Formats a meteor shower peak day as `DD.MM` (e.g. `13.08`).
 */
export function formatShowerPeakShort(shower: MeteorShowerEntry): string {
  const [mm, dd] = shower.peakDate.split('-');
  return `${dd}.${mm}`;
}

/**
 * Safely parses URL search parameters for the sky map:
 * - `t`: ISO date string or epoch milliseconds (validated within year 1970–2100)
 * - `pass`: opaque non-empty pass identifier (e.g. culmination timestamp)
 * - `sat`: NORAD number of the satellite on that pass (digits, or a letter and digits)
 * - `radiant`: meteor shower id present in `meteor-showers.json`
 * - `select`: object ID (uppercased if matching known sky map IDs)
 * Never throws on malformed or adversarial inputs.
 */
export function parseSkyMapParams(searchParams: URLSearchParams): ParsedSkyMapParams {
  let timeMs: number | null = null;
  const rawT = searchParams.get('t')?.trim();
  if (rawT) {
    const minValid = Date.UTC(1970, 0, 1);
    const maxValid = Date.UTC(2100, 11, 31);
    let parsed: number = NaN;
    if (/^-?\d+(\.\d+)?$/.test(rawT)) {
      const num = Number(rawT);
      if (Number.isFinite(num)) parsed = num;
    } else {
      parsed = Date.parse(rawT);
    }
    if (Number.isFinite(parsed) && parsed >= minValid && parsed <= maxValid) {
      timeMs = Math.round(parsed);
    }
  }

  const rawPass = searchParams.get('pass')?.trim();
  const passId = rawPass && rawPass.length <= 80 ? rawPass : null;

  const rawSat = searchParams.get('sat')?.trim();
  const satId = rawSat && /^[A-Z\d]\d{0,4}$/.test(rawSat) ? rawSat : null;

  const rawRadiant = searchParams.get('radiant')?.trim();
  const shower = findMeteorShowerById(rawRadiant);
  const radiantId = shower ? shower.id : null;

  const rawSelect = searchParams.get('select')?.trim();
  let selectId: string | null = null;
  if (rawSelect && rawSelect.length <= 24) {
    const upper = rawSelect.toUpperCase();
    // An NGC/IC number the map does not know simply selects nothing
    selectId = isObjectOnSkyMap(upper) ? upper : normalizeNgcId(upper);
  }

  return { timeMs, passId, satId, radiantId, selectId };
}

/**
 * Monotonically non-decreasing visual magnitude limit based on current zoom level:
 * - zoom <= 1.0x -> 4.5 mag (~920 stars)
 * - zoom 1.0..2.0x -> 4.5..5.0 mag
 * - zoom 2.0..3.0x -> 5.0..5.5 mag
 * - zoom >= 3.0x -> 5.5 mag (full extended catalog)
 */
export function magnitudeLimit(zoom: number): number {
  if (!Number.isFinite(zoom) || zoom <= 1.0) return 4.5;
  if (zoom <= 2.0) return Math.round((4.5 + (zoom - 1.0) * 0.5) * 100) / 100;
  if (zoom < 3.0) return Math.round((5.0 + (zoom - 2.0) * 0.5) * 100) / 100;
  return 5.5;
}

/**
 * Maximum number of named star labels eligible for placement based on zoom level.
 * Original app priority stars (`showLabel`) are always considered first.
 */
export function starLabelLimit(zoom: number): number {
  if (!Number.isFinite(zoom) || zoom < 1.2) return 25;
  if (zoom < 2.0) return 45;
  if (zoom < 3.0) return 75;
  return 120;
}

/**
 * Fast equatorial -> horizontal conversion for large fixed-star catalogs using
 * precomputed LST and observer latitude trig (agrees with astronomy-engine Horizon
 * within ~0.15° while running ~30× faster for ~3,000 stars).
 */
function raDecToAltAzFast(
  raHours: number,
  decDeg: number,
  lstRad: number,
  sinLat: number,
  cosLat: number,
): SkyHorizontalCoords {
  const ha = lstRad - raHours * 15 * DEG_TO_RAD;
  const decRad = decDeg * DEG_TO_RAD;
  const sinDec = Math.sin(decRad);
  const cosDec = Math.cos(decRad);
  const cosHa = Math.cos(ha);
  const sinAlt = Math.max(-1, Math.min(1, sinDec * sinLat + cosDec * cosLat * cosHa));
  const altRad = Math.asin(sinAlt);
  const azRad = Math.atan2(-Math.sin(ha) * cosDec, sinDec * cosLat - cosDec * sinLat * cosHa);
  return {
    altitudeDeg: altRad * RAD_TO_DEG,
    azimuthDeg: ((azRad * RAD_TO_DEG) % 360 + 360) % 360,
  };
}

/**
 * Computes all horizontal coordinates for stars, constellation labels, ecliptic line,
 * and visible objects (Sun, Moon, planets, selected DSOs) at a given rounded time.
 * Accepts an optional lazily loaded `ExtendedStarCatalog`; falls back to the 61-star
 * built-in catalog without flicker before the extended chunk resolves.
 */
export function computeSkyScene(
  displayTime: Date,
  lat: number,
  lon: number,
  options?: {
    showDso?: boolean;
    starCatalog?: ExtendedStarCatalog | null;
    /** NGC/IC objects to draw next to the built-in ones */
    extraDso?: readonly CatalogItem[];
  },
): ComputedSkyScene {
  const showDso = options?.showDso ?? true;
  const ext = options?.starCatalog ?? null;
  const observer = new Observer(lat, lon, 0);
  const timeMs = displayTime.getTime();
  const lstHours = computeLocalSiderealHours(displayTime, lon);
  const lstRad = lstHours * 15 * DEG_TO_RAD;
  const latRad = lat * DEG_TO_RAD;
  const sinLat = Math.sin(latRad);
  const cosLat = Math.cos(latRad);

  // 1. Stars (fast spherical trig for ~3k stars)
  const stars: ComputedSkyStar[] = [];
  const starsById: Record<string, ComputedSkyStar> = {};
  if (ext) {
    for (const s of ext.stars) {
      const h = raDecToAltAzFast(s.raHours, s.decDeg, lstRad, sinLat, cosLat);
      const entry: ComputedSkyStar = {
        id: s.id,
        name: s.name,
        magnitude: s.magnitude,
        showLabel: s.showLabel,
        isNamed: s.isNamed,
        isLineStar: s.isLineStar,
        altitudeDeg: h.altitudeDeg,
        azimuthDeg: h.azimuthDeg,
      };
      stars.push(entry);
      starsById[s.id] = entry;
    }
  } else {
    const lineIds = new Set<string>();
    for (const con of CONSTELLATIONS) {
      for (const [a, b] of con.segments) {
        lineIds.add(a);
        lineIds.add(b);
      }
    }
    for (const s of BRIGHT_STARS) {
      const h = raDecToAltAzFast(s.raHours, s.decDeg, lstRad, sinLat, cosLat);
      const entry: ComputedSkyStar = {
        id: s.id,
        name: s.name,
        magnitude: s.magnitude,
        showLabel: Boolean(s.showLabel),
        isNamed: Boolean(s.name),
        isLineStar: lineIds.has(s.id),
        altitudeDeg: h.altitudeDeg,
        azimuthDeg: h.azimuthDeg,
      };
      stars.push(entry);
      starsById[s.id] = entry;
    }
  }

  // 2. Constellations & labels
  const constellations: ComputedSkyScene['constellations'] = ext
    ? ext.constellations.map((c) => ({
        id: c.id,
        priority: c.priority,
        segments: c.segments,
      }))
    : CONSTELLATIONS.map((c) => ({
        id: c.namePl,
        priority: true,
        segments: c.segments,
      }));

  const constellationLabels: ComputedConstellationLabel[] = [];
  if (ext) {
    for (const con of ext.constellations) {
      const h = raDecToAltAzFast(con.labelRaHours, con.labelDecDeg, lstRad, sinLat, cosLat);
      constellationLabels.push({
        id: con.id,
        nameUpper: con.namePl.toUpperCase(),
        priority: con.priority,
        rank: con.rank,
        altitudeDeg: h.altitudeDeg,
        azimuthDeg: h.azimuthDeg,
      });
    }
  } else {
    for (const con of CONSTELLATIONS) {
      const h = raDecToAltAzFast(con.labelRaHours, con.labelDecDeg, lstRad, sinLat, cosLat);
      constellationLabels.push({
        id: con.namePl,
        nameUpper: con.namePl.toUpperCase(),
        priority: true,
        rank: 1,
        altitudeDeg: h.altitudeDeg,
        azimuthDeg: h.azimuthDeg,
      });
    }
  }

  // 3. Ecliptic line (lambda 0..360, step 6°)
  const eps = meanObliquityDeg(displayTime);
  const eclipticPoints: SkyHorizontalCoords[] = [];
  for (let lam = 0; lam <= 360; lam += 6) {
    const eq = eclipticToEquatorial(lam, 0, eps);
    eclipticPoints.push(raDecToAltAzFast(eq.raHours, eq.decDeg, lstRad, sinLat, cosLat));
  }

  // 4. Objects: Sun, Moon, planets, selected DSOs
  const objects: SkyMapObject[] = [];

  // Sun (alt >= -1°)
  const sunEq = Equator(Body.Sun, displayTime, observer, true, true);
  const sunHor = Horizon(displayTime, observer, sunEq.ra, sunEq.dec, 'normal');
  if (sunHor.altitude >= -1) {
    const az = ((sunHor.azimuth % 360) + 360) % 360;
    objects.push({
      id: 'SUN',
      label: 'Słońce',
      subtitle: 'Gwiazda centralna',
      kind: 'sun',
      altitudeDeg: sunHor.altitude,
      azimuthDeg: az,
      compass: azimuthToCompass(az),
      compassPl: azimuthToCompassPl(az),
      magnitude: -26.7,
      catalogItem: null,
    });
  }

  // Moon & Planets from catalog
  const extraDso = options?.extraDso ?? [];
  for (const item of [...CATALOG_ITEMS, ...extraDso]) {
    if (item.isMoon) {
      const details = getSolarSystemLiveDetails(item, displayTime, lat, lon);
      if (!details) continue;
      const hor = Horizon(displayTime, observer, details.raHours, details.decDeg, 'normal');
      if (hor.altitude >= 0) {
        const az = ((hor.azimuth % 360) + 360) % 360;
        const pct = details.phasePct ?? 0;
        const phaseTxt = details.phaseNamePl ? ` • ${details.phaseNamePl}` : '';
        objects.push({
          id: item.id,
          label: 'Księżyc',
          subtitle: `${pct}% oświetlenia${phaseTxt}`,
          kind: 'moon',
          altitudeDeg: hor.altitude,
          azimuthDeg: az,
          compass: azimuthToCompass(az),
          compassPl: azimuthToCompassPl(az),
          magnitude: details.magnitude,
          distanceLabel: details.distanceLabel,
          phasePct: details.phasePct,
          phaseNamePl: details.phaseNamePl,
          catalogItem: item,
        });
      }
      continue;
    }

    if (item.planet) {
      const details = getSolarSystemLiveDetails(item, displayTime, lat, lon);
      if (!details) continue;
      const hor = Horizon(displayTime, observer, details.raHours, details.decDeg, 'normal');
      if (hor.altitude >= 0) {
        const az = ((hor.azimuth % 360) + 360) % 360;
        objects.push({
          id: item.id,
          label: item.name,
          subtitle: `Planeta • ${details.distanceLabel}`,
          kind: 'planet',
          altitudeDeg: hor.altitude,
          azimuthDeg: az,
          compass: azimuthToCompass(az),
          compassPl: azimuthToCompassPl(az),
          magnitude: details.magnitude,
          distanceLabel: details.distanceLabel,
          phasePct: details.phasePct,
          phaseNamePl: null,
          catalogItem: item,
        });
      }
      continue;
    }

    if (showDso && (SKY_MAP_DSO_SET.has(item.id) || item.catalog === 'NGC')) {
      const hor = Horizon(displayTime, observer, item.raHours, item.decDegrees, 'normal');
      if (hor.altitude >= 2) {
        const az = ((hor.azimuth % 360) + 360) % 360;
        objects.push({
          id: item.id,
          label: titleWithId(item),
          subtitle: `${item.objectType} • ${item.constellation}`,
          kind: 'dso',
          altitudeDeg: hor.altitude,
          azimuthDeg: az,
          compass: azimuthToCompass(az),
          compassPl: azimuthToCompassPl(az),
          magnitude: item.magnitude,
          catalogItem: item,
        });
      }
    }
  }

  return {
    timeMs,
    lstHours,
    stars,
    starsById,
    constellations,
    constellationLabels,
    eclipticPoints,
    objects,
  };
}

/**
 * Computes horizontal coordinates for a meteor shower radiant at a given time.
 */
export function computeRadiantHorizontal(
  shower: MeteorShowerEntry,
  displayTime: Date,
  lat: number,
  lon: number,
): SkyHorizontalCoords {
  const observer = new Observer(lat, lon, 0);
  const hor = Horizon(displayTime, observer, shower.radiantRaHours, shower.radiantDecDeg, 'normal');
  return {
    altitudeDeg: hor.altitude,
    azimuthDeg: ((hor.azimuth % 360) + 360) % 360,
  };
}
