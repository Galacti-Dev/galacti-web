import { Body, Equator, Horizon, Illumination, Observer } from 'astronomy-engine';
import type { CatalogItem, SolarPlanetId } from '../../types';
import { azimuthToCompass } from '../format';
import { computeAstronomicalNight } from './twilight';

const PLANET_BODY_MAP: Record<SolarPlanetId, Body> = {
  mercury: Body.Mercury,
  venus: Body.Venus,
  mars: Body.Mars,
  jupiter: Body.Jupiter,
  saturn: Body.Saturn,
  uranus: Body.Uranus,
  neptune: Body.Neptune,
};

export interface EquatorialPosition {
  raHours: number;
  decDeg: number;
  magnitude: number;
}

export interface HorizontalPosition {
  altitudeDeg: number;
  azimuthDeg: number;
  compass: string;
}

export interface AltitudePoint {
  time: Date;
  altitudeDeg: number;
}

export interface CatalogComputedItem {
  item: CatalogItem;
  equatorial: EquatorialPosition;
  horizontal: HorizontalPosition;
  /** Curve points across the night (sunset -> sunrise) */
  curve: AltitudePoint[];
  windowStart: Date;
  windowEnd: Date;
  riseTime: Date | null;
  culminationTime: Date | null;
  culminationAltDeg: number;
  setTime: Date | null;
  isCircumpolar: boolean;
  neverRises: boolean;
}

/**
 * Pure J2000 equatorial -> local horizontal (altitude/azimuth) transformation.
 */
export function raDecToAltAz(
  raHours: number,
  decDeg: number,
  date: Date,
  lat: number,
  lon: number,
): HorizontalPosition {
  const observer = new Observer(lat, lon, 0);
  const hor = Horizon(date, observer, raHours, decDeg, 'normal');
  const azimuthDeg = ((hor.azimuth % 360) + 360) % 360;
  return {
    altitudeDeg: hor.altitude,
    azimuthDeg,
    compass: azimuthToCompass(azimuthDeg),
  };
}

/**
 * Returns live equatorial coordinates and visual magnitude for any catalog object
 * (fixed J2000 coordinates for DSOs, live ephemeris via astronomy-engine for Moon/planets).
 */
export function getTargetEquatorial(
  item: CatalogItem,
  date: Date,
  observer: Observer,
): EquatorialPosition {
  if (item.isMoon) {
    const eq = Equator(Body.Moon, date, observer, true, true);
    const illum = Illumination(Body.Moon, date);
    return {
      raHours: eq.ra,
      decDeg: eq.dec,
      magnitude: Math.round(illum.mag * 10) / 10,
    };
  }

  if (item.planet) {
    const body = PLANET_BODY_MAP[item.planet];
    const eq = Equator(body, date, observer, true, true);
    const illum = Illumination(body, date);
    return {
      raHours: eq.ra,
      decDeg: eq.dec,
      magnitude: Math.round(illum.mag * 10) / 10,
    };
  }

  return {
    raHours: item.raHours,
    decDeg: item.decDegrees,
    magnitude: item.magnitude,
  };
}

/**
 * Night window bounds from sunset to sunrise using `computeAstronomicalNight`.
 * During daytime it automatically returns the upcoming night.
 */
export function computeNightWindowBounds(
  now: Date,
  lat: number,
  lon: number,
): { start: Date; end: Date } {
  const night = computeAstronomicalNight(now, lat, lon);
  if (night.sunset && night.sunrise && night.sunrise.getTime() > night.sunset.getTime()) {
    return { start: night.sunset, end: night.sunrise };
  }
  if (night.astroDusk && night.astroDawn && night.astroDawn.getTime() > night.astroDusk.getTime()) {
    return { start: night.astroDusk, end: night.astroDawn };
  }
  // Polar fallback
  return {
    start: new Date(now.getTime() - 6 * 3600_000),
    end: new Date(now.getTime() + 6 * 3600_000),
  };
}

/**
 * Computes position, night altitude curve, rise, culmination, and set for one catalog target.
 * Use sparse `samples` (~25) for list rows, or dense (~5 min step via `computeDetailedCatalogItem`)
 * for the Object Detail Modal and Elevation Chart tool.
 */
export function computeCatalogItem(
  item: CatalogItem,
  now: Date,
  lat: number,
  lon: number,
  windowStart?: Date,
  windowEnd?: Date,
  samples = 25,
): CatalogComputedItem {
  const observer = new Observer(lat, lon, 0);
  const equatorial = getTargetEquatorial(item, now, observer);
  const horNow = Horizon(now, observer, equatorial.raHours, equatorial.decDeg, 'normal');
  const azimuthDeg = ((horNow.azimuth % 360) + 360) % 360;

  const bounds =
    windowStart && windowEnd
      ? { start: windowStart, end: windowEnd }
      : computeNightWindowBounds(now, lat, lon);

  const startMs = bounds.start.getTime();
  const spanMs = Math.max(60_000, bounds.end.getTime() - startMs);
  const safeSamples = Math.max(2, samples);
  const curve: AltitudePoint[] = [];

  let minAlt = Infinity;
  let maxAlt = -Infinity;
  let culminationTime: Date | null = null;
  let riseTime: Date | null = null;
  let setTime: Date | null = null;
  let prevAlt: number | null = null;
  let prevTime: Date | null = null;

  for (let i = 0; i < safeSamples; i++) {
    const t = new Date(startMs + (spanMs * i) / (safeSamples - 1));
    const h = Horizon(t, observer, equatorial.raHours, equatorial.decDeg, 'normal');
    const alt = h.altitude;
    curve.push({ time: t, altitudeDeg: alt });

    if (alt < minAlt) minAlt = alt;
    if (alt > maxAlt) {
      maxAlt = alt;
      culminationTime = t;
    }

    if (prevAlt !== null && prevTime !== null) {
      if (prevAlt < 0 && alt >= 0 && !riseTime) {
        const frac = -prevAlt / (alt - prevAlt);
        riseTime = new Date(prevTime.getTime() + frac * (t.getTime() - prevTime.getTime()));
      } else if (prevAlt >= 0 && alt < 0 && !setTime) {
        const frac = prevAlt / (prevAlt - alt);
        setTime = new Date(prevTime.getTime() + frac * (t.getTime() - prevTime.getTime()));
      }
    }

    prevAlt = alt;
    prevTime = t;
  }

  return {
    item,
    equatorial,
    horizontal: {
      altitudeDeg: horNow.altitude,
      azimuthDeg,
      compass: azimuthToCompass(azimuthDeg),
    },
    curve,
    windowStart: bounds.start,
    windowEnd: bounds.end,
    riseTime,
    culminationTime,
    culminationAltDeg: maxAlt,
    setTime,
    isCircumpolar: minAlt >= 0,
    neverRises: maxAlt < 0,
  };
}

/**
 * Dense (~5 minute step) computation for accurate rise/culmination/set times
 * used in ObjectDetailModal and the Elevation Chart tool.
 */
export function computeDetailedCatalogItem(
  item: CatalogItem,
  now: Date,
  lat: number,
  lon: number,
): CatalogComputedItem {
  const { start, end } = computeNightWindowBounds(now, lat, lon);
  const spanMin = Math.max(60, Math.round((end.getTime() - start.getTime()) / 60_000));
  const samples = Math.max(49, Math.min(289, Math.round(spanMin / 5) + 1));
  return computeCatalogItem(item, now, lat, lon, start, end, samples);
}

/**
 * Spherical angular separation in degrees [0, 180] between two equatorial points.
 */
export function angularSeparationDeg(
  a: { raHours: number; decDeg: number },
  b: { raHours: number; decDeg: number },
): number {
  const toRad = Math.PI / 180;
  const ra1 = a.raHours * 15 * toRad;
  const dec1 = a.decDeg * toRad;
  const ra2 = b.raHours * 15 * toRad;
  const dec2 = b.decDeg * toRad;
  const cosSep = Math.max(
    -1,
    Math.min(
      1,
      Math.sin(dec1) * Math.sin(dec2) +
        Math.cos(dec1) * Math.cos(dec2) * Math.cos(ra1 - ra2),
    ),
  );
  return Math.acos(cosSep) / toRad;
}
