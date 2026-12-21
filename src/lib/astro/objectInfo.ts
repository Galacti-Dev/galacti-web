import { Body, Equator, GeoVector, Horizon, Illumination, Observer } from 'astronomy-engine';
import type { CatalogItem, SolarPlanetId } from '../../types';
import { angularSeparationDeg, getTargetEquatorial } from './catalog';
import { computeMoonInfo } from './moon';
import { computeAstronomicalNight } from './twilight';

export const MOON_DIAMETER_ARCMIN = 31;

const PLANET_BODY_MAP: Record<SolarPlanetId, Body> = {
  mercury: Body.Mercury,
  venus: Body.Venus,
  mars: Body.Mars,
  jupiter: Body.Jupiter,
  saturn: Body.Saturn,
  uranus: Body.Uranus,
  neptune: Body.Neptune,
};

const AU_TO_KM = 149_597_870.7;

export type ObservingGrade = 'Świetnie' | 'Dobrze' | 'Słabo' | 'Niewidoczny';

export interface BestObservingNight {
  date: Date;
  culminationTime: Date | null;
  altitudeDeg: number;
  moonIllumPct: number;
  moonSeparationDeg: number | null;
  grade: ObservingGrade;
  reasonPl: string;
}

export interface SolarSystemLiveDetails {
  distanceLabel: string;
  distanceKm: number;
  distanceAu: number;
  phasePct: number | null;
  phaseNamePl: string | null;
  magnitude: number;
  raHours: number;
  decDeg: number;
}

/**
 * Normalizes text for case- and Polish-diacritic-insensitive search.
 */
export function normalizeSearchText(value: string): string {
  return value
    .replace(/ł/g, 'l')
    .replace(/Ł/g, 'L')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/**
 * Checks whether a catalog item matches a search query across ID, name,
 * constellation, object type, and optional aliases (ignoring case and Polish diacritics).
 */
export function matchesCatalogQuery(
  item: CatalogItem,
  aliases: readonly string[] | undefined,
  rawQuery: string,
): boolean {
  const q = normalizeSearchText(rawQuery);
  if (!q) return true;

  const haystack = [
    item.id,
    item.name,
    item.constellation,
    item.objectType,
    ...(aliases ?? []),
  ];
  return haystack.some((field) => normalizeSearchText(field).includes(q));
}

/**
 * Finds a catalog object by ID case-insensitively (`m42` -> `M42`, `moon` -> `MOON`).
 */
export function findCatalogItemById(
  items: readonly CatalogItem[],
  rawId: string | undefined,
): CatalogItem | undefined {
  if (!rawId) return undefined;
  const target = rawId.trim().toLowerCase();
  if (!target) return undefined;
  return items.find((item) => item.id.toLowerCase() === target);
}

/**
 * Returns previous and next objects within the same catalog list.
 * Boundaries return `null` (e.g. M1 -> prev: null, M110 -> next: null).
 */
export function getCatalogNeighbors(
  items: readonly CatalogItem[],
  current: CatalogItem,
): { prev: CatalogItem | null; next: CatalogItem | null } {
  const sameCatalog = items.filter((i) => i.catalog === current.catalog);
  const idx = sameCatalog.findIndex((i) => i.id === current.id);
  if (idx < 0) return { prev: null, next: null };
  return {
    prev: idx > 0 ? sameCatalog[idx - 1] : null,
    next: idx < sameCatalog.length - 1 ? sameCatalog[idx + 1] : null,
  };
}

/**
 * Formats an object's angular size relative to the full Moon (~31′).
 * Returns null for very small objects (< 5′) where the comparison adds noise.
 */
export function formatRelativeToMoonSize(majorArcmin: number): string | null {
  if (!Number.isFinite(majorArcmin) || majorArcmin < 5) return null;
  const ratio = majorArcmin / MOON_DIAMETER_ARCMIN;
  if (ratio >= 1.5) {
    const rounded = ratio >= 3 ? ratio.toFixed(0) : ratio.toFixed(1).replace('.', ',');
    return `ok. ${rounded} ${ratio >= 5 || ratio === Math.floor(ratio) && ratio >= 5 ? 'tarcz' : 'tarczy'} Księżyca`;
  }
  if (ratio >= 0.85) {
    return 'ok. 1 tarcza Księżyca';
  }
  if (ratio >= 0.45) {
    return 'ok. ½ tarczy Księżyca';
  }
  if (ratio >= 0.25) {
    return 'ok. ⅓ tarczy Księżyca';
  }
  return `ok. ${Math.round(ratio * 100)}% średnicy Księżyca`;
}

/**
 * Computes live distance from Earth, phase/illumination, and current RA/Dec
 * for Moon and Solar System planets using `astronomy-engine`.
 */
export function getSolarSystemLiveDetails(
  item: CatalogItem,
  date: Date,
  lat: number,
  lon: number,
): SolarSystemLiveDetails | null {
  if (!item.isMoon && !item.planet) return null;
  const observer = new Observer(lat, lon, 0);

  if (item.isMoon) {
    const moon = computeMoonInfo(date, lat, lon);
    const vec = GeoVector(Body.Moon, date, true);
    const eq = Equator(Body.Moon, date, observer, true, true);
    const illum = Illumination(Body.Moon, date);
    const distAu = Math.hypot(vec.x, vec.y, vec.z);
    const distKm = Math.round(distAu * AU_TO_KM);
    return {
      distanceLabel: `${distKm.toLocaleString('pl-PL')} km`,
      distanceKm: distKm,
      distanceAu: distAu,
      phasePct: Math.round(moon.illuminationPct),
      phaseNamePl: moon.phaseName,
      magnitude: Math.round(illum.mag * 10) / 10,
      raHours: eq.ra,
      decDeg: eq.dec,
    };
  }

  const body = PLANET_BODY_MAP[item.planet!];
  const vec = GeoVector(body, date, true);
  const eq = Equator(body, date, observer, true, true);
  const illum = Illumination(body, date);
  const distAu = Math.hypot(vec.x, vec.y, vec.z);
  const distKm = Math.round(distAu * AU_TO_KM);
  const phasePct = Math.round(illum.phase_fraction * 100);
  return {
    distanceLabel: `${distAu.toFixed(2).replace('.', ',')} j.a.`,
    distanceKm: distKm,
    distanceAu: distAu,
    phasePct,
    phaseNamePl: null,
    magnitude: Math.round(illum.mag * 10) / 10,
    raHours: eq.ra,
    decDeg: eq.dec,
  };
}

/**
 * Checks whether a timestamp falls inside astronomical darkness for that night
 * (falling back to nautical dusk/dawn when astronomical night does not occur).
 */
export function isWithinDarkness(
  time: Date,
  night: ReturnType<typeof computeAstronomicalNight>,
): boolean {
  const ms = time.getTime();
  if (night.astroDusk && night.astroDawn) {
    return ms >= night.astroDusk.getTime() && ms <= night.astroDawn.getTime();
  }
  if (night.nauticalDusk && night.nauticalDawn) {
    return ms >= night.nauticalDusk.getTime() && ms <= night.nauticalDawn.getTime();
  }
  if (night.sunset && night.sunrise) {
    return ms >= night.sunset.getTime() && ms <= night.sunrise.getTime();
  }
  return false;
}

/**
 * Finds the nearest upcoming night when the target culminates highest in darkness,
 * factoring in altitude and Moon illumination / angular separation.
 * - DSOs scan up to 365 days (weekly coarse + daily refine around peak).
 * - Solar System bodies scan the next 60 nights.
 */
export function computeBestObservingNight(
  item: CatalogItem,
  now: Date,
  lat: number,
  lon: number,
): BestObservingNight {
  const observer = new Observer(lat, lon, 0);
  const isSolarSystem = Boolean(item.isMoon || item.planet);
  const dayMs = 24 * 3600_000;
  const maxDays = isSolarSystem ? 60 : 365;
  const coarseStep = isSolarSystem ? 2 : 7;

  const evalNight = (dayOffset: number) => {
    const ref = new Date(now.getTime() + dayOffset * dayMs);
    const night = computeAstronomicalNight(ref, lat, lon);
    const start = night.astroDusk ?? night.nauticalDusk ?? night.sunset;
    const end = night.astroDawn ?? night.nauticalDawn ?? night.sunrise;
    if (!start || !end || end.getTime() <= start.getTime()) {
      return {
        date: ref,
        culminationTime: null as Date | null,
        altitudeDeg: -90,
        moonIllumPct: 0,
        moonSeparationDeg: null as number | null,
      };
    }

    const startMs = start.getTime();
    const spanMs = end.getTime() - startMs;
    const samples = 13;
    let bestAlt = -90;
    let bestTime = new Date(startMs + spanMs / 2);

    const staticEq = isSolarSystem ? null : getTargetEquatorial(item, ref, observer);
    for (let i = 0; i < samples; i++) {
      const t = new Date(startMs + (spanMs * i) / (samples - 1));
      const eq = staticEq ?? getTargetEquatorial(item, t, observer);
      const hor = Horizon(t, observer, eq.raHours, eq.decDeg, 'normal');
      if (hor.altitude > bestAlt) {
        bestAlt = hor.altitude;
        bestTime = t;
      }
    }

    const moonIllum = Illumination(Body.Moon, bestTime);
    const moonIllumPct = Math.round(moonIllum.phase_fraction * 100);
    let moonSeparationDeg: number | null = null;
    if (!item.isMoon) {
      const moonEq = Equator(Body.Moon, bestTime, observer, true, true);
      const objEq = staticEq ?? getTargetEquatorial(item, bestTime, observer);
      moonSeparationDeg = Math.round(
        angularSeparationDeg(
          { raHours: moonEq.ra, decDeg: moonEq.dec },
          { raHours: objEq.raHours, decDeg: objEq.decDeg },
        ),
      );
    }

    return {
      date: start,
      culminationTime: bestTime,
      altitudeDeg: bestAlt,
      moonIllumPct,
      moonSeparationDeg,
    };
  };

  let best = evalNight(0);
  let bestOffset = 0;
  const score = (r: ReturnType<typeof evalNight>) => {
    if (r.altitudeDeg <= 0) return -1000 + r.altitudeDeg;
    const moonPenalty =
      item.isMoon
        ? 0
        : (r.moonIllumPct / 100) *
          (r.moonSeparationDeg !== null && r.moonSeparationDeg < 45 ? 18 : 6);
    // Slight preference for sooner nights when altitudes are nearly equal (within 1-2°)
    return r.altitudeDeg - moonPenalty;
  };

  let bestScore = score(best);
  for (let d = coarseStep; d <= maxDays; d += coarseStep) {
    const candidate = evalNight(d);
    const cs = score(candidate);
    if (cs > bestScore + 0.5) {
      best = candidate;
      bestOffset = d;
      bestScore = cs;
    }
  }

  // Refine daily in ±coarseStep window around coarse peak
  const refineStart = Math.max(0, bestOffset - coarseStep);
  const refineEnd = Math.min(maxDays, bestOffset + coarseStep);
  for (let d = refineStart; d <= refineEnd; d++) {
    const candidate = evalNight(d);
    const cs = score(candidate);
    if (cs > bestScore + 0.05) {
      best = candidate;
      bestScore = cs;
    }
  }

  const alt = Math.round(best.altitudeDeg);
  let grade: ObservingGrade;
  let reasonPl: string;

  if (alt <= 0) {
    grade = 'Niewidoczny';
    reasonPl = 'Obiekt nie wschodzi nad horyzont w nocy astronomicznej z Twojej lokalizacji.';
  } else if (item.isMoon) {
    grade = alt >= 25 ? 'Świetnie' : alt >= 10 ? 'Dobrze' : 'Słabo';
    reasonPl = `Księżyc osiąga ${alt}° nad horyzontem przy oświetleniu ${best.moonIllumPct}%.`;
  } else if (
    alt >= 35 &&
    (best.moonIllumPct <= 45 ||
      (best.moonSeparationDeg !== null && best.moonSeparationDeg >= 60))
  ) {
    grade = 'Świetnie';
    reasonPl = `Wysoka kulminacja (${alt}°) w ciemności; Księżyc ${best.moonIllumPct}%${
      best.moonSeparationDeg !== null ? `, separacja ${best.moonSeparationDeg}°` : ''
    }.`;
  } else if (alt >= 18) {
    grade = 'Dobrze';
    reasonPl =
      best.moonIllumPct > 60 && best.moonSeparationDeg !== null && best.moonSeparationDeg < 45
        ? `Dobra wysokość (${alt}°), ale jasny Księżyc (${best.moonIllumPct}%, ${best.moonSeparationDeg}° obok) może obniżyć kontrast.`
        : `Kulminacja na wysokości ${alt}° w ciemności; Księżyc ${best.moonIllumPct}%.`;
  } else {
    grade = 'Słabo';
    reasonPl = `Niska kulminacja (${alt}°) nad horyzontem — wybierz miejsce z czystym kierunkiem południowym.`;
  }

  return {
    date: best.date,
    culminationTime: best.culminationTime,
    altitudeDeg: alt,
    moonIllumPct: best.moonIllumPct,
    moonSeparationDeg: best.moonSeparationDeg,
    grade,
    reasonPl,
  };
}
