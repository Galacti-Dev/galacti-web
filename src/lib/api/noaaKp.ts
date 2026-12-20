export interface KpData {
  value: number;
  /** Number of filled indicator dots out of 6 */
  filledDots: number;
  description: string;
  observedAt: string;
}

export function describeKp(kp: number): { filledDots: number; description: string } {
  const filledDots = Math.max(0, Math.min(6, Math.round((kp / 9) * 6)));
  if (kp < 3) {
    return { filledDots, description: 'Spokojne pole geomagnetyczne' };
  }
  if (kp < 4) {
    return { filledDots, description: 'Lekko podwyższona aktywność' };
  }
  if (kp < 5) {
    return { filledDots, description: 'Aktywne pole — szansa na zorzę' };
  }
  if (kp < 6) {
    return { filledDots, description: 'Burza geomagnetyczna G1' };
  }
  if (kp < 7) {
    return { filledDots, description: 'Burza geomagnetyczna G2' };
  }
  return { filledDots: 6, description: 'Silna burza geomagnetyczna' };
}

function parseStrictKpNumber(raw: unknown): number {
  if (raw === null || raw === undefined || raw === '') {
    throw new Error('Brak pola Kp w odpowiedzi NOAA.');
  }
  const num = typeof raw === 'number' ? raw : Number.parseFloat(String(raw));
  if (!Number.isFinite(num)) {
    throw new Error(`Nieprawidłowa wartość indeksu Kp: ${String(raw)}`);
  }
  return Math.round(num * 10) / 10;
}

/**
 * Parses both NOAA SWPC JSON formats strictly (throws when Kp is missing or invalid):
 * 1. Array of arrays with header row: [["time_tag", "Kp", ...], ["2026-...", "1.33", ...]]
 * 2. Array of objects: [{ time_tag: "2026-...", Kp: 1.33, ... }]
 */
export function parseNoaaKpPayload(payload: unknown): KpData {
  if (!Array.isArray(payload) || payload.length === 0) {
    throw new Error('Nieprawidłowa odpowiedź NOAA Kp.');
  }

  const last = payload[payload.length - 1];

  // Format 1: array of arrays with header row
  if (Array.isArray(payload[0])) {
    if (payload.length < 2 || !Array.isArray(last)) {
      throw new Error('Brak danych pomiarowych w tablicy NOAA Kp.');
    }
    const header = payload[0].map((cell) => String(cell ?? '').toLowerCase());
    const kpIdx = header.indexOf('kp');
    const timeIdx = header.indexOf('time_tag');
    if (kpIdx === -1) {
      throw new Error('Brak kolumny Kp w nagłówku odpowiedzi NOAA.');
    }
    const value = parseStrictKpNumber(last[kpIdx]);
    const observedAt = timeIdx >= 0 ? String(last[timeIdx] ?? '') : '';
    const { filledDots, description } = describeKp(value);
    return { value, filledDots, description, observedAt };
  }

  // Format 2: array of objects { time_tag, Kp }
  if (last && typeof last === 'object') {
    const obj = last as Record<string, unknown>;
    const rawKp = 'Kp' in obj ? obj.Kp : obj.kp;
    const value = parseStrictKpNumber(rawKp);
    const observedAt = typeof obj.time_tag === 'string' ? obj.time_tag : '';
    const { filledDots, description } = describeKp(value);
    return { value, filledDots, description, observedAt };
  }

  throw new Error('Nieobsługiwany format odpowiedzi NOAA Kp.');
}

export async function fetchNoaaKp(): Promise<KpData> {
  const endpoints = [
    '/api/proxy/noaa/products/noaa-planetary-k-index.json',
    'https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json',
  ];

  let lastError: unknown;
  for (const url of endpoints) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`NOAA HTTP ${res.status}`);
      const json: unknown = await res.json();
      return parseNoaaKpPayload(json);
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('Nie udało się pobrać indeksu Kp z NOAA.');
}
