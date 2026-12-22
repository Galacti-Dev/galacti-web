import { parseOmmCsv, type OmmRecord } from '../astro/orbitRecord';
import { findStation, ISS_NORAD_ID, TIANGONG_NORAD_ID } from '../astro/stations';

/**
 * Orbital elements of the CelesTrak `stations` group: ISS, Tiangong, their ships and others.
 * Only through our proxy, which keeps to the CelesTrak limits. No direct fallback.
 */
export async function fetchStationOrbits(): Promise<OmmRecord[]> {
  const res = await fetch('/api/proxy/celestrak/stations');
  if (!res.ok) throw new Error(`Nie udało się pobrać orbit stacji z CelesTrak (HTTP ${res.status}).`);
  const records = parseOmmCsv(await res.text());
  if (!findStation(records, ISS_NORAD_ID) && !findStation(records, TIANGONG_NORAD_ID)) {
    throw new Error('Nie znaleziono elementów orbitalnych ISS ani Tiangong.');
  }
  return records;
}
