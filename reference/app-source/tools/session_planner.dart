import 'dart:math' as math;

import 'astro_catalog_data.dart';
import 'astro_time.dart';
import 'coordinates.dart';
import 'horizon_profile.dart';
import 'lunar_engine.dart';
import 'optics_calculator.dart';
import 'solar_engine.dart';

enum SessionMode {
  visual('Wizual'),
  astrophoto('Astrofoto');

  const SessionMode(this.labelPl);
  final String labelPl;
}

class PlannedSessionTarget {
  const PlannedSessionTarget({
    required this.target,
    required this.score,
    required this.bestWindowStart,
    required this.bestWindowEnd,
    required this.culminationTime,
    required this.maxAltitudeDeg,
    required this.moonSeparationDeg,
    required this.fovFillPercent,
    required this.magnitude,
    required this.reasonPl,
  });

  final AstroCatalogTarget target;

  /// Overall suitability score `0..100`.
  final int score;
  final DateTime bestWindowStart;
  final DateTime bestWindowEnd;
  final DateTime culminationTime;
  final double maxAltitudeDeg;
  final double moonSeparationDeg;
  final double fovFillPercent;
  final double magnitude;
  final String reasonPl;

  String get windowLabel =>
      '${AstroTime.formatHm(bestWindowStart)} – ${AstroTime.formatHm(bestWindowEnd)}';
}

class SessionPlan {
  const SessionPlan({
    required this.mode,
    required this.nightSummary,
    required this.lunarInfo,
    required this.darkWindowStart,
    required this.darkWindowEnd,
    required this.usingNauticalFallback,
    required this.moonInterferenceLabelPl,
    required this.targets,
  });

  final SessionMode mode;
  final SolarNightSummary nightSummary;
  final LunarInfo lunarInfo;
  final DateTime darkWindowStart;
  final DateTime darkWindowEnd;
  final bool usingNauticalFallback;
  final String moonInterferenceLabelPl;
  final List<PlannedSessionTarget> targets;

  Duration get darkWindowDuration {
    final d = darkWindowEnd.difference(darkWindowStart);
    return d.isNegative ? Duration.zero : d;
  }
}

/// Pure-Dart intelligent observing session planner.
/// Scores catalog objects + planets (`0..100`) against active optics, Moon
/// separation/phase, Bortle sky class, and altitude, then orders them
/// chronologically (west-setting -> culminating -> morning-rising).
class SessionPlanner {
  const SessionPlanner._();

  /// Spherical angular separation in degrees `[0, 180]` between two equatorial
  /// coordinates.
  static double angularSeparationDeg(EquatorialCoords a, EquatorialCoords b) {
    final ra1 = AstroTime.degToRad(a.raHours * 15.0);
    final dec1 = AstroTime.degToRad(a.decDegrees);
    final ra2 = AstroTime.degToRad(b.raHours * 15.0);
    final dec2 = AstroTime.degToRad(b.decDegrees);

    final cosSep = (math.sin(dec1) * math.sin(dec2) +
            math.cos(dec1) * math.cos(dec2) * math.cos(ra1 - ra2))
        .clamp(-1.0, 1.0);
    return AstroTime.radToDeg(math.acos(cosSep));
  }

  /// Generates a scored, chronologically ordered [SessionPlan] for the
  /// observing night containing [referenceTime].
  static SessionPlan generatePlan({
    required List<AstroCatalogTarget> candidates,
    required DateTime referenceTime,
    required double latDeg,
    required double lonDeg,
    required int bortleClass,
    required OpticsResult optics,
    required SessionMode mode,
    HorizonProfile? horizonProfile,
    int maxTargets = 15,
  }) {
    final night = SolarEngine.computeNightSummary(referenceTime, latDeg, lonDeg);
    final lunar = LunarEngine.compute(night.solarMidnight, latDeg, lonDeg);

    // Choose dark window: astronomical night, or nautical twilight during white nights
    var usingNautical = false;
    DateTime darkStart;
    DateTime darkEnd;

    if (!night.isWhiteNight &&
        night.astronomicalNightStart != null &&
        night.astronomicalNightEnd != null) {
      darkStart = night.astronomicalNightStart!;
      darkEnd = night.astronomicalNightEnd!;
    } else if (night.nauticalDusk != null && night.nauticalDawn != null) {
      usingNautical = true;
      darkStart = night.nauticalDusk!;
      darkEnd = night.nauticalDawn!;
    } else {
      usingNautical = true;
      darkStart = night.sunset ?? night.windowStart.add(const Duration(hours: 8));
      darkEnd = night.sunrise ?? night.windowStart.add(const Duration(hours: 16));
    }

    final totalMinutes = darkEnd.difference(darkStart).inMinutes;
    final sampleCount = (totalMinutes ~/ 20).clamp(4, 48);
    final stepMs = totalMinutes > 0
        ? (darkEnd.difference(darkStart).inMilliseconds / sampleCount).round()
        : const Duration(minutes: 20).inMilliseconds;

    final sampleTimes = [
      for (var i = 0; i <= sampleCount; i++)
        darkStart.add(Duration(milliseconds: i * stepMs)),
    ];

    // Reference FOV in arcminutes for active optics + mode
    final refFovArcmin = mode == SessionMode.visual
        ? optics.eyepieceTfovArcmin
        : math.min(optics.sensorFovWidthArcmin, optics.sensorFovHeightArcmin);

    // Bortle limiting visual magnitude for diffuse deep-sky targets
    final bortleDiffuseLimit = _bortleDiffuseMagLimit(bortleClass);
    final moonIllum = lunar.illuminationFraction;
    final moonEq = lunar.equatorial;
    final moonUpAtMidnight = lunar.horizontal.altitudeDeg > 0.0;

    final scored = <PlannedSessionTarget>[];

    for (final target in candidates) {
      if (target.isMoon) continue;

      final mag = target.magnitudeAt(night.solarMidnight);
      final typeLower = target.type.toLowerCase();
      final isDiffuse = typeLower.contains('galaktyka') ||
          typeLower.contains('mgławica') ||
          typeLower.contains('supernowej');
      final isClusterOrStar = typeLower.contains('gromada') ||
          typeLower.contains('gwiazda') ||
          typeLower.contains('asteryzm');
      final isPlanet = target.planet != null;

      // 1. Bortle visibility filter
      final effectiveMagLimit =
          isDiffuse ? bortleDiffuseLimit : bortleDiffuseLimit + 1.8;
      if (!isPlanet && mag > effectiveMagLimit) continue;

      // 2. Sample altitude & local horizon clearance strictly inside the dark window
      var maxAlt = -90.0;
      var peakTime = darkStart;
      var everClearsHorizon = false;
      DateTime? winStart;
      DateTime? winEnd;

      final samples = <({double alt, double horizonAlt})>[];
      for (final t in sampleTimes) {
        final h = target.horizontalAt(t, latDeg, lonDeg);
        final obsAlt = horizonProfile?.altitudeAtAzimuth(h.azimuthDeg) ?? 0.0;
        samples.add((alt: h.altitudeDeg, horizonAlt: obsAlt));
        if (h.altitudeDeg >= obsAlt) {
          everClearsHorizon = true;
          if (h.altitudeDeg > maxAlt) {
            maxAlt = h.altitudeDeg;
            peakTime = t;
          }
        }
      }

      // Skip targets that never clear local horizon obstructions or 20° altitude
      if (!everClearsHorizon || maxAlt < 20.0) continue;

      // Best observing window: span where object is above local horizon AND >= max(20°, maxAlt - 15°)
      final goodThreshold = math.max(20.0, maxAlt - 15.0);
      for (var i = 0; i < sampleTimes.length; i++) {
        final s = samples[i];
        final effectiveMinAlt = math.max(goodThreshold, s.horizonAlt);
        if (s.alt >= effectiveMinAlt) {
          winStart ??= sampleTimes[i];
          winEnd = sampleTimes[i];
        }
      }
      winStart ??= peakTime;
      winEnd ??= peakTime;

      // Ensure at least a 30-minute display span if peak is near boundary
      if (winEnd.difference(winStart).inMinutes < 30) {
        final expandedEnd = winStart.add(const Duration(minutes: 45));
        winEnd = expandedEnd.isAfter(darkEnd) ? darkEnd : expandedEnd;
      }

      // 3. Optics fit score (0..35 pts)
      final fillRatio =
          refFovArcmin > 0 ? target.angularMajorArcmin / refFovArcmin : 0.0;
      final fillPct = (fillRatio * 100.0).clamp(0.1, 999.0);
      double opticsScore;
      if (isPlanet && mode == SessionMode.visual) {
        // Planets thrive on magnification rather than filling a wide eyepiece
        opticsScore = optics.magnification >= 100
            ? 34.0
            : (optics.magnification >= 60 ? 28.0 : 20.0);
      } else if (fillRatio >= 0.15 && fillRatio <= 0.80) {
        // Sweet spot: 15% – 80% of frame!
        final distFromIdeal = (fillRatio - 0.45).abs() / 0.35;
        opticsScore = 35.0 - distFromIdeal * 5.0;
      } else if (fillRatio >= 0.06 && fillRatio < 0.15) {
        opticsScore = 18.0 + ((fillRatio - 0.06) / 0.09) * 11.0;
      } else if (fillRatio > 0.80 && fillRatio <= 1.40) {
        opticsScore = 28.0 - ((fillRatio - 0.80) / 0.60) * 12.0;
      } else if (fillRatio > 1.40 && fillRatio <= 2.50) {
        opticsScore = 14.0 - ((fillRatio - 1.40) / 1.10) * 8.0;
      } else {
        opticsScore = 8.0;
      }

      // 4. Moon separation & phase impact (0..22 pts)
      final objEq = target.equatorialAt(peakTime);
      final moonSep = angularSeparationDeg(objEq, moonEq);
      var moonScore = 22.0;
      if (moonIllum > 0.20) {
        final effectiveIllum = moonUpAtMidnight ? moonIllum : moonIllum * 0.45;
        if (isDiffuse) {
          // Faint galaxies/nebulae penalized heavily when near a bright Moon
          final proximityPenalty =
              moonSep < 60.0 ? ((60.0 - moonSep) / 60.0) * 18.0 : 0.0;
          final skyGlowPenalty = effectiveIllum * 8.0;
          moonScore = (22.0 - proximityPenalty * effectiveIllum - skyGlowPenalty)
              .clamp(2.0, 22.0);
        } else if (isClusterOrStar || isPlanet) {
          // Clusters & planets resist moonlight -> promoted during bright Moon!
          moonScore = moonSep < 20.0 ? 15.0 : 22.0;
        }
      }

      // 5. Brightness & Bortle headroom (0..23 pts)
      final headroom = (effectiveMagLimit - mag).clamp(0.0, 7.0);
      final bortleScore = isPlanet ? 23.0 : (headroom / 7.0) * 23.0;

      // 6. Peak altitude / airmass quality (0..20 pts)
      final altScore = ((maxAlt - 15.0) / 55.0).clamp(0.0, 1.0) * 20.0;

      final totalScore =
          (opticsScore + moonScore + bortleScore + altScore).round().clamp(1, 100);

      // Human-readable Polish rationale
      final String reason;
      if (fillRatio >= 0.15 && fillRatio <= 0.80) {
        reason =
            'Idealny kadr ${fillPct.round()}% • ${moonSep.round()}° od Księżyca';
      } else if (isPlanet) {
        reason =
            'Jasna planeta (${mag.toStringAsFixed(1)} mag) • Max ${maxAlt.round()}°';
      } else if (moonIllum > 0.50 && isClusterOrStar) {
        reason = 'Odporna na blask Księżyca • Max ${maxAlt.round()}°';
      } else {
        reason =
            'Max ${maxAlt.round()}° • Separacja Księżyca ${moonSep.round()}°';
      }

      scored.add(
        PlannedSessionTarget(
          target: target,
          score: totalScore,
          bestWindowStart: winStart,
          bestWindowEnd: winEnd,
          culminationTime: peakTime,
          maxAltitudeDeg: maxAlt,
          moonSeparationDeg: moonSep,
          fovFillPercent: fillPct,
          magnitude: mag,
          reasonPl: reason,
        ),
      );
    }

    // Pick top-scoring candidates, then order chronologically:
    // objects setting earliest in the west first, culminating in the middle,
    // rising toward dawn last.
    scored.sort((a, b) => b.score.compareTo(a.score));
    final selected = scored.take(maxTargets).toList()
      ..sort((a, b) {
        final endCmp = a.bestWindowEnd.compareTo(b.bestWindowEnd);
        if (endCmp != 0) return endCmp;
        return a.culminationTime.compareTo(b.culminationTime);
      });

    final moonPct = lunar.illuminationPercent;
    final interference = moonPct <= 25
        ? 'niski ($moonPct%)'
        : (moonPct <= 60 ? 'umiarkowany ($moonPct%)' : 'wysoki ($moonPct%)');

    return SessionPlan(
      mode: mode,
      nightSummary: night,
      lunarInfo: lunar,
      darkWindowStart: darkStart,
      darkWindowEnd: darkEnd,
      usingNauticalFallback: usingNautical,
      moonInterferenceLabelPl: interference,
      targets: selected,
    );
  }

  static double _bortleDiffuseMagLimit(int bortle) {
    return switch (bortle.clamp(1, 9)) {
      1 => 11.2,
      2 => 10.6,
      3 => 10.0,
      4 => 9.4,
      5 => 8.6,
      6 => 7.6,
      7 => 6.6,
      8 => 5.6,
      _ => 4.8,
    };
  }
}
