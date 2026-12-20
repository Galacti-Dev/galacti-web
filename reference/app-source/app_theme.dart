import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

enum GalactiThemeMode {
  monochrome,
  redLight,
}

class GalactiShapes {
  static const double heroRadius = 28;
  static const double cardRadius = 24;
  static const double listRadius = 20;
  static const double smallRadius = 14;

  static final BorderRadius heroBorderRadius = BorderRadius.circular(heroRadius);
  static final BorderRadius cardBorderRadius = BorderRadius.circular(cardRadius);
  static final BorderRadius listBorderRadius = BorderRadius.circular(listRadius);
}

class GalactiTypography {
  static TextStyle mono({
    required double fontSize,
    FontWeight fontWeight = FontWeight.w500,
    Color? color,
    double? letterSpacing,
    double? height,
  }) {
    return GoogleFonts.jetBrainsMono(
      fontSize: fontSize,
      fontWeight: fontWeight,
      color: color,
      letterSpacing: letterSpacing,
      height: height,
      fontFeatures: const [FontFeature.tabularFigures()],
    );
  }
}

class AppTheme {
  static const ColorScheme monochromeScheme = ColorScheme(
    brightness: Brightness.dark,
    primary: Color(0xFFF5F5F5),
    onPrimary: Color(0xFF111111),
    primaryContainer: Color(0xFF2E2E34),
    onPrimaryContainer: Color(0xFFF5F5F5),
    secondary: Color(0xFFD4D4DC),
    onSecondary: Color(0xFF111111),
    secondaryContainer: Color(0xFF323238),
    onSecondaryContainer: Color(0xFFF5F5F5),
    tertiary: Color(0xFFB4B4BE),
    onTertiary: Color(0xFF111111),
    tertiaryContainer: Color(0xFF28282E),
    onTertiaryContainer: Color(0xFFF5F5F5),
    error: Color(0xFFFFB4AB),
    onError: Color(0xFF690005),
    errorContainer: Color(0xFF3A1D1D),
    onErrorContainer: Color(0xFFFFDAD6),
    surface: Color(0xFF111111),
    onSurface: Color(0xFFF5F5F5),
    onSurfaceVariant: Color(0xFF9A9AA2),
    surfaceContainerLowest: Color(0xFF0B0B0C),
    surfaceContainerLow: Color(0xFF18181B),
    surfaceContainer: Color(0xFF202024),
    surfaceContainerHigh: Color(0xFF2A2A2F),
    surfaceContainerHighest: Color(0xFF34343A),
    outline: Color(0xFF4C4C54),
    outlineVariant: Color(0xFF2C2C32),
    shadow: Colors.transparent,
    scrim: Color(0xCC000000),
    inverseSurface: Color(0xFFF5F5F5),
    onInverseSurface: Color(0xFF111111),
    inversePrimary: Color(0xFF202024),
  );

  static const ColorScheme redLightScheme = ColorScheme(
    brightness: Brightness.dark,
    primary: Color(0xFFFF2E2E),
    onPrimary: Color(0xFF000000),
    primaryContainer: Color(0xFF330000),
    onPrimaryContainer: Color(0xFFFF2E2E),
    secondary: Color(0xFFD92626),
    onSecondary: Color(0xFF000000),
    secondaryContainer: Color(0xFF330000),
    onSecondaryContainer: Color(0xFFFF2E2E),
    tertiary: Color(0xFFB81F1F),
    onTertiary: Color(0xFF000000),
    tertiaryContainer: Color(0xFF260000),
    onTertiaryContainer: Color(0xFFFF2E2E),
    error: Color(0xFFFF2E2E),
    onError: Color(0xFF000000),
    errorContainer: Color(0xFF2E0000),
    onErrorContainer: Color(0xFFFF2E2E),
    surface: Color(0xFF000000),
    onSurface: Color(0xFFFF2E2E),
    onSurfaceVariant: Color(0xFFA31D1D),
    surfaceContainerLowest: Color(0xFF000000),
    surfaceContainerLow: Color(0xFF0D0000),
    surfaceContainer: Color(0xFF160000),
    surfaceContainerHigh: Color(0xFF220000),
    surfaceContainerHighest: Color(0xFF2E0000),
    outline: Color(0xFF5C0A0A),
    outlineVariant: Color(0xFF330404),
    shadow: Colors.transparent,
    scrim: Color(0xCC000000),
    inverseSurface: Color(0xFFFF2E2E),
    onInverseSurface: Color(0xFF000000),
    inversePrimary: Color(0xFF220000),
  );

  static ThemeData buildTheme(GalactiThemeMode mode) {
    final scheme =
        mode == GalactiThemeMode.redLight ? redLightScheme : monochromeScheme;

    final baseTextTheme = GoogleFonts.plusJakartaSansTextTheme(
      ThemeData(brightness: Brightness.dark).textTheme,
    );

    final textTheme = baseTextTheme.copyWith(
      displayLarge: baseTextTheme.displayLarge?.copyWith(
        fontSize: 48,
        fontWeight: FontWeight.w700,
        letterSpacing: -1.4,
        height: 1.05,
        color: scheme.onSurface,
      ),
      displayMedium: baseTextTheme.displayMedium?.copyWith(
        fontSize: 44,
        fontWeight: FontWeight.w700,
        letterSpacing: -1.2,
        height: 1.08,
        color: scheme.onSurface,
      ),
      displaySmall: baseTextTheme.displaySmall?.copyWith(
        fontSize: 34,
        fontWeight: FontWeight.w700,
        letterSpacing: -0.8,
        height: 1.12,
        color: scheme.onSurface,
      ),
      headlineMedium: baseTextTheme.headlineMedium?.copyWith(
        fontSize: 26,
        fontWeight: FontWeight.w700,
        letterSpacing: -0.5,
        color: scheme.onSurface,
      ),
      headlineSmall: baseTextTheme.headlineSmall?.copyWith(
        fontSize: 22,
        fontWeight: FontWeight.w700,
        letterSpacing: -0.4,
        color: scheme.onSurface,
      ),
      titleLarge: baseTextTheme.titleLarge?.copyWith(
        fontSize: 18,
        fontWeight: FontWeight.w700,
        letterSpacing: -0.2,
        color: scheme.onSurface,
      ),
      titleMedium: baseTextTheme.titleMedium?.copyWith(
        fontSize: 16,
        fontWeight: FontWeight.w600,
        letterSpacing: -0.1,
        color: scheme.onSurface,
      ),
      titleSmall: baseTextTheme.titleSmall?.copyWith(
        fontSize: 14,
        fontWeight: FontWeight.w600,
        color: scheme.onSurface,
      ),
      bodyLarge: baseTextTheme.bodyLarge?.copyWith(
        fontSize: 15,
        fontWeight: FontWeight.w400,
        height: 1.5,
        color: scheme.onSurface,
      ),
      bodyMedium: baseTextTheme.bodyMedium?.copyWith(
        fontSize: 14,
        fontWeight: FontWeight.w400,
        height: 1.45,
        color: scheme.onSurfaceVariant,
      ),
      bodySmall: baseTextTheme.bodySmall?.copyWith(
        fontSize: 12,
        fontWeight: FontWeight.w400,
        height: 1.4,
        color: scheme.onSurfaceVariant,
      ),
      labelLarge: baseTextTheme.labelLarge?.copyWith(
        fontSize: 13,
        fontWeight: FontWeight.w600,
        letterSpacing: 0.1,
        color: scheme.onSurface,
      ),
      labelMedium: baseTextTheme.labelMedium?.copyWith(
        fontSize: 12,
        fontWeight: FontWeight.w500,
        letterSpacing: 0.2,
        color: scheme.onSurfaceVariant,
      ),
      labelSmall: baseTextTheme.labelSmall?.copyWith(
        fontSize: 11,
        fontWeight: FontWeight.w600,
        letterSpacing: 0.6,
        color: scheme.onSurfaceVariant,
      ),
    );

    return ThemeData(
      useMaterial3: true,
      brightness: Brightness.dark,
      colorScheme: scheme,
      scaffoldBackgroundColor: scheme.surface,
      textTheme: textTheme,
      splashFactory: InkSparkle.splashFactory,
      appBarTheme: AppBarTheme(
        backgroundColor: scheme.surface,
        foregroundColor: scheme.onSurface,
        elevation: 0,
        scrolledUnderElevation: 0,
        surfaceTintColor: Colors.transparent,
      ),
      cardTheme: CardThemeData(
        color: scheme.surfaceContainer,
        elevation: 0,
        shadowColor: Colors.transparent,
        surfaceTintColor: Colors.transparent,
        margin: EdgeInsets.zero,
        shape: RoundedRectangleBorder(
          borderRadius: GalactiShapes.heroBorderRadius,
        ),
      ),
      navigationBarTheme: NavigationBarThemeData(
        backgroundColor: scheme.surfaceContainerLow,
        elevation: 0,
        shadowColor: Colors.transparent,
        surfaceTintColor: Colors.transparent,
        height: 76,
        indicatorColor: scheme.secondaryContainer,
        indicatorShape: const StadiumBorder(),
        labelBehavior: NavigationDestinationLabelBehavior.alwaysShow,
        iconTheme: WidgetStateProperty.resolveWith((states) {
          final selected = states.contains(WidgetState.selected);
          return IconThemeData(
            color: selected ? scheme.onSecondaryContainer : scheme.onSurfaceVariant,
            size: 24,
          );
        }),
        labelTextStyle: WidgetStateProperty.resolveWith((states) {
          final selected = states.contains(WidgetState.selected);
          return textTheme.labelMedium?.copyWith(
            fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
            color: selected ? scheme.onSurface : scheme.onSurfaceVariant,
          );
        }),
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          elevation: 0,
          shadowColor: Colors.transparent,
          shape: const StadiumBorder(),
          minimumSize: const Size(48, 48),
          padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 12),
          textStyle: textTheme.labelLarge,
        ),
      ),
      chipTheme: ChipThemeData(
        backgroundColor: scheme.surfaceContainer,
        selectedColor: scheme.primary,
        disabledColor: scheme.surfaceContainerLow,
        side: BorderSide.none,
        shape: const StadiumBorder(),
        elevation: 0,
        pressElevation: 0,
        showCheckmark: false,
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
        labelStyle: WidgetStateTextStyle.resolveWith((states) {
          final selected = states.contains(WidgetState.selected);
          return (textTheme.labelLarge ?? const TextStyle()).copyWith(
            color: selected ? scheme.onPrimary : scheme.onSurface,
            fontWeight: selected ? FontWeight.w700 : FontWeight.w600,
          );
        }),
      ),
      segmentedButtonTheme: SegmentedButtonThemeData(
        style: ButtonStyle(
          elevation: const WidgetStatePropertyAll(0),
          side: const WidgetStatePropertyAll(BorderSide.none),
          shape: const WidgetStatePropertyAll(StadiumBorder()),
          backgroundColor: WidgetStateProperty.resolveWith((states) {
            if (states.contains(WidgetState.selected)) {
              return scheme.primary;
            }
            return scheme.surfaceContainer;
          }),
          foregroundColor: WidgetStateProperty.resolveWith((states) {
            if (states.contains(WidgetState.selected)) {
              return scheme.onPrimary;
            }
            return scheme.onSurfaceVariant;
          }),
          iconColor: WidgetStateProperty.resolveWith((states) {
            if (states.contains(WidgetState.selected)) {
              return scheme.onPrimary;
            }
            return scheme.onSurfaceVariant;
          }),
          textStyle: WidgetStatePropertyAll(textTheme.labelLarge),
          padding: const WidgetStatePropertyAll(
            EdgeInsets.symmetric(horizontal: 14, vertical: 12),
          ),
        ),
      ),
      searchBarTheme: SearchBarThemeData(
        elevation: const WidgetStatePropertyAll(0),
        backgroundColor: WidgetStatePropertyAll(scheme.surfaceContainer),
        surfaceTintColor: const WidgetStatePropertyAll(Colors.transparent),
        shadowColor: const WidgetStatePropertyAll(Colors.transparent),
        shape: const WidgetStatePropertyAll(StadiumBorder()),
        padding: const WidgetStatePropertyAll(
          EdgeInsets.symmetric(horizontal: 16),
        ),
        hintStyle: WidgetStatePropertyAll(
          textTheme.bodyMedium?.copyWith(color: scheme.onSurfaceVariant),
        ),
        textStyle: WidgetStatePropertyAll(
          textTheme.bodyLarge?.copyWith(color: scheme.onSurface),
        ),
      ),
      bottomSheetTheme: BottomSheetThemeData(
        backgroundColor: scheme.surfaceContainerLow,
        elevation: 0,
        surfaceTintColor: Colors.transparent,
        shape: const RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
        ),
      ),
      dividerTheme: DividerThemeData(
        color: scheme.outlineVariant,
        thickness: 1,
        space: 1,
      ),
    );
  }
}
