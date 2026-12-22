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
  decodeNgcCatalog,
  lookupNgc,
  ngcForSkyMap,
  queryNgc,
  type NgcCatalog,
  type NgcFilters,
  type NgcLookup,
  type NgcQueryResult,
  type RawNgcPayload,
} from '../lib/astro/ngc';
import {
  predictPasses,
  predictStationPasses,
  selectBestIssPass,
  type SatellitePass,
} from '../lib/astro/satellites';
import {
  serializeEvents,
  serializeNights,
  type SerializedAstroEvent,
  type SerializedNightSummary,
} from '../lib/astro/serialize';
import type { OrbitRecord } from '../lib/astro/orbitRecord';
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
      orbit: OrbitRecord;
      lat: number;
      lon: number;
      minuteMs: number;
    }
  | {
      id: number;
      type: 'stationPasses';
      orbits: OrbitRecord[];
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
    }
  | {
      id: number;
      type: 'ngcQuery';
      filters: NgcFilters;
      nowMs: number;
      lat: number;
      lon: number;
      limit: number;
    }
  | { id: number; type: 'ngcLookup'; ngcId: string }
  | { id: number; type: 'ngcSkyMap' };

export type AstroWorkerResponse =
  | { id: number; ok: true; type: 'calendar'; events: SerializedAstroEvent[] }
  | { id: number; ok: true; type: 'bestNight'; nights: SerializedNightSummary[] }
  | { id: number; ok: true; type: 'issPass'; pass: SerializedSatellitePass | null }
  | {
      id: number;
      ok: true;
      type: 'stationPasses';
      noradIds: string[];
      passes: SerializedSatellitePass[];
    }
  | { id: number; ok: true; type: 'bestObservingNight'; best: SerializedBestObservingNight }
  | { id: number; ok: true; type: 'aurora'; outlook: AuroraOutlook }
  | { id: number; ok: true; type: 'ngcQuery'; result: NgcQueryResult }
  | { id: number; ok: true; type: 'ngcLookup'; lookup: NgcLookup }
  | { id: number; ok: true; type: 'ngcSkyMap'; items: CatalogItem[] }
  | { id: number; ok: false; error: string };

function serializePass(pass: SatellitePass): SerializedSatellitePass {
  return {
    ...pass,
    startTime: pass.startTime.toISOString(),
    maxTime: pass.maxTime.toISOString(),
    endTime: pass.endTime.toISOString(),
  };
}

let ngcCatalog: Promise<NgcCatalog> | null = null;

/** The dataset has its own chunk, fetched on the first NGC/IC request. */
function loadNgcCatalog(): Promise<NgcCatalog> {
  ngcCatalog ??= import('../data/ngc-ic.json').then(
    (mod) => decodeNgcCatalog(mod.default as unknown as RawNgcPayload),
    (err: unknown) => {
      ngcCatalog = null;
      throw err;
    },
  );
  return ngcCatalog;
}

self.addEventListener('message', async (event: MessageEvent<AstroWorkerRequest>) => {
  const req = event.data;
  try {
    if (req.type === 'ngcQuery') {
      const response: AstroWorkerResponse = {
        id: req.id,
        ok: true,
        type: 'ngcQuery',
        result: queryNgc(
          await loadNgcCatalog(),
          req.filters,
          new Date(req.nowMs),
          req.lat,
          req.lon,
          req.limit,
        ),
      };
      self.postMessage(response);
      return;
    }

    if (req.type === 'ngcLookup') {
      const response: AstroWorkerResponse = {
        id: req.id,
        ok: true,
        type: 'ngcLookup',
        lookup: lookupNgc(await loadNgcCatalog(), req.ngcId),
      };
      self.postMessage(response);
      return;
    }

    if (req.type === 'ngcSkyMap') {
      const response: AstroWorkerResponse = {
        id: req.id,
        ok: true,
        type: 'ngcSkyMap',
        items: ngcForSkyMap(await loadNgcCatalog()),
      };
      self.postMessage(response);
      return;
    }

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
      const passes = predictPasses(
        req.orbit,
        req.lat,
        req.lon,
        new Date(req.minuteMs),
      );
      const best = selectBestIssPass(passes, req.minuteMs, 18, 15);
      const response: AstroWorkerResponse = {
        id: req.id,
        ok: true,
        type: 'issPass',
        pass: best ? serializePass(best) : null,
      };
      self.postMessage(response);
      return;
    }

    if (req.type === 'stationPasses') {
      const { noradIds, passes } = predictStationPasses(
        req.orbits,
        req.lat,
        req.lon,
        new Date(req.minuteMs),
      );
      const response: AstroWorkerResponse = {
        id: req.id,
        ok: true,
        type: 'stationPasses',
        noradIds,
        passes: passes.map(serializePass),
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
