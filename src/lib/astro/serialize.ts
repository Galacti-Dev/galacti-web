import type { BestWindow, NightHourSample, NightSummary } from './bestNight';
import type { AstroEvent } from './events';

export interface SerializedAstroEvent extends Omit<AstroEvent, 'date' | 'endDate'> {
  date: string;
  endDate?: string;
}

export interface SerializedBestWindow extends Omit<BestWindow, 'start' | 'end'> {
  start: string;
  end: string;
}

export interface SerializedNightHourSample extends Omit<NightHourSample, 'time'> {
  time: string;
}

export interface SerializedNightSummary
  extends Omit<NightSummary, 'date' | 'windowStart' | 'windowEnd' | 'hours' | 'bestWindowResult'> {
  date: string;
  windowStart: string;
  windowEnd: string;
  hours: SerializedNightHourSample[];
  bestWindowResult: {
    window: SerializedBestWindow | null;
    reasonPl: string | null;
  };
}

export function serializeEvents(events: AstroEvent[]): SerializedAstroEvent[] {
  return events.map((ev) => ({
    ...ev,
    date: ev.date.toISOString(),
    endDate: ev.endDate ? ev.endDate.toISOString() : undefined,
  }));
}

export function hydrateEvents(raw: SerializedAstroEvent[]): AstroEvent[] {
  return raw.map((ev) => ({
    ...ev,
    date: new Date(ev.date),
    endDate: ev.endDate ? new Date(ev.endDate) : undefined,
  }));
}

export function serializeNights(nights: NightSummary[]): SerializedNightSummary[] {
  return nights.map((n) => ({
    ...n,
    date: n.date.toISOString(),
    windowStart: n.windowStart.toISOString(),
    windowEnd: n.windowEnd.toISOString(),
    hours: n.hours.map((h) => ({
      ...h,
      time: h.time instanceof Date ? h.time.toISOString() : String(h.timeIso || h.time),
    })),
    bestWindowResult: {
      reasonPl: n.bestWindowResult.reasonPl,
      window: n.bestWindowResult.window
        ? {
            ...n.bestWindowResult.window,
            start: n.bestWindowResult.window.start.toISOString(),
            end: n.bestWindowResult.window.end.toISOString(),
          }
        : null,
    },
  }));
}

export function hydrateNights(raw: SerializedNightSummary[]): NightSummary[] {
  return raw.map((n) => ({
    ...n,
    date: new Date(n.date),
    windowStart: new Date(n.windowStart),
    windowEnd: new Date(n.windowEnd),
    hours: n.hours.map((h) => ({
      ...h,
      time: new Date(h.timeIso || h.time),
    })),
    bestWindowResult: {
      reasonPl: n.bestWindowResult.reasonPl,
      window: n.bestWindowResult.window
        ? {
            ...n.bestWindowResult.window,
            start: new Date(n.bestWindowResult.window.start),
            end: new Date(n.bestWindowResult.window.end),
          }
        : null,
    },
  }));
}

export function makeCalendarCacheKey(
  lat: number,
  lon: number,
  dateKey: string,
  timeZone: string,
  months: number,
): string {
  return `galacti_events_v1:${lat.toFixed(2)}:${lon.toFixed(2)}:${dateKey}:${timeZone}:${months}`;
}
