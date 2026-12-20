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
      const rows = (await res.json()) as unknown[];
      if (!Array.isArray(rows) || rows.length < 2) {
        throw new Error('Nieprawidłowa odpowiedź NOAA Kp.');
      }
      // Last row: [time_tag, Kp, a_running, station_count]
      const latest = rows[rows.length - 1] as unknown[];
      const observedAt = String(latest[0] ?? '');
      const rawKp = Number.parseFloat(String(latest[1] ?? '0'));
      if (!Number.isFinite(rawKp)) {
        throw new Error('Brak wartości liczbowej indeksu Kp.');
      }
      const value = Math.round(rawKp * 10) / 10;
      const { filledDots, description } = describeKp(value);
      return { value, filledDots, description, observedAt };
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('Nie udało się pobrać indeksu Kp z NOAA.');
}
