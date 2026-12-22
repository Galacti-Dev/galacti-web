export type KpForecastStatus = 'observed' | 'estimated' | 'predicted';

/** One 3-hour Kp interval, starting at `startMs` (UTC). */
export interface KpForecastSlot {
  startMs: number;
  kp: number;
  status: KpForecastStatus;
  noaaScale: string | null;
}

export interface SolarWindData {
  speedKmS: number;
  speedAtMs: number;
  bzNt: number;
  bzAtMs: number;
}

export const KP_SLOT_MS = 3 * 60 * 60 * 1000;

const STATUSES: readonly KpForecastStatus[] = ['observed', 'estimated', 'predicted'];
const TIME_TAG_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z?$/;

/** NOAA time tags are UTC; the Kp products omit the trailing "Z". */
export function parseNoaaTimeTag(raw: unknown): number {
  if (typeof raw !== 'string' || !TIME_TAG_RE.test(raw)) {
    throw new Error(`Nieprawidłowy czas w odpowiedzi NOAA: ${String(raw)}`);
  }
  const ms = Date.parse(raw.endsWith('Z') ? raw : `${raw}Z`);
  if (!Number.isFinite(ms)) {
    throw new Error(`Nieprawidłowy czas w odpowiedzi NOAA: ${raw}`);
  }
  return ms;
}

function asRecord(raw: unknown, what: string): Record<string, unknown> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error(`Nieobsługiwany format odpowiedzi NOAA (${what}).`);
  }
  return raw as Record<string, unknown>;
}

function strictNumber(raw: unknown, min: number, max: number, what: string): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw < min || raw > max) {
    throw new Error(`Nieprawidłowa wartość NOAA (${what}): ${String(raw)}`);
  }
  return raw;
}

/**
 * Strict parser for `products/noaa-planetary-k-index-forecast.json`
 * (format verified on 2026-12-22): [{ time_tag, kp, observed, noaa_scale }].
 * Anything unexpected throws; a missing Kp is never treated as 0.
 */
export function parseKpForecastPayload(payload: unknown): KpForecastSlot[] {
  if (!Array.isArray(payload) || payload.length === 0) {
    throw new Error('Nieprawidłowa odpowiedź NOAA (prognoza Kp).');
  }

  const slots = payload.map((raw): KpForecastSlot => {
    const row = asRecord(raw, 'prognoza Kp');
    const startMs = parseNoaaTimeTag(row.time_tag);
    if (startMs % KP_SLOT_MS !== 0) {
      throw new Error(`Przedział Kp nie zaczyna się o pełnej 3. godzinie UTC: ${String(row.time_tag)}`);
    }
    const kp = strictNumber(row.kp, 0, 9, 'Kp');
    if (!STATUSES.includes(row.observed as KpForecastStatus)) {
      throw new Error(`Nieznany status prognozy Kp: ${String(row.observed)}`);
    }
    const scale = row.noaa_scale;
    if (scale !== null && (typeof scale !== 'string' || !/^G[1-5]$/.test(scale))) {
      throw new Error(`Nieznana skala NOAA: ${String(scale)}`);
    }
    return { startMs, kp, status: row.observed as KpForecastStatus, noaaScale: scale };
  });

  for (let i = 1; i < slots.length; i++) {
    if (slots[i].startMs <= slots[i - 1].startMs) {
      throw new Error('Prognoza Kp NOAA nie jest uporządkowana w czasie.');
    }
  }
  if (!slots.some((s) => s.status === 'predicted')) {
    throw new Error('Odpowiedź NOAA nie zawiera prognozy Kp.');
  }
  return slots;
}

function singleRecord(payload: unknown, what: string): Record<string, unknown> {
  if (!Array.isArray(payload) || payload.length === 0) {
    throw new Error(`Nieprawidłowa odpowiedź NOAA (${what}).`);
  }
  return asRecord(payload[payload.length - 1], what);
}

/** Strict parser for `products/summary/solar-wind-speed.json` (format verified on 2026-12-22). */
export function parseSolarWindSpeed(payload: unknown): Pick<SolarWindData, 'speedKmS' | 'speedAtMs'> {
  const row = singleRecord(payload, 'prędkość wiatru słonecznego');
  return {
    speedKmS: strictNumber(row.proton_speed, 0, 5000, 'proton_speed'),
    speedAtMs: parseNoaaTimeTag(row.time_tag),
  };
}

/** Strict parser for `products/summary/solar-wind-mag-field.json` (format verified on 2026-12-22). */
export function parseSolarWindBz(payload: unknown): Pick<SolarWindData, 'bzNt' | 'bzAtMs'> {
  const row = singleRecord(payload, 'pole magnetyczne wiatru słonecznego');
  return {
    bzNt: strictNumber(row.bz_gsm, -500, 500, 'bz_gsm'),
    bzAtMs: parseNoaaTimeTag(row.time_tag),
  };
}

/** Same order as `fetchNoaaKp`: server proxy first, then NOAA directly (it allows CORS). */
async function fetchNoaa<T>(path: string, parse: (json: unknown) => T): Promise<T> {
  let lastError: unknown;
  for (const base of ['/api/proxy/noaa', 'https://services.swpc.noaa.gov']) {
    try {
      const res = await fetch(`${base}${path}`);
      if (!res.ok) throw new Error(`NOAA HTTP ${res.status}`);
      return parse(await res.json());
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Nie udało się pobrać danych z NOAA.');
}

export function fetchKpForecast(): Promise<KpForecastSlot[]> {
  return fetchNoaa('/products/noaa-planetary-k-index-forecast.json', parseKpForecastPayload);
}

export async function fetchSolarWind(): Promise<SolarWindData> {
  const [speed, bz] = await Promise.all([
    fetchNoaa('/products/summary/solar-wind-speed.json', parseSolarWindSpeed),
    fetchNoaa('/products/summary/solar-wind-mag-field.json', parseSolarWindBz),
  ]);
  return { ...speed, ...bz };
}
