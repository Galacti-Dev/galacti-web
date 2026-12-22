import { json2satrec, twoline2satrec, type SatRec } from 'satellite.js';
import type { OrbitRecord } from './orbitRecord';

/** Prepares elements for SGP4. A non-zero `error` in the result means they cannot be used. */
export function toSatrec(record: OrbitRecord): SatRec {
  if ('line1' in record) return twoline2satrec(record.line1, record.line2);
  return json2satrec({
    OBJECT_NAME: record.name,
    OBJECT_ID: '',
    EPOCH: record.epoch,
    MEAN_MOTION: record.meanMotion,
    ECCENTRICITY: record.eccentricity,
    INCLINATION: record.inclination,
    RA_OF_ASC_NODE: record.raan,
    ARG_OF_PERICENTER: record.argPericenter,
    MEAN_ANOMALY: record.meanAnomaly,
    NORAD_CAT_ID: record.noradId,
    BSTAR: record.bstar,
    // Not used by SGP4
    ELEMENT_SET_NO: 0,
    MEAN_MOTION_DOT: 0,
    MEAN_MOTION_DDOT: 0,
  });
}
