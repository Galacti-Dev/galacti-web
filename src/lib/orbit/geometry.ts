/**
 * Geometry of the 3D orbit view. Positions are in Earth radii, in the inertial TEME frame that
 * SGP4 uses: x to the vernal equinox, z to the north pole. The Earth turns in it by `gmstRad`.
 */
export type Vec3 = [number, number, number];

export const EARTH_RADIUS_KM = 6378.137;
const FLATTENING = 1 / 298.257223563;
const E2 = FLATTENING * (2 - FLATTENING);
const DEG = Math.PI / 180;

/** Greenwich mean sidereal time (IAU 1982), treating UTC as UT1. */
export function gmstRad(ms: number): number {
  const t = (ms / 86_400_000 + 2440587.5 - 2451545) / 36525;
  const seconds =
    67310.54841 + (876600 * 3600 + 8640184.812866) * t + 0.093104 * t * t - 6.2e-6 * t * t * t;
  const angle = ((seconds / 240) * DEG) % (2 * Math.PI);
  return angle < 0 ? angle + 2 * Math.PI : angle;
}

/** Height above the WGS84 ellipsoid. */
export function heightKm(p: Vec3): number {
  const rho = Math.hypot(p[0], p[1]);
  let lat = Math.atan2(p[2], rho * (1 - E2));
  let n = 1;
  for (let i = 0; i < 6; i++) {
    n = 1 / Math.sqrt(1 - E2 * Math.sin(lat) ** 2);
    lat = Math.atan2(p[2] + n * E2 * Math.sin(lat), rho);
  }
  const height = rho * Math.cos(lat) + p[2] * Math.sin(lat) - n * (1 - E2 * Math.sin(lat) ** 2);
  return height * EARTH_RADIUS_KM;
}

export interface ObserverFrame {
  position: Vec3;
  /** Unit vector to the zenith */
  up: Vec3;
}

/** The observer at sea level in the inertial frame at the given moment. */
export function observerFrame(latDeg: number, lonDeg: number, ms: number): ObserverFrame {
  const lat = latDeg * DEG;
  const angle = lonDeg * DEG + gmstRad(ms);
  const n = 1 / Math.sqrt(1 - E2 * Math.sin(lat) ** 2);
  const up: Vec3 = [
    Math.cos(lat) * Math.cos(angle),
    Math.cos(lat) * Math.sin(angle),
    Math.sin(lat),
  ];
  return { position: [n * up[0], n * up[1], n * (1 - E2) * up[2]], up };
}

/** Geometric elevation, without refraction. */
export function elevationDeg(p: Vec3, observer: ObserverFrame): number {
  const dx = p[0] - observer.position[0];
  const dy = p[1] - observer.position[1];
  const dz = p[2] - observer.position[2];
  const upward = dx * observer.up[0] + dy * observer.up[1] + dz * observer.up[2];
  return Math.asin(upward / Math.hypot(dx, dy, dz)) / DEG;
}

/** Whether the globe hides point `p` from a camera at `eye`. */
export function isBehindEarth(eye: Vec3, p: Vec3): boolean {
  const d: Vec3 = [p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]];
  const a = d[0] ** 2 + d[1] ** 2 + d[2] ** 2;
  const b = eye[0] * d[0] + eye[1] * d[1] + eye[2] * d[2];
  const c = eye[0] ** 2 + eye[1] ** 2 + eye[2] ** 2 - 1;
  const discriminant = b * b - a * c;
  if (discriminant <= 0) return false;
  const entry = (-b - Math.sqrt(discriminant)) / a;
  return entry > 0 && entry < 1;
}
