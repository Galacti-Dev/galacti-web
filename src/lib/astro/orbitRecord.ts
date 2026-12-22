import { getNoradId, parseTleEpoch, type TleRecord } from './tle';

/** Orbital elements from CelesTrak in the OMM form. Unlike TLE, they allow catalog numbers from 100000. */
export interface OmmRecord {
  name: string;
  noradId: string;
  /** UTC, as CelesTrak writes it: `2026-12-22T05:18:10.569024` */
  epoch: string;
  /** Revolutions per day */
  meanMotion: number;
  eccentricity: number;
  /** All angles in degrees */
  inclination: number;
  raan: number;
  argPericenter: number;
  meanAnomaly: number;
  bstar: number;
}

/** Browsers may still hold stations saved as TLE before the change to CSV, so both forms work. */
export type OrbitRecord = OmmRecord | TleRecord;

function isTle(record: OrbitRecord): record is TleRecord {
  return 'line1' in record;
}

export function recordNoradId(record: OrbitRecord): string {
  return isTle(record) ? getNoradId(record.line1) : record.noradId;
}

export function recordEpoch(record: OrbitRecord): Date | null {
  if (isTle(record)) return parseTleEpoch(record.line1);
  const epoch = new Date(`${record.epoch}Z`);
  return Number.isNaN(epoch.getTime()) ? null : epoch;
}

/** Age of the elements in days. Negative when the epoch is in the future. */
export function recordAgeDays(record: OrbitRecord, now = new Date()): number | null {
  const epoch = recordEpoch(record);
  return epoch && (now.getTime() - epoch.getTime()) / 86_400_000;
}

export function recordInclinationDeg(record: OrbitRecord): number {
  return isTle(record) ? Number.parseFloat(record.line2.slice(8, 16)) : record.inclination;
}

export function recordRevsPerDay(record: OrbitRecord): number {
  return isTle(record) ? Number.parseFloat(record.line2.slice(52, 63)) : record.meanMotion;
}

const TLE_LINE_LENGTH = 69;

/** Checks data read back from the browser storage, which an older version may have written. */
export function isOrbitRecord(value: unknown): value is OrbitRecord {
  if (typeof value !== 'object' || value === null) return false;
  const r = value as Record<string, unknown>;
  if (typeof r.name !== 'string') return false;
  if (typeof r.line1 === 'string' && typeof r.line2 === 'string') {
    return (
      r.line1.startsWith('1 ') &&
      r.line2.startsWith('2 ') &&
      r.line1.length === TLE_LINE_LENGTH &&
      r.line2.length === TLE_LINE_LENGTH
    );
  }
  return (
    typeof r.noradId === 'string' &&
    typeof r.epoch === 'string' &&
    !Number.isNaN(Date.parse(`${r.epoch}Z`)) &&
    [
      r.meanMotion,
      r.eccentricity,
      r.inclination,
      r.raan,
      r.argPericenter,
      r.meanAnomaly,
      r.bstar,
    ].every(Number.isFinite)
  );
}

function splitCsvLine(line: string): string[] {
  if (!line.includes('"')) return line.split(',');
  return line
    .split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/)
    .map((field) => field.replace(/^"(.*)"$/, '$1').replace(/""/g, '"'));
}

/** Parses a CelesTrak CSV list. Rows with missing or broken values are dropped. */
export function parseOmmCsv(csv: string): OmmRecord[] {
  const lines = csv.split(/\r?\n/).filter(Boolean);
  const header = splitCsvLine(lines[0] ?? '');
  const column = (name: string) => header.indexOf(name);
  const name = column('OBJECT_NAME');
  const noradId = column('NORAD_CAT_ID');
  const epoch = column('EPOCH');
  const numeric = {
    meanMotion: column('MEAN_MOTION'),
    eccentricity: column('ECCENTRICITY'),
    inclination: column('INCLINATION'),
    raan: column('RA_OF_ASC_NODE'),
    argPericenter: column('ARG_OF_PERICENTER'),
    meanAnomaly: column('MEAN_ANOMALY'),
    bstar: column('BSTAR'),
  };
  if ([name, noradId, epoch, ...Object.values(numeric)].includes(-1)) return [];

  const records: OmmRecord[] = [];
  for (const line of lines.slice(1)) {
    const fields = splitCsvLine(line);
    const num = (index: number) => (fields[index] ? Number(fields[index]) : Number.NaN);
    const record: OmmRecord = {
      name: fields[name] ?? '',
      noradId: fields[noradId] ?? '',
      epoch: fields[epoch] ?? '',
      meanMotion: num(numeric.meanMotion),
      eccentricity: num(numeric.eccentricity),
      inclination: num(numeric.inclination),
      raan: num(numeric.raan),
      argPericenter: num(numeric.argPericenter),
      meanAnomaly: num(numeric.meanAnomaly),
      bstar: num(numeric.bstar),
    };
    if (/^\d+$/.test(record.noradId) && isOrbitRecord(record)) records.push(record);
  }
  return records;
}
