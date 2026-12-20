import 'coordinates.dart';
import 'ephemeris_engine.dart';
import 'lunar_engine.dart';

/// Unified astronomical target (deep-sky catalog object, planet, or Moon) used
/// across Today, Catalogs, Elevation Chart, and FOV Simulator.
class AstroCatalogTarget {
  const AstroCatalogTarget({
    required this.code,
    required this.name,
    required this.type,
    required this.constellation,
    required this.catalog,
    required this.angularMajorArcmin,
    required this.angularMinorArcmin,
    this.positionAngleDeg = 0.0,
    this.fixedCoords,
    this.fixedMagnitude,
    this.planet,
    this.isMoon = false,
  });

  final String code;
  final String name;
  final String type;
  final String constellation;
  final String catalog;
  final double angularMajorArcmin;
  final double angularMinorArcmin;
  final double positionAngleDeg;
  final EquatorialCoords? fixedCoords;
  final double? fixedMagnitude;
  final SolarPlanet? planet;
  final bool isMoon;

  EquatorialCoords equatorialAt(DateTime dateTime) {
    if (isMoon) return LunarEngine.moonEquatorial(dateTime);
    if (planet != null) {
      return EphemerisEngine.planetEquatorialData(planet!, dateTime).equatorial;
    }
    return fixedCoords!;
  }

  HorizontalCoords horizontalAt(DateTime dateTime, double latDeg, double lonDeg) {
    if (isMoon) return LunarEngine.moonHorizontal(dateTime, latDeg, lonDeg);
    if (planet != null) {
      return EphemerisEngine.planetPosition(planet!, dateTime, latDeg, lonDeg)
          .horizontal;
    }
    return equatorialToHorizontal(fixedCoords!, dateTime, latDeg, lonDeg);
  }

  double magnitudeAt(DateTime dateTime) {
    if (isMoon) return -11.5;
    if (planet != null) {
      return EphemerisEngine.planetEquatorialData(planet!, dateTime)
          .approxMagnitude;
    }
    return fixedMagnitude ?? 0.0;
  }

  String formattedMagnitudeAt(DateTime dateTime) {
    return '${magnitudeAt(dateTime).toStringAsFixed(1)} mag';
  }

  VisibilityProfile visibilityProfile(
    DateTime referenceTime,
    double latDeg,
    double lonDeg,
  ) {
    if (planet != null) {
      return EphemerisEngine.computePlanetVisibility(
        planet!,
        referenceTime,
        latDeg,
        lonDeg,
      );
    }
    return EphemerisEngine.computeFixedObjectVisibility(
      equatorialAt(referenceTime),
      referenceTime,
      latDeg,
      lonDeg,
    );
  }
}

/// Curated offline catalog of bright Messier, Caldwell, and Solar System targets
/// with real J2000 coordinates and angular dimensions.
class AstroCatalogData {
  const AstroCatalogData._();

  static const List<AstroCatalogTarget> targets = [
    AstroCatalogTarget(
      code: 'M31',
      name: 'Galaktyka Andromedy',
      type: 'Galaktyka spiralna',
      constellation: 'Andromeda',
      catalog: 'Messier',
      fixedCoords: EquatorialCoords(raHours: 0.7123, decDegrees: 41.2689),
      fixedMagnitude: 3.4,
      angularMajorArcmin: 178.0,
      angularMinorArcmin: 63.0,
      positionAngleDeg: -35.0,
    ),
    AstroCatalogTarget(
      code: 'M42',
      name: 'Wielka Mgławica w Orionie',
      type: 'Mgławica emisyjna',
      constellation: 'Orion',
      catalog: 'Messier',
      fixedCoords: EquatorialCoords(raHours: 5.5881, decDegrees: -5.3911),
      fixedMagnitude: 4.0,
      angularMajorArcmin: 85.0,
      angularMinorArcmin: 60.0,
      positionAngleDeg: 15.0,
    ),
    AstroCatalogTarget(
      code: 'M45',
      name: 'Plejady',
      type: 'Gromada otwarta',
      constellation: 'Byk',
      catalog: 'Messier',
      fixedCoords: EquatorialCoords(raHours: 3.7833, decDegrees: 24.1167),
      fixedMagnitude: 1.6,
      angularMajorArcmin: 110.0,
      angularMinorArcmin: 110.0,
    ),
    AstroCatalogTarget(
      code: 'C14',
      name: 'Podwójna Gromada h+χ',
      type: 'Gromada otwarta',
      constellation: 'Perseusz',
      catalog: 'Caldwell',
      fixedCoords: EquatorialCoords(raHours: 2.3333, decDegrees: 57.1333),
      fixedMagnitude: 3.7,
      angularMajorArcmin: 60.0,
      angularMinorArcmin: 30.0,
    ),
    AstroCatalogTarget(
      code: 'M1',
      name: 'Mgławica Krab',
      type: 'Pozostałość supernowej',
      constellation: 'Byk',
      catalog: 'Messier',
      fixedCoords: EquatorialCoords(raHours: 5.5755, decDegrees: 22.0145),
      fixedMagnitude: 8.4,
      angularMajorArcmin: 6.0,
      angularMinorArcmin: 4.0,
    ),
    AstroCatalogTarget(
      code: 'M13',
      name: 'Wielka Gromada w Herkulesie',
      type: 'Gromada kulista',
      constellation: 'Herkules',
      catalog: 'Messier',
      fixedCoords: EquatorialCoords(raHours: 16.6949, decDegrees: 36.4613),
      fixedMagnitude: 5.8,
      angularMajorArcmin: 20.0,
      angularMinorArcmin: 20.0,
    ),
    AstroCatalogTarget(
      code: 'M57',
      name: 'Mgławica Pierścień',
      type: 'Mgławica planetarna',
      constellation: 'Lutnia',
      catalog: 'Messier',
      fixedCoords: EquatorialCoords(raHours: 18.8931, decDegrees: 33.0292),
      fixedMagnitude: 8.8,
      angularMajorArcmin: 1.4,
      angularMinorArcmin: 1.0,
    ),
    AstroCatalogTarget(
      code: 'M81',
      name: 'Galaktyka Bodego',
      type: 'Galaktyka spiralna',
      constellation: 'Wielka Niedźwiedzica',
      catalog: 'Messier',
      fixedCoords: EquatorialCoords(raHours: 9.9259, decDegrees: 69.0653),
      fixedMagnitude: 6.9,
      angularMajorArcmin: 26.9,
      angularMinorArcmin: 14.1,
      positionAngleDeg: -23.0,
    ),
    AstroCatalogTarget(
      code: 'C20',
      name: 'Mgławica Ameryka Północna',
      type: 'Mgławica emisyjna',
      constellation: 'Łabędź',
      catalog: 'Caldwell',
      fixedCoords: EquatorialCoords(raHours: 20.9800, decDegrees: 44.3300),
      fixedMagnitude: 4.0,
      angularMajorArcmin: 120.0,
      angularMinorArcmin: 100.0,
    ),
    AstroCatalogTarget(
      code: 'MOON',
      name: 'Księżyc',
      type: 'Naturalny satelita',
      constellation: 'Układ Słoneczny',
      catalog: 'Układ Słoneczny',
      angularMajorArcmin: 31.1,
      angularMinorArcmin: 31.1,
      isMoon: true,
    ),
    AstroCatalogTarget(
      code: 'JUP',
      name: 'Jowisz',
      type: 'Planeta',
      constellation: 'Układ Słoneczny',
      catalog: 'Układ Słoneczny',
      angularMajorArcmin: 0.78,
      angularMinorArcmin: 0.73,
      planet: SolarPlanet.jupiter,
    ),
    AstroCatalogTarget(
      code: 'SAT',
      name: 'Saturn',
      type: 'Planeta',
      constellation: 'Układ Słoneczny',
      catalog: 'Układ Słoneczny',
      angularMajorArcmin: 0.32,
      angularMinorArcmin: 0.30,
      planet: SolarPlanet.saturn,
    ),
    AstroCatalogTarget(
      code: 'MAR',
      name: 'Mars',
      type: 'Planeta',
      constellation: 'Układ Słoneczny',
      catalog: 'Układ Słoneczny',
      angularMajorArcmin: 0.24,
      angularMinorArcmin: 0.24,
      planet: SolarPlanet.mars,
    ),
    AstroCatalogTarget(
      code: 'VEN',
      name: 'Wenus',
      type: 'Planeta',
      constellation: 'Układ Słoneczny',
      catalog: 'Układ Słoneczny',
      angularMajorArcmin: 0.35,
      angularMinorArcmin: 0.35,
      planet: SolarPlanet.venus,
    ),
    AstroCatalogTarget(
      code: 'MER',
      name: 'Merkury',
      type: 'Planeta',
      constellation: 'Układ Słoneczny',
      catalog: 'Układ Słoneczny',
      angularMajorArcmin: 0.12,
      angularMinorArcmin: 0.12,
      planet: SolarPlanet.mercury,
    ),
    AstroCatalogTarget(
      code: 'URA',
      name: 'Uran',
      type: 'Planeta',
      constellation: 'Układ Słoneczny',
      catalog: 'Układ Słoneczny',
      angularMajorArcmin: 0.06,
      angularMinorArcmin: 0.06,
      planet: SolarPlanet.uranus,
    ),
    AstroCatalogTarget(
      code: 'NEP',
      name: 'Neptun',
      type: 'Planeta',
      constellation: 'Układ Słoneczny',
      catalog: 'Układ Słoneczny',
      angularMajorArcmin: 0.04,
      angularMinorArcmin: 0.04,
      planet: SolarPlanet.neptune,
    ),
  ];

  static AstroCatalogTarget byCode(String code) {
    return targets.firstWhere(
      (t) => t.code == code,
      orElse: () => targets.first,
    );
  }
}
