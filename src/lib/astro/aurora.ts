import { KP_SLOT_MS, type KpForecastSlot } from '../api/noaaAurora';

export type AuroraLevel = 'none' | 'low' | 'real' | 'high';

export const AURORA_LEVEL_LABEL: Record<AuroraLevel, string> = {
  none: 'Brak szans',
  low: 'Mała',
  real: 'Realna',
  high: 'Duża',
};

const LEVEL_RANK: Record<AuroraLevel, number> = { none: 0, low: 1, real: 2, high: 3 };

// --- NOAA / NCEI values (sources and links: README, "Prognoza zorzy") -------------------------

/** Geomagnetic North Pole (centred dipole, WMM2025, epoch 2025.0), geocentric latitude. NCEI. */
const GEOMAGNETIC_POLE = { latDeg: 80.79, lonDeg: -72.76 };

/** Equatorward edge of the auroral oval: about 66° at Kp 0, moving 2° per Kp level. NOAA SWPC. */
export function ovalEdgeLatitudeDeg(kp: number): number {
  return 66 - 2 * kp;
}

/** Typical lowest geomagnetic latitude where aurora has been seen, NOAA G-scale (G2–G5). */
export function typicalReachLatitudeDeg(kp: number): number | null {
  if (kp >= 9) return 40;
  if (kp >= 8) return 45;
  if (kp >= 7) return 50;
  if (kp >= 6) return 55;
  return null;
}

// --- Our own assumptions (marked as such in README) ------------------------------------------

/** NOAA: aurora can be seen even 1000 km away from a good vantage point. Using it as a cut-off is ours. */
export const MAX_VIEW_DISTANCE_KM = 1000;
/** A "Mała" chance also needs at least this Kp, however close the oval is. */
export const LOW_MIN_KP = 4.67;
/** Same cloud limit as `pickBestWindow` ("Najlepsza noc"). */
export const MAX_CLOUD_PCT = 60;
/** Alert on "Dzisiaj" from this Kp even when the level is still "Mała". */
export const ALERT_MIN_KP = 7;
/** Below this Kp a "Mała" chance is described as a photo-only glow low above the horizon. */
export const PHOTO_ONLY_BELOW_KP = 6.67;
/** The Moon is mentioned as a problem when it is up and at least half lit. */
const BRIGHT_MOON_PCT = 50;

export const HOUR_MS = 3_600_000;
const DEG = Math.PI / 180;
const EARTH_RADIUS_KM = 6371;
const WGS84_E2 = 0.00669438;

/** Centred-dipole geomagnetic latitude for geodetic coordinates. */
export function geomagneticLatitudeDeg(latDeg: number, lonDeg: number): number {
  const lat = Math.atan((1 - WGS84_E2) * Math.tan(latDeg * DEG));
  const poleLat = GEOMAGNETIC_POLE.latDeg * DEG;
  const dLon = (lonDeg - GEOMAGNETIC_POLE.lonDeg) * DEG;
  const sin =
    Math.sin(lat) * Math.sin(poleLat) + Math.cos(lat) * Math.cos(poleLat) * Math.cos(dLon);
  return Math.asin(Math.max(-1, Math.min(1, sin))) / DEG;
}

/** Distance from the observer to the oval's equatorward edge; 0 when the oval is overhead. */
export function distanceToOvalKm(geomagLatDeg: number, kp: number): number {
  const gapDeg = ovalEdgeLatitudeDeg(kp) - Math.abs(geomagLatDeg);
  return Math.max(0, gapDeg * DEG * EARTH_RADIUS_KM);
}

/** Chance level from geomagnetic latitude and Kp only (no darkness, clouds or Moon). */
export function geomagneticLevel(geomagLatDeg: number, kp: number): AuroraLevel {
  const distanceKm = distanceToOvalKm(geomagLatDeg, kp);
  if (distanceKm === 0) return 'high';
  const reach = typicalReachLatitudeDeg(kp);
  if (reach !== null && Math.abs(geomagLatDeg) >= reach) return 'real';
  return distanceKm <= MAX_VIEW_DISTANCE_KM && kp >= LOW_MIN_KP ? 'low' : 'none';
}

/** Lowest Kp (in NOAA's steps of 1/3) giving at least `level` at this latitude, or null. */
export function minKpForLevel(geomagLatDeg: number, level: AuroraLevel): number | null {
  for (let third = 0; third <= 27; third++) {
    const kp = Math.round((third / 3) * 100) / 100;
    if (LEVEL_RANK[geomagneticLevel(geomagLatDeg, kp)] >= LEVEL_RANK[level]) return kp;
  }
  return null;
}

export interface AuroraConditions {
  geomagLatDeg: number;
  kp: number;
  isDark: boolean;
  /** null = no weather forecast; the caller must say so in the UI. */
  cloudPct: number | null;
  moonAltitudeDeg: number;
  moonIllumPct: number;
}

export interface AuroraAssessment {
  level: AuroraLevel;
  /** One Polish sentence. */
  reason: string;
}

export function formatKp(kp: number): string {
  return kp.toLocaleString('pl-PL', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

function formatDeg(value: number): string {
  return `${value.toLocaleString('pl-PL', { maximumFractionDigits: 1 })}°`;
}

function roundKm(km: number): string {
  return km < 100 ? 'mniej niż 100 km' : `ok. ${Math.round(km / 50) * 50} km`;
}

/** Full assessment for one moment and place. */
export function assessAurora(c: AuroraConditions): AuroraAssessment {
  if (!c.isDark) {
    return { level: 'none', reason: 'Jest za jasno: zorzę widać tylko po zmroku.' };
  }

  const south = c.geomagLatDeg < 0;
  const level = geomagneticLevel(c.geomagLatDeg, c.kp);
  const kp = formatKp(c.kp);
  const distanceKm = distanceToOvalKm(c.geomagLatDeg, c.kp);
  const distance = roundKm(distanceKm);

  if (level === 'none' && distanceKm <= MAX_VIEW_DISTANCE_KM) {
    return { level, reason: `Kp ${kp} to za słaba aktywność, żeby liczyć tu na zorzę.` };
  }
  if (level === 'none') {
    return {
      level,
      reason: `Przy Kp ${kp} zorza jest za daleko, ponad ${MAX_VIEW_DISTANCE_KM} km na ${south ? 'południe' : 'północ'} od Ciebie.`,
    };
  }
  if (c.cloudPct !== null && c.cloudPct > MAX_CLOUD_PCT) {
    return {
      level: 'none',
      reason: `Chmury (${Math.round(c.cloudPct)}%) zasłonią niebo, mimo Kp ${kp}.`,
    };
  }

  const moon =
    c.moonAltitudeDeg > 0 && c.moonIllumPct >= BRIGHT_MOON_PCT
      ? `, a jasny Księżyc (${Math.round(c.moonIllumPct)}%) osłabi widoczność`
      : '';

  if (level === 'low') {
    if (c.kp < PHOTO_ONLY_BELOW_KP) {
      return {
        level,
        reason: `Przy Kp ${kp} zorza byłaby co najwyżej nisko nad ${south ? 'południowym' : 'północnym'} horyzontem, raczej widoczna tylko na zdjęciu${moon}.`,
      };
    }
    return {
      level,
      reason: `Przy Kp ${kp} zorza zwykle nie sięga tak daleko na ${south ? 'północ' : 'południe'}, jej owal kończy się ${distance} od Ciebie${moon}.`,
    };
  }
  if (level === 'real') {
    const reach = typicalReachLatitudeDeg(c.kp);
    return {
      level,
      reason: `Przy Kp ${kp} zorza bywa widoczna do ${formatDeg(reach ?? 0)} szerokości geomagnetycznej, a Ty jesteś na ${formatDeg(Math.abs(c.geomagLatDeg))}${moon}.`,
    };
  }
  return { level, reason: `Przy Kp ${kp} owal zorzy sięga nad Twoją lokalizację${moon}.` };
}

export interface CloudPoint {
  timeIso: string;
  cloudCoverPct: number;
}

export interface AuroraHour extends AuroraConditions, AuroraAssessment {
  startMs: number;
  endMs: number;
}

/** Everything the UI needs from the astronomy worker. */
export interface AuroraOutlook {
  nowMs: number;
  nights: AuroraNight[];
  moonAltitudeDeg: number;
  moonIllumPct: number;
}

export interface AuroraWindow {
  startMs: number;
  endMs: number;
  kp: number;
  avgCloudPct: number | null;
  /** Highest Moon altitude in the window (degrees). */
  moonAltitudeDeg: number;
  moonIllumPct: number;
}

export interface AuroraNight extends AuroraAssessment {
  /** Dark period (astronomical night, or nautical when there is none). */
  startMs: number;
  endMs: number;
  usingNauticalFallback: boolean;
  /** Highest forecast Kp of the remaining dark hours, clouds ignored. */
  maxKp: number;
  /** Highest forecast Kp of dark hours that are not clouded out; null when all are. */
  maxClearKp: number | null;
  bestWindow: AuroraWindow | null;
  hours: AuroraHour[];
  /** The Kp forecast ends before this night does. */
  isPartial: boolean;
  /** Some of the hours have no cloud forecast. */
  missingClouds: boolean;
}

export function kpSlotAt(slots: KpForecastSlot[], ms: number): KpForecastSlot | null {
  return slots.find((s) => ms >= s.startMs && ms < s.startMs + KP_SLOT_MS) ?? null;
}

export function cloudPctAt(points: CloudPoint[] | undefined, ms: number): number | null {
  if (!points) return null;
  const hourMs = Math.floor(ms / HOUR_MS) * HOUR_MS;
  return points.find((p) => Date.parse(p.timeIso) === hourMs)?.cloudCoverPct ?? null;
}

/** Night with the highest level, then the highest usable Kp, then the earliest. */
export function pickBestAuroraNight(nights: AuroraNight[]): AuroraNight | null {
  return nights.reduce<AuroraNight | null>((best, n) => {
    if (!best) return n;
    const diff =
      LEVEL_RANK[n.level] - LEVEL_RANK[best.level] ||
      (n.bestWindow?.kp ?? 0) - (best.bestWindow?.kp ?? 0) ||
      (n.level === 'none' ? n.maxKp - best.maxKp : 0);
    return diff > 0 ? n : best;
  }, null);
}

/** Alert rule for a single night: Kp ≥ 7 in a dark, not clouded-out hour, or a real/high chance. */
export function isAlertNight(night: AuroraNight): boolean {
  return (
    LEVEL_RANK[night.level] >= LEVEL_RANK.real ||
    (night.level === 'low' && night.maxClearKp !== null && night.maxClearKp >= ALERT_MIN_KP)
  );
}

export function pickAlertNight(nights: AuroraNight[]): AuroraNight | null {
  return pickBestAuroraNight(nights.filter(isAlertNight));
}

/** Cheap pre-check so "Dzisiaj" computes nights only when an alert is possible at all. */
export function mayNeedAlert(slots: KpForecastSlot[], lat: number, lon: number, nowMs: number): boolean {
  const geomagLatDeg = geomagneticLatitudeDeg(lat, lon);
  return slots.some(
    (s) =>
      s.startMs + KP_SLOT_MS > nowMs &&
      (s.kp >= ALERT_MIN_KP || LEVEL_RANK[geomagneticLevel(geomagLatDeg, s.kp)] >= LEVEL_RANK.real),
  );
}

/** "dziś w nocy", "jutro w nocy" or "w nocy 24/25.12", named after the evening the night starts. */
export function formatAuroraNight(night: { startMs: number }, nowMs: number, timeZone: string): string {
  const day = (ms: number) =>
    new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone })
      .format(new Date(ms));
  const dayDiff = Math.round((Date.parse(day(night.startMs)) - Date.parse(day(nowMs))) / (24 * HOUR_MS));
  if (dayDiff < 0) return 'tej nocy';
  if (dayDiff === 0) return 'dziś w nocy';
  if (dayDiff === 1) return 'jutro w nocy';
  const [, m1, d1] = day(night.startMs).split('-');
  const [, m2, d2] = day(night.startMs + 24 * HOUR_MS).split('-');
  return m1 === m2 ? `w nocy ${d1}/${d2}.${m1}` : `w nocy ${d1}.${m1}/${d2}.${m2}`;
}

/** Alert copy; for a "Mała" chance it says so outright. */
export function describeAuroraAlert(
  night: AuroraNight,
  nowMs: number,
  timeZone: string,
): { title: string; text: string } {
  const when = formatAuroraNight(night, nowMs, timeZone);
  if (night.level === 'low') {
    return {
      title: `Silna burza geomagnetyczna ${when}`,
      text: `Szansa na zorzę u Ciebie jest mała. ${night.reason}`,
    };
  }
  return { title: `${AURORA_LEVEL_LABEL[night.level]} szansa na zorzę ${when}`, text: night.reason };
}
