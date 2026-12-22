import { findStation, ISS_NORAD_ID, TIANGONG_NORAD_ID } from '../astro/stations';
import { parseTleList, type TleRecord } from '../astro/tle';

/** Orbital elements of the CelesTrak `stations` group: ISS, Tiangong, their ships and others. */
export async function fetchStationTles(): Promise<TleRecord[]> {
  const endpoints = [
    '/api/proxy/celestrak/NORAD/elements/gp.php?GROUP=stations&FORMAT=tle',
    'https://celestrak.org/NORAD/elements/gp.php?GROUP=stations&FORMAT=tle',
  ];

  let lastError: unknown;
  for (const url of endpoints) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`CelesTrak HTTP ${res.status}`);
      const tles = parseTleList(await res.text());
      if (!findStation(tles, ISS_NORAD_ID) && !findStation(tles, TIANGONG_NORAD_ID)) {
        throw new Error('Nie znaleziono elementów TLE dla ISS ani Tiangong.');
      }
      return tles;
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('Nie udało się pobrać danych TLE z CelesTrak.');
}
