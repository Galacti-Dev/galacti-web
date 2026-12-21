import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/astro_engine/astro_engine.dart';
import '../../core/astro_engine/astro_providers.dart';
import '../../core/theme/app_theme.dart';
import 'data/satellite_repository.dart';
import 'elevation_chart_screen.dart';
import 'fov_simulator_screen.dart';

class _SkyMapObject {
  const _SkyMapObject({
    required this.id,
    required this.label,
    required this.subtitle,
    required this.horizontal,
    required this.magnitude,
    required this.kind,
    this.catalogCode,
  });

  final String id;
  final String label;
  final String subtitle;
  final HorizontalCoords horizontal;
  final double magnitude;
  final _SkyObjectKind kind;
  final String? catalogCode;
}

enum _SkyObjectKind { sun, moon, planet, messier }

class SkyMapScreen extends ConsumerStatefulWidget {
  const SkyMapScreen({super.key});

  @override
  ConsumerState<SkyMapScreen> createState() => _SkyMapScreenState();
}

class _SkyMapScreenState extends ConsumerState<SkyMapScreen> {
  double _timeOffsetMinutes = 0.0; // -720 .. +720 (+/- 12h)
  double _zoom = 1.0;
  double _rotationRad = 0.0;
  Offset _panOffset = Offset.zero;

  double _baseZoom = 1.0;
  double _baseRotation = 0.0;
  Offset _lastFocal = Offset.zero;

  bool _showConstellations = true;
  bool _showMessier = true;
  String? _selectedObjectId;

  @override
  void initState() {
    super.initState();
    final pass = ref.read(selectedSkyMapPassProvider);
    if (pass != null) {
      final baseNow = ref.read(astroClockProvider);
      final diffMin =
          pass.culminationTimeUtc.difference(baseNow).inMinutes.toDouble();
      if (diffMin.abs() <= 720.0) {
        _timeOffsetMinutes = diffMin;
      }
    }
  }

  static const _mapMessierCodes = [
    'M31',
    'M42',
    'M45',
    'M13',
    'M57',
    'M81',
    'M1',
    'M27',
    'M44',
    'M51',
    'C14',
  ];

  /// Stereographic sky dome projection (Zenith at center, Horizon at radius).
  /// Looking up: N = top, E = left, S = bottom, W = right.
  Offset _project(
    HorizontalCoords coords,
    Offset center,
    double radius,
  ) {
    final altClamped = coords.altitudeDeg.clamp(0.0, 90.0);
    final r = radius * math.tan(AstroTime.degToRad((90.0 - altClamped) / 2.0));
    final azRad = AstroTime.degToRad(coords.azimuthDeg);
    final angle = -math.pi / 2.0 - azRad + _rotationRad;
    return Offset(
      center.dx + r * math.cos(angle),
      center.dy + r * math.sin(angle),
    );
  }

  List<_SkyMapObject> _buildSkyObjects(
    DateTime displayTime,
    double lat,
    double lon,
  ) {
    final list = <_SkyMapObject>[];

    // 1. Sun
    final sunH = SolarEngine.sunHorizontal(displayTime, lat, lon);
    if (sunH.altitudeDeg >= -1.0) {
      list.add(
        _SkyMapObject(
          id: 'SUN',
          label: 'Słońce',
          subtitle: 'Gwiazda dzienna',
          horizontal: sunH,
          magnitude: -26.7,
          kind: _SkyObjectKind.sun,
        ),
      );
    }

    // 2. Moon
    final lunar = LunarEngine.compute(displayTime, lat, lon);
    if (lunar.horizontal.altitudeDeg >= 0.0) {
      list.add(
        _SkyMapObject(
          id: 'MOON',
          label: 'Księżyc (${lunar.illuminationPercent}%)',
          subtitle: lunar.phaseNamePl,
          horizontal: lunar.horizontal,
          magnitude: -11.5,
          kind: _SkyObjectKind.moon,
          catalogCode: 'MOON',
        ),
      );
    }

    // 3. Planets
    final planets = EphemerisEngine.allPlanets(displayTime, lat, lon);
    for (final p in planets) {
      if (p.horizontal.altitudeDeg >= 0.0) {
        list.add(
          _SkyMapObject(
            id: p.planet.code,
            label: p.planet.namePl,
            subtitle: 'Planeta • ${p.distanceAu.toStringAsFixed(2)} AU',
            horizontal: p.horizontal,
            magnitude: p.approxMagnitude,
            kind: _SkyObjectKind.planet,
            catalogCode: p.planet.code,
          ),
        );
      }
    }

    // 4. Key Messier / Caldwell objects
    if (_showMessier) {
      for (final code in _mapMessierCodes) {
        final target = ref.read(targetByCodeProvider(code));
        final h = target.horizontalAt(displayTime, lat, lon);
        if (h.altitudeDeg >= 2.0) {
          list.add(
            _SkyMapObject(
              id: target.code,
              label: '${target.code} ${target.name}',
              subtitle: '${target.type} • ${target.constellation}',
              horizontal: h,
              magnitude: target.magnitudeAt(displayTime),
              kind: _SkyObjectKind.messier,
              catalogCode: target.code,
            ),
          );
        }
      }
    }

    return list;
  }

  void _handleTap(
    TapUpDetails details,
    Size canvasSize,
    List<_SkyMapObject> objects,
  ) {
    final center = Offset(canvasSize.width / 2, canvasSize.height / 2) + _panOffset;
    final radius = (math.min(canvasSize.width, canvasSize.height) * 0.42) * _zoom;

    _SkyMapObject? best;
    var bestDist = 30.0; // generous touch hit radius

    for (final obj in objects) {
      final pos = _project(obj.horizontal, center, radius);
      final d = (pos - details.localPosition).distance;
      if (d < bestDist) {
        bestDist = d;
        best = obj;
      }
    }

    setState(() {
      _selectedObjectId = best?.id;
    });
  }

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final textTheme = Theme.of(context).textTheme;

    final location = ref.watch(selectedLocationProvider);
    final baseNow = ref.watch(astroClockProvider);
    final activePass = ref.watch(selectedSkyMapPassProvider);
    final radiantOverlay = ref.watch(selectedSkyMapRadiantProvider);
    final anchorTime = radiantOverlay != null
        ? radiantOverlay.peakDateUtc.toLocal()
        : baseNow;
    final displayTime =
        anchorTime.add(Duration(minutes: _timeOffsetMinutes.round()));
    final objects = _buildSkyObjects(
      displayTime,
      location.latitude,
      location.longitude,
    );

    final selectedObj = _selectedObjectId == null
        ? null
        : objects.where((o) => o.id == _selectedObjectId).firstOrNull;

    final offsetHours = _timeOffsetMinutes / 60.0;
    final offsetLabel = _timeOffsetMinutes.abs() < 1
        ? 'Na żywo'
        : '${offsetHours >= 0 ? '+' : ''}${offsetHours.toStringAsFixed(1)}h';

    return Scaffold(
      appBar: AppBar(
        title: const Text('Mapa Nieba'),
        actions: [
          IconButton(
            tooltip: 'Resetuj widok mapy',
            onPressed: () => setState(() {
              _zoom = 1.0;
              _rotationRad = 0.0;
              _panOffset = Offset.zero;
            }),
            icon: const Icon(Icons.explore_outlined),
          ),
        ],
      ),
      body: Column(
        children: [
          // Interactive Planisphere Canvas
          Expanded(
            child: Container(
              width: double.infinity,
              color: scheme.surfaceContainerLowest,
              child: LayoutBuilder(
                builder: (context, constraints) {
                  final size =
                      Size(constraints.maxWidth, constraints.maxHeight);
                  return Stack(
                    children: [
                      GestureDetector(
                        onScaleStart: (d) {
                          _baseZoom = _zoom;
                          _baseRotation = _rotationRad;
                          _lastFocal = d.localFocalPoint;
                        },
                        onScaleUpdate: (d) {
                          setState(() {
                            _zoom = (_baseZoom * d.scale).clamp(0.85, 3.5);
                            _rotationRad = _baseRotation + d.rotation;
                            if (_zoom > 1.02) {
                              final delta = d.localFocalPoint - _lastFocal;
                              final maxPan =
                                  math.min(size.width, size.height) *
                                      0.45 *
                                      (_zoom - 0.8);
                              _panOffset = Offset(
                                (_panOffset.dx + delta.dx)
                                    .clamp(-maxPan, maxPan),
                                (_panOffset.dy + delta.dy)
                                    .clamp(-maxPan, maxPan),
                              );
                            } else {
                              _panOffset = Offset.zero;
                            }
                            _lastFocal = d.localFocalPoint;
                          });
                        },
                        onTapUp: (d) => _handleTap(d, size, objects),
                        child: SizedBox.expand(
                          child: CustomPaint(
                            painter: _SkyMapPainter(
                              scheme: scheme,
                              displayTime: displayTime,
                              latDeg: location.latitude,
                              lonDeg: location.longitude,
                              zoom: _zoom,
                              rotationRad: _rotationRad,
                              panOffset: _panOffset,
                              showConstellations: _showConstellations,
                              objects: objects,
                              selectedObjectId: _selectedObjectId,
                              satellitePass: activePass,
                              horizonProfile: location.horizonProfile,
                              radiantOverlay: radiantOverlay,
                            ),
                          ),
                        ),
                      ),

                      // Top-left live timestamp & location HUD
                      Positioned(
                        top: 10,
                        left: 16,
                        child: Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 10,
                            vertical: 5,
                          ),
                          decoration: ShapeDecoration(
                            color: scheme.surfaceContainer.withValues(alpha: 0.9),
                            shape: const StadiumBorder(),
                          ),
                          child: Text(
                            '${AstroTime.formatHm(displayTime)} • $offsetLabel • '
                            'LST ${AstroTime.lstHours(displayTime, location.longitude).toStringAsFixed(1)}h',
                            style: GalactiTypography.mono(
                              fontSize: 11,
                              color: scheme.onSurface,
                            ),
                          ),
                        ),
                      ),

                      // Active Satellite Pass Trajectory Pill
                      if (activePass != null)
                        Positioned(
                          top: 44,
                          left: 16,
                          child: Material(
                            color: scheme.primary,
                            shape: const StadiumBorder(),
                            child: InkWell(
                              customBorder: const StadiumBorder(),
                              onTap: () => ref
                                  .read(selectedSkyMapPassProvider.notifier)
                                  .state = null,
                              child: Padding(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 12,
                                  vertical: 6,
                                ),
                                child: Row(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    Icon(
                                      Icons.satellite_alt_rounded,
                                      size: 14,
                                      color: scheme.onPrimary,
                                    ),
                                    const SizedBox(width: 6),
                                    Text(
                                      '${activePass.shortLabel} • '
                                      '${AstroTime.formatHm(activePass.culminationTimeUtc.toLocal())} • '
                                      'Max ${activePass.maxAltitudeDeg.toStringAsFixed(0)}°',
                                      style: GalactiTypography.mono(
                                        fontSize: 11,
                                        fontWeight: FontWeight.w700,
                                        color: scheme.onPrimary,
                                      ),
                                    ),
                                    const SizedBox(width: 6),
                                    Icon(
                                      Icons.close_rounded,
                                      size: 14,
                                      color: scheme.onPrimary,
                                    ),
                                  ],
                                ),
                              ),
                            ),
                          ),
                        ),

                      // Active Meteor Shower Radiant Overlay Pill
                      if (radiantOverlay != null)
                        Positioned(
                          top: activePass != null ? 78 : 44,
                          left: 16,
                          child: Material(
                            color: scheme.primary,
                            shape: const StadiumBorder(),
                            child: InkWell(
                              customBorder: const StadiumBorder(),
                              onTap: () => ref
                                  .read(selectedSkyMapRadiantProvider.notifier)
                                  .state = null,
                              child: Padding(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 12,
                                  vertical: 6,
                                ),
                                child: Row(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    Icon(
                                      Icons.flare_rounded,
                                      size: 14,
                                      color: scheme.onPrimary,
                                    ),
                                    const SizedBox(width: 6),
                                    Text(
                                      'Radiant: ${radiantOverlay.showerName} • '
                                      '${radiantOverlay.peakDateUtc.toLocal().day.toString().padLeft(2, '0')}.'
                                      '${radiantOverlay.peakDateUtc.toLocal().month.toString().padLeft(2, '0')} • '
                                      'ZHR ${radiantOverlay.zhr}',
                                      style: GalactiTypography.mono(
                                        fontSize: 11,
                                        fontWeight: FontWeight.w700,
                                        color: scheme.onPrimary,
                                      ),
                                    ),
                                    const SizedBox(width: 6),
                                    Icon(
                                      Icons.close_rounded,
                                      size: 14,
                                      color: scheme.onPrimary,
                                    ),
                                  ],
                                ),
                              ),
                            ),
                          ),
                        ),

                      // Selected Object Floating M3E Bar
                      if (selectedObj != null)
                        Positioned(
                          left: 14,
                          right: 14,
                          bottom: 12,
                          child: Container(
                            padding: const EdgeInsets.all(14),
                            decoration: BoxDecoration(
                              color: scheme.surfaceContainerHigh,
                              borderRadius: GalactiShapes.cardBorderRadius,
                            ),
                            child: Column(
                              mainAxisSize: MainAxisSize.min,
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Row(
                                  children: [
                                    Expanded(
                                      child: Column(
                                        crossAxisAlignment:
                                            CrossAxisAlignment.start,
                                        children: [
                                          Text(
                                            selectedObj.label,
                                            style: textTheme.titleMedium,
                                            maxLines: 1,
                                            overflow: TextOverflow.ellipsis,
                                          ),
                                          const SizedBox(height: 2),
                                          Text(
                                            '${selectedObj.horizontal.format()} • '
                                            '${selectedObj.magnitude.toStringAsFixed(1)} mag',
                                            style: GalactiTypography.mono(
                                              fontSize: 11,
                                              fontWeight: FontWeight.w600,
                                              color: scheme.primary,
                                            ),
                                          ),
                                        ],
                                      ),
                                    ),
                                    IconButton(
                                      visualDensity: VisualDensity.compact,
                                      onPressed: () => setState(
                                        () => _selectedObjectId = null,
                                      ),
                                      icon: const Icon(Icons.close_rounded,
                                          size: 20),
                                    ),
                                  ],
                                ),
                                if (selectedObj.catalogCode != null) ...[
                                  const SizedBox(height: 10),
                                  Row(
                                    children: [
                                      Expanded(
                                        child: FilledButton.icon(
                                          onPressed: () {
                                            ref
                                                .read(
                                                  selectedElevationTargetProvider
                                                      .notifier,
                                                )
                                                .state = selectedObj.catalogCode!;
                                            Navigator.of(context).push(
                                              MaterialPageRoute<void>(
                                                builder: (_) =>
                                                    const ElevationChartScreen(),
                                              ),
                                            );
                                          },
                                          style: FilledButton.styleFrom(
                                            minimumSize: const Size(0, 40),
                                            padding: const EdgeInsets.symmetric(
                                              horizontal: 12,
                                            ),
                                          ),
                                          icon: const Icon(
                                            Icons.show_chart_rounded,
                                            size: 16,
                                          ),
                                          label: const Text('Elewacja'),
                                        ),
                                      ),
                                      const SizedBox(width: 8),
                                      Expanded(
                                        child: FilledButton.icon(
                                          onPressed: () {
                                            ref
                                                .read(
                                                  selectedFovTargetProvider
                                                      .notifier,
                                                )
                                                .state = selectedObj.catalogCode!;
                                            Navigator.of(context).push(
                                              MaterialPageRoute<void>(
                                                builder: (_) =>
                                                    const FovSimulatorScreen(),
                                              ),
                                            );
                                          },
                                          style: FilledButton.styleFrom(
                                            minimumSize: const Size(0, 40),
                                            backgroundColor:
                                                scheme.surfaceContainer,
                                            foregroundColor: scheme.onSurface,
                                            padding: const EdgeInsets.symmetric(
                                              horizontal: 12,
                                            ),
                                          ),
                                          icon: const Icon(
                                            Icons.center_focus_weak_rounded,
                                            size: 16,
                                          ),
                                          label: const Text('Symulator FOV'),
                                        ),
                                      ),
                                    ],
                                  ),
                                ],
                              ],
                            ),
                          ),
                        ),
                    ],
                  );
                },
              ),
            ),
          ),

          // Bottom M3E Time Scrubbing & Layer Control Sheet
          Container(
            width: double.infinity,
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 18),
            decoration: BoxDecoration(
              color: scheme.surfaceContainerLow,
              borderRadius: const BorderRadius.vertical(
                top: Radius.circular(28),
              ),
            ),
            child: SafeArea(
              top: false,
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Row(
                    children: [
                      FilterChip(
                        selected: _showConstellations,
                        onSelected: (v) =>
                            setState(() => _showConstellations = v),
                        label: Text(
                          'Gwiazdozbiory',
                          style: TextStyle(
                            color: _showConstellations
                                ? scheme.onPrimary
                                : scheme.onSurface,
                            fontWeight: _showConstellations
                                ? FontWeight.w700
                                : FontWeight.w600,
                          ),
                        ),
                      ),
                      const SizedBox(width: 8),
                      FilterChip(
                        selected: _showMessier,
                        onSelected: (v) => setState(() => _showMessier = v),
                        label: Text(
                          'Messier',
                          style: TextStyle(
                            color: _showMessier
                                ? scheme.onPrimary
                                : scheme.onSurface,
                            fontWeight: _showMessier
                                ? FontWeight.w700
                                : FontWeight.w600,
                          ),
                        ),
                      ),
                      const Spacer(),
                      FilledButton(
                        onPressed: _timeOffsetMinutes == 0
                            ? null
                            : () => setState(() => _timeOffsetMinutes = 0),
                        style: FilledButton.styleFrom(
                          minimumSize: const Size(0, 38),
                          padding: const EdgeInsets.symmetric(horizontal: 14),
                        ),
                        child: const Text('Teraz'),
                      ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  // Pill time slider (-12h .. +12h)
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 14,
                      vertical: 4,
                    ),
                    decoration: ShapeDecoration(
                      color: scheme.surfaceContainer,
                      shape: const StadiumBorder(),
                    ),
                    child: Row(
                      children: [
                        Text(
                          '-12h',
                          style: GalactiTypography.mono(
                            fontSize: 11,
                            color: scheme.onSurfaceVariant,
                          ),
                        ),
                        Expanded(
                          child: Slider(
                            value: _timeOffsetMinutes,
                            min: -720,
                            max: 720,
                            divisions: 96, // 15-min steps
                            onChanged: (v) =>
                                setState(() => _timeOffsetMinutes = v),
                          ),
                        ),
                        Text(
                          '+12h',
                          style: GalactiTypography.mono(
                            fontSize: 11,
                            color: scheme.onSurfaceVariant,
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _SkyMapPainter extends CustomPainter {
  _SkyMapPainter({
    required this.scheme,
    required this.displayTime,
    required this.latDeg,
    required this.lonDeg,
    required this.zoom,
    required this.rotationRad,
    required this.panOffset,
    required this.showConstellations,
    required this.objects,
    required this.selectedObjectId,
    this.satellitePass,
    this.horizonProfile,
    this.radiantOverlay,
  });

  final ColorScheme scheme;
  final DateTime displayTime;
  final double latDeg;
  final double lonDeg;
  final double zoom;
  final double rotationRad;
  final Offset panOffset;
  final bool showConstellations;
  final List<_SkyMapObject> objects;
  final String? selectedObjectId;
  final SatellitePass? satellitePass;
  final HorizonProfile? horizonProfile;
  final SkyMapRadiantOverlay? radiantOverlay;

  Offset _project(HorizontalCoords c, Offset center, double radius) {
    final altClamped = c.altitudeDeg.clamp(0.0, 90.0);
    final r = radius * math.tan(AstroTime.degToRad((90.0 - altClamped) / 2.0));
    final azRad = AstroTime.degToRad(c.azimuthDeg);
    final angle = -math.pi / 2.0 - azRad + rotationRad;
    return Offset(
      center.dx + r * math.cos(angle),
      center.dy + r * math.sin(angle),
    );
  }

  bool _isRectInsideCircle(Rect rect, Offset center, double maxRadius) {
    final r2 = maxRadius * maxRadius;
    final corners = [
      rect.topLeft,
      rect.topRight,
      rect.bottomLeft,
      rect.bottomRight,
    ];
    for (final c in corners) {
      final dx = c.dx - center.dx;
      final dy = c.dy - center.dy;
      if (dx * dx + dy * dy > r2) return false;
    }
    return true;
  }

  void _tryDrawLabel(
    Canvas canvas,
    String text,
    Offset anchor, {
    required Offset center,
    required double radius,
    required List<Rect> placed,
    required Color color,
    double fontSize = 10,
    FontWeight weight = FontWeight.w500,
    double dotGap = 7,
    bool centered = false,
    bool force = false,
  }) {
    final tp = TextPainter(
      text: TextSpan(
        text: text,
        style: TextStyle(
          color: color,
          fontSize: fontSize,
          fontWeight: weight,
        ),
      ),
      textDirection: TextDirection.ltr,
    )..layout();

    final w = tp.width;
    final h = tp.height;
    final safeR = radius - 3.0;

    final List<Offset> candidates;
    if (centered) {
      candidates = [Offset(anchor.dx - w / 2, anchor.dy - h / 2)];
    } else {
      final nearRight = anchor.dx > center.dx + radius * 0.4;
      final nearBottom = anchor.dy > center.dy + radius * 0.4;
      final right = Offset(anchor.dx + dotGap, anchor.dy - h / 2);
      final left = Offset(anchor.dx - dotGap - w, anchor.dy - h / 2);
      final top = Offset(anchor.dx - w / 2, anchor.dy - dotGap - h);
      final bottom = Offset(anchor.dx - w / 2, anchor.dy + dotGap);

      candidates = [
        if (nearRight) left else right,
        if (nearBottom) top else bottom,
        if (nearRight) right else left,
        if (nearBottom) bottom else top,
      ];
    }

    Rect? chosen;
    Rect? fallbackInside;

    for (final c in candidates) {
      final rect = Rect.fromLTWH(c.dx, c.dy, w, h);
      final inside = _isRectInsideCircle(rect, center, safeR);
      if (inside) {
        fallbackInside ??= rect;
      }
      if (!inside) continue;

      final padded = rect.inflate(2.0);
      final collides = placed.any((p) => p.overlaps(padded));
      if (!collides) {
        chosen = rect;
        break;
      }
    }

    final target = chosen ?? (force ? (fallbackInside ?? Rect.fromLTWH(candidates.first.dx, candidates.first.dy, w, h)) : null);
    if (target == null) return;

    placed.add(target.inflate(1.5));
    tp.paint(canvas, target.topLeft);
  }

  void _drawLabel(
    Canvas canvas,
    String text,
    Offset pos, {
    required Color color,
    double fontSize = 10,
    FontWeight weight = FontWeight.w500,
    bool centered = false,
  }) {
    final tp = TextPainter(
      text: TextSpan(
        text: text,
        style: TextStyle(
          color: color,
          fontSize: fontSize,
          fontWeight: weight,
        ),
      ),
      textDirection: TextDirection.ltr,
    )..layout();
    final offset = centered
        ? Offset(pos.dx - tp.width / 2, pos.dy - tp.height / 2)
        : pos;
    tp.paint(canvas, offset);
  }

  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width / 2, size.height / 2) + panOffset;
    final radius = (math.min(size.width, size.height) * 0.42) * zoom;

    // 1. Sky dome background & horizon ring
    canvas.drawCircle(
      center,
      radius,
      Paint()..color = scheme.surface,
    );
    canvas.drawCircle(
      center,
      radius,
      Paint()
        ..color = scheme.outline
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.6,
    );

    // 2. Compass labels around horizon (N, NE, E, SE, S, SW, W, NW)
    const compass = [
      (0.0, 'N', true),
      (45.0, 'NE', false),
      (90.0, 'E', true),
      (135.0, 'SE', false),
      (180.0, 'S', true),
      (225.0, 'SW', false),
      (270.0, 'W', true),
      (315.0, 'NW', false),
    ];
    for (final c in compass) {
      final azRad = AstroTime.degToRad(c.$1);
      final angle = -math.pi / 2.0 - azRad + rotationRad;
      final labelR = radius + 16;
      final pos = Offset(
        center.dx + labelR * math.cos(angle),
        center.dy + labelR * math.sin(angle),
      );
      _drawLabel(
        canvas,
        c.$2,
        pos,
        color: c.$3 ? scheme.primary : scheme.onSurfaceVariant,
        fontSize: c.$3 ? 12 : 10,
        weight: c.$3 ? FontWeight.w700 : FontWeight.w500,
        centered: true,
      );
    }

    // Clip all interior sky elements cleanly inside the horizon circle
    canvas.save();
    canvas.clipPath(
      Path()..addOval(Rect.fromCircle(center: center, radius: radius)),
    );

    // 3. Altitude grid circles (30°, 60°) + zenith cross
    final gridPaint = Paint()
      ..color = scheme.outlineVariant.withValues(alpha: 0.7)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.0;

    for (final altDeg in [30.0, 60.0]) {
      final r = radius * math.tan(AstroTime.degToRad((90.0 - altDeg) / 2.0));
      canvas.drawCircle(center, r, gridPaint);
      _drawLabel(
        canvas,
        '${altDeg.round()}°',
        Offset(center.dx + 4, center.dy - r + 2),
        color: scheme.onSurfaceVariant.withValues(alpha: 0.6),
        fontSize: 9,
      );
    }
    // Zenith cross
    canvas.drawLine(
      Offset(center.dx - 5, center.dy),
      Offset(center.dx + 5, center.dy),
      gridPaint,
    );
    canvas.drawLine(
      Offset(center.dx, center.dy - 5),
      Offset(center.dx, center.dy + 5),
      gridPaint,
    );

    // 4. Live Ecliptic line (lambda 0..360, beta 0)
    final eps = AstroTime.meanObliquityDeg(displayTime);
    final eclPaint = Paint()
      ..color = scheme.onSurfaceVariant.withValues(alpha: 0.38)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.2;
    Offset? prevEcl;
    for (var lam = 0.0; lam <= 360.0; lam += 6.0) {
      final eq = eclipticToEquatorial(lam, 0.0, eps);
      final h = equatorialToHorizontal(eq, displayTime, latDeg, lonDeg);
      if (h.altitudeDeg >= 0.0) {
        final pt = _project(h, center, radius);
        if (prevEcl != null && (pt - prevEcl).distance < radius * 0.4) {
          canvas.drawLine(prevEcl, pt, eclPaint);
        }
        prevEcl = pt;
      } else {
        prevEcl = null;
      }
    }

    // 5. Project all navigational stars once
    final starHoriz = <String, HorizontalCoords>{};
    final starPos = <String, Offset>{};
    for (final s in StarCatalog.stars) {
      final h = equatorialToHorizontal(s.coords, displayTime, latDeg, lonDeg);
      starHoriz[s.id] = h;
      if (h.altitudeDeg >= 0.0) {
        starPos[s.id] = _project(h, center, radius);
      }
    }

    // 6. Constellation stick lines (labels drawn later in priority order)
    final constellationLabels = <(String, Offset)>[];
    if (showConstellations) {
      final linePaint = Paint()
        ..color = scheme.onSurfaceVariant.withValues(alpha: 0.35)
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.1;

      for (final con in StarCatalog.constellations) {
        for (final seg in con.segments) {
          final p1 = starPos[seg.$1];
          final p2 = starPos[seg.$2];
          if (p1 != null && p2 != null) {
            canvas.drawLine(p1, p2, linePaint);
          }
        }
        final lblH = equatorialToHorizontal(
          con.labelCoords,
          displayTime,
          latDeg,
          lonDeg,
        );
        if (lblH.altitudeDeg >= 8.0) {
          constellationLabels.add(
            (con.namePl.toUpperCase(), _project(lblH, center, radius)),
          );
        }
      }
    }

    // 7. Stars sized by visual magnitude (dots first, labels in priority order)
    final starPaint = Paint()..color = scheme.onSurface;
    for (final s in StarCatalog.stars) {
      final pt = starPos[s.id];
      if (pt == null) continue;
      final r = (3.4 - s.magnitude * 0.55).clamp(1.2, 4.2);
      canvas.drawCircle(pt, r, starPaint);
    }

    // 8. Live Sun, Moon, Planets, and Messier markers
    final projectedObjects = <(_SkyMapObject, Offset)>[];
    for (final obj in objects) {
      final pt = _project(obj.horizontal, center, radius);
      projectedObjects.add((obj, pt));
      final isSelected = obj.id == selectedObjectId;

      if (isSelected) {
        canvas.drawCircle(
          pt,
          13,
          Paint()
            ..color = scheme.primary
            ..style = PaintingStyle.stroke
            ..strokeWidth = 1.8,
        );
      }

      switch (obj.kind) {
        case _SkyObjectKind.sun:
          canvas.drawCircle(pt, 7, Paint()..color = scheme.primary);
          canvas.drawCircle(
            pt,
            10,
            Paint()
              ..color = scheme.primary.withValues(alpha: 0.45)
              ..style = PaintingStyle.stroke
              ..strokeWidth = 1.5,
          );
        case _SkyObjectKind.moon:
          canvas.drawCircle(pt, 6.5, Paint()..color = scheme.primary);
        case _SkyObjectKind.planet:
          canvas.drawCircle(pt, 4.5, Paint()..color = scheme.primary);
          canvas.drawCircle(
            pt,
            7.5,
            Paint()
              ..color = scheme.primary.withValues(alpha: 0.6)
              ..style = PaintingStyle.stroke
              ..strokeWidth = 1.3,
          );
        case _SkyObjectKind.messier:
          canvas.drawOval(
            Rect.fromCenter(center: pt, width: 10, height: 7),
            Paint()
              ..color = scheme.onSurface.withValues(alpha: 0.78)
              ..style = PaintingStyle.stroke
              ..strokeWidth = 1.2,
          );
      }
    }

    // 8b. Priority-ordered non-overlapping labels (Selected > Solar System > Messier > Stars > Constellations)
    final placedLabels = <Rect>[];

    // Priority 1: Selected object, Sun, Moon, Planets
    final solarSystemObjects = projectedObjects
        .where((e) => e.$1.kind != _SkyObjectKind.messier)
        .toList()
      ..sort((a, b) {
        final aSel = a.$1.id == selectedObjectId ? 0 : 1;
        final bSel = b.$1.id == selectedObjectId ? 0 : 1;
        if (aSel != bSel) return aSel.compareTo(bSel);
        return a.$1.magnitude.compareTo(b.$1.magnitude);
      });

    for (final entry in solarSystemObjects) {
      final obj = entry.$1;
      final pt = entry.$2;
      final label = switch (obj.kind) {
        _SkyObjectKind.sun => 'Słońce',
        _SkyObjectKind.moon => 'Księżyc',
        _ => obj.label,
      };
      _tryDrawLabel(
        canvas,
        label,
        pt,
        center: center,
        radius: radius,
        placed: placedLabels,
        color: scheme.primary,
        fontSize: 10,
        weight: FontWeight.w700,
        dotGap: obj.kind == _SkyObjectKind.sun ? 11 : 9,
        force: obj.id == selectedObjectId ||
            obj.kind == _SkyObjectKind.sun ||
            obj.kind == _SkyObjectKind.moon,
      );
    }

    // Priority 2: Messier / Caldwell objects
    for (final entry in projectedObjects) {
      final obj = entry.$1;
      if (obj.kind != _SkyObjectKind.messier) continue;
      _tryDrawLabel(
        canvas,
        obj.id,
        entry.$2,
        center: center,
        radius: radius,
        placed: placedLabels,
        color: scheme.onSurface.withValues(alpha: 0.85),
        fontSize: 9,
        weight: FontWeight.w600,
        dotGap: 7,
        force: obj.id == selectedObjectId,
      );
    }

    // Priority 3: Bright named stars
    if (zoom >= 0.95) {
      final labeledStars = StarCatalog.stars
          .where((s) => s.showLabel && starPos.containsKey(s.id))
          .toList()
        ..sort((a, b) => a.magnitude.compareTo(b.magnitude));
      for (final s in labeledStars) {
        _tryDrawLabel(
          canvas,
          s.name,
          starPos[s.id]!,
          center: center,
          radius: radius,
          placed: placedLabels,
          color: scheme.onSurfaceVariant.withValues(alpha: 0.85),
          fontSize: 9,
          dotGap: 6,
        );
      }
    }

    // Priority 4: Constellation names
    for (final c in constellationLabels) {
      _tryDrawLabel(
        canvas,
        c.$1,
        c.$2,
        center: center,
        radius: radius,
        placed: placedLabels,
        color: scheme.onSurfaceVariant.withValues(alpha: 0.52),
        fontSize: 8.5,
        weight: FontWeight.w600,
        centered: true,
      );
    }

    // 9. Optional Satellite Pass Trajectory (solid sunlit, dashed in Earth's shadow)
    if (satellitePass != null && satellitePass!.trajectory.length >= 2) {
      _drawSatelliteTrajectory(canvas, satellitePass!, center, radius);
    }

    // 9b. Optional Meteor Shower Radiant Burst Marker
    if (radiantOverlay != null) {
      final rh = equatorialToHorizontal(
        radiantOverlay!.radiant,
        displayTime,
        latDeg,
        lonDeg,
      );
      if (rh.altitudeDeg >= 0.0) {
        final rPos = _project(rh, center, radius);
        final rayPaint = Paint()
          ..color = scheme.primary
          ..strokeWidth = 1.6
          ..strokeCap = StrokeCap.round;
        for (var k = 0; k < 8; k++) {
          final a = k * math.pi / 4.0;
          canvas.drawLine(
            Offset(rPos.dx + 5.0 * math.cos(a), rPos.dy + 5.0 * math.sin(a)),
            Offset(rPos.dx + 14.0 * math.cos(a), rPos.dy + 14.0 * math.sin(a)),
            rayPaint,
          );
        }
        canvas.drawCircle(
          rPos,
          3.2,
          Paint()
            ..color = scheme.primary
            ..style = PaintingStyle.stroke
            ..strokeWidth = 1.6,
        );
        _drawLabel(
          canvas,
          'RADIANT • ${radiantOverlay!.showerName}',
          rPos.translate(16, -6),
          color: scheme.primary,
          fontSize: 10,
          weight: FontWeight.w700,
        );
      }
    }

    // 10. Local Horizon Obstruction Mask (trees, buildings, mountains)
    if (horizonProfile != null && !horizonProfile!.isFlat) {
      final outerRing = Path()
        ..addOval(Rect.fromCircle(center: center, radius: radius));
      final innerClearSky = Path();
      for (var az = 0.0; az <= 360.0; az += 5.0) {
        final obsAlt = horizonProfile!.altitudeAtAzimuth(az);
        final pt = _project(
          HorizontalCoords(altitudeDeg: obsAlt, azimuthDeg: az),
          center,
          radius,
        );
        if (az == 0.0) {
          innerClearSky.moveTo(pt.dx, pt.dy);
        } else {
          innerClearSky.lineTo(pt.dx, pt.dy);
        }
      }
      innerClearSky.close();

      final maskPath = Path.combine(
        PathOperation.difference,
        outerRing,
        innerClearSky,
      );
      canvas.drawPath(
        maskPath,
        Paint()..color = scheme.surfaceContainerLowest.withValues(alpha: 0.72),
      );
      canvas.drawPath(
        innerClearSky,
        Paint()
          ..color = scheme.onSurfaceVariant.withValues(alpha: 0.58)
          ..style = PaintingStyle.stroke
          ..strokeWidth = 1.4,
      );
    }

    canvas.restore();
  }

  void _drawSatelliteTrajectory(
    Canvas canvas,
    SatellitePass pass,
    Offset center,
    double radius,
  ) {
    final pts = pass.trajectory;
    final sunlitPaint = Paint()
      ..color = scheme.primary
      ..strokeWidth = 2.5
      ..strokeCap = StrokeCap.round
      ..style = PaintingStyle.stroke;

    final shadowPaint = Paint()
      ..color = scheme.onSurfaceVariant.withValues(alpha: 0.78)
      ..strokeWidth = 1.8
      ..strokeCap = StrokeCap.round
      ..style = PaintingStyle.stroke;

    Offset? peakPos;
    var peakAlt = -1.0;
    Offset? shadowEntryPos;

    for (var i = 0; i < pts.length - 1; i++) {
      final a = pts[i];
      final b = pts[i + 1];
      final oa = _project(a.coords, center, radius);
      final ob = _project(b.coords, center, radius);

      if (a.coords.altitudeDeg > peakAlt) {
        peakAlt = a.coords.altitudeDeg;
        peakPos = oa;
      }
      if (shadowEntryPos == null && a.isSunlit && !b.isSunlit) {
        shadowEntryPos = ob;
      }

      if (a.isSunlit && b.isSunlit) {
        canvas.drawLine(oa, ob, sunlitPaint);
      } else {
        _drawDashedLine(canvas, oa, ob, shadowPaint);
      }
    }

    // Start marker
    final startPos = _project(pts.first.coords, center, radius);
    canvas.drawCircle(startPos, 4.0, Paint()..color = scheme.primary);
    _drawLabel(
      canvas,
      '${pass.shortLabel} ${AstroTime.formatHm(pass.startTimeUtc.toLocal())}',
      startPos.translate(6, -12),
      color: scheme.primary,
      fontSize: 9.5,
      weight: FontWeight.w700,
    );

    // Peak culmination marker
    if (peakPos != null) {
      canvas.drawCircle(peakPos, 5.0, Paint()..color = scheme.primary);
      canvas.drawCircle(
        peakPos,
        8.5,
        Paint()
          ..color = scheme.primary.withValues(alpha: 0.45)
          ..style = PaintingStyle.stroke
          ..strokeWidth = 1.4,
      );
      _drawLabel(
        canvas,
        'MAX ${pass.maxAltitudeDeg.toStringAsFixed(0)}°',
        peakPos.translate(8, -6),
        color: scheme.primary,
        fontSize: 9.5,
        weight: FontWeight.w700,
      );
    }

    // Shadow entry marker (if satellite enters Earth's shadow during pass)
    if (shadowEntryPos != null) {
      canvas.drawCircle(
        shadowEntryPos,
        3.5,
        Paint()..color = scheme.onSurfaceVariant,
      );
      _drawLabel(
        canvas,
        'CIEŃ',
        shadowEntryPos.translate(6, 2),
        color: scheme.onSurfaceVariant,
        fontSize: 9,
        weight: FontWeight.w700,
      );
    }
  }

  void _drawDashedLine(Canvas canvas, Offset a, Offset b, Paint paint) {
    final dist = (b - a).distance;
    if (dist < 1) return;
    const dash = 5.0;
    const gap = 4.0;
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
  bool shouldRepaint(covariant _SkyMapPainter oldDelegate) {
    return oldDelegate.scheme != scheme ||
        oldDelegate.displayTime != displayTime ||
        oldDelegate.zoom != zoom ||
        oldDelegate.rotationRad != rotationRad ||
        oldDelegate.panOffset != panOffset ||
        oldDelegate.showConstellations != showConstellations ||
        oldDelegate.selectedObjectId != selectedObjectId ||
        oldDelegate.objects.length != objects.length ||
        oldDelegate.satellitePass?.id != satellitePass?.id ||
        oldDelegate.horizonProfile != horizonProfile ||
        oldDelegate.radiantOverlay?.showerName != radiantOverlay?.showerName;
  }
}
