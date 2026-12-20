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
}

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
      const name = i > 0 && !lines[i - 1].startsWith('1 ') && !lines[i - 1].startsWith('2 ')
        ? lines[i - 1]
        : 'ISS (ZARYA)';
      if (!nameQuery || name.toUpperCase().includes(nameQuery.toUpperCase())) {
        return { name, line1: lines[i], line2: lines[i + 1] };
      }
    }
  }
  return null;
}

function estimateIssMagnitude(rangeKm: number, elevationDeg: number): number {
  // Approximate bright ISS visual magnitude based on slant range (~420–1600 km)
  const baseMag = -3.9 + 5 * Math.log10(Math.max(400, rangeKm) / 420);
  const extinction = elevationDeg < 20 ? 0.5 : elevationDeg < 35 ? 0.2 : 0;
  return Math.round((baseMag + extinction) * 10) / 10;
}

/**
 * Predicts upcoming satellite passes above `minElevationDeg` over the next `hoursAhead` hours.
 */
export function predictSatellitePasses(
  tle: TleRecord,
  lat: number,
  lon: number,
  startFrom = new Date(),
  hoursAhead = 48,
  minElevationDeg = 10,
  stepSec = 30,
): SatellitePass[] {
  const satrec = satellite.twoline2satrec(tle.line1, tle.line2);
  const observerGd = {
    longitude: satellite.degreesToRadians(lon),
    latitude: satellite.degreesToRadians(lat),
    height: 0.45, // km
  };

  const endMs = startFrom.getTime() + hoursAhead * 3600 * 1000;
  const passes: SatellitePass[] = [];

  let inPass = false;
  let passStart: Date | null = null;
  let passStartAz = 0;
  let passMaxTime: Date | null = null;
  let passMaxEl = -90;
  let passMaxAz = 0;
  let passMaxRange = 1000;
  let lastAboveTime: Date | null = null;
  let lastAboveAz = 0;

  for (let ms = startFrom.getTime(); ms <= endMs; ms += stepSec * 1000) {
    const dt = new Date(ms);
    const pv = satellite.propagate(satrec, dt);
    if (!pv || typeof pv.position === 'boolean' || !pv.position) continue;

    const gmst = satellite.gstime(dt);
    const posEcf = satellite.eciToEcf(pv.position, gmst);
    const look = satellite.ecfToLookAngles(observerGd, posEcf);

    const elDeg = satellite.radiansToDegrees(look.elevation);
    const azDeg = (satellite.radiansToDegrees(look.azimuth) + 360) % 360;
    const rangeKm = look.rangeSat;

    if (elDeg >= 0) {
      if (!inPass) {
        inPass = true;
        passStart = dt;
        passStartAz = azDeg;
        passMaxEl = elDeg;
        passMaxAz = azDeg;
        passMaxTime = dt;
        passMaxRange = rangeKm;
      } else if (elDeg > passMaxEl) {
        passMaxEl = elDeg;
        passMaxAz = azDeg;
        passMaxTime = dt;
        passMaxRange = rangeKm;
      }
      lastAboveTime = dt;
      lastAboveAz = azDeg;
    } else if (inPass) {
      if (passStart && passMaxTime && lastAboveTime && passMaxEl >= minElevationDeg) {
        const durationSec = Math.max(
          stepSec,
          Math.round((lastAboveTime.getTime() - passStart.getTime()) / 1000),
        );
        passes.push({
          name: tle.name,
          startTime: passStart,
          maxTime: passMaxTime,
          endTime: lastAboveTime,
          maxElevationDeg: Math.round(passMaxEl),
          startAzimuthDeg: Math.round(passStartAz),
          maxAzimuthDeg: Math.round(passMaxAz),
          endAzimuthDeg: Math.round(lastAboveAz),
          durationSec,
          approxMagnitude: estimateIssMagnitude(passMaxRange, passMaxEl),
        });
      }
      inPass = false;
      passStart = null;
      passMaxTime = null;
      passMaxEl = -90;
    }
  }

  return passes;
}
