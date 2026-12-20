import 'dart:math' as math;
import 'astro_time.dart';

enum StarSharpnessTolerance {
  strict('Ścisła (1x)', 1.0, 'Punktowe gwiazdy nawet przy powiększeniu 1:1'),
  balanced('Zrównoważona (2x)', 2.0, 'Optymalny kompromis jasności i ostrości'),
  relaxed('Luźna (3x)', 3.0, 'Maksymalny czas naświetlania dla social/web');

  const StarSharpnessTolerance(this.labelPl, this.kFactor, this.descriptionPl);

  final String labelPl;
  final double kFactor;
  final String descriptionPl;
}

class ExposureResult {
  const ExposureResult({
    required this.npfSeconds,
    required this.rule500Seconds,
    required this.imageScaleArcsecPerPx,
    required this.npfTrailPixels,
    required this.rule500TrailPixels,
    required this.cropFactor,
  });

  /// Recommended max exposure via the precise NPF rule (seconds).
  final double npfSeconds;

  /// Classic 500 Rule exposure adjusted for sensor crop factor (seconds).
  final double rule500Seconds;

  /// Sensor plate scale in arcseconds per pixel.
  final double imageScaleArcsecPerPx;

  /// Estimated star drift in pixels during [npfSeconds].
  final double npfTrailPixels;

  /// Estimated star drift in pixels during [rule500Seconds].
  final double rule500TrailPixels;

  /// Equivalent 35mm full-frame crop factor (`36.0 / sensorWidthMm`).
  final double cropFactor;
}

/// Pure-Dart untracked tripod astrophotography exposure calculator
/// (NPF rule, classic 500 rule, and pixel drift estimation).
class ExposureCalculator {
  const ExposureCalculator._();

  /// Sidereal Earth rotation rate in arcseconds per second (`360*3600 / 86164.09`).
  static const double siderealRateArcsecPerSec = 15.041067;

  static ExposureResult calculate({
    required double focalLengthMm,
    required double apertureFNumber,
    required double pixelSizeUm,
    required double sensorWidthMm,
    required double declinationDeg,
    required StarSharpnessTolerance tolerance,
  }) {
    final safeF = focalLengthMm.clamp(4.0, 10000.0);
    final safeN = apertureFNumber.clamp(0.95, 32.0);
    final safeP = pixelSizeUm.clamp(0.5, 25.0);
    final safeSensorW = sensorWidthMm.clamp(2.0, 60.0);
    final clampedDec = declinationDeg.clamp(-90.0, 90.0).abs();

    // Clamp cos(dec) near celestial poles to avoid infinite exposure times.
    final cosDec = math.cos(AstroTime.degToRad(clampedDec)).clamp(0.05, 1.0);

    // Frédéric Michaud / SAH NPF formula:
    // t_NPF = k * (16.9 * N + 0.10 * f + 13.7 * p) / (f * cos(dec))
    final npfSec = tolerance.kFactor *
        (16.9 * safeN + 0.10 * safeF + 13.7 * safeP) /
        (safeF * cosDec);

    // Classic 500 rule adjusted for sensor crop factor relative to 36 mm full frame.
    final cropFactor = 36.0 / safeSensorW;
    final rule500Sec = 500.0 / (safeF * cropFactor);

    // Image scale in arcsec/pixel
    final scale = 206.264806 * safeP / safeF;

    // Star drift in pixels: (15.041 * cos(dec) * t) / scale
    final rawCosDec = math.cos(AstroTime.degToRad(clampedDec)).abs();
    final npfTrailPx = (siderealRateArcsecPerSec * rawCosDec * npfSec) / scale;
    final r500TrailPx =
        (siderealRateArcsecPerSec * rawCosDec * rule500Sec) / scale;

    return ExposureResult(
      npfSeconds: npfSec,
      rule500Seconds: rule500Sec,
      imageScaleArcsecPerPx: scale,
      npfTrailPixels: npfTrailPx,
      rule500TrailPixels: r500TrailPx,
      cropFactor: cropFactor,
    );
  }
}
