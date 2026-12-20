import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/astro_engine/astro_engine.dart';
import '../../core/astro_engine/astro_providers.dart';
import '../../core/theme/app_theme.dart';

class ElevationChartScreen extends ConsumerStatefulWidget {
  const ElevationChartScreen({super.key});

  @override
  ConsumerState<ElevationChartScreen> createState() =>
      _ElevationChartScreenState();
}

class _ElevationChartScreenState extends ConsumerState<ElevationChartScreen> {
  double? _cursorT;
  int _lastHapticStep = -1;

  void _updateCursor(double nextT) {
    final step = (nextT * 48).round();
    if (step != _lastHapticStep) {
      _lastHapticStep = step;
      HapticFeedback.selectionClick();
    }
    setState(() => _cursorT = nextT);
  }

  static const _quickTargets = [
    'JUP',
    'SAT',
    'MAR',
    'VEN',
    'M42',
    'M31',
    'M45',
    'M13',
    'MOON',
  ];

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final textTheme = Theme.of(context).textTheme;

    final targetCode = ref.watch(selectedElevationTargetProvider);
    final target = ref.watch(targetByCodeProvider(targetCode));
    final profile = ref.watch(targetVisibilityProvider(targetCode));
    final night = ref.watch(solarNightSummaryProvider);
    final now = ref.watch(astroClockProvider);
    final location = ref.watch(selectedLocationProvider);
    final horizonProfile = location.horizonProfile;

    final stripCodes = _quickTargets.contains(targetCode)
        ? _quickTargets
        : [targetCode, ..._quickTargets];

    final totalMs =
        profile.windowEnd.difference(profile.windowStart).inMilliseconds;
    final defaultT = (now.difference(profile.windowStart).inMilliseconds /
            totalMs)
        .clamp(0.0, 1.0);
    final cursorT = _cursorT ?? defaultT;

    final sample = profile.sampleAtFraction(cursorT);
    final eq = target.equatorialAt(sample.time);
    final mag = target.formattedMagnitudeAt(sample.time);

    final timeLabels = [
      profile.windowStart,
      profile.windowStart.add(const Duration(hours: 6)),
      profile.windowStart.add(const Duration(hours: 12)),
      profile.windowStart.add(const Duration(hours: 18)),
      profile.windowEnd,
    ];

    return Scaffold(
      appBar: AppBar(
        title: const Text('Efemerydy i Elewacja'),
      ),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 28),
        children: [
          // Target switcher chips
          SizedBox(
            height: 40,
            child: ListView.separated(
              scrollDirection: Axis.horizontal,
              itemCount: stripCodes.length,
              separatorBuilder: (_, __) => const SizedBox(width: 8),
              itemBuilder: (context, index) {
                final code = stripCodes[index];
                final obj = ref.watch(targetByCodeProvider(code));
                final selected = code == targetCode;
                return FilterChip(
                  selected: selected,
                  onSelected: (_) {
                    ref.read(selectedElevationTargetProvider.notifier).state =
                        code;
                    setState(() => _cursorT = null);
                  },
                  label: Text(
                    obj.planet != null || obj.isMoon
                        ? obj.name
                        : '${obj.code} ${obj.name.split(' ').first}',
                    style: TextStyle(
                      color: selected ? scheme.onPrimary : scheme.onSurface,
                      fontWeight: selected ? FontWeight.w700 : FontWeight.w600,
                    ),
                  ),
                );
              },
            ),
          ),
          const SizedBox(height: 14),

          // Live readout card
          Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              color: scheme.surfaceContainerHigh,
              borderRadius: GalactiShapes.heroBorderRadius,
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Flexible(
                      child: Text(
                        '${target.name} • ${target.constellation}',
                        style: textTheme.labelMedium,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                    const SizedBox(width: 8),
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 10,
                        vertical: 4,
                      ),
                      decoration: ShapeDecoration(
                        color: scheme.primary,
                        shape: const StadiumBorder(),
                      ),
                      child: Text(
                        AstroTime.formatHm(sample.time),
                        style: GalactiTypography.mono(
                          fontSize: 12,
                          fontWeight: FontWeight.w700,
                          color: scheme.onPrimary,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                Text(
                  sample.coords.format(),
                  style: GalactiTypography.mono(
                    fontSize: 22,
                    fontWeight: FontWeight.w700,
                    color: scheme.onSurface,
                  ),
                ),
                const SizedBox(height: 6),
                Builder(
                  builder: (context) {
                    final obsAlt = horizonProfile
                        .altitudeAtAzimuth(sample.coords.azimuthDeg);
                    final blocked = !horizonProfile.isFlat &&
                        sample.coords.altitudeDeg > 0 &&
                        sample.coords.altitudeDeg < obsAlt;
                    return Text(
                      blocked
                          ? 'Kierunek ${sample.coords.compassDirection} • Zasłonięty przez horyzont (${obsAlt.toStringAsFixed(0)}°)'
                          : 'Kierunek ${sample.coords.compassDirection} • Przesuń palcem po wykresie (24h)',
                      style: textTheme.bodySmall?.copyWith(
                        color: blocked ? scheme.primary : null,
                      ),
                    );
                  },
                ),
              ],
            ),
          ),
          const SizedBox(height: 14),

          // Interactive Chart Card
          Container(
            padding: const EdgeInsets.all(18),
            decoration: BoxDecoration(
              color: scheme.surfaceContainer,
              borderRadius: GalactiShapes.heroBorderRadius,
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text('Krzywa wysokości (0° – 90°)', style: textTheme.labelMedium),
                    Text(
                      'Max ${profile.maxAltitudeDeg.toStringAsFixed(1)}° (${AstroTime.formatHm(profile.culminationTime)})',
                      style: GalactiTypography.mono(
                        fontSize: 11,
                        color: scheme.primary,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 14),
                LayoutBuilder(
                  builder: (context, constraints) {
                    return GestureDetector(
                      onHorizontalDragUpdate: (d) {
                        _updateCursor(
                          (d.localPosition.dx / constraints.maxWidth)
                              .clamp(0.0, 1.0),
                        );
                      },
                      onTapDown: (d) {
                        _updateCursor(
                          (d.localPosition.dx / constraints.maxWidth)
                              .clamp(0.0, 1.0),
                        );
                      },
                      child: SizedBox(
                        height: 230,
                        width: double.infinity,
                        child: CustomPaint(
                          painter: _ElevationChartPainter(
                            scheme: scheme,
                            profile: profile,
                            night: night,
                            cursorT: cursorT,
                            horizonProfile: horizonProfile,
                          ),
                        ),
                      ),
                    );
                  },
                ),
                const SizedBox(height: 10),
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    for (final dt in timeLabels)
                      Text(
                        AstroTime.formatHm(dt),
                        style: GalactiTypography.mono(
                          fontSize: 11,
                          color: scheme.onSurfaceVariant,
                        ),
                      ),
                  ],
                ),
              ],
            ),
          ),
          const SizedBox(height: 14),

          // Ephemeris key-value list (LIVE)
          Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              color: scheme.surfaceContainer,
              borderRadius: GalactiShapes.cardBorderRadius,
            ),
            child: Column(
              children: [
                _EphemerisRow(
                  label: 'Rektascensja (RA)',
                  value: eq.formatRa(includeSeconds: true),
                ),
                const Divider(height: 24),
                _EphemerisRow(
                  label: 'Deklinacja (Dec)',
                  value: eq.formatDec(includeSeconds: true),
                ),
                const Divider(height: 24),
                _EphemerisRow(
                  label: 'Kulminacja (tranzyt)',
                  value:
                      '${AstroTime.formatHm(profile.culminationTime)} (${profile.maxAltitudeDeg.toStringAsFixed(1)}°)',
                ),
                const Divider(height: 24),
                _EphemerisRow(
                  label: 'Wschód / Zachód',
                  value: profile.isCircumpolar
                      ? 'Okołobiegunowy (zawsze > 0°)'
                      : (profile.neverRises
                          ? 'Pod horyzontem'
                          : '${AstroTime.formatHm(profile.riseTime)} / ${AstroTime.formatHm(profile.setTime)}'),
                ),
                const Divider(height: 24),
                _EphemerisRow(
                  label: 'Jasność / Rozmiar',
                  value:
                      '$mag • ${target.angularMajorArcmin.toStringAsFixed(target.angularMajorArcmin < 2 ? 2 : 1)}\'',
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _EphemerisRow extends StatelessWidget {
  const _EphemerisRow({required this.label, required this.value});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final textTheme = Theme.of(context).textTheme;
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Text(label, style: textTheme.bodyMedium),
        const SizedBox(width: 12),
        Flexible(
          child: Text(
            value,
            textAlign: TextAlign.end,
            style: GalactiTypography.mono(
              fontSize: 13,
              fontWeight: FontWeight.w600,
              color: scheme.onSurface,
            ),
          ),
        ),
      ],
    );
  }
}

class _ElevationChartPainter extends CustomPainter {
  _ElevationChartPainter({
    required this.scheme,
    required this.profile,
    required this.night,
    required this.cursorT,
    required this.horizonProfile,
  });

  final ColorScheme scheme;
  final VisibilityProfile profile;
  final SolarNightSummary night;
  final double cursorT;
  final HorizonProfile horizonProfile;

  @override
  void paint(Canvas canvas, Size size) {
    final chartH = size.height - 14;
    final totalMs =
        profile.windowEnd.difference(profile.windowStart).inMilliseconds;

    double xOf(DateTime? dt, double fallback) {
      if (dt == null || totalMs <= 0) return fallback * size.width;
      final frac =
          (dt.difference(profile.windowStart).inMilliseconds / totalMs)
              .clamp(0.0, 1.0);
      return frac * size.width;
    }

    // Background twilight shading
    // Daylight zones (left before sunset, right after sunrise)
    final xSunset = xOf(night.sunset, 0.25);
    final xSunrise = xOf(night.sunrise, 0.75);
    final xAstroStart = xOf(night.astronomicalNightStart, xSunset);
    final xAstroEnd = xOf(night.astronomicalNightEnd, xSunrise);

    final dayPaint = Paint()
      ..color = scheme.surfaceContainerHigh.withValues(alpha: 0.72);
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        Rect.fromLTRB(0, 0, xSunset, chartH),
        const Radius.circular(10),
      ),
      dayPaint,
    );
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        Rect.fromLTRB(xSunrise, 0, size.width, chartH),
        const Radius.circular(10),
      ),
      dayPaint,
    );

    // Twilight transition bands
    final twilightPaint = Paint()
      ..color = scheme.surfaceContainerHigh.withValues(alpha: 0.35);
    if (xAstroStart > xSunset) {
      canvas.drawRect(
        Rect.fromLTRB(xSunset, 0, xAstroStart, chartH),
        twilightPaint,
      );
    }
    if (xSunrise > xAstroEnd) {
      canvas.drawRect(
        Rect.fromLTRB(xAstroEnd, 0, xSunrise, chartH),
        twilightPaint,
      );
    }

    // Deep astronomical night floor
    if (!night.isWhiteNight && xAstroEnd > xAstroStart) {
      canvas.drawRect(
        Rect.fromLTRB(xAstroStart, 0, xAstroEnd, chartH),
        Paint()..color = scheme.surfaceContainerLowest.withValues(alpha: 0.6),
      );
    }

    // Horizontal altitude guides (30°, 60°) & horizon (0°)
    final guidePaint = Paint()
      ..color = scheme.outlineVariant
      ..strokeWidth = 1;
    for (final deg in [30.0, 60.0]) {
      final y = chartH * (1 - deg / 90.0);
      canvas.drawLine(Offset(0, y), Offset(size.width, y), guidePaint);
    }
    canvas.drawLine(
      Offset(0, chartH),
      Offset(size.width, chartH),
      Paint()
        ..color = scheme.onSurfaceVariant
        ..strokeWidth = 1.5,
    );

    // Local horizon obstruction silhouette (trees, buildings, mountains)
    if (!horizonProfile.isFlat && profile.samples.length >= 2) {
      final maskFill = Path()..moveTo(0, chartH);
      final maskOutline = Path();
      for (var i = 0; i < profile.samples.length; i++) {
        final s = profile.samples[i];
        final x = (i / (profile.samples.length - 1)) * size.width;
        final obsAlt = horizonProfile.altitudeAtAzimuth(s.coords.azimuthDeg);
        final y = chartH * (1.0 - (obsAlt / 90.0));
        maskFill.lineTo(x, y);
        if (i == 0) {
          maskOutline.moveTo(x, y);
        } else {
          maskOutline.lineTo(x, y);
        }
      }
      maskFill.lineTo(size.width, chartH);
      maskFill.close();

      canvas.drawPath(
        maskFill,
        Paint()..color = scheme.surfaceContainerLowest.withValues(alpha: 0.72),
      );
      canvas.drawPath(
        maskOutline,
        Paint()
          ..color = scheme.onSurfaceVariant.withValues(alpha: 0.55)
          ..style = PaintingStyle.stroke
          ..strokeWidth = 1.3,
      );
    }

    // Real elevation curve (clipped above horizon)
    canvas.save();
    canvas.clipRect(Rect.fromLTWH(0, 0, size.width, chartH + 2));

    final path = Path();
    for (var i = 0; i < profile.samples.length; i++) {
      final s = profile.samples[i];
      final x = (i / (profile.samples.length - 1)) * size.width;
      final y = chartH * (1 - (s.coords.altitudeDeg / 90.0));
      if (i == 0) {
        path.moveTo(x, y);
      } else {
        path.lineTo(x, y);
      }
    }
    canvas.drawPath(
      path,
      Paint()
        ..color = scheme.primary
        ..style = PaintingStyle.stroke
        ..strokeWidth = 2.6
        ..strokeCap = StrokeCap.round
        ..strokeJoin = StrokeJoin.round,
    );

    // Culmination dot
    if (profile.maxAltitudeDeg > 0) {
      final peakX = xOf(profile.culminationTime, 0.5);
      final peakY = chartH * (1 - (profile.maxAltitudeDeg / 90.0));
      canvas.drawCircle(
        Offset(peakX, peakY),
        4,
        Paint()..color = scheme.onSurfaceVariant,
      );
    }
    canvas.restore();

    // Interactive crosshair
    final sample = profile.sampleAtFraction(cursorT);
    final cx = cursorT * size.width;
    final cy = (chartH * (1 - (sample.coords.altitudeDeg / 90.0)))
        .clamp(4.0, chartH);

    canvas.drawLine(
      Offset(cx, 0),
      Offset(cx, chartH),
      Paint()
        ..color = scheme.onSurface.withValues(alpha: 0.5)
        ..strokeWidth = 1.2,
    );
    canvas.drawCircle(Offset(cx, cy), 8, Paint()..color = scheme.surface);
    canvas.drawCircle(Offset(cx, cy), 5.5, Paint()..color = scheme.primary);
  }

  @override
  bool shouldRepaint(covariant _ElevationChartPainter oldDelegate) {
    return oldDelegate.scheme != scheme ||
        oldDelegate.cursorT != cursorT ||
        oldDelegate.profile.culminationTime != profile.culminationTime ||
        oldDelegate.horizonProfile != horizonProfile;
  }
}
