export type StarSharpnessToleranceId = 'strict' | 'balanced' | 'relaxed';

export interface StarSharpnessTolerance {
  id: StarSharpnessToleranceId;
  shortLabel: string;
  labelPl: string;
  kFactor: number;
  descriptionPl: string;
}

export const STAR_SHARPNESS_TOLERANCES: Record<
  StarSharpnessToleranceId,
  StarSharpnessTolerance
> = {
  strict: {
    id: 'strict',
    shortLabel: 'Ścisła',
    labelPl: 'Ścisła (1x)',
    kFactor: 1.0,
    descriptionPl: 'Punktowe gwiazdy nawet przy powiększeniu 1:1',
  },
  balanced: {
    id: 'balanced',
    shortLabel: 'Optymalna',
    labelPl: 'Zrównoważona (2x)',
    kFactor: 2.0,
    descriptionPl: 'Optymalny kompromis jasności i ostrości',
  },
  relaxed: {
    id: 'relaxed',
    shortLabel: 'Luźna',
    labelPl: 'Luźna (3x)',
    kFactor: 3.0,
    descriptionPl: 'Maksymalny czas naświetlania dla social/web',
  },
};

export interface ExposureInput {
  focalLengthMm: number;
  apertureFNumber: number;
  pixelSizeUm: number;
  sensorWidthMm: number;
  declinationDeg: number;
  tolerance: StarSharpnessToleranceId;
}

export interface ExposureResult {
  npfSeconds: number;
  rule500Seconds: number;
  imageScaleArcsecPerPx: number;
  npfTrailPixels: number;
  rule500TrailPixels: number;
  cropFactor: number;
}

/** Sidereal Earth rotation rate in arcseconds per second (360*3600 / 86164.09). */
export const SIDEREAL_RATE_ARCSEC_PER_SEC = 15.041067;

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

/**
 * 1:1 port of reference/app-source/tools/exposure_calculator.dart
 * (Frédéric Michaud / SAH NPF rule, classic 500 rule adjusted for crop factor,
 * plate scale, and pixel drift estimation).
 */
export function calculateExposure(input: ExposureInput): ExposureResult {
  const safeF = clamp(input.focalLengthMm, 4.0, 10000.0);
  const safeN = clamp(input.apertureFNumber, 0.95, 32.0);
  const safeP = clamp(input.pixelSizeUm, 0.5, 25.0);
  const safeSensorW = clamp(input.sensorWidthMm, 2.0, 60.0);
  const clampedDec = Math.abs(clamp(input.declinationDeg, -90.0, 90.0));
  const decRad = (clampedDec * Math.PI) / 180;

  // Clamp cos(dec) near celestial poles to avoid infinite exposure times.
  const cosDec = clamp(Math.cos(decRad), 0.05, 1.0);
  const kFactor = STAR_SHARPNESS_TOLERANCES[input.tolerance].kFactor;

  // t_NPF = k * (16.9 * N + 0.10 * f + 13.7 * p) / (f * cos(dec))
  const npfSeconds =
    (kFactor * (16.9 * safeN + 0.1 * safeF + 13.7 * safeP)) / (safeF * cosDec);

  // Classic 500 rule adjusted for sensor crop factor relative to 36 mm full frame.
  const cropFactor = 36.0 / safeSensorW;
  const rule500Seconds = 500.0 / (safeF * cropFactor);

  // Image scale in arcsec/pixel
  const imageScaleArcsecPerPx = (206.264806 * safeP) / safeF;

  // Star drift in pixels: (15.041067 * |cos(dec)| * t) / scale
  const rawCosDec = Math.abs(Math.cos(decRad));
  const npfTrailPixels =
    (SIDEREAL_RATE_ARCSEC_PER_SEC * rawCosDec * npfSeconds) / imageScaleArcsecPerPx;
  const rule500TrailPixels =
    (SIDEREAL_RATE_ARCSEC_PER_SEC * rawCosDec * rule500Seconds) / imageScaleArcsecPerPx;

  return {
    npfSeconds,
    rule500Seconds,
    imageScaleArcsecPerPx,
    npfTrailPixels,
    rule500TrailPixels,
    cropFactor,
  };
}

export function formatExposureSeconds(sec: number): string {
  if (sec >= 60.0) {
    const total = Math.round(sec);
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${m}m ${s}s`;
  }
  if (sec >= 10.0) return `${sec.toFixed(1)} s`;
  return `${sec.toFixed(2)} s`;
}
