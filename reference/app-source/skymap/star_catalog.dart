import 'coordinates.dart';

class BrightStar {
  const BrightStar({
    required this.id,
    required this.name,
    required this.constellation,
    required this.coords,
    required this.magnitude,
    this.showLabel = false,
  });

  final String id;
  final String name;
  final String constellation;
  final EquatorialCoords coords;
  final double magnitude;
  final bool showLabel;
}

class ConstellationAsterism {
  const ConstellationAsterism({
    required this.namePl,
    required this.labelCoords,
    required this.segments,
  });

  final String namePl;
  final EquatorialCoords labelCoords;

  /// Pairs of [BrightStar.id] defining the constellation stick lines.
  final List<(String, String)> segments;
}

/// Curated pure-Dart catalog of navigational stars and major northern-hemisphere
/// constellations for the interactive offline Sky Map.
class StarCatalog {
  const StarCatalog._();

  static const List<BrightStar> stars = [
    // --- Orion ---
    BrightStar(id: 'ori_bet', name: 'Betelgeza', constellation: 'Orion', coords: EquatorialCoords(raHours: 5.9195, decDegrees: 7.4071), magnitude: 0.42, showLabel: true),
    BrightStar(id: 'ori_rig', name: 'Rigel', constellation: 'Orion', coords: EquatorialCoords(raHours: 5.2423, decDegrees: -8.2016), magnitude: 0.13, showLabel: true),
    BrightStar(id: 'ori_bel', name: 'Bellatrix', constellation: 'Orion', coords: EquatorialCoords(raHours: 5.4189, decDegrees: 6.3497), magnitude: 1.64),
    BrightStar(id: 'ori_sai', name: 'Saiph', constellation: 'Orion', coords: EquatorialCoords(raHours: 5.7959, decDegrees: -9.6696), magnitude: 2.09),
    BrightStar(id: 'ori_atk', name: 'Alnitak', constellation: 'Orion', coords: EquatorialCoords(raHours: 5.6793, decDegrees: -1.9426), magnitude: 1.77),
    BrightStar(id: 'ori_alm', name: 'Alnilam', constellation: 'Orion', coords: EquatorialCoords(raHours: 5.6036, decDegrees: -1.2019), magnitude: 1.69),
    BrightStar(id: 'ori_min', name: 'Mintaka', constellation: 'Orion', coords: EquatorialCoords(raHours: 5.5334, decDegrees: -0.2991), magnitude: 2.23),

    // --- Wielka Niedźwiedzica (Ursa Major) ---
    BrightStar(id: 'uma_dub', name: 'Dubhe', constellation: 'Wielka Niedźwiedzica', coords: EquatorialCoords(raHours: 11.0621, decDegrees: 61.7510), magnitude: 1.79, showLabel: true),
    BrightStar(id: 'uma_mer', name: 'Merak', constellation: 'Wielka Niedźwiedzica', coords: EquatorialCoords(raHours: 11.0307, decDegrees: 56.3824), magnitude: 2.37),
    BrightStar(id: 'uma_phe', name: 'Phecda', constellation: 'Wielka Niedźwiedzica', coords: EquatorialCoords(raHours: 11.8972, decDegrees: 53.6948), magnitude: 2.44),
    BrightStar(id: 'uma_meg', name: 'Megrez', constellation: 'Wielka Niedźwiedzica', coords: EquatorialCoords(raHours: 12.2570, decDegrees: 57.0326), magnitude: 3.31),
    BrightStar(id: 'uma_ali', name: 'Alioth', constellation: 'Wielka Niedźwiedzica', coords: EquatorialCoords(raHours: 12.9005, decDegrees: 55.9598), magnitude: 1.77),
    BrightStar(id: 'uma_miz', name: 'Mizar', constellation: 'Wielka Niedźwiedzica', coords: EquatorialCoords(raHours: 13.3988, decDegrees: 54.9254), magnitude: 2.23),
    BrightStar(id: 'uma_alk', name: 'Alkaid', constellation: 'Wielka Niedźwiedzica', coords: EquatorialCoords(raHours: 13.7923, decDegrees: 49.3133), magnitude: 1.86),

    // --- Mała Niedźwiedzica (Ursa Minor) ---
    BrightStar(id: 'umi_pol', name: 'Polaris', constellation: 'Mała Niedźwiedzica', coords: EquatorialCoords(raHours: 2.5303, decDegrees: 89.2641), magnitude: 1.98, showLabel: true),
    BrightStar(id: 'umi_yil', name: 'Yildun', constellation: 'Mała Niedźwiedzica', coords: EquatorialCoords(raHours: 17.5369, decDegrees: 86.5864), magnitude: 4.35),
    BrightStar(id: 'umi_eps', name: 'Epsilon UMi', constellation: 'Mała Niedźwiedzica', coords: EquatorialCoords(raHours: 16.7662, decDegrees: 82.0373), magnitude: 4.21),
    BrightStar(id: 'umi_zet', name: 'Zeta UMi', constellation: 'Mała Niedźwiedzica', coords: EquatorialCoords(raHours: 15.7343, decDegrees: 77.7945), magnitude: 4.29),
    BrightStar(id: 'umi_koc', name: 'Kochab', constellation: 'Mała Niedźwiedzica', coords: EquatorialCoords(raHours: 14.8451, decDegrees: 74.1555), magnitude: 2.08),
    BrightStar(id: 'umi_phe', name: 'Pherkad', constellation: 'Mała Niedźwiedzica', coords: EquatorialCoords(raHours: 15.3455, decDegrees: 71.8340), magnitude: 3.05),
    BrightStar(id: 'umi_eta', name: 'Eta UMi', constellation: 'Mała Niedźwiedzica', coords: EquatorialCoords(raHours: 16.2918, decDegrees: 75.7553), magnitude: 4.95),

    // --- Kasjopeja (Cassiopeia) ---
    BrightStar(id: 'cas_cap', name: 'Caph', constellation: 'Kasjopeja', coords: EquatorialCoords(raHours: 0.1529, decDegrees: 59.1498), magnitude: 2.27),
    BrightStar(id: 'cas_sch', name: 'Schedar', constellation: 'Kasjopeja', coords: EquatorialCoords(raHours: 0.6751, decDegrees: 56.5373), magnitude: 2.23, showLabel: true),
    BrightStar(id: 'cas_gam', name: 'Gamma Cas', constellation: 'Kasjopeja', coords: EquatorialCoords(raHours: 0.9451, decDegrees: 60.7167), magnitude: 2.47),
    BrightStar(id: 'cas_ruc', name: 'Ruchbah', constellation: 'Kasjopeja', coords: EquatorialCoords(raHours: 1.4303, decDegrees: 60.2353), magnitude: 2.68),
    BrightStar(id: 'cas_seg', name: 'Segin', constellation: 'Kasjopeja', coords: EquatorialCoords(raHours: 1.9066, decDegrees: 63.6701), magnitude: 3.38),

    // --- Byk (Taurus) ---
    BrightStar(id: 'tau_ald', name: 'Aldebaran', constellation: 'Byk', coords: EquatorialCoords(raHours: 4.5987, decDegrees: 16.5093), magnitude: 0.85, showLabel: true),
    BrightStar(id: 'tau_eln', name: 'Elnath', constellation: 'Byk', coords: EquatorialCoords(raHours: 5.4382, decDegrees: 28.6075), magnitude: 1.65),
    BrightStar(id: 'tau_zet', name: 'Zeta Tau', constellation: 'Byk', coords: EquatorialCoords(raHours: 5.6274, decDegrees: 21.1425), magnitude: 3.00),
    BrightStar(id: 'tau_ain', name: 'Ain', constellation: 'Byk', coords: EquatorialCoords(raHours: 4.4769, decDegrees: 19.1804), magnitude: 3.53),
    BrightStar(id: 'tau_gam', name: 'Hyadum I', constellation: 'Byk', coords: EquatorialCoords(raHours: 4.3299, decDegrees: 15.6276), magnitude: 3.65),

    // --- Lew (Leo) ---
    BrightStar(id: 'leo_reg', name: 'Regulus', constellation: 'Lew', coords: EquatorialCoords(raHours: 10.1395, decDegrees: 11.9672), magnitude: 1.35, showLabel: true),
    BrightStar(id: 'leo_alg', name: 'Algieba', constellation: 'Lew', coords: EquatorialCoords(raHours: 10.3329, decDegrees: 19.8415), magnitude: 2.08),
    BrightStar(id: 'leo_eta', name: 'Eta Leo', constellation: 'Lew', coords: EquatorialCoords(raHours: 10.1222, decDegrees: 16.7627), magnitude: 3.52),
    BrightStar(id: 'leo_zet', name: 'Adhafera', constellation: 'Lew', coords: EquatorialCoords(raHours: 10.2782, decDegrees: 23.4173), magnitude: 3.44),
    BrightStar(id: 'leo_zos', name: 'Zosma', constellation: 'Lew', coords: EquatorialCoords(raHours: 11.2351, decDegrees: 20.5237), magnitude: 2.56),
    BrightStar(id: 'leo_che', name: 'Chertan', constellation: 'Lew', coords: EquatorialCoords(raHours: 11.2373, decDegrees: 15.4296), magnitude: 3.34),
    BrightStar(id: 'leo_den', name: 'Denebola', constellation: 'Lew', coords: EquatorialCoords(raHours: 11.8177, decDegrees: 14.5721), magnitude: 2.14, showLabel: true),

    // --- Łabędź (Cygnus) ---
    BrightStar(id: 'cyg_den', name: 'Deneb', constellation: 'Łabędź', coords: EquatorialCoords(raHours: 20.6905, decDegrees: 45.2803), magnitude: 1.25, showLabel: true),
    BrightStar(id: 'cyg_sad', name: 'Sadr', constellation: 'Łabędź', coords: EquatorialCoords(raHours: 20.3705, decDegrees: 40.2567), magnitude: 2.23),
    BrightStar(id: 'cyg_gie', name: 'Gienah', constellation: 'Łabędź', coords: EquatorialCoords(raHours: 20.7702, decDegrees: 33.9703), magnitude: 2.48),
    BrightStar(id: 'cyg_del', name: 'Fawaris', constellation: 'Łabędź', coords: EquatorialCoords(raHours: 19.7496, decDegrees: 45.1308), magnitude: 2.87),
    BrightStar(id: 'cyg_alb', name: 'Albireo', constellation: 'Łabędź', coords: EquatorialCoords(raHours: 19.5120, decDegrees: 27.9597), magnitude: 3.05),

    // --- Lutnia (Lyra) ---
    BrightStar(id: 'lyr_veg', name: 'Wega', constellation: 'Lutnia', coords: EquatorialCoords(raHours: 18.6156, decDegrees: 38.7837), magnitude: 0.03, showLabel: true),
    BrightStar(id: 'lyr_she', name: 'Sheliak', constellation: 'Lutnia', coords: EquatorialCoords(raHours: 18.8347, decDegrees: 33.3627), magnitude: 3.52),
    BrightStar(id: 'lyr_sul', name: 'Sulafat', constellation: 'Lutnia', coords: EquatorialCoords(raHours: 18.9824, decDegrees: 32.6896), magnitude: 3.25),
    BrightStar(id: 'lyr_zet', name: 'Zeta Lyr', constellation: 'Lutnia', coords: EquatorialCoords(raHours: 18.7460, decDegrees: 37.6051), magnitude: 4.36),
    BrightStar(id: 'lyr_del', name: 'Delta Lyr', constellation: 'Lutnia', coords: EquatorialCoords(raHours: 18.9083, decDegrees: 36.8986), magnitude: 4.22),

    // --- Orzeł (Aquila) ---
    BrightStar(id: 'aql_alt', name: 'Altair', constellation: 'Orzeł', coords: EquatorialCoords(raHours: 19.8464, decDegrees: 8.8683), magnitude: 0.76, showLabel: true),
    BrightStar(id: 'aql_tar', name: 'Tarazed', constellation: 'Orzeł', coords: EquatorialCoords(raHours: 19.7710, decDegrees: 10.6133), magnitude: 2.72),
    BrightStar(id: 'aql_als', name: 'Alshain', constellation: 'Orzeł', coords: EquatorialCoords(raHours: 19.9219, decDegrees: 6.4068), magnitude: 3.71),
    BrightStar(id: 'aql_oka', name: 'Okab', constellation: 'Orzeł', coords: EquatorialCoords(raHours: 19.0902, decDegrees: 13.8635), magnitude: 2.99),
    BrightStar(id: 'aql_del', name: 'Delta Aql', constellation: 'Orzeł', coords: EquatorialCoords(raHours: 19.4249, decDegrees: 3.1148), magnitude: 3.36),

    // --- Additional 1st-magnitude navigational stars ---
    BrightStar(id: 'cma_sir', name: 'Syriusz', constellation: 'Wielki Pies', coords: EquatorialCoords(raHours: 6.7525, decDegrees: -16.7161), magnitude: -1.46, showLabel: true),
    BrightStar(id: 'aur_cap', name: 'Kapella', constellation: 'Woźnica', coords: EquatorialCoords(raHours: 5.2782, decDegrees: 45.9980), magnitude: 0.08, showLabel: true),
    BrightStar(id: 'boo_arc', name: 'Arktur', constellation: 'Wolarz', coords: EquatorialCoords(raHours: 14.2610, decDegrees: 19.1824), magnitude: -0.05, showLabel: true),
    BrightStar(id: 'cmi_pro', name: 'Procjon', constellation: 'Mały Pies', coords: EquatorialCoords(raHours: 7.6550, decDegrees: 5.2250), magnitude: 0.34, showLabel: true),
    BrightStar(id: 'gem_pol', name: 'Polluks', constellation: 'Bliźnięta', coords: EquatorialCoords(raHours: 7.7553, decDegrees: 28.0262), magnitude: 1.14, showLabel: true),
    BrightStar(id: 'gem_cas', name: 'Kastor', constellation: 'Bliźnięta', coords: EquatorialCoords(raHours: 7.5767, decDegrees: 31.8883), magnitude: 1.58),
    BrightStar(id: 'vir_spi', name: 'Spika', constellation: 'Panna', coords: EquatorialCoords(raHours: 13.4199, decDegrees: -11.1613), magnitude: 0.97, showLabel: true),
    BrightStar(id: 'sco_ant', name: 'Antares', constellation: 'Skorpion', coords: EquatorialCoords(raHours: 16.4901, decDegrees: -26.4320), magnitude: 0.96, showLabel: true),
  ];

  static final Map<String, BrightStar> byId = {
    for (final s in stars) s.id: s,
  };

  static const List<ConstellationAsterism> constellations = [
    ConstellationAsterism(
      namePl: 'Orion',
      labelCoords: EquatorialCoords(raHours: 5.58, decDegrees: 2.0),
      segments: [
        ('ori_bet', 'ori_bel'),
        ('ori_bet', 'ori_atk'),
        ('ori_bel', 'ori_min'),
        ('ori_min', 'ori_alm'),
        ('ori_alm', 'ori_atk'),
        ('ori_min', 'ori_rig'),
        ('ori_atk', 'ori_sai'),
        ('ori_rig', 'ori_sai'),
      ],
    ),
    ConstellationAsterism(
      namePl: 'Wielka Niedźwiedzica',
      labelCoords: EquatorialCoords(raHours: 12.1, decDegrees: 58.0),
      segments: [
        ('uma_dub', 'uma_mer'),
        ('uma_mer', 'uma_phe'),
        ('uma_phe', 'uma_meg'),
        ('uma_meg', 'uma_dub'),
        ('uma_meg', 'uma_ali'),
        ('uma_ali', 'uma_miz'),
        ('uma_miz', 'uma_alk'),
      ],
    ),
    ConstellationAsterism(
      namePl: 'Mała Niedźwiedzica',
      labelCoords: EquatorialCoords(raHours: 15.6, decDegrees: 79.0),
      segments: [
        ('umi_pol', 'umi_yil'),
        ('umi_yil', 'umi_eps'),
        ('umi_eps', 'umi_zet'),
        ('umi_zet', 'umi_koc'),
        ('umi_koc', 'umi_phe'),
        ('umi_phe', 'umi_eta'),
        ('umi_eta', 'umi_zet'),
      ],
    ),
    ConstellationAsterism(
      namePl: 'Kasjopeja',
      labelCoords: EquatorialCoords(raHours: 1.0, decDegrees: 62.5),
      segments: [
        ('cas_cap', 'cas_sch'),
        ('cas_sch', 'cas_gam'),
        ('cas_gam', 'cas_ruc'),
        ('cas_ruc', 'cas_seg'),
      ],
    ),
    ConstellationAsterism(
      namePl: 'Byk',
      labelCoords: EquatorialCoords(raHours: 4.9, decDegrees: 19.5),
      segments: [
        ('tau_eln', 'tau_ain'),
        ('tau_ain', 'tau_gam'),
        ('tau_gam', 'tau_ald'),
        ('tau_ald', 'tau_zet'),
      ],
    ),
    ConstellationAsterism(
      namePl: 'Lew',
      labelCoords: EquatorialCoords(raHours: 10.9, decDegrees: 17.5),
      segments: [
        ('leo_reg', 'leo_eta'),
        ('leo_eta', 'leo_alg'),
        ('leo_alg', 'leo_zet'),
        ('leo_alg', 'leo_zos'),
        ('leo_zos', 'leo_den'),
        ('leo_den', 'leo_che'),
        ('leo_che', 'leo_reg'),
      ],
    ),
    ConstellationAsterism(
      namePl: 'Łabędź',
      labelCoords: EquatorialCoords(raHours: 20.3, decDegrees: 41.5),
      segments: [
        ('cyg_den', 'cyg_sad'),
        ('cyg_sad', 'cyg_alb'),
        ('cyg_del', 'cyg_sad'),
        ('cyg_sad', 'cyg_gie'),
      ],
    ),
    ConstellationAsterism(
      namePl: 'Lutnia',
      labelCoords: EquatorialCoords(raHours: 18.8, decDegrees: 36.0),
      segments: [
        ('lyr_veg', 'lyr_zet'),
        ('lyr_zet', 'lyr_del'),
        ('lyr_del', 'lyr_sul'),
        ('lyr_sul', 'lyr_she'),
        ('lyr_she', 'lyr_zet'),
      ],
    ),
    ConstellationAsterism(
      namePl: 'Orzeł',
      labelCoords: EquatorialCoords(raHours: 19.6, decDegrees: 8.5),
      segments: [
        ('aql_tar', 'aql_alt'),
        ('aql_alt', 'aql_als'),
        ('aql_oka', 'aql_del'),
        ('aql_del', 'aql_alt'),
      ],
    ),
  ];
}
