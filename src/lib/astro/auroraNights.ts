import { Body, Equator, Horizon, Illumination, Observer } from 'astronomy-engine';
import { KP_SLOT_MS, type KpForecastSlot } from '../api/noaaAurora';
import {
  assessAurora,
  cloudPctAt,
  geomagneticLatitudeDeg,
  HOUR_MS,
  kpSlotAt,
  MAX_CLOUD_PCT,
  type AuroraConditions,
  type AuroraHour,
  type AuroraNight,
  type AuroraOutlook,
  type AuroraWindow,
  type CloudPoint,
} from './aurora';
import { computeAstronomicalNight } from './twilight';

// Kept apart from `aurora.ts` so that pages do not load `astronomy-engine`; runs in the worker.

/** Dark period containing or following `ref`; null when the Sun never gets 12° below the horizon. */
function darkPeriod(ref: Date, lat: number, lon: number) {
  const n = computeAstronomicalNight(ref, lat, lon);
  if (n.astroDusk && n.astroDawn && n.astroDawn > n.astroDusk) {
    return { startMs: n.astroDusk.getTime(), endMs: n.astroDawn.getTime(), nautical: false };
  }
  if (n.nauticalDusk && n.nauticalDawn && n.nauticalDawn > n.nauticalDusk) {
    return { startMs: n.nauticalDusk.getTime(), endMs: n.nauticalDawn.getTime(), nautical: true };
  }
  return null;
}

function moonAt(ms: number, lat: number, lon: number) {
  const date = new Date(ms);
  const observer = new Observer(lat, lon, 0);
  const eq = Equator(Body.Moon, date, observer, true, true);
  return {
    moonAltitudeDeg: Horizon(date, observer, eq.ra, eq.dec, 'normal').altitude,
    moonIllumPct: Illumination(Body.Moon, date).phase_fraction * 100,
  };
}

/**
 * Best run of up to 3 clear hours: highest Kp first, then the least cloud and moonlight
 * (weights as in `pickBestWindow`), then closest to the middle of the night, when NOAA
 * says aurora is usually best.
 */
function pickAuroraWindow(hours: AuroraHour[], midnightMs: number): AuroraWindow | null {
  const usable = hours.filter((h) => h.level !== 'none');
  if (usable.length === 0) return null;
  const kp = Math.max(...usable.map((h) => h.kp));
  const peak = usable.filter((h) => h.kp === kp);

  let best: { run: AuroraHour[]; key: [number, number, number] } | null = null;
  for (let i = 0; i < peak.length; i++) {
    const run = [peak[i]];
    while (run.length < 3 && peak[i + run.length]?.startMs === run[run.length - 1].endMs) {
      run.push(peak[i + run.length]);
    }
    const penalty =
      run.reduce(
        (sum, h) =>
          sum +
          (h.cloudPct ?? 0) +
          (Math.max(0, h.moonAltitudeDeg) / 90) * (h.moonIllumPct / 100) * 35,
        0,
      ) / run.length;
    const middle = (run[0].startMs + run[run.length - 1].endMs) / 2;
    const key: [number, number, number] = [
      -run.length,
      Math.round(penalty / 10),
      Math.abs(middle - midnightMs),
    ];
    const diff = best ? key.map((v, k) => v - best!.key[k]).find((d) => d !== 0) ?? 0 : -1;
    if (diff < 0) best = { run, key };
  }
  if (!best) return null;

  const { run } = best;
  const clouds = run.map((h) => h.cloudPct).filter((c): c is number => c !== null);
  const highestMoon = run.reduce((a, b) => (b.moonAltitudeDeg > a.moonAltitudeDeg ? b : a));
  return {
    startMs: run[0].startMs,
    endMs: run[run.length - 1].endMs,
    kp,
    avgCloudPct:
      clouds.length === run.length
        ? Math.round(clouds.reduce((s, c) => s + c, 0) / clouds.length)
        : null,
    moonAltitudeDeg: highestMoon.moonAltitudeDeg,
    moonIllumPct: highestMoon.moonIllumPct,
  };
}

/** Assesses every night covered by the Kp forecast, starting with the current or upcoming one. */
export function buildAuroraNights(
  slots: KpForecastSlot[],
  clouds: CloudPoint[] | undefined,
  lat: number,
  lon: number,
  nowMs: number,
): AuroraNight[] {
  if (slots.length === 0) return [];
  const geomagLatDeg = geomagneticLatitudeDeg(lat, lon);
  const forecastEndMs = slots[slots.length - 1].startMs + KP_SLOT_MS;
  const nights: AuroraNight[] = [];

  for (let day = 0; day < 5; day++) {
    const dark = darkPeriod(new Date(nowMs + day * 24 * HOUR_MS), lat, lon);
    if (!dark || dark.endMs <= nowMs) continue;
    if (dark.startMs >= forecastEndMs) break;

    const hours: AuroraHour[] = [];
    const fromMs = Math.max(dark.startMs, nowMs);
    for (let h = Math.floor(fromMs / HOUR_MS) * HOUR_MS; h < dark.endMs; h += HOUR_MS) {
      const slot = kpSlotAt(slots, h);
      if (!slot) continue;
      const conditions: AuroraConditions = {
        geomagLatDeg,
        kp: slot.kp,
        isDark: true,
        cloudPct: cloudPctAt(clouds, h),
        ...moonAt(h + HOUR_MS / 2, lat, lon),
      };
      hours.push({
        startMs: Math.max(h, fromMs),
        endMs: Math.min(h + HOUR_MS, dark.endMs),
        ...conditions,
        ...assessAurora(conditions),
      });
    }
    if (hours.length === 0) continue;

    const midnightMs = (dark.startMs + dark.endMs) / 2;
    const bestWindow = pickAuroraWindow(hours, midnightMs);
    const maxKp = Math.max(...hours.map((h) => h.kp));
    const clear = hours.filter((h) => h.cloudPct === null || h.cloudPct <= MAX_CLOUD_PCT);
    // With a window, explain its first hour; otherwise the hour with the highest Kp.
    const lead = bestWindow
      ? hours.find((h) => h.startMs === bestWindow.startMs)!
      : hours.find((h) => h.kp === maxKp)!;

    nights.push({
      startMs: dark.startMs,
      endMs: dark.endMs,
      usingNauticalFallback: dark.nautical,
      level: lead.level,
      reason: lead.reason,
      maxKp,
      maxClearKp: clear.length > 0 ? Math.max(...clear.map((h) => h.kp)) : null,
      bestWindow,
      hours,
      isPartial: dark.endMs > forecastEndMs,
      missingClouds: hours.some((h) => h.cloudPct === null),
    });
  }
  return nights;
}

export function buildAuroraOutlook(
  slots: KpForecastSlot[],
  clouds: CloudPoint[] | undefined,
  lat: number,
  lon: number,
  nowMs: number,
): AuroraOutlook {
  return {
    nowMs,
    nights: buildAuroraNights(slots, clouds, lat, lon, nowMs),
    ...moonAt(nowMs, lat, lon),
  };
}
