import type { Vec3 } from './geometry';

/** Positions and velocities of all satellites at one moment, computed by the worker. */
export interface OrbitFrame {
  timeMs: number;
  /** x, y, z in Earth radii and vx, vy, vz in Earth radii per second, for each satellite */
  states: Float32Array;
  /** 0 where SGP4 failed at this moment */
  valid: Uint8Array;
  failedCount: number;
  /** Unit vector to the Sun */
  sun: Vec3;
}

export const FLOATS_PER_STATE = 6;

export interface FramePair {
  from: OrbitFrame;
  to: OrbitFrame;
  /** Position between the frames, from 0 to 1 */
  u: number;
}

/**
 * Time between computed frames. The faster the clock, the sparser the frames, so that the worker
 * keeps up. Interpolation keeps low orbits accurate to well under a kilometre even at 5 minutes.
 */
export function frameStepMs(rate: number): number {
  if (rate <= 10) return 60_000;
  return rate <= 60 ? 120_000 : 300_000;
}

/** Hermite interpolation of satellite `i`. The point shader uses the same formula. */
export function interpolate(
  { from, to, u }: FramePair,
  i: number,
): { position: Vec3; velocity: Vec3 } {
  const h = (to.timeMs - from.timeMs) / 1000;
  const o = i * FLOATS_PER_STATE;
  const position: Vec3 = [0, 0, 0];
  const velocity: Vec3 = [0, 0, 0];
  const u2 = u * u;
  const u3 = u2 * u;
  for (let axis = 0; axis < 3; axis++) {
    const p0 = from.states[o + axis];
    const v0 = from.states[o + 3 + axis] * h;
    const p1 = to.states[o + axis];
    const v1 = to.states[o + 3 + axis] * h;
    position[axis] =
      (2 * u3 - 3 * u2 + 1) * p0 +
      (u3 - 2 * u2 + u) * v0 +
      (3 * u2 - 2 * u3) * p1 +
      (u3 - u2) * v1;
    velocity[axis] =
      ((6 * u2 - 6 * u) * (p0 - p1) + (3 * u2 - 4 * u + 1) * v0 + (3 * u2 - 2 * u) * v1) / h;
  }
  return { position, velocity };
}

/** Keeps the frames around the shown moment and asks for the next ones ahead of time. */
export class FrameQueue {
  private readonly frames = new Map<number, OrbitFrame>();
  private readonly requested = new Set<number>();
  private shown: { from: OrbitFrame; to: OrbitFrame } | null = null;
  private readonly request: (timeMs: number) => void;

  constructor(request: (timeMs: number) => void) {
    this.request = request;
  }

  add(frame: OrbitFrame): void {
    this.requested.delete(frame.timeMs);
    this.frames.set(frame.timeMs, frame);
  }

  /** Null until the first two frames arrive. A late frame leaves the satellites waiting in place. */
  at(timeMs: number, rate: number): FramePair | null {
    const step = frameStepMs(rate);
    const start = Math.floor(timeMs / step) * step;
    const wanted = rate === 0 ? [start, start + step] : [start, start + step, start + 2 * step];
    for (const time of wanted) {
      if (!this.frames.has(time) && !this.requested.has(time)) {
        this.requested.add(time);
        this.request(time);
      }
    }

    const from = this.frames.get(start);
    const to = this.frames.get(start + step);
    if (from && to) {
      this.shown = { from, to };
      for (const time of this.frames.keys()) {
        if (!wanted.includes(time)) this.frames.delete(time);
      }
    }
    if (!this.shown) return null;
    const { from: a, to: b } = this.shown;
    const u = (timeMs - a.timeMs) / (b.timeMs - a.timeMs);
    return { from: a, to: b, u: Math.max(0, Math.min(1, u)) };
  }
}
