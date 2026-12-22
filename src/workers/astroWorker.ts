import type { KpForecastSlot } from '../lib/api/noaaAurora';
import type { HourlyForecast7d } from '../lib/api/openMeteo';
import type { AuroraOutlook, CloudPoint } from '../lib/astro/aurora';
import { buildAuroraOutlook } from '../lib/astro/auroraNights';
import { buildSevenNightsSummary } from '../lib/astro/bestNight';
import { computeAstronomicalCalendar } from '../lib/astro/events';
import {
  computeBestObservingNight,
  type BestObservingNight,
} from '../lib/astro/objectInfo';
import {
  predictIssPasses,
  selectBestIssPass,
  type SatellitePass,
} from '../lib/astro/satellites';
import {
  serializeEvents,
  serializeNights,
  type SerializedAstroEvent,
  type SerializedNightSummary,
} from '../lib/astro/serialize';
import type { TleRecord } from '../lib/astro/tle';
import type { CatalogItem } from '../types';

export interface SerializedBestObservingNight
  extends Omit<BestObservingNight, 'date' | 'culminationTime'> {
  date: string;
  culminationTime: string | null;
}

export interface SerializedSatellitePass
  extends Omit<SatellitePass, 'startTime' | 'maxTime' | 'endTime'> {
  startTime: string;
  maxTime: string;
  endTime: string;
}

export type AstroWorkerRequest =
  | {
      id: number;
      type: 'calendar';
      startIso: string;
      lat: number;
      lon: number;
      timeZone: string;
      months: number;
    }
  | {
      id: number;
      type: 'bestNight';
      forecast: HourlyForecast7d;
      lat: number;
      lon: number;
      nowMs: number;
    }
  | {
      id: number;
      type: 'issPass';
      tle: TleRecord;
      lat: number;
      lon: number;
      minuteMs: number;
    }
  | {
      id: number;
      type: 'bestObservingNight';
      item: CatalogItem;
      refMs: number;
      lat: number;
      lon: number;
    }
  | {
      id: number;
      type: 'aurora';
      slots: KpForecastSlot[];
      clouds: CloudPoint[] | undefined;
      lat: number;
      lon: number;
      nowMs: number;
    };

export type AstroWorkerResponse =
  | { id: number; ok: true; type: 'calendar'; events: SerializedAstroEvent[] }
  | { id: number; ok: true; type: 'bestNight'; nights: SerializedNightSummary[] }
  | { id: number; ok: true; type: 'issPass'; pass: SerializedSatellitePass | null }
  | { id: number; ok: true; type: 'bestObservingNight'; best: SerializedBestObservingNight }
  | { id: number; ok: true; type: 'aurora'; outlook: AuroraOutlook }
  | { id: number; ok: false; error: string };

self.addEventListener('message', (event: MessageEvent<AstroWorkerRequest>) => {
  const req = event.data;
  try {
    if (req.type === 'calendar') {
      const startDate = new Date(req.startIso);
      const computed = computeAstronomicalCalendar(
        startDate,
        req.lat,
        req.lon,
        req.timeZone,
        req.months,
      );
      const response: AstroWorkerResponse = {
        id: req.id,
        ok: true,
        type: 'calendar',
        events: serializeEvents(computed),
      };
      self.postMessage(response);
      return;
    }

    if (req.type === 'bestNight') {
      const nights = buildSevenNightsSummary(
        req.forecast,
        req.lat,
        req.lon,
        new Date(req.nowMs),
      );
      const response: AstroWorkerResponse = {
        id: req.id,
        ok: true,
        type: 'bestNight',
        nights: serializeNights(nights),
      };
      self.postMessage(response);
      return;
    }

    if (req.type === 'aurora') {
      const response: AstroWorkerResponse = {
        id: req.id,
        ok: true,
        type: 'aurora',
        outlook: buildAuroraOutlook(req.slots, req.clouds, req.lat, req.lon, req.nowMs),
      };
      self.postMessage(response);
      return;
    }

    if (req.type === 'issPass') {
      const passes = predictIssPasses(
        req.tle,
        req.lat,
        req.lon,
        new Date(req.minuteMs),
      );
      const best = selectBestIssPass(passes, req.minuteMs, 18, 15);
      const response: AstroWorkerResponse = {
        id: req.id,
        ok: true,
        type: 'issPass',
        pass: best
          ? {
              ...best,
              startTime: best.startTime.toISOString(),
              maxTime: best.maxTime.toISOString(),
              endTime: best.endTime.toISOString(),
            }
          : null,
      };
      self.postMessage(response);
      return;
    }

    if (req.type === 'bestObservingNight') {
      const best = computeBestObservingNight(
        req.item,
        new Date(req.refMs),
        req.lat,
        req.lon,
      );
      const response: AstroWorkerResponse = {
        id: req.id,
        ok: true,
        type: 'bestObservingNight',
        best: {
          ...best,
          date: best.date.toISOString(),
          culminationTime: best.culminationTime ? best.culminationTime.toISOString() : null,
        },
      };
      self.postMessage(response);
      return;
    }
  } catch (err) {
    const response: AstroWorkerResponse = {
      id: req.id,
      ok: false,
      error: err instanceof Error ? err.message : 'Błąd obliczeń w workerze.',
    };
    self.postMessage(response);
  }
});
