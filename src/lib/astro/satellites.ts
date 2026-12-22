import { Body, Equator, GeoVector, Horizon, Observer } from 'astronomy-engine';
import * as satellite from 'satellite.js';
import { recordNoradId, type OrbitRecord } from './orbitRecord';
import { toSatrec } from './satrec';
import { findStation, ISS_NORAD_ID, TIANGONG_NORAD_ID } from './stations';

export interface SatellitePass {
  noradId: string;
  name: string;
  startTime: Date;
  maxTime: Date;
  endTime: Date;
  maxElevationDeg: number;
  startAzimuthDeg: number;
  maxAzimuthDeg: number;
  endAzimuthDeg: number;
  durationSec: number;
  /** Null when the brightness of this satellite is not known */
  approxMagnitude: number | null;
  /** Sun altitude at observer at maximum elevation (guaranteed < -6° for visible passes) */
  sunAltitudeDeg: number;
}

export interface SatelliteTrajectoryPoint {
  time: Date;
  altitudeDeg: number;
  azimuthDeg: number;
  isSunlit: boolean;
}

const EARTH_RADIUS_KM = 6371.0;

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

/**
 * Typical peak magnitude on a good overhead pass (~420 km away), as given by Heavens-Above and
 * quoted at https://www.cloudynights.com/forums/topic/984245-tonights-tiangong-pass/
 */
const OVERHEAD_MAGNITUDE: Record<string, number> = {
  [ISS_NORAD_ID]: -3.9,
  [TIANGONG_NORAD_ID]: -2.2,
};

function estimateMagnitude(
  noradId: string,
  rangeKm: number,
  elevationDeg: number,
): number | null {
  const overheadMag = OVERHEAD_MAGNITUDE[noradId];
  if (overheadMag === undefined) return null;
  // Approximate visual magnitude based on slant range (~420–1600 km)
  const baseMag = overheadMag + 5 * Math.log10(Math.max(400, rangeKm) / 420);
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
  orbit: OrbitRecord,
  lat: number,
  lon: number,
  startFrom = new Date(),
  hoursAhead = 48,
  minElevationDeg = 10,
  stepSec = 30,
  maxSunAltitudeDeg = -6,
  requireSunlit = true,
): SatellitePass[] {
  const noradId = recordNoradId(orbit);
  const satrec = toSatrec(orbit);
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
        noradId,
        name: orbit.name,
        startTime: passStart,
        maxTime: passMaxTime,
        endTime: lastVisibleTime,
        maxElevationDeg: Math.round(passMaxEl),
        startAzimuthDeg: Math.round(passStartAz),
        maxAzimuthDeg: Math.round(passMaxAz),
        endAzimuthDeg: Math.round(lastVisibleAz),
        durationSec,
        approxMagnitude: estimateMagnitude(noradId, passMaxRange, passMaxEl),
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
 * Shared pass prediction parameters used by both IssBanner and SatellitesTool
 * so the same pass always reports identical time, culmination, and magnitude.
 */
export const PASS_PREDICTION_PARAMS = {
  hoursAhead: 48,
  minElevationDeg: 10,
  stepSec: 30,
  maxSunAltitudeDeg: -6,
  requireSunlit: true,
} as const;

export function predictPasses(
  orbit: OrbitRecord,
  lat: number,
  lon: number,
  now: Date,
): SatellitePass[] {
  const startFrom = new Date(Math.floor(now.getTime() / 60_000) * 60_000);
  return predictSatellitePasses(
    orbit,
    lat,
    lon,
    startFrom,
    PASS_PREDICTION_PARAMS.hoursAhead,
    PASS_PREDICTION_PARAMS.minElevationDeg,
    PASS_PREDICTION_PARAMS.stepSec,
    PASS_PREDICTION_PARAMS.maxSunAltitudeDeg,
    PASS_PREDICTION_PARAMS.requireSunlit,
  );
}

/**
 * Satellites this close to a station share its track within about 13 seconds, so they are its
 * modules, docked ships, or ships just arriving or leaving.
 */
const SAME_TRACK_KM = 100;

/**
 * Drops modules and docked ships, which CelesTrak lists separately and which would repeat every
 * pass of their station. Also drops satellites whose elements no longer propagate.
 */
export function selectSeparateStations(orbits: OrbitRecord[], now: Date): OrbitRecord[] {
  const positionOf = (orbit: OrbitRecord) => {
    const pv = satellite.propagate(toSatrec(orbit), now);
    return pv && typeof pv.position !== 'boolean' ? pv.position : null;
  };
  const mainStations = [ISS_NORAD_ID, TIANGONG_NORAD_ID]
    .map((id) => findStation(orbits, id))
    .filter((orbit) => orbit !== undefined);
  const mainPositions = mainStations.map(positionOf).filter((pos) => pos !== null);

  return orbits.filter((orbit) => {
    if (mainStations.includes(orbit)) return true;
    const pos = positionOf(orbit);
    if (!pos) return false;
    return mainPositions.every(
      (main) => Math.hypot(pos.x - main.x, pos.y - main.y, pos.z - main.z) > SAME_TRACK_KM,
    );
  });
}

export interface StationPasses {
  /** Separate objects that were checked, without modules and docked ships */
  noradIds: string[];
  /** Passes of all of them, earliest first */
  passes: SatellitePass[];
}

export function predictStationPasses(
  orbits: OrbitRecord[],
  lat: number,
  lon: number,
  now: Date,
): StationPasses {
  const stations = selectSeparateStations(orbits, now);
  return {
    noradIds: stations.map((orbit) => recordNoradId(orbit)),
    passes: stations
      .flatMap((orbit) => predictPasses(orbit, lat, lon, now))
      .sort((a, b) => a.startTime.getTime() - b.startTime.getTime()),
  };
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

  const issCandidates = candidates.filter((p) => p.noradId === ISS_NORAD_ID);
  const pool = issCandidates.length > 0 ? issCandidates : candidates;

  return [...pool].sort((a, b) => {
    const magA = a.approxMagnitude ?? Number.POSITIVE_INFINITY;
    const magB = b.approxMagnitude ?? Number.POSITIVE_INFINITY;
    if (magA !== magB) return magA - magB;
    if (a.maxElevationDeg !== b.maxElevationDeg) {
      return b.maxElevationDeg - a.maxElevationDeg;
    }
    return a.maxTime.getTime() - b.maxTime.getTime();
  })[0];
}

/**
 * Samples a satellite pass sky trajectory between `startTime` and `endTime`
 * (optionally padded so the caller sees shadow entry/exit around the visible arc).
 * Reuses `satellite.js` and `isSatelliteSunlit` so the map path matches pass predictions 1:1.
 */
export function computePassTrajectory(
  orbit: OrbitRecord,
  startTime: Date,
  endTime: Date,
  lat: number,
  lon: number,
  stepSec = 15,
): SatelliteTrajectoryPoint[] {
  const satrec = toSatrec(orbit);
  const observerGd = {
    longitude: satellite.degreesToRadians(lon),
    latitude: satellite.degreesToRadians(lat),
    height: 0.45, // km
  };

  const startMs = startTime.getTime();
  const endMs = endTime.getTime();
  const safeStepMs = Math.max(5, stepSec) * 1000;
  const pts: SatelliteTrajectoryPoint[] = [];

  for (let ms = startMs; ms <= endMs; ms += safeStepMs) {
    const dt = new Date(ms);
    const pv = satellite.propagate(satrec, dt);
    if (!pv || typeof pv.position === 'boolean' || !pv.position) continue;
    const gmst = satellite.gstime(dt);
    const posEcf = satellite.eciToEcf(pv.position, gmst);
    const look = satellite.ecfToLookAngles(observerGd, posEcf);
    const altDeg = satellite.radiansToDegrees(look.elevation);
    if (altDeg < -2) continue;
    const azDeg = (satellite.radiansToDegrees(look.azimuth) + 360) % 360;
    const sunlit = isSatelliteSunlit(pv.position, dt);
    pts.push({
      time: dt,
      altitudeDeg: altDeg,
      azimuthDeg: azDeg,
      isSunlit: sunlit,
    });
  }

  return pts;
}
