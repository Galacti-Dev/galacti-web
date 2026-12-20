import { Body, Equator, Horizon, Observer } from 'astronomy-engine';
import type { CatalogItem } from '../../types';
import { angularSeparationDeg, getTargetEquatorial } from './catalog';
import { computeMoonInfo, type MoonInfo } from './moon';
import { computeAstronomicalNight, type AstronomicalNightInfo } from './twilight';

export type SessionMode = 'visual' | 'astrophoto';

export interface OpticsPreset {
  id: string;
  label: string;
  refFovArcmin: number;
  magnification: number;
}

export const OPTICS_PRESETS: OpticsPreset[] = [
  { id: 'binoculars', label: 'Lornetka 10×50', refFovArcmin: 390, magnification: 10 },
  { id: 'dobson-8', label: 'Dobson 8″ (okular 25mm)', refFovArcmin: 62, magnification: 48 },
  { id: 'dobson-8-10', label: 'Dobson 8″ (okular 10mm)', refFovArcmin: 25, magnification: 120 },
  { id: 'wide-photo', label: 'Astrofoto 135mm (APS-C)', refFovArcmin: 380, magnification: 1 },
  { id: 'apo-photo', label: 'Apo 400mm (APS-C)', refFovArcmin: 128, magnification: 1 },
];

export interface PlannedSessionTarget {
  item: CatalogItem;
  score: number;
  bestWindowStart: Date;
  bestWindowEnd: Date;
  culminationTime: Date;
  maxAltitudeDeg: number;
  moonSeparationDeg: number;
  fovFillPercent: number;
  magnitude: number;
  reasonPl: string;
}

export interface SessionPlan {
  mode: SessionMode;
  night: AstronomicalNightInfo;
  moon: MoonInfo;
  darkWindowStart: Date;
  darkWindowEnd: Date;
  darkWindowMinutes: number;
  usingNauticalFallback: boolean;
  moonInterferenceLabelPl: string;
  targets: PlannedSessionTarget[];
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function bortleDiffuseMagLimit(bortle: number): number {
  switch (Math.round(clamp(bortle, 1, 9))) {
    case 1:
      return 11.2;
    case 2:
      return 10.6;
    case 3:
      return 10.0;
    case 4:
      return 9.4;
    case 5:
      return 8.6;
    case 6:
      return 7.6;
    case 7:
      return 6.6;
    case 8:
      return 5.6;
    default:
      return 4.8;
  }
}

export interface GeneratePlanOptions {
  candidates: CatalogItem[];
  referenceTime: Date;
  lat: number;
  lon: number;
  bortle: number;
  mode: SessionMode;
  optics: OpticsPreset;
  maxTargets?: number;
}

/**
 * Faithful port of reference/app-source/tools/session_planner.dart.
 * Scores catalog targets (0..100) by optics fit, Moon separation/phase,
 * Bortle headroom, and peak altitude, then orders chronologically.
 */
export function generateSessionPlan({
  candidates,
  referenceTime,
  lat,
  lon,
  bortle,
  mode,
  optics,
  maxTargets = 15,
}: GeneratePlanOptions): SessionPlan {
  const observer = new Observer(lat, lon, 0);
  const night = computeAstronomicalNight(referenceTime, lat, lon);
  const midnight = night.midnight ?? referenceTime;
  const moon = computeMoonInfo(midnight, lat, lon);

  const moonEqRaw = Equator(Body.Moon, midnight, observer, true, true);
  const moonEq = { raHours: moonEqRaw.ra, decDeg: moonEqRaw.dec };
  const moonHorMidnight = Horizon(midnight, observer, moonEqRaw.ra, moonEqRaw.dec, 'normal');
  const moonUpAtMidnight = moonHorMidnight.altitude > 0;

  // Choose dark window: astronomical night, or nautical twilight during white nights
  let usingNauticalFallback = false;
  let darkStart: Date;
  let darkEnd: Date;

  if (night.astroDusk && night.astroDawn && night.astroDawn.getTime() > night.astroDusk.getTime()) {
    darkStart = night.astroDusk;
    darkEnd = night.astroDawn;
  } else if (
    night.nauticalDusk &&
    night.nauticalDawn &&
    night.nauticalDawn.getTime() > night.nauticalDusk.getTime()
  ) {
    usingNauticalFallback = true;
    darkStart = night.nauticalDusk;
    darkEnd = night.nauticalDawn;
  } else {
    usingNauticalFallback = true;
    darkStart = night.sunset ?? new Date(referenceTime.getTime() + 2 * 3600_000);
    darkEnd = night.sunrise ?? new Date(referenceTime.getTime() + 10 * 3600_000);
  }

  const totalMinutes = Math.max(0, Math.round((darkEnd.getTime() - darkStart.getTime()) / 60_000));
  const sampleCount = Math.round(clamp(Math.floor(totalMinutes / 20), 4, 48));
  const stepMs =
    totalMinutes > 0
      ? Math.round((darkEnd.getTime() - darkStart.getTime()) / sampleCount)
      : 20 * 60_000;

  const sampleTimes: Date[] = [];
  for (let i = 0; i <= sampleCount; i++) {
    sampleTimes.push(new Date(darkStart.getTime() + i * stepMs));
  }

  const diffuseLimit = bortleDiffuseMagLimit(bortle);
  const moonIllum = moon.fraction;
  const refFovArcmin = optics.refFovArcmin;

  const scored: PlannedSessionTarget[] = [];

  for (const item of candidates) {
    if (item.isMoon) continue;

    const eqMidnight = getTargetEquatorial(item, midnight, observer);
    const mag = eqMidnight.magnitude;
    const typeLower = item.objectType.toLowerCase();
    const isDiffuse =
      typeLower.includes('galaktyka') ||
      typeLower.includes('mgławica') ||
      typeLower.includes('supernowej');
    const isClusterOrStar =
      typeLower.includes('gromada') ||
      typeLower.includes('gwiazda') ||
      typeLower.includes('asteryzm');
    const isPlanet = Boolean(item.planet);

    // 1. Bortle visibility filter
    const effectiveMagLimit = isDiffuse ? diffuseLimit : diffuseLimit + 1.8;
    if (!isPlanet && mag > effectiveMagLimit) continue;

    // 2. Sample altitude strictly inside the dark window
    let maxAlt = -90;
    let peakTime = darkStart;
    const alts: number[] = [];

    for (const t of sampleTimes) {
      const h = Horizon(t, observer, eqMidnight.raHours, eqMidnight.decDeg, 'normal');
      alts.push(h.altitude);
      if (h.altitude > maxAlt) {
        maxAlt = h.altitude;
        peakTime = t;
      }
    }

    if (maxAlt < 20) continue;

    const goodThreshold = Math.max(20, maxAlt - 15);
    let winStart: Date | null = null;
    let winEnd: Date | null = null;
    for (let i = 0; i < sampleTimes.length; i++) {
      if (alts[i] >= goodThreshold) {
        if (!winStart) winStart = sampleTimes[i];
        winEnd = sampleTimes[i];
      }
    }
    winStart ??= peakTime;
    winEnd ??= peakTime;

    if (winEnd.getTime() - winStart.getTime() < 30 * 60_000) {
      const expandedEnd = new Date(winStart.getTime() + 45 * 60_000);
      winEnd = expandedEnd.getTime() > darkEnd.getTime() ? darkEnd : expandedEnd;
    }

    // 3. Optics fit score (0..35 pts)
    const fillRatio = refFovArcmin > 0 ? item.angularMajorArcmin / refFovArcmin : 0;
    const fillPct = clamp(fillRatio * 100, 0.1, 999);
    let opticsScore: number;
    if (isPlanet && mode === 'visual') {
      opticsScore = optics.magnification >= 100 ? 34 : optics.magnification >= 60 ? 28 : 20;
    } else if (fillRatio >= 0.15 && fillRatio <= 0.8) {
      const distFromIdeal = Math.abs(fillRatio - 0.45) / 0.35;
      opticsScore = 35 - distFromIdeal * 5;
    } else if (fillRatio >= 0.06 && fillRatio < 0.15) {
      opticsScore = 18 + ((fillRatio - 0.06) / 0.09) * 11;
    } else if (fillRatio > 0.8 && fillRatio <= 1.4) {
      opticsScore = 28 - ((fillRatio - 0.8) / 0.6) * 12;
    } else if (fillRatio > 1.4 && fillRatio <= 2.5) {
      opticsScore = 14 - ((fillRatio - 1.4) / 1.1) * 8;
    } else {
      opticsScore = 8;
    }

    // 4. Moon separation & phase impact (0..22 pts)
    const moonSep = angularSeparationDeg(eqMidnight, moonEq);
    let moonScore = 22;
    if (moonIllum > 0.2) {
      const effectiveIllum = moonUpAtMidnight ? moonIllum : moonIllum * 0.45;
      if (isDiffuse) {
        const proximityPenalty = moonSep < 60 ? ((60 - moonSep) / 60) * 18 : 0;
        const skyGlowPenalty = effectiveIllum * 8;
        moonScore = clamp(22 - proximityPenalty * effectiveIllum - skyGlowPenalty, 2, 22);
      } else if (isClusterOrStar || isPlanet) {
        moonScore = moonSep < 20 ? 15 : 22;
      }
    }

    // 5. Brightness & Bortle headroom (0..23 pts)
    const headroom = clamp(effectiveMagLimit - mag, 0, 7);
    const bortleScore = isPlanet ? 23 : (headroom / 7) * 23;

    // 6. Peak altitude quality (0..20 pts)
    const altScore = clamp((maxAlt - 15) / 55, 0, 1) * 20;

    const score = Math.round(clamp(opticsScore + moonScore + bortleScore + altScore, 1, 100));

    let reasonPl: string;
    if (fillRatio >= 0.15 && fillRatio <= 0.8) {
      reasonPl = `Idealny kadr ${Math.round(fillPct)}% • ${Math.round(moonSep)}° od Księżyca`;
    } else if (isPlanet) {
      reasonPl = `Jasna planeta (${mag.toFixed(1)} mag) • Max ${Math.round(maxAlt)}°`;
    } else if (moonIllum > 0.5 && isClusterOrStar) {
      reasonPl = `Odporna na blask Księżyca • Max ${Math.round(maxAlt)}°`;
    } else {
      reasonPl = `Max ${Math.round(maxAlt)}° • Separacja Księżyca ${Math.round(moonSep)}°`;
    }

    scored.push({
      item,
      score,
      bestWindowStart: winStart,
      bestWindowEnd: winEnd,
      culminationTime: peakTime,
      maxAltitudeDeg: maxAlt,
      moonSeparationDeg: moonSep,
      fovFillPercent: fillPct,
      magnitude: mag,
      reasonPl,
    });
  }

  scored.sort((a, b) => b.score - a.score);
  const selected = scored.slice(0, maxTargets).sort((a, b) => {
    const endCmp = a.bestWindowEnd.getTime() - b.bestWindowEnd.getTime();
    if (endCmp !== 0) return endCmp;
    return a.culminationTime.getTime() - b.culminationTime.getTime();
  });

  const moonPct = moon.illuminationPct;
  const moonInterferenceLabelPl =
    moonPct <= 25
      ? `niski (${moonPct}%)`
      : moonPct <= 60
        ? `umiarkowany (${moonPct}%)`
        : `wysoki (${moonPct}%)`;

  return {
    mode,
    night,
    moon,
    darkWindowStart: darkStart,
    darkWindowEnd: darkEnd,
    darkWindowMinutes: totalMinutes,
    usingNauticalFallback,
    moonInterferenceLabelPl,
    targets: selected,
  };
}
