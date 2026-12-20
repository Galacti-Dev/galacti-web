import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/astro_engine/astro_engine.dart';
import '../../core/astro_engine/astro_providers.dart';
import '../../core/database/app_database.dart';
import '../../core/database/database_providers.dart';
import '../../core/theme/app_theme.dart';
import 'data/astro_weather_repository.dart';
import 'fov_simulator_screen.dart';
import 'widgets/equipment_manager_sheet.dart';

class SessionPlannerScreen extends ConsumerStatefulWidget {
  const SessionPlannerScreen({super.key});

  @override
  ConsumerState<SessionPlannerScreen> createState() =>
      _SessionPlannerScreenState();
}

class _SessionPlannerScreenState extends ConsumerState<SessionPlannerScreen> {
  final Set<String> _checkedIds = {};
  bool _saving = false;

  Future<void> _exportToJournal(SessionPlan plan) async {
    if (_checkedIds.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Zaznacz przynajmniej jeden zaliczony obiekt przed zapisem.'),
          duration: Duration(seconds: 2),
        ),
      );
      return;
    }

    setState(() => _saving = true);
    try {
      final loc = ref.read(selectedLocationProvider);
      final now = ref.read(astroClockProvider);
      final activeOptics = ref.read(activeOpticsProvider);
      final weather =
          ref.read(astroWeatherProvider).valueOrNull?.data.currentHour;

      final checkedTargets = plan.targets
          .where((t) => _checkedIds.contains(t.target.code))
          .toList();
      final ids = checkedTargets.map((t) => t.target.code).toList();
      final namesSummary =
          checkedTargets.map((t) => '${t.target.code} (${t.target.name})').join(', ');

      await ref.read(appDatabaseProvider).insertObservationLog(
            ObservationLogsCompanion.insert(
              observedAt: now,
              locationName: loc.name,
              bortleClass: loc.bortle,
              equipmentSummary: activeOptics.profileName,
              seeingArcsec: weather?.estimatedSeeingArcsec ?? 0.9,
              cloudCoverPercent: weather?.cloudCover ?? 10,
              temperatureC: weather?.temperatureC ?? 4.0,
              observedObjectIds: jsonEncode(ids),
              notes:
                  'Sesja zaplanowana (${plan.mode.labelPl}) • Księżyc ${plan.lunarInfo.illuminationPercent}%. '
                  'Zaliczone obiekty (${ids.length}): $namesSummary.',
            ),
          );

      HapticFeedback.lightImpact();
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('Zapisano sesję (${ids.length} obiektów) w Dzienniku Obserwacji.'),
          duration: const Duration(seconds: 3),
        ),
      );
      setState(() => _checkedIds.clear());
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final textTheme = Theme.of(context).textTheme;

    final loc = ref.watch(selectedLocationProvider);
    final activeOptics = ref.watch(activeOpticsProvider);
    final mode = ref.watch(sessionModeProvider);
    final plan = ref.watch(sessionPlanProvider);

    final nightLabel = plan.usingNauticalFallback
        ? 'Noc żeglarska (biała noc)'
        : 'Noc astronomiczna';
    final windowRange =
        '${AstroTime.formatHm(plan.darkWindowStart)} – ${AstroTime.formatHm(plan.darkWindowEnd)}';

    return Scaffold(
      appBar: AppBar(
        title: const Text('Planer Sesji'),
        actions: [
          Padding(
            padding: const EdgeInsets.only(right: 16),
            child: Center(
              child: Text(
                'Bortle ${loc.bortle}',
                style: GalactiTypography.mono(
                  fontSize: 12,
                  color: scheme.onSurfaceVariant,
                ),
              ),
            ),
          ),
        ],
      ),
      body: Column(
        children: [
          Expanded(
            child: ListView(
              padding: const EdgeInsets.fromLTRB(16, 8, 16, 20),
              children: [
                // 1. HERO SUMMARY BENTO CARD (28px radius)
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
                          Text(nightLabel, style: textTheme.labelMedium),
                          Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 10,
                              vertical: 4,
                            ),
                            decoration: ShapeDecoration(
                              color: scheme.surfaceContainerHighest,
                              shape: const StadiumBorder(),
                            ),
                            child: Text(
                              windowRange,
                              style: GalactiTypography.mono(
                                fontSize: 11,
                                fontWeight: FontWeight.w600,
                                color: scheme.onSurface,
                              ),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 8),
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.baseline,
                        textBaseline: TextBaseline.alphabetic,
                        children: [
                          Text(
                            AstroTime.formatDurationHm(plan.darkWindowDuration),
                            style: textTheme.displaySmall,
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Text(
                              'Księżyc: ${plan.moonInterferenceLabelPl}',
                              style: GalactiTypography.mono(
                                fontSize: 12,
                                color: scheme.onSurfaceVariant,
                              ),
                              overflow: TextOverflow.ellipsis,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 14),

                      // Tappable Active Equipment Pill
                      Material(
                        color: scheme.surfaceContainer,
                        shape: const StadiumBorder(),
                        clipBehavior: Clip.antiAlias,
                        child: InkWell(
                          onTap: () => showEquipmentManagerSheet(context),
                          child: Padding(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 12,
                              vertical: 8,
                            ),
                            child: Row(
                              children: [
                                Icon(
                                  Icons.biotech_rounded,
                                  size: 16,
                                  color: scheme.primary,
                                ),
                                const SizedBox(width: 8),
                                Expanded(
                                  child: Text(
                                    activeOptics.profileName,
                                    style: textTheme.labelLarge,
                                    overflow: TextOverflow.ellipsis,
                                  ),
                                ),
                                Icon(
                                  Icons.keyboard_arrow_down_rounded,
                                  size: 18,
                                  color: scheme.onSurfaceVariant,
                                ),
                              ],
                            ),
                          ),
                        ),
                      ),
                      const SizedBox(height: 14),

                      // Visual vs Astrophoto Mode Switcher
                      SizedBox(
                        width: double.infinity,
                        child: SegmentedButton<SessionMode>(
                          showSelectedIcon: false,
                          segments: const [
                            ButtonSegment(
                              value: SessionMode.visual,
                              icon: Icon(Icons.visibility_outlined, size: 16),
                              label: Text('Wizual'),
                            ),
                            ButtonSegment(
                              value: SessionMode.astrophoto,
                              icon: Icon(Icons.camera_alt_outlined, size: 16),
                              label: Text('Astrofoto'),
                            ),
                          ],
                          selected: {mode},
                          onSelectionChanged: (set) {
                            HapticFeedback.selectionClick();
                            ref.read(sessionModeProvider.notifier).state =
                                set.first;
                          },
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 18),

                // 2. CHRONOLOGICAL TARGET TASK LIST
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text(
                      'Plan na noc (${plan.targets.length})',
                      style: textTheme.titleLarge,
                    ),
                    Text(
                      'Kolejność chronologiczna',
                      style: textTheme.labelMedium,
                    ),
                  ],
                ),
                const SizedBox(height: 12),

                if (plan.targets.isEmpty)
                  Container(
                    padding: const EdgeInsets.all(24),
                    decoration: BoxDecoration(
                      color: scheme.surfaceContainer,
                      borderRadius: GalactiShapes.cardBorderRadius,
                    ),
                    child: Text(
                      'Brak obiektów spełniających kryteria dla obecnej klasy nieba Bortle ${loc.bortle} i wybranej daty.',
                      style: textTheme.bodyMedium,
                      textAlign: TextAlign.center,
                    ),
                  )
                else
                  for (final item in plan.targets) ...[
                    _SessionTargetCard(
                      item: item,
                      checked: _checkedIds.contains(item.target.code),
                      onToggleChecked: () {
                        HapticFeedback.selectionClick();
                        setState(() {
                          if (_checkedIds.contains(item.target.code)) {
                            _checkedIds.remove(item.target.code);
                          } else {
                            _checkedIds.add(item.target.code);
                          }
                        });
                      },
                      onOpenFov: () {
                        ref.read(selectedFovTargetProvider.notifier).state =
                            item.target.code;
                        ref.read(fovEyepieceModeProvider.notifier).state =
                            mode == SessionMode.visual;
                        Navigator.of(context).push(
                          MaterialPageRoute<void>(
                            builder: (_) => const FovSimulatorScreen(),
                          ),
                        );
                      },
                    ),
                    const SizedBox(height: 10),
                  ],
              ],
            ),
          ),

          // 3. BOTTOM PINNED EXPORT BAR
          Container(
            width: double.infinity,
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 18),
            decoration: BoxDecoration(
              color: scheme.surfaceContainerLow,
              borderRadius: const BorderRadius.vertical(
                top: Radius.circular(24),
              ),
            ),
            child: SafeArea(
              top: false,
              child: SizedBox(
                width: double.infinity,
                child: FilledButton.icon(
                  onPressed: _saving ? null : () => _exportToJournal(plan),
                  icon: _saving
                      ? SizedBox(
                          width: 18,
                          height: 18,
                          child: CircularProgressIndicator(
                            strokeWidth: 2,
                            color: scheme.onPrimary,
                          ),
                        )
                      : const Icon(Icons.bookmark_add_rounded, size: 18),
                  label: Text(
                    _checkedIds.isEmpty
                        ? 'Zapisz sesję w Dzienniku'
                        : 'Zapisz sesję w Dzienniku (${_checkedIds.length})',
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _SessionTargetCard extends StatelessWidget {
  const _SessionTargetCard({
    required this.item,
    required this.checked,
    required this.onToggleChecked,
    required this.onOpenFov,
  });

  final PlannedSessionTarget item;
  final bool checked;
  final VoidCallback onToggleChecked;
  final VoidCallback onOpenFov;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final textTheme = Theme.of(context).textTheme;
    final obj = item.target;

    return Material(
      color: checked ? scheme.surfaceContainerHigh : scheme.surfaceContainer,
      borderRadius: GalactiShapes.listBorderRadius,
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onToggleChecked,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(10, 14, 14, 14),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Checkbox(
                value: checked,
                onChanged: (_) => onToggleChecked(),
              ),
              const SizedBox(width: 4),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 8,
                            vertical: 3,
                          ),
                          decoration: ShapeDecoration(
                            color: scheme.primary,
                            shape: const StadiumBorder(),
                          ),
                          child: Text(
                            '${item.score}%',
                            style: GalactiTypography.mono(
                              fontSize: 11,
                              fontWeight: FontWeight.w700,
                              color: scheme.onPrimary,
                            ),
                          ),
                        ),
                        const SizedBox(width: 8),
                        Text(
                          item.windowLabel,
                          style: GalactiTypography.mono(
                            fontSize: 12,
                            fontWeight: FontWeight.w600,
                            color: scheme.onSurface,
                          ),
                        ),
                        const Spacer(),
                        Text(
                          'Max ${item.maxAltitudeDeg.round()}°',
                          style: GalactiTypography.mono(
                            fontSize: 11,
                            color: scheme.onSurfaceVariant,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 8),
                    Text(
                      '${obj.code} • ${obj.name}',
                      style: textTheme.titleMedium?.copyWith(
                        height: 1.25,
                        decoration:
                            checked ? TextDecoration.lineThrough : null,
                      ),
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                    ),
                    const SizedBox(height: 3),
                    Text(
                      item.reasonPl,
                      style: textTheme.bodySmall,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                    ),
                    const SizedBox(height: 10),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text(
                          '${obj.type} • ${item.magnitude.toStringAsFixed(1)} mag',
                          style: GalactiTypography.mono(
                            fontSize: 11,
                            color: scheme.onSurfaceVariant,
                          ),
                        ),
                        Material(
                          color: scheme.surfaceContainerHighest,
                          shape: const StadiumBorder(),
                          clipBehavior: Clip.antiAlias,
                          child: InkWell(
                            onTap: onOpenFov,
                            child: Padding(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 10,
                                vertical: 5,
                              ),
                              child: Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Icon(
                                    Icons.center_focus_weak_rounded,
                                    size: 14,
                                    color: scheme.onSurface,
                                  ),
                                  const SizedBox(width: 4),
                                  Text(
                                    'Kadr FOV',
                                    style: textTheme.labelSmall?.copyWith(
                                      color: scheme.onSurface,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
