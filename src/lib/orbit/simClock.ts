export const TIME_RATES = [1, 10, 60, 600] as const;

/** Simulated time: `simMs` at the real moment `realMs`, running `rate` times faster. 0 = paused. */
export interface SimClock {
  simMs: number;
  realMs: number;
  rate: number;
}

export function liveClock(realMs: number): SimClock {
  return { simMs: realMs, realMs, rate: 1 };
}

export function simTime(clock: SimClock, realMs: number): number {
  return clock.simMs + (realMs - clock.realMs) * clock.rate;
}

/** Changes the speed without a jump in time. */
export function withRate(clock: SimClock, rate: number, realMs: number): SimClock {
  return { simMs: simTime(clock, realMs), realMs, rate };
}

export function isLive(clock: SimClock): boolean {
  return clock.rate === 1 && Math.abs(clock.simMs - clock.realMs) < 1000;
}
