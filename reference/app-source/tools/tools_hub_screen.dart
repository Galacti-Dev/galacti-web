import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/astro_engine/astro_engine.dart';
import '../../core/astro_engine/astro_providers.dart';
import '../../core/theme/app_theme.dart';
import 'astro_events_screen.dart';
import 'astro_weather_screen.dart';
import 'collimation_assistant_screen.dart';
import 'data/astro_weather_repository.dart';
import 'data/satellite_repository.dart';
import 'elevation_chart_screen.dart';
import 'exposure_calculator_screen.dart';
import 'fov_simulator_screen.dart';
import 'polar_align_screen.dart';
import 'satellite_passes_screen.dart';
import 'session_planner_screen.dart';
import 'sky_map_screen.dart';
import 'widgets/equipment_manager_sheet.dart';

class ToolsHubScreen extends ConsumerWidget {
  const ToolsHubScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final scheme = Theme.of(context).colorScheme;
    final textTheme = Theme.of(context).textTheme;

    final activeOptics = ref.watch(activeOpticsProvider);
    final optics = activeOptics.result;
    final polar = ref.watch(polarAlignmentProvider);
    final elevTargetCode = ref.watch(selectedElevationTargetProvider);
    final elevProfile = ref.watch(targetVisibilityProvider(elevTargetCode));
    final weather = ref.watch(astroWeatherProvider).valueOrNull?.data;
    final skyNowCount = ref.watch(skyNowObjectsProvider).length;
    final sessionPlan = ref.watch(sessionPlanProvider);
    final satPasses = ref.watch(visibleSatellitePassesProvider);
    final nextPass = satPasses.isNotEmpty ? satPasses.first : null;
    final satMeta = nextPass != null
        ? '${nextPass.shortLabel} ${AstroTime.formatHm(nextPass.startTimeUtc.toLocal())} • ${nextPass.maxAltitudeDeg.toStringAsFixed(0)}°'
        : 'Brak przelotów 7d';
    final upcomingEvents = ref.watch(astroEventsProvider);
    final nextEvent = upcomingEvents.isNotEmpty ? upcomingEvents.first : null;
    final nextEventMeta = nextEvent != null
        ? '${nextEvent.dateTimeUtc.toLocal().day.toString().padLeft(2, '0')}.${nextEvent.dateTimeUtc.toLocal().month.toString().padLeft(2, '0')} • ${nextEvent.title.split(': ').last}'
        : 'Kalendarz 12 mies.';

    final seeingMeta = weather != null
        ? 'Seeing ${weather.currentHour.estimatedSeeingArcsec.toStringAsFixed(1)}" • ${weather.nightRatingPl}'
        : 'Open-Meteo';

    // Sample NPF calculation for a 24mm f/2.8 wide-field lens on active sensor
    final sampleNpf = ExposureCalculator.calculate(
      focalLengthMm: 24.0,
      apertureFNumber: 2.8,
      pixelSizeUm: activeOptics.sensor.pixelSizeUm,
      sensorWidthMm: activeOptics.sensor.widthMm,
      declinationDeg: 0.0,
      tolerance: StarSharpnessTolerance.balanced,
    );

    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 28),
      children: [
        Text('Instrumenty', style: textTheme.headlineMedium),
        const SizedBox(height: 4),
        Text(
          'Narzędzia obserwacyjne, mapa nieba i kalkulatory',
          style: textTheme.bodyMedium,
        ),
        const SizedBox(height: 16),

        // FEATURED HERO TILE 1: Planer Sesji Obserwacyjnej
        Material(
          color: scheme.surfaceContainerHigh,
          borderRadius: GalactiShapes.heroBorderRadius,
          clipBehavior: Clip.antiAlias,
          child: InkWell(
            onTap: () => Navigator.of(context).push(
              MaterialPageRoute<void>(
                builder: (_) => const SessionPlannerScreen(),
              ),
            ),
            child: Padding(
              padding: const EdgeInsets.all(20),
              child: Row(
                children: [
                  Container(
                    width: 54,
                    height: 54,
                    decoration: BoxDecoration(
                      color: scheme.primary,
                      borderRadius: BorderRadius.circular(18),
                    ),
                    child: Icon(
                      Icons.auto_awesome_rounded,
                      size: 28,
                      color: scheme.onPrimary,
                    ),
                  ),
                  const SizedBox(width: 16),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('Planer Sesji', style: textTheme.titleLarge),
                        const SizedBox(height: 3),
                        Text(
                          'Inteligentny dobór celów pod optykę, Bortle i fazę Księżyca',
                          style: textTheme.bodySmall,
                        ),
                        const SizedBox(height: 8),
                        Text(
                          '${sessionPlan.targets.length} polecanych celów • Księżyc ${sessionPlan.lunarInfo.illuminationPercent}%',
                          style: GalactiTypography.mono(
                            fontSize: 11,
                            fontWeight: FontWeight.w600,
                            color: scheme.primary,
                          ),
                        ),
                      ],
                    ),
                  ),
                  Icon(
                    Icons.chevron_right_rounded,
                    color: scheme.onSurfaceVariant,
                  ),
                ],
              ),
            ),
          ),
        ),
        const SizedBox(height: 12),

        // FEATURED HERO TILE 2: Interaktywna Mapa Nieba
        Material(
          color: scheme.surfaceContainer,
          borderRadius: GalactiShapes.heroBorderRadius,
          clipBehavior: Clip.antiAlias,
          child: InkWell(
            onTap: () => Navigator.of(context).push(
              MaterialPageRoute<void>(
                builder: (_) => const SkyMapScreen(),
              ),
            ),
            child: Padding(
              padding: const EdgeInsets.all(20),
              child: Row(
                children: [
                  Container(
                    width: 54,
                    height: 54,
                    decoration: BoxDecoration(
                      color: scheme.surfaceContainerHighest,
                      borderRadius: BorderRadius.circular(18),
                    ),
                    child: Icon(
                      Icons.explore_rounded,
                      size: 28,
                      color: scheme.onSurface,
                    ),
                  ),
                  const SizedBox(width: 16),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('Mapa Nieba', style: textTheme.titleLarge),
                        const SizedBox(height: 3),
                        Text(
                          'Planisfera na żywo, gwiazdozbiory, planety i suwak czasu ±12h',
                          style: textTheme.bodySmall,
                        ),
                        const SizedBox(height: 8),
                        Text(
                          '$skyNowCount jasnych obiektów > 20° • Rzut stereograficzny',
                          style: GalactiTypography.mono(
                            fontSize: 11,
                            fontWeight: FontWeight.w600,
                            color: scheme.primary,
                          ),
                        ),
                      ],
                    ),
                  ),
                  Icon(
                    Icons.chevron_right_rounded,
                    color: scheme.onSurfaceVariant,
                  ),
                ],
              ),
            ),
          ),
        ),
        const SizedBox(height: 12),

        // 2-column Bento Grid (Symulator FOV, Efemerydy, Celownik Polarny, Pogoda Astro, Czas Naświetlania)
        GridView.count(
          crossAxisCount: 2,
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          mainAxisSpacing: 12,
          crossAxisSpacing: 12,
          childAspectRatio: 0.92,
          children: [
            _ToolBentoCard(
              icon: Icons.center_focus_weak_rounded,
              title: 'Symulator FOV',
              subtitle: 'Okulary, Barlow, matryce i kadr',
              meta:
                  '${optics.magnification.round()}x • ${optics.eyepieceTfovDeg.toStringAsFixed(2)}°',
              highlighted: true,
              onTap: () => Navigator.of(context).push(
                MaterialPageRoute<void>(
                  builder: (_) => const FovSimulatorScreen(),
                ),
              ),
            ),
            _ToolBentoCard(
              icon: Icons.shutter_speed_rounded,
              title: 'Czas Naświetlania',
              subtitle: 'Reguła NPF, reguła 500 i dryf px',
              meta: '24mm NPF ${sampleNpf.npfSeconds.toStringAsFixed(1)}s',
              onTap: () => Navigator.of(context).push(
                MaterialPageRoute<void>(
                  builder: (_) => const ExposureCalculatorScreen(),
                ),
              ),
            ),
            _ToolBentoCard(
              icon: Icons.flare_rounded,
              title: 'Zjawiska i Meteory',
              subtitle: 'Roje meteorów, koniunkcje, zaćmienia',
              meta: nextEventMeta,
              onTap: () => Navigator.of(context).push(
                MaterialPageRoute<void>(
                  builder: (_) => const AstroEventsScreen(),
                ),
              ),
            ),
            _ToolBentoCard(
              icon: Icons.satellite_alt_rounded,
              title: 'Przeloty ISS',
              subtitle: 'ISS, Tiangong i stacje (SGP4)',
              meta: satMeta,
              onTap: () => Navigator.of(context).push(
                MaterialPageRoute<void>(
                  builder: (_) => const SatellitePassesScreen(),
                ),
              ),
            ),
            _ToolBentoCard(
              icon: Icons.show_chart_rounded,
              title: 'Efemerydy',
              subtitle: 'Wykres elewacji Alt / Az',
              meta:
                  '$elevTargetCode • Max ${elevProfile.maxAltitudeDeg.toStringAsFixed(0)}°',
              onTap: () => Navigator.of(context).push(
                MaterialPageRoute<void>(
                  builder: (_) => const ElevationChartScreen(),
                ),
              ),
            ),
            _ToolBentoCard(
              icon: Icons.gps_fixed_rounded,
              title: 'Celownik Polarny',
              subtitle: 'Siatka lunetki i poziomica',
              meta: 'Polaris ${polar.clockPositionFormatted}',
              onTap: () => Navigator.of(context).push(
                MaterialPageRoute<void>(
                  builder: (_) => const PolarAlignScreen(),
                ),
              ),
            ),
            _ToolBentoCard(
              icon: Icons.cloud_outlined,
              title: 'Pogoda Astro',
              subtitle: 'Chmury, seeing i punkt rosy',
              meta: seeingMeta,
              onTap: () => Navigator.of(context).push(
                MaterialPageRoute<void>(
                  builder: (_) => const AstroWeatherScreen(),
                ),
              ),
            ),
            _ToolBentoCard(
              icon: Icons.adjust_rounded,
              title: 'Kolimacja',
              subtitle: 'Podgląd z kamery, siatka i offset',
              meta: 'Zoom 1–5x • f/${optics.focalRatio.toStringAsFixed(1)}',
              onTap: () => Navigator.of(context).push(
                MaterialPageRoute<void>(
                  builder: (_) => const CollimationAssistantScreen(),
                ),
              ),
            ),
            _ToolBentoCard(
              icon: Icons.biotech_rounded,
              title: 'Sprzęt optyczny',
              subtitle: activeOptics.profileName,
              meta:
                  'f/${optics.focalRatio.toStringAsFixed(1)} • Dawes ${optics.dawesLimitArcsec.toStringAsFixed(2)}"',
              onTap: () => showEquipmentManagerSheet(context),
            ),
          ],
        ),
      ],
    );
  }
}

class _ToolBentoCard extends StatelessWidget {
  const _ToolBentoCard({
    required this.icon,
    required this.title,
    required this.subtitle,
    required this.meta,
    required this.onTap,
    this.highlighted = false,
  });

  final IconData icon;
  final String title;
  final String subtitle;
  final String meta;
  final VoidCallback onTap;
  final bool highlighted;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final textTheme = Theme.of(context).textTheme;

    return Material(
      color: highlighted
          ? scheme.surfaceContainerHigh
          : scheme.surfaceContainer,
      borderRadius: GalactiShapes.heroBorderRadius,
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.all(18),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                width: 44,
                height: 44,
                decoration: BoxDecoration(
                  color: highlighted
                      ? scheme.primary
                      : scheme.surfaceContainerHighest,
                  borderRadius: BorderRadius.circular(14),
                ),
                child: Icon(
                  icon,
                  size: 22,
                  color: highlighted ? scheme.onPrimary : scheme.onSurface,
                ),
              ),
              const Spacer(),
              Text(title, style: textTheme.titleMedium),
              const SizedBox(height: 4),
              Text(
                subtitle,
                style: textTheme.bodySmall,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
              ),
              const SizedBox(height: 10),
              Text(
                meta,
                style: GalactiTypography.mono(
                  fontSize: 12,
                  fontWeight: FontWeight.w600,
                  color: scheme.primary,
                ),
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
              ),
            ],
          ),
        ),
      ),
    );
  }
}
