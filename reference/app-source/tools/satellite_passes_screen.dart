import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/astro_engine/astro_engine.dart';
import '../../core/astro_engine/astro_providers.dart';
import '../../core/network/notification_service.dart';
import '../../core/theme/app_theme.dart';
import 'data/satellite_repository.dart';
import 'sky_map_screen.dart';

enum _SatFilter { all, iss, tiangong, other }

class SatellitePassesScreen extends ConsumerStatefulWidget {
  const SatellitePassesScreen({super.key});

  @override
  ConsumerState<SatellitePassesScreen> createState() =>
      _SatellitePassesScreenState();
}

class _SatellitePassesScreenState extends ConsumerState<SatellitePassesScreen> {
  _SatFilter _filter = _SatFilter.all;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final textTheme = Theme.of(context).textTheme;
    final location = ref.watch(selectedLocationProvider);
    final tlesAsync = ref.watch(satelliteTlesProvider);
    final allPasses = ref.watch(visibleSatellitePassesProvider);
    final reminders = ref.watch(satellitePassRemindersProvider);

    final filtered = allPasses.where((p) {
      switch (_filter) {
        case _SatFilter.all:
          return true;
        case _SatFilter.iss:
          return p.noradId == 25544;
        case _SatFilter.tiangong:
          return p.noradId == 48274;
        case _SatFilter.other:
          return p.noradId != 25544 && p.noradId != 48274;
      }
    }).toList();

    final cached = tlesAsync.valueOrNull;
    final tleCount = cached?.data.length ?? 0;

    return Scaffold(
      appBar: AppBar(
        title: const Text('Przeloty ISS i satelitów'),
        actions: [
          IconButton(
            tooltip: 'Odśwież dane TLE',
            onPressed: () {
              HapticFeedback.selectionClick();
              refreshSatelliteTles(ref);
            },
            icon: const Icon(Icons.refresh_rounded),
          ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: () => refreshSatelliteTles(ref),
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 32),
          children: [
            // SUMMARY HERO CARD
            Container(
              padding: const EdgeInsets.all(20),
              decoration: BoxDecoration(
                color: scheme.surfaceContainer,
                borderRadius: GalactiShapes.heroBorderRadius,
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Container(
                        width: 44,
                        height: 44,
                        decoration: BoxDecoration(
                          color: scheme.surfaceContainerHigh,
                          borderRadius: BorderRadius.circular(14),
                        ),
                        child: Icon(
                          Icons.satellite_alt_rounded,
                          color: scheme.primary,
                          size: 22,
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              'Prognoza 7-dniowa (SGP4 offline)',
                              style: textTheme.titleMedium,
                            ),
                            const SizedBox(height: 2),
                            Text(
                              '${location.name} • ${location.coordsLabel}',
                              style: textTheme.bodySmall,
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 16),
                  Row(
                    children: [
                      Expanded(
                        child: _MetricPill(
                          label: 'WIDOCZNE PRZELOTY',
                          value: '${allPasses.length}',
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: _MetricPill(
                          label: 'OBIEKTY TLE',
                          value: '$tleCount stacji',
                        ),
                      ),
                    ],
                  ),
                  if (cached != null) ...[
                    const SizedBox(height: 12),
                    Text(
                      cached.networkError ??
                          'CelesTrak TLE (${cached.fromCache ? "cache offline" : "świeże"}) • '
                              'zaktualizowano ${_formatTime(cached.updatedAt.toLocal())}',
                      style: textTheme.bodySmall,
                    ),
                  ],
                ],
              ),
            ),
            const SizedBox(height: 14),

            // FILTER CHIPS
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(
                children: [
                  _buildFilterChip(
                    context,
                    label: 'Wszystkie (${allPasses.length})',
                    filter: _SatFilter.all,
                  ),
                  const SizedBox(width: 8),
                  _buildFilterChip(
                    context,
                    label: 'ISS',
                    filter: _SatFilter.iss,
                  ),
                  const SizedBox(width: 8),
                  _buildFilterChip(
                    context,
                    label: 'Tiangong',
                    filter: _SatFilter.tiangong,
                  ),
                  const SizedBox(width: 8),
                  _buildFilterChip(
                    context,
                    label: 'Inne stacje',
                    filter: _SatFilter.other,
                  ),
                ],
              ),
            ),
            const SizedBox(height: 16),

            if (filtered.isEmpty)
              Container(
                padding: const EdgeInsets.all(24),
                decoration: BoxDecoration(
                  color: scheme.surfaceContainer,
                  borderRadius: GalactiShapes.cardBorderRadius,
                ),
                child: Column(
                  children: [
                    Icon(
                      Icons.nights_stay_rounded,
                      size: 36,
                      color: scheme.onSurfaceVariant,
                    ),
                    const SizedBox(height: 12),
                    Text(
                      'Brak widocznych przelotów',
                      style: textTheme.titleMedium,
                    ),
                    const SizedBox(height: 6),
                    Text(
                      'W najbliższych 7 dniach dla wybranego filtra i lokalizacji nie ma oświetlonych przelotów powyżej 10° nad horyzontem.',
                      style: textTheme.bodySmall,
                      textAlign: TextAlign.center,
                    ),
                  ],
                ),
              )
            else
              ...filtered.map(
                (pass) => Padding(
                  padding: const EdgeInsets.only(bottom: 12),
                  child: _SatellitePassCard(
                    pass: pass,
                    reminderActive: reminders.contains(pass.id),
                    onToggleReminder: () async {
                      HapticFeedback.selectionClick();
                      final msg = await ref
                          .read(satellitePassRemindersProvider.notifier)
                          .toggle(
                            passId: pass.id,
                            satelliteName: pass.shortLabel,
                            maxAltDeg: pass.maxAltitudeDeg,
                            startUtc: pass.startTimeUtc,
                          );
                      if (!context.mounted) return;
                      ScaffoldMessenger.of(context).showSnackBar(
                        SnackBar(content: Text(msg)),
                      );
                    },
                    onShowOnSkyMap: () {
                      HapticFeedback.selectionClick();
                      ref.read(selectedSkyMapPassProvider.notifier).state =
                          pass;
                      Navigator.of(context).push(
                        MaterialPageRoute<void>(
                          builder: (_) => const SkyMapScreen(),
                        ),
                      );
                    },
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }

  Widget _buildFilterChip(
    BuildContext context, {
    required String label,
    required _SatFilter filter,
  }) {
    final scheme = Theme.of(context).colorScheme;
    final selected = _filter == filter;
    return FilterChip(
      selected: selected,
      showCheckmark: false,
      label: Text(
        label,
        style: TextStyle(
          color: selected ? scheme.onPrimary : scheme.onSurface,
          fontWeight: FontWeight.w600,
          fontSize: 13,
        ),
      ),
      onSelected: (_) {
        HapticFeedback.selectionClick();
        setState(() => _filter = filter);
      },
    );
  }

  String _formatTime(DateTime local) {
    final h = local.hour.toString().padLeft(2, '0');
    final m = local.minute.toString().padLeft(2, '0');
    return '$h:$m';
  }
}

class _MetricPill extends StatelessWidget {
  const _MetricPill({required this.label, required this.value});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final textTheme = Theme.of(context).textTheme;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
      decoration: BoxDecoration(
        color: scheme.surfaceContainerLow,
        borderRadius: BorderRadius.circular(18),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(label, style: textTheme.labelSmall),
          const SizedBox(height: 2),
          Text(
            value,
            style: GalactiTypography.mono(
              fontSize: 16,
              fontWeight: FontWeight.w700,
              color: scheme.onSurface,
            ),
          ),
        ],
      ),
    );
  }
}

class _SatellitePassCard extends StatelessWidget {
  const _SatellitePassCard({
    required this.pass,
    required this.reminderActive,
    required this.onToggleReminder,
    required this.onShowOnSkyMap,
  });

  final SatellitePass pass;
  final bool reminderActive;
  final VoidCallback onToggleReminder;
  final VoidCallback onShowOnSkyMap;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final textTheme = Theme.of(context).textTheme;

    final startLocal = pass.startTimeUtc.toLocal();
    final maxLocal = pass.culminationTimeUtc.toLocal();
    final endLocal = pass.endTimeUtc.toLocal();
    final durMin = pass.duration.inMinutes;
    final durSec = pass.duration.inSeconds % 60;

    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: scheme.surfaceContainer,
        borderRadius: GalactiShapes.cardBorderRadius,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Header: Badge + Name + Mag + Max Alt
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                padding:
                    const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                decoration: BoxDecoration(
                  color: pass.noradId == 25544
                      ? scheme.primary
                      : scheme.surfaceContainerHigh,
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Text(
                  pass.shortLabel,
                  style: GalactiTypography.mono(
                    fontSize: 12,
                    fontWeight: FontWeight.w700,
                    color: pass.noradId == 25544
                        ? scheme.onPrimary
                        : scheme.onSurface,
                  ),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      _formatPolishDate(startLocal),
                      style: textTheme.titleSmall,
                    ),
                    const SizedBox(height: 2),
                    Text(
                      '${pass.directionSummary} • ${durMin}m ${durSec.toString().padLeft(2, '0')}s',
                      style: textTheme.bodySmall,
                    ),
                  ],
                ),
              ),
              Column(
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  Text(
                    '${pass.maxAltitudeDeg.toStringAsFixed(0)}°',
                    style: GalactiTypography.mono(
                      fontSize: 22,
                      fontWeight: FontWeight.w700,
                      color: scheme.primary,
                    ),
                  ),
                  Text(
                    '${pass.estimatedMagnitude.toStringAsFixed(1)} mag',
                    style: GalactiTypography.mono(
                      fontSize: 11,
                      fontWeight: FontWeight.w600,
                      color: scheme.onSurfaceVariant,
                    ),
                  ),
                ],
              ),
            ],
          ),
          const SizedBox(height: 14),

          // Elevation arc painter
          Container(
            height: 76,
            width: double.infinity,
            padding: const EdgeInsets.fromLTRB(12, 10, 12, 8),
            decoration: BoxDecoration(
              color: scheme.surfaceContainerLow,
              borderRadius: BorderRadius.circular(18),
            ),
            child: CustomPaint(
              painter: _PassElevationArcPainter(
                pass: pass,
                scheme: scheme,
              ),
            ),
          ),
          const SizedBox(height: 12),

          // Start / Max / End timestamps
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              _TimeStampCol(
                label: 'START',
                time: _fmtHm(startLocal),
                sub: pass.startCoords.compassDirection,
              ),
              _TimeStampCol(
                label: 'KULMINACJA',
                time: _fmtHm(maxLocal),
                sub: 'Alt ${pass.maxAltitudeDeg.toStringAsFixed(0)}°',
                highlight: true,
              ),
              _TimeStampCol(
                label: pass.entersShadow ? 'CIEŃ ZIEMI' : 'KONIEC',
                time: _fmtHm(endLocal),
                sub: pass.endCoords.compassDirection,
                alignEnd: true,
              ),
            ],
          ),
          const SizedBox(height: 14),

          // Actions: Show on SkyMap + T-10m Reminder
          Row(
            children: [
              Expanded(
                child: FilledButton.tonalIcon(
                  onPressed: onShowOnSkyMap,
                  style: FilledButton.styleFrom(
                    shape: const StadiumBorder(),
                    backgroundColor: scheme.surfaceContainerHigh,
                    foregroundColor: scheme.onSurface,
                    padding: const EdgeInsets.symmetric(vertical: 12),
                  ),
                  icon: const Icon(Icons.explore_rounded, size: 18),
                  label: const Text('Mapa Nieba'),
                ),
              ),
              const SizedBox(width: 10),
              FilledButton.icon(
                onPressed: onToggleReminder,
                style: FilledButton.styleFrom(
                  shape: const StadiumBorder(),
                  backgroundColor: reminderActive
                      ? scheme.primary
                      : scheme.surfaceContainerHigh,
                  foregroundColor:
                      reminderActive ? scheme.onPrimary : scheme.onSurface,
                  padding: const EdgeInsets.symmetric(
                    horizontal: 16,
                    vertical: 12,
                  ),
                ),
                icon: Icon(
                  reminderActive
                      ? Icons.notifications_active_rounded
                      : Icons.notifications_none_rounded,
                  size: 18,
                ),
                label: const Text('T-10m'),
              ),
            ],
          ),
        ],
      ),
    );
  }

  static String _fmtHm(DateTime dt) {
    final h = dt.hour.toString().padLeft(2, '0');
    final m = dt.minute.toString().padLeft(2, '0');
    return '$h:$m';
  }

  static String _formatPolishDate(DateTime dt) {
    final now = DateTime.now();
    final today = DateTime(now.year, now.month, now.day);
    final target = DateTime(dt.year, dt.month, dt.day);
    final diff = target.difference(today).inDays;
    final dayStr = '${dt.day.toString().padLeft(2, '0')}.${dt.month.toString().padLeft(2, '0')}';
    if (diff == 0) return 'Dziś • $dayStr';
    if (diff == 1) return 'Jutro • $dayStr';
    const weekdays = ['Pon', 'Wt', 'Śr', 'Czw', 'Pt', 'Sob', 'Nd'];
    return '${weekdays[dt.weekday - 1]} • $dayStr';
  }
}

class _TimeStampCol extends StatelessWidget {
  const _TimeStampCol({
    required this.label,
    required this.time,
    required this.sub,
    this.highlight = false,
    this.alignEnd = false,
  });

  final String label;
  final String time;
  final String sub;
  final bool highlight;
  final bool alignEnd;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final textTheme = Theme.of(context).textTheme;
    return Column(
      crossAxisAlignment: alignEnd
          ? CrossAxisAlignment.end
          : (highlight ? CrossAxisAlignment.center : CrossAxisAlignment.start),
      children: [
        Text(label, style: textTheme.labelSmall),
        const SizedBox(height: 2),
        Text(
          time,
          style: GalactiTypography.mono(
            fontSize: 15,
            fontWeight: FontWeight.w700,
            color: highlight ? scheme.primary : scheme.onSurface,
          ),
        ),
        Text(sub, style: textTheme.bodySmall),
      ],
    );
  }
}

class _PassElevationArcPainter extends CustomPainter {
  const _PassElevationArcPainter({
    required this.pass,
    required this.scheme,
  });

  final SatellitePass pass;
  final ColorScheme scheme;

  @override
  void paint(Canvas canvas, Size size) {
    final pts = pass.trajectory;
    if (pts.length < 2) return;

    final horizonY = size.height - 6;
    final topY = 8.0;
    final usableH = horizonY - topY;

    // Horizon baseline
    final basePaint = Paint()
      ..color = scheme.onSurfaceVariant.withValues(alpha: 0.25)
      ..strokeWidth = 1.0;
    canvas.drawLine(
      Offset(0, horizonY),
      Offset(size.width, horizonY),
      basePaint,
    );

    // 45° guide line
    final midY = horizonY - usableH * 0.5;
    final guidePaint = Paint()
      ..color = scheme.onSurfaceVariant.withValues(alpha: 0.14)
      ..strokeWidth = 1.0;
    canvas.drawLine(Offset(0, midY), Offset(size.width, midY), guidePaint);

    final sunlitPaint = Paint()
      ..color = scheme.primary
      ..strokeWidth = 2.6
      ..strokeCap = StrokeCap.round
      ..style = PaintingStyle.stroke;

    final shadowPaint = Paint()
      ..color = scheme.onSurfaceVariant.withValues(alpha: 0.65)
      ..strokeWidth = 1.8
      ..strokeCap = StrokeCap.round
      ..style = PaintingStyle.stroke;

    final totalMs = math.max(
      1,
      pts.last.timeUtc.difference(pts.first.timeUtc).inMilliseconds,
    );

    Offset toOffset(SatellitePassPoint p) {
      final fracX = p.timeUtc.difference(pts.first.timeUtc).inMilliseconds /
          totalMs;
      final fracY = (p.coords.altitudeDeg.clamp(0.0, 90.0)) / 90.0;
      return Offset(fracX * size.width, horizonY - fracY * usableH);
    }

    Offset? peakOffset;
    var peakAlt = -1.0;

    for (var i = 0; i < pts.length - 1; i++) {
      final a = pts[i];
      final b = pts[i + 1];
      final oa = toOffset(a);
      final ob = toOffset(b);

      if (a.coords.altitudeDeg > peakAlt) {
        peakAlt = a.coords.altitudeDeg;
        peakOffset = oa;
      }

      if (a.isSunlit && b.isSunlit) {
        canvas.drawLine(oa, ob, sunlitPaint);
      } else {
        _drawDashedSegment(canvas, oa, ob, shadowPaint);
      }
    }

    if (peakOffset != null) {
      canvas.drawCircle(
        peakOffset,
        4.0,
        Paint()..color = scheme.primary,
      );
    }
  }

  void _drawDashedSegment(Canvas canvas, Offset a, Offset b, Paint paint) {
    final dist = (b - a).distance;
    if (dist < 1) return;
    const dash = 4.0;
    const gap = 3.0;
    final dx = (b.dx - a.dx) / dist;
    final dy = (b.dy - a.dy) / dist;
    var drawn = 0.0;
    while (drawn < dist) {
      final end = math.min(drawn + dash, dist);
      canvas.drawLine(
        Offset(a.dx + dx * drawn, a.dy + dy * drawn),
        Offset(a.dx + dx * end, a.dy + dy * end),
        paint,
      );
      drawn += dash + gap;
    }
  }

  @override
  bool shouldRepaint(covariant _PassElevationArcPainter oldDelegate) =>
      oldDelegate.pass.id != pass.id || oldDelegate.scheme != scheme;
}
