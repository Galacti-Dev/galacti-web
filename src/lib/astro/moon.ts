import {
  Body,
  Illumination,
  MoonPhase,
  Observer,
  SearchRiseSet,
} from 'astronomy-engine';

export interface MoonInfo {
  /** Illumination percentage [0..100] */
  illuminationPct: number;
  /** Fraction illuminated [0..1] */
  fraction: number;
  /** Ecliptic phase angle [0..360) — 0=new, 90=first quarter, 180=full, 270=last quarter */
  phaseAngleDeg: number;
  /** True when growing from new moon to full moon */
  isWaxing: boolean;
  /** Polish phase name */
  phaseName: string;
  /** Next/today moonrise */
  moonrise: Date | null;
  /** Next/today moonset */
  moonset: Date | null;
}

export function getPolishMoonPhaseName(phaseAngleDeg: number): string {
  const angle = ((phaseAngleDeg % 360) + 360) % 360;
  if (angle < 11.25 || angle >= 348.75) return 'Nów';
  if (angle < 78.75) return 'Sierp przybywający';
  if (angle < 101.25) return 'Pierwsza kwadra';
  if (angle < 168.75) return 'Garb przybywający';
  if (angle < 191.25) return 'Pełnia';
  if (angle < 258.75) return 'Garb ubywający';
  if (angle < 281.25) return 'Ostatnia kwadra';
  return 'Sierp ubywający';
}

export function computeMoonInfo(now: Date, lat: number, lon: number): MoonInfo {
  const observer = new Observer(lat, lon, 0);
  const illum = Illumination(Body.Moon, now);
  const phaseAngleDeg = MoonPhase(now);
  const fraction = Math.max(0, Math.min(1, illum.phase_fraction));
  const illuminationPct = Math.round(fraction * 100);
  const isWaxing = phaseAngleDeg >= 0 && phaseAngleDeg < 180;
  const phaseName = getPolishMoonPhaseName(phaseAngleDeg);

  // Search from start of today UTC (minus 2h margin for CET/CEST)
  const dayStart = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0) -
      2 * 3600 * 1000,
  );

  let moonrise: Date | null = null;
  let moonset: Date | null = null;

  try {
    const r = SearchRiseSet(Body.Moon, observer, 1, dayStart, 1.5);
    moonrise = r ? r.date : null;
  } catch {
    moonrise = null;
  }

  try {
    const setStart = moonrise ?? dayStart;
    const s = SearchRiseSet(Body.Moon, observer, -1, setStart, 1.5);
    moonset = s ? s.date : null;
  } catch {
    moonset = null;
  }

  return {
    illuminationPct,
    fraction,
    phaseAngleDeg,
    isWaxing,
    phaseName,
    moonrise,
    moonset,
  };
}
