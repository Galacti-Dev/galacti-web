import { Body, Equator, Horizon, Illumination, Observer } from 'astronomy-engine';
import type { CatalogItem, SolarPlanetId } from '../../types';
import { azimuthToCompass } from '../format';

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
  /** Compact curve points across the night for row sparkline & detail modal */
  curve: AltitudePoint[];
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
export function getTargetEquatorial(item: CatalogItem, date: Date, observer: Observer): EquatorialPosition {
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
 * Builds the altitude window centered around `now` (or active night) from `startTime` to `endTime`.
 */
export function computeNightWindowBounds(now: Date): { start: Date; end: Date } {
  // 18h window centered on local night around `now`: -6h to +12h covers a full winter night cleanly
  const start = new Date(now.getTime() - 6 * 3600_000);
  const end = new Date(now.getTime() + 12 * 3600_000);
  return { start, end };
}

/**
 * Computes position, night altitude curve, rise, culmination, and set for one catalog target.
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

  const bounds = windowStart && windowEnd
    ? { start: windowStart, end: windowEnd }
    : computeNightWindowBounds(now);

  const startMs = bounds.start.getTime();
  const spanMs = bounds.end.getTime() - startMs;
  const curve: AltitudePoint[] = [];

  let minAlt = Infinity;
  let maxAlt = -Infinity;
  let culminationTime: Date | null = null;
  let riseTime: Date | null = null;
  let setTime: Date | null = null;
  let prevAlt: number | null = null;
  let prevTime: Date | null = null;

  for (let i = 0; i < samples; i++) {
    const t = new Date(startMs + (spanMs * i) / (samples - 1));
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
    riseTime,
    culminationTime,
    culminationAltDeg: maxAlt,
    setTime,
    isCircumpolar: minAlt >= 0,
    neverRises: maxAlt < 0,
  };
}
