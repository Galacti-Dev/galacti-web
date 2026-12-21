import { Body, Equator, Horizon, Observer } from 'astronomy-engine';
import type { HourlyForecast7d, HourlyWeatherPoint } from '../api/openMeteo';
import { computeAstronomicalNight } from './twilight';

export interface NightHourSample extends HourlyWeatherPoint {
  moonAltitudeDeg: number;
  moonIllumPct: number;
  dewRisk: boolean;
}

export interface BestWindow {
  start: Date;
  end: Date;
  avgCloudPct: number;
  maxGustsKmh: number;
  maxPrecipProbPct: number;
  avgMoonAltDeg: number;
  dewRisk: boolean;
  /** Score 0..100 for this 2-hour window */
  score: number;
}

export interface BestWindowResult {
  window: BestWindow | null;
  reasonPl: string | null;
}

export interface NightSummary {
  index: number;
  /** Evening calendar date used to identify the night */
  date: Date;
  windowStart: Date;
  windowEnd: Date;
  usingNauticalFallback: boolean;
  hours: NightHourSample[];
  bestWindowResult: BestWindowResult;
  score: number;
  cloudScore: number;
  moonScore: number;
  weatherScore: number;
  avgCloudPct: number;
  maxGustsKmh: number;
  maxPrecipProbPct: number;
  avgMoonAltDeg: number;
  dewRisk: boolean;
  labelPl: 'Świetna' | 'Dobra' | 'Średnia' | 'Słaba';
  isBestOfWeek: boolean;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Returns true when temperature minus dew point is strictly below 2 °C.
 */
export function hasDewWarning(temperatureC: number, dewPointC: number): boolean {
  return temperatureC - dewPointC < 2;
}

/**
 * Finds the best contiguous 2-hour observing window inside `hours`:
 * - minimal cloud cover (< 60% average)
 * - no significant precipitation (probability < 20%)
 * - wind gusts < 30 km/h
 * - prefers low/below-horizon Moon
 */
export function pickBestWindow(hours: NightHourSample[]): BestWindowResult {
  if (hours.length < 2) {
    return { window: null, reasonPl: 'Za mało godzinowych danych dla tej nocy.' };
  }

  let best: BestWindow | null = null;
  let bestSortKey = Infinity;

  let anyLowCloud = false;
  let anyDry = false;
  let anyCalm = false;

  for (let i = 0; i < hours.length - 1; i++) {
    const a = hours[i];
    const b = hours[i + 1];
    const avgCloudPct = (a.cloudCoverPct + b.cloudCoverPct) / 2;
    const maxPrecipProbPct = Math.max(a.precipProbPct, b.precipProbPct);
    const maxGustsKmh = Math.max(a.windGustsKmh, b.windGustsKmh);
    const avgMoonAltDeg = (Math.max(0, a.moonAltitudeDeg) + Math.max(0, b.moonAltitudeDeg)) / 2;
    const avgMoonIllumPct = (a.moonIllumPct + b.moonIllumPct) / 2;

    if (avgCloudPct <= 60) anyLowCloud = true;
    if (maxPrecipProbPct <= 15) anyDry = true;
    if (maxGustsKmh < 30) anyCalm = true;

    if (avgCloudPct > 60 || maxPrecipProbPct > 15 || maxGustsKmh >= 30) {
      continue;
    }

    // Lower key = better window (cloud primary, Moon glow secondary, wind/precip tie-break)
    const moonPenalty = avgMoonAltDeg > 0 ? (avgMoonAltDeg / 90) * (avgMoonIllumPct / 100) * 35 : 0;
    const key = avgCloudPct + moonPenalty + maxGustsKmh * 0.25 + maxPrecipProbPct * 0.3;

    if (key < bestSortKey) {
      bestSortKey = key;
      const cloudScore = (1 - avgCloudPct / 100) * 60;
      const moonScore = (1 - clamp(moonPenalty / 35, 0, 1)) * 25;
      const weatherScore = (1 - clamp(maxGustsKmh / 45, 0, 1) * 0.6 - clamp(maxPrecipProbPct / 100, 0, 1) * 0.4) * 15;
      const end = new Date(b.time.getTime() + 3600_000);
      best = {
        start: a.time,
        end,
        avgCloudPct: Math.round(avgCloudPct),
        maxGustsKmh: Math.round(maxGustsKmh),
        maxPrecipProbPct: Math.round(maxPrecipProbPct),
        avgMoonAltDeg: Math.round((a.moonAltitudeDeg + b.moonAltitudeDeg) / 2),
        dewRisk: a.dewRisk || b.dewRisk,
        score: Math.round(clamp(cloudScore + moonScore + weatherScore, 0, 100)),
      };
    }
  }

  if (best) {
    return { window: best, reasonPl: null };
  }

  const reasons: string[] = [];
  if (!anyLowCloud) reasons.push('duże zachmurzenie (> 60%)');
  if (!anyDry) reasons.push('ryzyko opadów (> 15%)');
  if (!anyCalm) reasons.push('silne porywy wiatru (≥ 30 km/h)');
  const reasonPl =
    reasons.length > 0
      ? `Brak 2-godzinnego okna: ${reasons.join(', ')}.`
      : 'Warunki nie spełniają jednocześnie progów chmur, opadów i wiatru.';

  return { window: null, reasonPl };
}

/**
 * Scores a full night 0..100 with exact requested weights:
 * - Cloud cover: 60%
 * - Moon interference (altitude × illumination): 25%
 * - Wind gusts & precipitation: 15%
 */
export function scoreNight(hours: NightHourSample[]): {
  score: number;
  cloudScore: number;
  moonScore: number;
  weatherScore: number;
  avgCloudPct: number;
  maxGustsKmh: number;
  maxPrecipProbPct: number;
  avgMoonAltDeg: number;
  dewRisk: boolean;
  labelPl: 'Świetna' | 'Dobra' | 'Średnia' | 'Słaba';
} {
  if (hours.length === 0) {
    return {
      score: 0,
      cloudScore: 0,
      moonScore: 0,
      weatherScore: 0,
      avgCloudPct: 100,
      maxGustsKmh: 0,
      maxPrecipProbPct: 0,
      avgMoonAltDeg: 0,
      dewRisk: false,
      labelPl: 'Słaba',
    };
  }

  const avgCloudPct = hours.reduce((s, h) => s + h.cloudCoverPct, 0) / hours.length;
  const maxGustsKmh = Math.max(...hours.map((h) => h.windGustsKmh));
  const maxPrecipProbPct = Math.max(...hours.map((h) => h.precipProbPct));
  const avgMoonAltDeg = hours.reduce((s, h) => s + h.moonAltitudeDeg, 0) / hours.length;
  const dewRisk = hours.some((h) => h.dewRisk);

  // Cloud 60 pts
  const cloudScore = clamp(1 - avgCloudPct / 100, 0, 1) * 60;

  // Moon 25 pts (average impact while above horizon)
  const moonImpacts = hours.map((h) => {
    if (h.moonAltitudeDeg <= 0) return 0;
    const altFactor = clamp(h.moonAltitudeDeg / 60, 0.15, 1);
    return altFactor * clamp(h.moonIllumPct / 100, 0, 1);
  });
  const avgMoonImpact = moonImpacts.reduce((s, x) => s + x, 0) / moonImpacts.length;
  const moonScore = clamp(1 - avgMoonImpact, 0, 1) * 25;

  // Wind & precipitation 15 pts
  const gustPenalty = clamp((maxGustsKmh - 12) / 38, 0, 1); // 0 below 12 km/h, 1 at >= 50 km/h
  const precipPenalty = clamp(maxPrecipProbPct / 60, 0, 1);
  const weatherScore = clamp(1 - (gustPenalty * 0.55 + precipPenalty * 0.45), 0, 1) * 15;

  const score = Math.round(clamp(cloudScore + moonScore + weatherScore, 0, 100));
  let labelPl: 'Świetna' | 'Dobra' | 'Średnia' | 'Słaba';
  if (score >= 80) labelPl = 'Świetna';
  else if (score >= 60) labelPl = 'Dobra';
  else if (score >= 38) labelPl = 'Średnia';
  else labelPl = 'Słaba';

  return {
    score,
    cloudScore: Math.round(cloudScore),
    moonScore: Math.round(moonScore),
    weatherScore: Math.round(weatherScore),
    avgCloudPct: Math.round(avgCloudPct),
    maxGustsKmh: Math.round(maxGustsKmh),
    maxPrecipProbPct: Math.round(maxPrecipProbPct),
    avgMoonAltDeg: Math.round(avgMoonAltDeg),
    dewRisk,
    labelPl,
  };
}

/**
 * Builds 7 consecutive nights starting from the current/upcoming night
 * aligned with `computeAstronomicalNight` and enriched with Moon altitude & dew warning.
 */
export function buildSevenNightsSummary(
  forecast: HourlyForecast7d,
  lat: number,
  lon: number,
  now = new Date(),
  moonIllumPctForSample?: (dt: Date) => number,
): NightSummary[] {
  const observer = new Observer(lat, lon, 0);
  const nights: NightSummary[] = [];

  // Ensure day 0 is the active or upcoming night (not last night after morning dawn)
  const initialNight = computeAstronomicalNight(now, lat, lon);
  const initialEnd = initialNight.astroDawn ?? initialNight.nauticalDawn ?? initialNight.sunrise;
  const baseMs =
    initialEnd && initialEnd.getTime() <= now.getTime()
      ? now.getTime() + 12 * 3600_000
      : now.getTime();

  for (let i = 0; i < 7; i++) {
    const ref = new Date(baseMs + i * 24 * 3600_000);
    const night = computeAstronomicalNight(ref, lat, lon);

    let usingNauticalFallback = false;
    let start: Date;
    let end: Date;
    if (night.astroDusk && night.astroDawn && night.astroDawn.getTime() > night.astroDusk.getTime()) {
      start = night.astroDusk;
      end = night.astroDawn;
    } else if (
      night.nauticalDusk &&
      night.nauticalDawn &&
      night.nauticalDawn.getTime() > night.nauticalDusk.getTime()
    ) {
      usingNauticalFallback = true;
      start = night.nauticalDusk;
      end = night.nauticalDawn;
    } else if (night.sunset && night.sunrise && night.sunrise.getTime() > night.sunset.getTime()) {
      usingNauticalFallback = true;
      start = night.sunset;
      end = night.sunrise;
    } else {
      continue;
    }

    const startMs = start.getTime() - 30 * 60_000;
    const endMs = end.getTime();
    const matched = forecast.points
      .map((pt) => {
        const dt = pt.time instanceof Date ? pt.time : new Date(pt.timeIso || pt.time);
        return { ...pt, time: dt };
      })
      .filter((pt) => {
        const t = pt.time.getTime();
        return Number.isFinite(t) && t >= startMs && t < endMs;
      });

    if (matched.length === 0) continue;

    // Approximate Moon illumination once per night (slowly changing)
    const midTime = new Date((start.getTime() + end.getTime()) / 2);
    const nightMoonIllum = moonIllumPctForSample
      ? moonIllumPctForSample(midTime)
      : (() => {
          const sunEq = Equator(Body.Sun, midTime, observer, true, true);
          const moonEq = Equator(Body.Moon, midTime, observer, true, true);
          const dRa = (moonEq.ra - sunEq.ra) * 15 * (Math.PI / 180);
          const dec1 = sunEq.dec * (Math.PI / 180);
          const dec2 = moonEq.dec * (Math.PI / 180);
          const cosPsi = Math.max(
            -1,
            Math.min(1, Math.sin(dec1) * Math.sin(dec2) + Math.cos(dec1) * Math.cos(dec2) * Math.cos(dRa)),
          );
          const psi = Math.acos(cosPsi);
          return Math.round(((1 - Math.cos(psi)) / 2) * 100);
        })();

    const hours: NightHourSample[] = matched.map((pt) => {
      const moonEq = Equator(Body.Moon, pt.time, observer, true, true);
      const moonHor = Horizon(pt.time, observer, moonEq.ra, moonEq.dec, 'normal');
      return {
        ...pt,
        moonAltitudeDeg: moonHor.altitude,
        moonIllumPct: nightMoonIllum,
        dewRisk: hasDewWarning(pt.temperatureC, pt.dewPointC),
      };
    });

    const scored = scoreNight(hours);
    const bestWindowResult = pickBestWindow(hours);

    nights.push({
      index: nights.length,
      date: start,
      windowStart: start,
      windowEnd: end,
      usingNauticalFallback,
      hours,
      bestWindowResult,
      ...scored,
      isBestOfWeek: false,
    });
  }

  if (nights.length > 0) {
    let bestIdx = 0;
    for (let i = 1; i < nights.length; i++) {
      if (nights[i].score > nights[bestIdx].score) {
        bestIdx = i;
      }
    }
    nights[bestIdx].isBestOfWeek = true;
  }

  return nights;
}
