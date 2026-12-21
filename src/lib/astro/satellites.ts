import { Body, Equator, GeoVector, Horizon, Observer } from 'astronomy-engine';
import * as satellite from 'satellite.js';

export interface TleRecord {
  name: string;
  line1: string;
  line2: string;
}

export interface SatellitePass {
  name: string;
  startTime: Date;
  maxTime: Date;
  endTime: Date;
  maxElevationDeg: number;
  startAzimuthDeg: number;
  maxAzimuthDeg: number;
  endAzimuthDeg: number;
  durationSec: number;
  approxMagnitude: number;
  /** Sun altitude at observer at maximum elevation (guaranteed < -6° for visible passes) */
  sunAltitudeDeg: number;
}

const EARTH_RADIUS_KM = 6371.0;

/**
 * Parses a 3-line or 2-line TLE text response and extracts a satellite by name match
 * (default: ISS (ZARYA)).
 */
export function parseTleFromText(text: string, nameQuery = 'ISS'): TleRecord | null {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  for (let i = 0; i < lines.length - 1; i++) {
    if (lines[i].startsWith('1 ') && lines[i + 1].startsWith('2 ')) {
      const name =
        i > 0 && !lines[i - 1].startsWith('1 ') && !lines[i - 1].startsWith('2 ')
          ? lines[i - 1]
          : 'ISS (ZARYA)';
      if (!nameQuery || name.toUpperCase().includes(nameQuery.toUpperCase())) {
        return { name, line1: lines[i], line2: lines[i + 1] };
      }
    }
  }
  return null;
}

/**
 * Parses the epoch timestamp from TLE line 1 columns 19–32 (0-indexed slice 18..32).
 * Years 57–99 map to 1957–1999; 00–56 map to 2000–2056.
 */
export function parseTleEpoch(line1: string): Date | null {
  if (line1.length < 32) return null;
  const epochField = line1.slice(18, 32).trim();
  const match = epochField.match(/^(\d{2})(\d{1,3}(?:\.\d+)?)$/);
  if (!match) return null;

  const yy = Number.parseInt(match[1], 10);
  const dayOfYear = Number.parseFloat(match[2]);
  if (!Number.isFinite(yy) || !Number.isFinite(dayOfYear) || dayOfYear < 1 || dayOfYear >= 367) {
    return null;
  }

  const fullYear = yy >= 57 ? 1900 + yy : 2000 + yy;
  const yearStartMs = Date.UTC(fullYear, 0, 1, 0, 0, 0);
  return new Date(yearStartMs + (dayOfYear - 1) * 86_400_000);
}

/**
 * Returns the age of a TLE record in days relative to `now` (may be negative if epoch is in the future).
 */
export function getTleAgeDays(line1: string, now = new Date()): number | null {
  const epoch = parseTleEpoch(line1);
  if (!epoch) return null;
  return (now.getTime() - epoch.getTime()) / 86_400_000;
}

/**
 * Computes the observer's solar altitude in degrees at the given time.
 */
export function getSunAltitudeDeg(date: Date, observer: Observer): number {
  const eq = Equator(Body.Sun, date, observer, true, true);
  const hor = Horizon(date, observer, eq.ra, eq.dec, 'normal');
  return hor.altitude;
}

/**
 * Determines whether a satellite at ECI position `satPosKm` is illuminated by the Sun
 * (outside Earth's cylindrical shadow).
 */
export function isSatelliteSunlit(satPosKm: { x: number; y: number; z: number }, date: Date): boolean {
  const sunVec = GeoVector(Body.Sun, date, true);
  const sunNorm = Math.hypot(sunVec.x, sunVec.y, sunVec.z);
  if (sunNorm === 0) return false;

  const ux = sunVec.x / sunNorm;
  const uy = sunVec.y / sunNorm;
  const uz = sunVec.z / sunNorm;

  // Projection of satellite position onto Earth->Sun unit vector
  const proj = satPosKm.x * ux + satPosKm.y * uy + satPosKm.z * uz;
  if (proj > 0) {
    // Satellite is on the sunlit side of Earth
    return true;
  }

  // Distance from satellite to the anti-solar shadow axis
  const satNormSq = satPosKm.x * satPosKm.x + satPosKm.y * satPosKm.y + satPosKm.z * satPosKm.z;
  const perpSq = Math.max(0, satNormSq - proj * proj);
  return Math.sqrt(perpSq) > EARTH_RADIUS_KM;
}

function estimateIssMagnitude(rangeKm: number, elevationDeg: number): number {
  // Approximate bright ISS visual magnitude based on slant range (~420–1600 km)
  const baseMag = -3.9 + 5 * Math.log10(Math.max(400, rangeKm) / 420);
  const extinction = elevationDeg < 20 ? 0.5 : elevationDeg < 35 ? 0.2 : 0;
  return Math.round((baseMag + extinction) * 10) / 10;
}

export interface PredictPassOptions {
  hoursAhead?: number;
  minElevationDeg?: number;
  stepSec?: number;
  /** Maximum solar altitude for optical visibility (default -6°, civil twilight) */
  maxSunAltitudeDeg?: number;
  /** Require satellite to be illuminated by the Sun (outside Earth's shadow) */
  requireSunlit?: boolean;
}

/**
 * Predicts upcoming visible satellite passes where the satellite is above the horizon,
 * illuminated by the Sun (outside Earth's shadow), and the Sun is below -6° at the observer.
 */
export function predictSatellitePasses(
  tle: TleRecord,
  lat: number,
  lon: number,
  startFrom = new Date(),
  hoursAhead = 48,
  minElevationDeg = 10,
  stepSec = 30,
  maxSunAltitudeDeg = -6,
  requireSunlit = true,
): SatellitePass[] {
  const satrec = satellite.twoline2satrec(tle.line1, tle.line2);
  const observer = new Observer(lat, lon, 0);
  const observerGd = {
    longitude: satellite.degreesToRadians(lon),
    latitude: satellite.degreesToRadians(lat),
    height: 0.45, // km
  };

  const endMs = startFrom.getTime() + hoursAhead * 3600 * 1000;
  const passes: SatellitePass[] = [];

  let inVisiblePass = false;
  let passStart: Date | null = null;
  let passStartAz = 0;
  let passMaxTime: Date | null = null;
  let passMaxEl = -90;
  let passMaxAz = 0;
  let passMaxRange = 1000;
  let passMaxSunAlt = 0;
  let lastVisibleTime: Date | null = null;
  let lastVisibleAz = 0;

  // Cache solar altitude for 60s buckets to avoid redundant ephemeris calls
  let lastSunBucket = -1;
  let cachedSunAlt = 0;

  const getCachedSunAlt = (dt: Date): number => {
    const bucket = Math.floor(dt.getTime() / 60_000);
    if (bucket !== lastSunBucket) {
      cachedSunAlt = getSunAltitudeDeg(dt, observer);
      lastSunBucket = bucket;
    }
    return cachedSunAlt;
  };

  const flushPass = () => {
    if (
      inVisiblePass &&
      passStart &&
      passMaxTime &&
      lastVisibleTime &&
      passMaxEl >= minElevationDeg
    ) {
      const durationSec = Math.max(
        stepSec,
        Math.round((lastVisibleTime.getTime() - passStart.getTime()) / 1000),
      );
      passes.push({
        name: tle.name,
        startTime: passStart,
        maxTime: passMaxTime,
        endTime: lastVisibleTime,
        maxElevationDeg: Math.round(passMaxEl),
        startAzimuthDeg: Math.round(passStartAz),
        maxAzimuthDeg: Math.round(passMaxAz),
        endAzimuthDeg: Math.round(lastVisibleAz),
        durationSec,
        approxMagnitude: estimateIssMagnitude(passMaxRange, passMaxEl),
        sunAltitudeDeg: Math.round(passMaxSunAlt * 10) / 10,
      });
    }
    inVisiblePass = false;
    passStart = null;
    passMaxTime = null;
    passMaxEl = -90;
  };

  for (let ms = startFrom.getTime(); ms <= endMs; ms += stepSec * 1000) {
    const dt = new Date(ms);
    const pv = satellite.propagate(satrec, dt);
    if (!pv || typeof pv.position === 'boolean' || !pv.position) continue;

    const gmst = satellite.gstime(dt);
    const posEcf = satellite.eciToEcf(pv.position, gmst);
    const look = satellite.ecfToLookAngles(observerGd, posEcf);

    const elDeg = satellite.radiansToDegrees(look.elevation);
    if (elDeg < 0) {
      flushPass();
      continue;
    }

    const sunAlt = getCachedSunAlt(dt);
    const darkEnough = sunAlt < maxSunAltitudeDeg;
    const sunlit = !requireSunlit || isSatelliteSunlit(pv.position, dt);

    if (darkEnough && sunlit) {
      const azDeg = (satellite.radiansToDegrees(look.azimuth) + 360) % 360;
      const rangeKm = look.rangeSat;

      if (!inVisiblePass) {
        inVisiblePass = true;
        passStart = dt;
        passStartAz = azDeg;
        passMaxEl = elDeg;
        passMaxAz = azDeg;
        passMaxTime = dt;
        passMaxRange = rangeKm;
        passMaxSunAlt = sunAlt;
      } else if (elDeg > passMaxEl) {
        passMaxEl = elDeg;
        passMaxAz = azDeg;
        passMaxTime = dt;
        passMaxRange = rangeKm;
        passMaxSunAlt = sunAlt;
      }
      lastVisibleTime = dt;
      lastVisibleAz = azDeg;
    } else {
      flushPass();
    }
  }

  flushPass();
  return passes;
}

/**
 * Shared ISS pass prediction parameters used by both IssBanner and SatellitesTool
 * so the same pass always reports identical time, culmination, and magnitude.
 */
export const ISS_PREDICTION_PARAMS = {
  hoursAhead: 48,
  minElevationDeg: 10,
  stepSec: 30,
  maxSunAltitudeDeg: -6,
  requireSunlit: true,
} as const;

export function predictIssPasses(
  tle: TleRecord,
  lat: number,
  lon: number,
  now: Date,
): SatellitePass[] {
  const startFrom = new Date(Math.floor(now.getTime() / 60_000) * 60_000);
  return predictSatellitePasses(
    tle,
    lat,
    lon,
    startFrom,
    ISS_PREDICTION_PARAMS.hoursAhead,
    ISS_PREDICTION_PARAMS.minElevationDeg,
    ISS_PREDICTION_PARAMS.stepSec,
    ISS_PREDICTION_PARAMS.maxSunAltitudeDeg,
    ISS_PREDICTION_PARAMS.requireSunlit,
  );
}

/**
 * Selects the best upcoming satellite pass matching the mobile app rule:
 * - within the next `windowHours` (default 18h)
 * - max elevation >= `minElevationDeg` (default 15°)
 * - prefer ISS passes when available
 * - choose the brightest (lowest approxMagnitude; tie-break: higher elevation, then earlier)
 */
export function selectBestIssPass(
  passes: SatellitePass[],
  nowMs = Date.now(),
  windowHours = 18,
  minElevationDeg = 15,
): SatellitePass | null {
  const maxMs = nowMs + windowHours * 3600 * 1000;
  const candidates = passes.filter(
    (p) =>
      p.maxTime.getTime() >= nowMs &&
      p.maxTime.getTime() <= maxMs &&
      p.maxElevationDeg >= minElevationDeg,
  );
  if (candidates.length === 0) return null;

  const issCandidates = candidates.filter((p) => p.name.toUpperCase().includes('ISS'));
  const pool = issCandidates.length > 0 ? issCandidates : candidates;

  return [...pool].sort((a, b) => {
    if (a.approxMagnitude !== b.approxMagnitude) {
      return a.approxMagnitude - b.approxMagnitude;
    }
    if (a.maxElevationDeg !== b.maxElevationDeg) {
      return b.maxElevationDeg - a.maxElevationDeg;
    }
    return a.maxTime.getTime() - b.maxTime.getTime();
  })[0];
}
