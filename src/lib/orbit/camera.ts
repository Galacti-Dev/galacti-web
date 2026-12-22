import type { Vec3 } from './geometry';

/** Looks at the centre of the Earth, north up. Angles in radians in the inertial frame. */
export interface Camera {
  lon: number;
  lat: number;
  /** From the centre of the Earth, in Earth radii */
  distance: number;
}

/** Column-major, as WebGL expects */
export type Mat4 = Float32Array;

const FOV_Y = (30 * Math.PI) / 180;
const MAX_LAT = (89 * Math.PI) / 180;
export const MIN_DISTANCE = 1.6;
export const MAX_DISTANCE = 60;

export function clampCamera(camera: Camera): Camera {
  return {
    lon: camera.lon % (2 * Math.PI),
    lat: Math.max(-MAX_LAT, Math.min(MAX_LAT, camera.lat)),
    distance: Math.max(MIN_DISTANCE, Math.min(MAX_DISTANCE, camera.distance)),
  };
}

export function cameraEye({ lon, lat, distance }: Camera): Vec3 {
  return [
    distance * Math.cos(lat) * Math.cos(lon),
    distance * Math.cos(lat) * Math.sin(lon),
    distance * Math.sin(lat),
  ];
}

/** Distance at which a sphere of `radius` just fits in the view. */
export function fitDistance(radius: number, aspect: number): number {
  const halfAngle = Math.atan(Math.tan(FOV_Y / 2) * Math.min(1, aspect));
  return radius / Math.sin(halfAngle);
}

export function viewProjection(camera: Camera, aspect: number): Mat4 {
  const { lon, lat, distance } = camera;
  const right: Vec3 = [-Math.sin(lon), Math.cos(lon), 0];
  const up: Vec3 = [
    -Math.sin(lat) * Math.cos(lon),
    -Math.sin(lat) * Math.sin(lon),
    Math.cos(lat),
  ];
  const back: Vec3 = [
    Math.cos(lat) * Math.cos(lon),
    Math.cos(lat) * Math.sin(lon),
    Math.sin(lat),
  ];
  // Satellites very close to the camera are cut off, which keeps the depth buffer precise
  const near = distance * 0.1;
  const far = distance + MAX_DISTANCE;
  const f = 1 / Math.tan(FOV_Y / 2);
  const depthScale = (far + near) / (near - far);
  const depthOffset = (2 * far * near) / (near - far);
  const m = new Float32Array(16);
  for (let axis = 0; axis < 3; axis++) {
    m[axis * 4] = (f / aspect) * right[axis];
    m[axis * 4 + 1] = f * up[axis];
    m[axis * 4 + 2] = depthScale * back[axis];
    m[axis * 4 + 3] = -back[axis];
  }
  m[14] = -depthScale * distance + depthOffset;
  m[15] = distance;
  return m;
}

/** Position on the canvas in CSS pixels, or null behind the camera. */
export function projectPoint(
  m: Mat4,
  p: Vec3,
  width: number,
  height: number,
): { x: number; y: number } | null {
  const w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
  if (w <= 0) return null;
  const x = (m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w;
  const y = (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w;
  return { x: ((x + 1) / 2) * width, y: ((1 - y) / 2) * height };
}

/** Radius of the Earth disc on the canvas in CSS pixels. */
export function earthRadiusPx(distance: number, height: number): number {
  return (height / 2) * (1 / Math.tan(FOV_Y / 2)) * (1 / Math.sqrt(distance * distance - 1));
}
