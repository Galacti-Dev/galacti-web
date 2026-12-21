export interface BrightStar {
  id: string;
  name: string;
  constellation: string;
  raHours: number;
  decDeg: number;
  magnitude: number;
  showLabel?: boolean;
}

export interface Asterism {
  namePl: string;
  labelRaHours: number;
  labelDecDeg: number;
  /** Pairs of BrightStar.id defining the constellation stick lines. */
  segments: ReadonlyArray<readonly [string, string]>;
}

/**
 * Curated catalog of navigational stars and major northern-hemisphere
 * constellations ported 1:1 from `reference/app-source/skymap/star_catalog.dart`.
 */
export const BRIGHT_STARS: readonly BrightStar[] = [
  // --- Orion ---
  { id: 'ori_bet', name: 'Betelgeza', constellation: 'Orion', raHours: 5.9195, decDeg: 7.4071, magnitude: 0.42, showLabel: true },
  { id: 'ori_rig', name: 'Rigel', constellation: 'Orion', raHours: 5.2423, decDeg: -8.2016, magnitude: 0.13, showLabel: true },
  { id: 'ori_bel', name: 'Bellatrix', constellation: 'Orion', raHours: 5.4189, decDeg: 6.3497, magnitude: 1.64 },
  { id: 'ori_sai', name: 'Saiph', constellation: 'Orion', raHours: 5.7959, decDeg: -9.6696, magnitude: 2.09 },
  { id: 'ori_atk', name: 'Alnitak', constellation: 'Orion', raHours: 5.6793, decDeg: -1.9426, magnitude: 1.77 },
  { id: 'ori_alm', name: 'Alnilam', constellation: 'Orion', raHours: 5.6036, decDeg: -1.2019, magnitude: 1.69 },
  { id: 'ori_min', name: 'Mintaka', constellation: 'Orion', raHours: 5.5334, decDeg: -0.2991, magnitude: 2.23 },

  // --- Wielka Niedźwiedzica (Ursa Major) ---
  { id: 'uma_dub', name: 'Dubhe', constellation: 'Wielka Niedźwiedzica', raHours: 11.0621, decDeg: 61.7510, magnitude: 1.79, showLabel: true },
  { id: 'uma_mer', name: 'Merak', constellation: 'Wielka Niedźwiedzica', raHours: 11.0307, decDeg: 56.3824, magnitude: 2.37 },
  { id: 'uma_phe', name: 'Phecda', constellation: 'Wielka Niedźwiedzica', raHours: 11.8972, decDeg: 53.6948, magnitude: 2.44 },
  { id: 'uma_meg', name: 'Megrez', constellation: 'Wielka Niedźwiedzica', raHours: 12.2570, decDeg: 57.0326, magnitude: 3.31 },
  { id: 'uma_ali', name: 'Alioth', constellation: 'Wielka Niedźwiedzica', raHours: 12.9005, decDeg: 55.9598, magnitude: 1.77 },
  { id: 'uma_miz', name: 'Mizar', constellation: 'Wielka Niedźwiedzica', raHours: 13.3988, decDeg: 54.9254, magnitude: 2.23 },
  { id: 'uma_alk', name: 'Alkaid', constellation: 'Wielka Niedźwiedzica', raHours: 13.7923, decDeg: 49.3133, magnitude: 1.86 },

  // --- Mała Niedźwiedzica (Ursa Minor) ---
  { id: 'umi_pol', name: 'Polaris', constellation: 'Mała Niedźwiedzica', raHours: 2.5303, decDeg: 89.2641, magnitude: 1.98, showLabel: true },
  { id: 'umi_yil', name: 'Yildun', constellation: 'Mała Niedźwiedzica', raHours: 17.5369, decDeg: 86.5864, magnitude: 4.35 },
  { id: 'umi_eps', name: 'Epsilon UMi', constellation: 'Mała Niedźwiedzica', raHours: 16.7662, decDeg: 82.0373, magnitude: 4.21 },
  { id: 'umi_zet', name: 'Zeta UMi', constellation: 'Mała Niedźwiedzica', raHours: 15.7343, decDeg: 77.7945, magnitude: 4.29 },
  { id: 'umi_koc', name: 'Kochab', constellation: 'Mała Niedźwiedzica', raHours: 14.8451, decDeg: 74.1555, magnitude: 2.08 },
  { id: 'umi_phe', name: 'Pherkad', constellation: 'Mała Niedźwiedzica', raHours: 15.3455, decDeg: 71.8340, magnitude: 3.05 },
  { id: 'umi_eta', name: 'Eta UMi', constellation: 'Mała Niedźwiedzica', raHours: 16.2918, decDeg: 75.7553, magnitude: 4.95 },

  // --- Kasjopeja (Cassiopeia) ---
  { id: 'cas_cap', name: 'Caph', constellation: 'Kasjopeja', raHours: 0.1529, decDeg: 59.1498, magnitude: 2.27 },
  { id: 'cas_sch', name: 'Schedar', constellation: 'Kasjopeja', raHours: 0.6751, decDeg: 56.5373, magnitude: 2.23, showLabel: true },
  { id: 'cas_gam', name: 'Gamma Cas', constellation: 'Kasjopeja', raHours: 0.9451, decDeg: 60.7167, magnitude: 2.47 },
  { id: 'cas_ruc', name: 'Ruchbah', constellation: 'Kasjopeja', raHours: 1.4303, decDeg: 60.2353, magnitude: 2.68 },
  { id: 'cas_seg', name: 'Segin', constellation: 'Kasjopeja', raHours: 1.9066, decDeg: 63.6701, magnitude: 3.38 },

  // --- Byk (Taurus) ---
  { id: 'tau_ald', name: 'Aldebaran', constellation: 'Byk', raHours: 4.5987, decDeg: 16.5093, magnitude: 0.85, showLabel: true },
  { id: 'tau_eln', name: 'Elnath', constellation: 'Byk', raHours: 5.4382, decDeg: 28.6075, magnitude: 1.65 },
  { id: 'tau_zet', name: 'Zeta Tau', constellation: 'Byk', raHours: 5.6274, decDeg: 21.1425, magnitude: 3.00 },
  { id: 'tau_ain', name: 'Ain', constellation: 'Byk', raHours: 4.4769, decDeg: 19.1804, magnitude: 3.53 },
  { id: 'tau_gam', name: 'Hyadum I', constellation: 'Byk', raHours: 4.3299, decDeg: 15.6276, magnitude: 3.65 },

  // --- Lew (Leo) ---
  { id: 'leo_reg', name: 'Regulus', constellation: 'Lew', raHours: 10.1395, decDeg: 11.9672, magnitude: 1.35, showLabel: true },
  { id: 'leo_alg', name: 'Algieba', constellation: 'Lew', raHours: 10.3329, decDeg: 19.8415, magnitude: 2.08 },
  { id: 'leo_eta', name: 'Eta Leo', constellation: 'Lew', raHours: 10.1222, decDeg: 16.7627, magnitude: 3.52 },
  { id: 'leo_zet', name: 'Adhafera', constellation: 'Lew', raHours: 10.2782, decDeg: 23.4173, magnitude: 3.44 },
  { id: 'leo_zos', name: 'Zosma', constellation: 'Lew', raHours: 11.2351, decDeg: 20.5237, magnitude: 2.56 },
  { id: 'leo_che', name: 'Chertan', constellation: 'Lew', raHours: 11.2373, decDeg: 15.4296, magnitude: 3.34 },
  { id: 'leo_den', name: 'Denebola', constellation: 'Lew', raHours: 11.8177, decDeg: 14.5721, magnitude: 2.14, showLabel: true },

  // --- Łabędź (Cygnus) ---
  { id: 'cyg_den', name: 'Deneb', constellation: 'Łabędź', raHours: 20.6905, decDeg: 45.2803, magnitude: 1.25, showLabel: true },
  { id: 'cyg_sad', name: 'Sadr', constellation: 'Łabędź', raHours: 20.3705, decDeg: 40.2567, magnitude: 2.23 },
  { id: 'cyg_gie', name: 'Gienah', constellation: 'Łabędź', raHours: 20.7702, decDeg: 33.9703, magnitude: 2.48 },
  { id: 'cyg_del', name: 'Fawaris', constellation: 'Łabędź', raHours: 19.7496, decDeg: 45.1308, magnitude: 2.87 },
  { id: 'cyg_alb', name: 'Albireo', constellation: 'Łabędź', raHours: 19.5120, decDeg: 27.9597, magnitude: 3.05 },

  // --- Lutnia (Lyra) ---
  { id: 'lyr_veg', name: 'Wega', constellation: 'Lutnia', raHours: 18.6156, decDeg: 38.7837, magnitude: 0.03, showLabel: true },
  { id: 'lyr_she', name: 'Sheliak', constellation: 'Lutnia', raHours: 18.8347, decDeg: 33.3627, magnitude: 3.52 },
  { id: 'lyr_sul', name: 'Sulafat', constellation: 'Lutnia', raHours: 18.9824, decDeg: 32.6896, magnitude: 3.25 },
  { id: 'lyr_zet', name: 'Zeta Lyr', constellation: 'Lutnia', raHours: 18.7460, decDeg: 37.6051, magnitude: 4.36 },
  { id: 'lyr_del', name: 'Delta Lyr', constellation: 'Lutnia', raHours: 18.9083, decDeg: 36.8986, magnitude: 4.22 },

  // --- Orzeł (Aquila) ---
  { id: 'aql_alt', name: 'Altair', constellation: 'Orzeł', raHours: 19.8464, decDeg: 8.8683, magnitude: 0.76, showLabel: true },
  { id: 'aql_tar', name: 'Tarazed', constellation: 'Orzeł', raHours: 19.7710, decDeg: 10.6133, magnitude: 2.72 },
  { id: 'aql_als', name: 'Alshain', constellation: 'Orzeł', raHours: 19.9219, decDeg: 6.4068, magnitude: 3.71 },
  { id: 'aql_oka', name: 'Okab', constellation: 'Orzeł', raHours: 19.0902, decDeg: 13.8635, magnitude: 2.99 },
  { id: 'aql_del', name: 'Delta Aql', constellation: 'Orzeł', raHours: 19.4249, decDeg: 3.1148, magnitude: 3.36 },

  // --- Additional 1st-magnitude navigational stars ---
  { id: 'cma_sir', name: 'Syriusz', constellation: 'Wielki Pies', raHours: 6.7525, decDeg: -16.7161, magnitude: -1.46, showLabel: true },
  { id: 'aur_cap', name: 'Kapella', constellation: 'Woźnica', raHours: 5.2782, decDeg: 45.9980, magnitude: 0.08, showLabel: true },
  { id: 'boo_arc', name: 'Arktur', constellation: 'Wolarz', raHours: 14.2610, decDeg: 19.1824, magnitude: -0.05, showLabel: true },
  { id: 'cmi_pro', name: 'Procjon', constellation: 'Mały Pies', raHours: 7.6550, decDeg: 5.2250, magnitude: 0.34, showLabel: true },
  { id: 'gem_pol', name: 'Polluks', constellation: 'Bliźnięta', raHours: 7.7553, decDeg: 28.0262, magnitude: 1.14, showLabel: true },
  { id: 'gem_cas', name: 'Kastor', constellation: 'Bliźnięta', raHours: 7.5767, decDeg: 31.8883, magnitude: 1.58 },
  { id: 'vir_spi', name: 'Spika', constellation: 'Panna', raHours: 13.4199, decDeg: -11.1613, magnitude: 0.97, showLabel: true },
  { id: 'sco_ant', name: 'Antares', constellation: 'Skorpion', raHours: 16.4901, decDeg: -26.4320, magnitude: 0.96, showLabel: true },
];

export const STARS_BY_ID: Readonly<Record<string, BrightStar>> = Object.fromEntries(
  BRIGHT_STARS.map((star) => [star.id, star]),
);

export const CONSTELLATIONS: readonly Asterism[] = [
  {
    namePl: 'Orion',
    labelRaHours: 5.58,
    labelDecDeg: 2.0,
    segments: [
      ['ori_bet', 'ori_bel'],
      ['ori_bet', 'ori_atk'],
      ['ori_bel', 'ori_min'],
      ['ori_min', 'ori_alm'],
      ['ori_alm', 'ori_atk'],
      ['ori_min', 'ori_rig'],
      ['ori_atk', 'ori_sai'],
      ['ori_rig', 'ori_sai'],
    ],
  },
  {
    namePl: 'Wielka Niedźwiedzica',
    labelRaHours: 12.1,
    labelDecDeg: 58.0,
    segments: [
      ['uma_dub', 'uma_mer'],
      ['uma_mer', 'uma_phe'],
      ['uma_phe', 'uma_meg'],
      ['uma_meg', 'uma_dub'],
      ['uma_meg', 'uma_ali'],
      ['uma_ali', 'uma_miz'],
      ['uma_miz', 'uma_alk'],
    ],
  },
  {
    namePl: 'Mała Niedźwiedzica',
    labelRaHours: 15.6,
    labelDecDeg: 79.0,
    segments: [
      ['umi_pol', 'umi_yil'],
      ['umi_yil', 'umi_eps'],
      ['umi_eps', 'umi_zet'],
      ['umi_zet', 'umi_koc'],
      ['umi_koc', 'umi_phe'],
      ['umi_phe', 'umi_eta'],
      ['umi_eta', 'umi_zet'],
    ],
  },
  {
    namePl: 'Kasjopeja',
    labelRaHours: 1.0,
    labelDecDeg: 62.5,
    segments: [
      ['cas_cap', 'cas_sch'],
      ['cas_sch', 'cas_gam'],
      ['cas_gam', 'cas_ruc'],
      ['cas_ruc', 'cas_seg'],
    ],
  },
  {
    namePl: 'Byk',
    labelRaHours: 4.9,
    labelDecDeg: 19.5,
    segments: [
      ['tau_eln', 'tau_ain'],
      ['tau_ain', 'tau_gam'],
      ['tau_gam', 'tau_ald'],
      ['tau_ald', 'tau_zet'],
    ],
  },
  {
    namePl: 'Lew',
    labelRaHours: 10.9,
    labelDecDeg: 17.5,
    segments: [
      ['leo_reg', 'leo_eta'],
      ['leo_eta', 'leo_alg'],
      ['leo_alg', 'leo_zet'],
      ['leo_alg', 'leo_zos'],
      ['leo_zos', 'leo_den'],
      ['leo_den', 'leo_che'],
      ['leo_che', 'leo_reg'],
    ],
  },
  {
    namePl: 'Łabędź',
    labelRaHours: 20.3,
    labelDecDeg: 41.5,
    segments: [
      ['cyg_den', 'cyg_sad'],
      ['cyg_sad', 'cyg_alb'],
      ['cyg_del', 'cyg_sad'],
      ['cyg_sad', 'cyg_gie'],
    ],
  },
  {
    namePl: 'Lutnia',
    labelRaHours: 18.8,
    labelDecDeg: 36.0,
    segments: [
      ['lyr_veg', 'lyr_zet'],
      ['lyr_zet', 'lyr_del'],
      ['lyr_del', 'lyr_sul'],
      ['lyr_sul', 'lyr_she'],
      ['lyr_she', 'lyr_zet'],
    ],
  },
  {
    namePl: 'Orzeł',
    labelRaHours: 19.6,
    labelDecDeg: 8.5,
    segments: [
      ['aql_tar', 'aql_alt'],
      ['aql_alt', 'aql_als'],
      ['aql_oka', 'aql_del'],
      ['aql_del', 'aql_alt'],
    ],
  },
];
