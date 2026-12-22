import { jday, propagate, sunPos, type SatRec } from 'satellite.js';
import type { OmmRecord } from '../astro/orbitRecord';
import { toSatrec } from '../astro/satrec';
import { FLOATS_PER_STATE, type OrbitFrame } from './frames';
import { EARTH_RADIUS_KM, type Vec3 } from './geometry';

export interface PreparedOrbits {
  records: OmmRecord[];
  satrecs: SatRec[];
  /** Records SGP4 cannot use at all */
  skippedCount: number;
}

export function prepareOrbits(all: OmmRecord[]): PreparedOrbits {
  const records: OmmRecord[] = [];
  const satrecs: SatRec[] = [];
  for (const record of all) {
    const satrec = toSatrec(record);
    if (satrec.error) continue;
    records.push(record);
    satrecs.push(satrec);
  }
  return { records, satrecs, skippedCount: all.length - records.length };
}

/** SGP4 in Earth radii and Earth radii per second, or null when it fails. */
export function stateAt(satrec: SatRec, date: Date): { position: Vec3; velocity: Vec3 } | null {
  const result = propagate(satrec, date);
  if (!result?.position || !result.velocity) return null;
  const { position: p, velocity: v } = result;
  const values = [p.x, p.y, p.z, v.x, v.y, v.z].map((value) => value / EARTH_RADIUS_KM);
  if (!values.every(Number.isFinite)) return null;
  return { position: [values[0], values[1], values[2]], velocity: [values[3], values[4], values[5]] };
}

function sunDirection(date: Date): Vec3 {
  const { x, y, z } = sunPos(jday(date)).rsun;
  const length = Math.hypot(x, y, z);
  return [x / length, y / length, z / length];
}

export function computeFrame(satrecs: SatRec[], timeMs: number): OrbitFrame {
  const date = new Date(timeMs);
  const states = new Float32Array(satrecs.length * FLOATS_PER_STATE);
  const valid = new Uint8Array(satrecs.length);
  let failedCount = 0;
  satrecs.forEach((satrec, i) => {
    const state = stateAt(satrec, date);
    if (!state) {
      failedCount++;
      return;
    }
    valid[i] = 1;
    states.set(state.position, i * FLOATS_PER_STATE);
    states.set(state.velocity, i * FLOATS_PER_STATE + 3);
  });
  return { timeMs, states, valid, failedCount, sun: sunDirection(date) };
}

const PATH_POINTS = 256;

/** One revolution centred on the given moment, as x, y, z in Earth radii. */
export function computeOrbitPath(satrec: SatRec, periodMin: number, timeMs: number): Float32Array {
  const points: number[] = [];
  for (let i = 0; i <= PATH_POINTS; i++) {
    const offsetMs = (i / PATH_POINTS - 0.5) * periodMin * 60_000;
    const state = stateAt(satrec, new Date(timeMs + offsetMs));
    if (state) points.push(...state.position);
  }
  return Float32Array.from(points);
}
