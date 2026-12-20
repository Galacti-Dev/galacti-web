import { Body, Equator, Horizon, Illumination, Observer, SiderealTime } from 'astronomy-engine';
import type { CatalogItem, SolarPlanetId } from '../../types';
import { azimuthToCompass } from '../format';
import { computeMoonInfo } from './moon';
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
 * For Solar System bodies (Moon & planets), equatorial coordinates are recomputed at EVERY
 * sample timestamp so orbital motion (especially the Moon's ~0.5°/h) is accurate.
 * Moonrise and moonset use `SearchRiseSet` (via `computeMoonInfo`).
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
  const isSolarSystem = Boolean(item.isMoon || item.planet);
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
    const sampleEq = isSolarSystem ? getTargetEquatorial(item, t, observer) : equatorial;
    const h = Horizon(t, observer, sampleEq.raHours, sampleEq.decDeg, 'normal');
    const alt = h.altitude;
    curve.push({ time: t, altitudeDeg: alt });

    if (alt < minAlt) minAlt = alt;
    if (alt > maxAlt) {
      maxAlt = alt;
      culminationTime = t;
    }

    if (!item.isMoon && prevAlt !== null && prevTime !== null) {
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

  let isCircumpolar = minAlt >= 0;
  let neverRises = maxAlt < 0;

  if (item.isMoon) {
    const moon = computeMoonInfo(now, lat, lon);
    riseTime = moon.moonrise;
    setTime = moon.moonset;
    if (riseTime || setTime) {
      isCircumpolar = false;
      neverRises = false;
    }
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
    isCircumpolar,
    neverRises,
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

/**
 * Fast batch calculation for the 128-object catalog list:
 * - Reuses a single Observer and precomputes LST for each curve sample timestamp (25 calls instead of ~3200).
 * - Uses exact per-sample `getTargetEquatorial` + `Horizon` for Solar System bodies and `SearchRiseSet` for the Moon.
 * - Uses geometric spherical altitude/azimuth for fixed DSOs on the mini sparkline (detail modal uses `computeDetailedCatalogItem`).
 */
export function computeCatalogBatch(
  items: CatalogItem[],
  now: Date,
  lat: number,
  lon: number,
  windowStart: Date,
  windowEnd: Date,
  samples = 25,
): CatalogComputedItem[] {
  const observer = new Observer(lat, lon, 0);
  const startMs = windowStart.getTime();
  const spanMs = Math.max(60_000, windowEnd.getTime() - startMs);
  const safeSamples = Math.max(2, samples);
  const toRad = Math.PI / 180;
  const toDeg = 180 / Math.PI;
  const latRad = lat * toRad;
  const sinLat = Math.sin(latRad);
  const cosLat = Math.cos(latRad);

  const sampleDates: Date[] = [];
  const sampleLstHours: number[] = [];
  for (let i = 0; i < safeSamples; i++) {
    const t = new Date(startMs + (spanMs * i) / (safeSamples - 1));
    sampleDates.push(t);
    sampleLstHours.push(SiderealTime(t) + lon / 15);
  }
  const nowLstHours = SiderealTime(now) + lon / 15;
  const moonInfo = items.some((it) => it.isMoon) ? computeMoonInfo(now, lat, lon) : null;

  return items.map((item) => {
    const isSolarSystem = Boolean(item.isMoon || item.planet);
    if (isSolarSystem) {
      const equatorial = getTargetEquatorial(item, now, observer);
      const horNow = Horizon(now, observer, equatorial.raHours, equatorial.decDeg, 'normal');
      const azimuthDeg = ((horNow.azimuth % 360) + 360) % 360;
      const curve: AltitudePoint[] = [];
      let minAlt = Infinity;
      let maxAlt = -Infinity;
      let culminationTime: Date | null = null;
      let riseTime: Date | null = null;
      let setTime: Date | null = null;
      let prevAlt: number | null = null;
      let prevTime: Date | null = null;

      for (let i = 0; i < safeSamples; i++) {
        const t = sampleDates[i];
        const sampleEq = getTargetEquatorial(item, t, observer);
        const h = Horizon(t, observer, sampleEq.raHours, sampleEq.decDeg, 'normal');
        const alt = h.altitude;
        curve.push({ time: t, altitudeDeg: alt });
        if (alt < minAlt) minAlt = alt;
        if (alt > maxAlt) {
          maxAlt = alt;
          culminationTime = t;
        }
        if (!item.isMoon && prevAlt !== null && prevTime !== null) {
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

      let isCircumpolar = minAlt >= 0;
      let neverRises = maxAlt < 0;
      if (item.isMoon && moonInfo) {
        riseTime = moonInfo.moonrise;
        setTime = moonInfo.moonset;
        if (riseTime || setTime) {
          isCircumpolar = false;
          neverRises = false;
        }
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
        windowStart,
        windowEnd,
        riseTime,
        culminationTime,
        culminationAltDeg: maxAlt,
        setTime,
        isCircumpolar,
        neverRises,
      };
    }

    const equatorial: EquatorialPosition = {
      raHours: item.raHours,
      decDeg: item.decDegrees,
      magnitude: item.magnitude,
    };
    const decRad = equatorial.decDeg * toRad;
    const sinDec = Math.sin(decRad);
    const cosDec = Math.cos(decRad);

    const nowHaRad = (nowLstHours - equatorial.raHours) * 15 * toRad;
    const sinNowAlt = Math.max(-1, Math.min(1, sinLat * sinDec + cosLat * cosDec * Math.cos(nowHaRad)));
    const nowAltDeg = Math.asin(sinNowAlt) * toDeg;
    const azY = -cosDec * Math.sin(nowHaRad);
    const azX = sinDec * cosLat - cosDec * sinLat * Math.cos(nowHaRad);
    const azimuthDeg = ((Math.atan2(azY, azX) * toDeg) % 360 + 360) % 360;

    const curve: AltitudePoint[] = [];
    let minAlt = Infinity;
    let maxAlt = -Infinity;
    let culminationTime: Date | null = null;
    let riseTime: Date | null = null;
    let setTime: Date | null = null;
    let prevAlt: number | null = null;
    let prevTime: Date | null = null;

    for (let i = 0; i < safeSamples; i++) {
      const t = sampleDates[i];
      const haRad = (sampleLstHours[i] - equatorial.raHours) * 15 * toRad;
      const sinAlt = Math.max(-1, Math.min(1, sinLat * sinDec + cosLat * cosDec * Math.cos(haRad)));
      const alt = Math.asin(sinAlt) * toDeg;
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
        altitudeDeg: nowAltDeg,
        azimuthDeg,
        compass: azimuthToCompass(azimuthDeg),
      },
      curve,
      windowStart,
      windowEnd,
      riseTime,
      culminationTime,
      culminationAltDeg: maxAlt,
      setTime,
      isCircumpolar: minAlt >= 0,
      neverRises: maxAlt < 0,
    };
  });
}

