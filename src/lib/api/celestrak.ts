import { parseTleFromText, type TleRecord } from '../astro/satellites';

export async function fetchIssTle(): Promise<TleRecord> {
  const endpoints = [
    '/api/proxy/celestrak/NORAD/elements/gp.php?GROUP=stations&FORMAT=tle',
    'https://celestrak.org/NORAD/elements/gp.php?GROUP=stations&FORMAT=tle',
  ];

  let lastError: unknown;
  for (const url of endpoints) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`CelesTrak HTTP ${res.status}`);
      const text = await res.text();
      const tle = parseTleFromText(text, 'ISS');
      if (!tle) {
        throw new Error('Nie znaleziono elementów TLE dla ISS.');
      }
      return tle;
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('Nie udało się pobrać danych TLE z CelesTrak.');
}
