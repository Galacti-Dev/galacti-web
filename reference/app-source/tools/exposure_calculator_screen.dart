import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/astro_engine/astro_engine.dart';
import '../../core/astro_engine/astro_providers.dart';
import '../../core/theme/app_theme.dart';
import 'widgets/equipment_manager_sheet.dart';

class ExposureCalculatorScreen extends ConsumerStatefulWidget {
  const ExposureCalculatorScreen({super.key});

  @override
  ConsumerState<ExposureCalculatorScreen> createState() =>
      _ExposureCalculatorScreenState();
}

class _ExposureCalculatorScreenState
    extends ConsumerState<ExposureCalculatorScreen> {
  double _apertureFNumber = 2.8;
  double _declinationDeg = 0.0;
  StarSharpnessTolerance _tolerance = StarSharpnessTolerance.balanced;

  /// `null` means use active Drift equipment focal length; non-null overrides
  /// with a quick wide-field tripod lens focal length (mm).
  double? _lensFocalOverrideMm;

  static const _quickLensesMm = <double?>[null, 14, 24, 35, 50, 85];

  String _formatSeconds(double sec) {
    if (sec >= 60.0) {
      final m = sec ~/ 60;
      final s = (sec % 60).round();
      return '${m}m ${s}s';
    }
    if (sec >= 10.0) return '${sec.toStringAsFixed(1)} s';
    return '${sec.toStringAsFixed(2)} s';
  }

  String _declinationHint(double dec) {
    if (dec < 15) return 'Równik niebieski (najszybszy ruch gwiazd)';
    if (dec < 50) return 'Średnie deklinacje (Droga Mleczna / M31)';
    if (dec < 78) return 'Wysokie deklinacje (Kasjopeja / Wielki Wóz)';
    return 'Okolice bieguna niebieskiego (Polaris)';
  }

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final textTheme = Theme.of(context).textTheme;

    final activeOptics = ref.watch(activeOpticsProvider);
    final effectiveFocalMm =
        _lensFocalOverrideMm ?? activeOptics.result.effectiveFocalLengthMm;
    final pixelSizeUm = activeOptics.sensor.pixelSizeUm;
    final sensorWidthMm = activeOptics.sensor.widthMm;

    final result = ExposureCalculator.calculate(
      focalLengthMm: effectiveFocalMm,
      apertureFNumber: _apertureFNumber,
      pixelSizeUm: pixelSizeUm,
      sensorWidthMm: sensorWidthMm,
      declinationDeg: _declinationDeg,
      tolerance: _tolerance,
    );

    return Scaffold(
      appBar: AppBar(
        title: const Text('Czas Naświetlania'),
      ),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 32),
        children: [
          // Active Equipment Pill (Drift SQLite)
          Material(
            color: scheme.surfaceContainer,
            shape: const StadiumBorder(),
            clipBehavior: Clip.antiAlias,
            child: InkWell(
              onTap: () => showEquipmentManagerSheet(context),
              child: Padding(
                padding: const EdgeInsets.symmetric(
                  horizontal: 16,
                  vertical: 12,
                ),
                child: Row(
                  children: [
                    Icon(
                      Icons.biotech_rounded,
                      size: 18,
                      color: scheme.primary,
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            activeOptics.profileName,
                            style: textTheme.labelLarge,
                            overflow: TextOverflow.ellipsis,
                          ),
                          Text(
                            'Ogniskowa ${effectiveFocalMm.round()} mm • '
                            'Piksel ${pixelSizeUm.toStringAsFixed(2)} µm • '
                            'Matryca ${sensorWidthMm.toStringAsFixed(1)} mm',
                            style: GalactiTypography.mono(
                              fontSize: 11,
                              color: scheme.onSurfaceVariant,
                            ),
                          ),
                        ],
                      ),
                    ),
                    Icon(
                      Icons.keyboard_arrow_down_rounded,
                      color: scheme.onSurfaceVariant,
                    ),
                  ],
                ),
              ),
            ),
          ),
          const SizedBox(height: 14),

          // HERO BENTO CARD: Precyzyjna reguła NPF
          Container(
            padding: const EdgeInsets.all(22),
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
                    Text('Precyzyjna reguła NPF', style: textTheme.labelMedium),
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
                        _tolerance.labelPl,
                        style: textTheme.labelSmall?.copyWith(
                          color: scheme.onPrimary,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                Text(
                  _formatSeconds(result.npfSeconds),
                  style: textTheme.displayMedium,
                ),
                const SizedBox(height: 6),
                Text(
                  _tolerance.descriptionPl,
                  style: textTheme.bodySmall,
                ),
                const SizedBox(height: 12),
                Text(
                  'Skala ${result.imageScaleArcsecPerPx.toStringAsFixed(2)}"/px • '
                  'f/${_apertureFNumber.toStringAsFixed(1)} • '
                  'Dec ${_declinationDeg.round()}°',
                  style: GalactiTypography.mono(
                    fontSize: 12,
                    color: scheme.primary,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 12),

          // 2-COLUMN BENTO: Reguła 500 vs Przesunięcie gwiazdy (px)
          IntrinsicHeight(
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Expanded(
                  child: Container(
                    padding: const EdgeInsets.all(18),
                    decoration: BoxDecoration(
                      color: scheme.surfaceContainer,
                      borderRadius: GalactiShapes.heroBorderRadius,
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('Klasyczna reguła 500',
                            style: textTheme.labelMedium),
                        const SizedBox(height: 10),
                        Text(
                          _formatSeconds(result.rule500Seconds),
                          style: textTheme.displaySmall,
                        ),
                        const Spacer(),
                        const SizedBox(height: 8),
                        Text(
                          'Crop ${result.cropFactor.toStringAsFixed(1)}x (ekwiw. ${(effectiveFocalMm * result.cropFactor).round()} mm)',
                          style: GalactiTypography.mono(
                            fontSize: 11,
                            color: scheme.onSurfaceVariant,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Container(
                    padding: const EdgeInsets.all(18),
                    decoration: BoxDecoration(
                      color: scheme.surfaceContainer,
                      borderRadius: GalactiShapes.heroBorderRadius,
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('Przesunięcie gwiazdy',
                            style: textTheme.labelMedium),
                        const SizedBox(height: 10),
                        Text(
                          '${result.npfTrailPixels.toStringAsFixed(1)} px',
                          style: textTheme.displaySmall,
                        ),
                        const Spacer(),
                        const SizedBox(height: 8),
                        Text(
                          'Dla reguły 500: ${result.rule500TrailPixels.toStringAsFixed(1)} px',
                          style: GalactiTypography.mono(
                            fontSize: 11,
                            color: scheme.onSurfaceVariant,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 14),

          // INTERACTIVE CONTROLS CARD
          Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              color: scheme.surfaceContainer,
              borderRadius: GalactiShapes.heroBorderRadius,
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Ogniskowa obiektywu / teleskopu',
                    style: textTheme.labelMedium),
                const SizedBox(height: 8),
                Wrap(
                  spacing: 8,
                  runSpacing: 6,
                  children: [
                    for (final fl in _quickLensesMm)
                      FilterChip(
                        selected: _lensFocalOverrideMm == fl,
                        onSelected: (_) =>
                            setState(() => _lensFocalOverrideMm = fl),
                        label: Text(
                          fl == null
                              ? 'Zestaw (${activeOptics.result.effectiveFocalLengthMm.round()}mm)'
                              : '${fl.round()} mm',
                          style: TextStyle(
                            color: _lensFocalOverrideMm == fl
                                ? scheme.onPrimary
                                : scheme.onSurface,
                            fontWeight: _lensFocalOverrideMm == fl
                                ? FontWeight.w700
                                : FontWeight.w600,
                          ),
                        ),
                      ),
                  ],
                ),
                const SizedBox(height: 18),

                // Aperture slider (f/1.4 – f/11)
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text('Przysłona', style: textTheme.titleSmall),
                    Text(
                      'f/${_apertureFNumber.toStringAsFixed(1)}',
                      style: GalactiTypography.mono(
                        fontSize: 14,
                        fontWeight: FontWeight.w700,
                        color: scheme.primary,
                      ),
                    ),
                  ],
                ),
                Slider(
                  value: _apertureFNumber,
                  min: 1.4,
                  max: 11.0,
                  divisions: 48,
                  onChanged: (v) => setState(() => _apertureFNumber = v),
                ),
                const SizedBox(height: 10),

                // Declination slider (0° – 90°)
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text('Deklinacja obszaru nieba',
                        style: textTheme.titleSmall),
                    Text(
                      '${_declinationDeg.round()}°',
                      style: GalactiTypography.mono(
                        fontSize: 14,
                        fontWeight: FontWeight.w700,
                        color: scheme.primary,
                      ),
                    ),
                  ],
                ),
                Text(
                  _declinationHint(_declinationDeg),
                  style: textTheme.bodySmall,
                ),
                Slider(
                  value: _declinationDeg,
                  min: 0.0,
                  max: 90.0,
                  divisions: 90,
                  onChanged: (v) => setState(() => _declinationDeg = v),
                ),
                const SizedBox(height: 10),

                // Star sharpness tolerance selector
                Text('Tolerancja punktowości gwiazd',
                    style: textTheme.titleSmall),
                const SizedBox(height: 10),
                SizedBox(
                  width: double.infinity,
                  child: SegmentedButton<StarSharpnessTolerance>(
                    showSelectedIcon: false,
                    segments: const [
                      ButtonSegment(
                        value: StarSharpnessTolerance.strict,
                        label: Text('Ścisła'),
                      ),
                      ButtonSegment(
                        value: StarSharpnessTolerance.balanced,
                        label: Text('Optymalna'),
                      ),
                      ButtonSegment(
                        value: StarSharpnessTolerance.relaxed,
                        label: Text('Luźna'),
                      ),
                    ],
                    selected: {_tolerance},
                    onSelectionChanged: (set) =>
                        setState(() => _tolerance = set.first),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
