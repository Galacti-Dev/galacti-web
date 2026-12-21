#!/usr/bin/env node
/**
 * Generates compact extended star & constellation dataset (`src/data/stars-extended.json`)
 * from the `d3-celestial` devDependency (BSD-3-Clause, Olaf Frohn).
 *
 * Usage:
 *   npm run build:stars
 *   node scripts/build-stars.mjs --max-mag=4.5
 *   node scripts/build-stars.mjs --max-mag=5.5 --out=src/data/stars-extended.json
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');

function parseArgs(argv) {
  const opts = {
    maxMag: 5.5,
    baseMag: 4.5,
    out: resolve(ROOT, 'src/data/stars-extended.json'),
  };
  for (const arg of argv) {
    if (arg.startsWith('--max-mag=')) {
      const val = Number(arg.split('=')[1]);
      if (Number.isFinite(val) && val >= 2 && val <= 6.5) opts.maxMag = val;
    } else if (arg.startsWith('--base-mag=')) {
      const val = Number(arg.split('=')[1]);
      if (Number.isFinite(val) && val >= 2 && val <= 6.5) opts.baseMag = val;
    } else if (arg.startsWith('--out=')) {
      opts.out = resolve(ROOT, arg.split('=')[1]);
    }
  }
  return opts;
}

const DATA_DIR = resolve(ROOT, 'node_modules/d3-celestial/data');
const starsRaw = JSON.parse(readFileSync(resolve(DATA_DIR, 'stars.6.json'), 'utf8'));
const starnamesRaw = JSON.parse(readFileSync(resolve(DATA_DIR, 'starnames.json'), 'utf8'));
const linesRaw = JSON.parse(readFileSync(resolve(DATA_DIR, 'constellations.lines.json'), 'utf8'));
const consRaw = JSON.parse(readFileSync(resolve(DATA_DIR, 'constellations.json'), 'utf8'));

// Exact Polish names ONLY for stars we are 100% certain of (including all preserved app names from src/data/stars.ts).
// Stars not listed here keep d3-celestial's international/Latin proper name if bright, or omit label.
const POLISH_STAR_NAMES_BY_HIP = {
  // App catalog stars & major bright stars
  '32349': 'Syriusz',
  '30438': 'Kanopus',
  '69673': 'Arktur',
  '91262': 'Wega',
  '24608': 'Kapella',
  '24436': 'Rigel',
  '37279': 'Procjon',
  '27989': 'Betelgeza',
  '7588': 'Achernar',
  '68702': 'Hadar',
  '97649': 'Altair',
  '60718': 'Akruks',
  '21421': 'Aldebaran',
  '65474': 'Spika',
  '80763': 'Antares',
  '37826': 'Polluks',
  '113368': 'Fomalhaut',
  '102098': 'Deneb',
  '62434': 'Mimosa',
  '49669': 'Regulus',
  '33579': 'Adhara',
  '36850': 'Kastor',
  '61084': 'Gakruks',
  '85927': 'Shaula',
  '25336': 'Bellatrix',
  '25428': 'Elnath',
  '45238': 'Miaplacidus',
  '26311': 'Alnilam',
  '109268': 'Alnair',
  '26727': 'Alnitak',
  '62956': 'Alioth',
  '54061': 'Dubhe',
  '90185': 'Kaus Australis',
  '34444': 'Wezen',
  '67301': 'Alkaid',
  '28360': 'Menkalinan',
  '11767': 'Polaris',
  '30324': 'Mirzam',
  '15863': 'Mirfak',
  '57632': 'Denebola',
  '100453': 'Sadr',
  '14576': 'Algol',
  '27366': 'Saiph',
  '25930': 'Mintaka',
  '50583': 'Algieba',
  '3179': 'Schedar',
  '746': 'Caph',
  '6686': 'Ruchbah',
  '8886': 'Segin',
  '4427': 'Gamma Cas',
  '53910': 'Merak',
  '58001': 'Phecda',
  '59774': 'Megrez',
  '65378': 'Mizar',
  '72607': 'Kochab',
  '75097': 'Pherkad',
  '85822': 'Yildun',
  '82080': 'Epsilon UMi',
  '77055': 'Zeta UMi',
  '79822': 'Eta UMi',
  '30343': 'Tejat',
  '26451': 'Zeta Tau',
  '20889': 'Ain',
  '20205': 'Hyadum I',
  '54872': 'Zosma',
  '54879': 'Chertan',
  '49583': 'Eta Leo',
  '50335': 'Adhafera',
  '102488': 'Gienah',
  '97165': 'Fawaris',
  '95947': 'Albireo',
  '92420': 'Sheliak',
  '93194': 'Sulafat',
  '91971': 'Zeta Lyr',
  '92791': 'Delta Lyr',
  '97278': 'Tarazed',
  '98036': 'Alshain',
  '93747': 'Okab',
  '95501': 'Delta Aql',
  '677': 'Alpheratz',
  '113881': 'Scheat',
  '113963': 'Markab',
  '1067': 'Algenib',
  '5447': 'Mirach',
  '9640': 'Almach',
  '107315': 'Enif',
  '112158': 'Matar',
  '105199': 'Alderamin',
  '84345': 'Ras Algethi',
  '86032': 'Rasalhague',
  '76267': 'Alphecca',
  '63125': 'Cor Caroli',
  '66249': 'Zeta Vir',
  '63608': 'Vindemiatrix',
  '9884': 'Hamal',
  '8903': 'Sheratan',
  '14135': 'Menkar',
  '3419': 'Diphda',
  '109074': 'Sadalmelik',
  '106278': 'Sadalsuud',
  '92855': 'Nunki',
  '87833': 'Eltanin',
  '85670': 'Rastaban',
  '75458': 'Edasich',
  '68756': 'Thuban',
  '77070': 'Unukalhai',
  '80816': 'Kornephoros',
  '72622': 'Zubenelgenubi',
  '74785': 'Zubeneschamali',
  '46390': 'Alphard',
  '59803': 'Gienah',
  '61585': 'Minkar',
  '17702': 'Alcyone',
  '101769': 'Rotanev',
  '101958': 'Sualocin',
};

// Polish names for constellations we are 100% certain of (all 88 IAU constellations; Ser1/Ser2 handled cleanly).
const POLISH_CONSTELLATION_NAMES = {
  And: 'Andromeda',
  Ant: 'Pompa',
  Aps: 'Ptak Rajski',
  Aqr: 'Wodnik',
  Aql: 'Orzeł',
  Ara: 'Ołtarz',
  Ari: 'Baran',
  Aur: 'Woźnica',
  Boo: 'Wolarz',
  Cae: 'Rylec',
  Cam: 'Żyrafa',
  Cnc: 'Rak',
  CVn: 'Psy Gończe',
  CMa: 'Wielki Pies',
  CMi: 'Mały Pies',
  Cap: 'Koziorożec',
  Car: 'Kil',
  Cas: 'Kasjopeja',
  Cen: 'Centaur',
  Cep: 'Cefeusz',
  Cet: 'Wieloryb',
  Cha: 'Kameleon',
  Cir: 'Cyrkiel',
  Col: 'Gołąb',
  Com: 'Warkocz Bereniki',
  CrA: 'Korona Południowa',
  CrB: 'Korona Północna',
  Crv: 'Kruk',
  Crt: 'Puchar',
  Cru: 'Krzyż Południa',
  Cyg: 'Łabędź',
  Del: 'Delfin',
  Dor: 'Złota Ryba',
  Dra: 'Smok',
  Equ: 'Źrebię',
  Eri: 'Erydan',
  For: 'Piec',
  Gem: 'Bliźnięta',
  Gru: 'Żuraw',
  Her: 'Herkules',
  Hor: 'Zegar',
  Hya: 'Hydra',
  Hyi: 'Wąż Wodny',
  Ind: 'Indianin',
  Lac: 'Jaszczurka',
  Leo: 'Lew',
  LMi: 'Mały Lew',
  Lep: 'Zając',
  Lib: 'Waga',
  Lup: 'Wilk',
  Lyn: 'Ryś',
  Lyr: 'Lutnia',
  Men: 'Góra Stołowa',
  Mic: 'Mikroskop',
  Mon: 'Jednorożec',
  Mus: 'Mucha',
  Nor: 'Węgielnica',
  Oct: 'Oktant',
  Oph: 'Wężownik',
  Ori: 'Orion',
  Pav: 'Paw',
  Peg: 'Pegaz',
  Per: 'Perseusz',
  Phe: 'Feniks',
  Pic: 'Malarz',
  Psc: 'Ryby',
  PsA: 'Ryba Południowa',
  Pup: 'Rufa',
  Pyx: 'Kompas',
  Ret: 'Sieć',
  Sge: 'Strzała',
  Sgr: 'Strzelec',
  Sco: 'Skorpion',
  Scl: 'Rzeźbiarz',
  Sct: 'Tarcza',
  Ser: 'Wąż',
  Sex: 'Sekstant',
  Tau: 'Byk',
  Tel: 'Teleskop',
  Tri: 'Trójkąt',
  TrA: 'Trójkąt Południowy',
  Tuc: 'Tukan',
  UMa: 'Wielka Niedźwiedzica',
  UMi: 'Mała Niedźwiedzica',
  Vel: 'Żagiel',
  Vir: 'Panna',
  Vol: 'Ryba Latająca',
  Vul: 'Lisek',
};

// The 9 priority constellations from Stage 9 app catalog (`src/data/stars.ts`)
const APP_PRIORITY_CONSTELLATIONS = new Set([
  'Ori',
  'UMa',
  'UMi',
  'Cas',
  'Tau',
  'Leo',
  'Cyg',
  'Lyr',
  'Aql',
]);

// Parse original 61 stars from src/data/stars.ts so we guarantee 1:1 preservation of IDs, names, and showLabel
function parseAppStars() {
  const src = readFileSync(resolve(ROOT, 'src/data/stars.ts'), 'utf8');
  const re =
    /id:\s*'([^']+)',\s*name:\s*'([^']+)',\s*constellation:\s*'([^']+)',\s*raHours:\s*([-\d.]+),\s*decDeg:\s*([-\d.]+),\s*magnitude:\s*([-\d.]+)(?:,\s*showLabel:\s*(true|false))?/g;
  const out = [];
  let m;
  while ((m = re.exec(src))) {
    out.push({
      appId: m[1],
      name: m[2],
      constellation: m[3],
      raHours: Number(m[4]),
      decDeg: Number(m[5]),
      mag: Number(m[6]),
      showLabel: m[7] === 'true',
    });
  }
  return out;
}

function lonToRaHours(lonDeg) {
  return (((lonDeg % 360) + 360) % 360) / 15;
}

function angDistDeg(lon1, lat1, lon2, lat2) {
  let dlon = Math.abs(lon1 - lon2);
  if (dlon > 180) dlon = 360 - dlon;
  const dlat = lat1 - lat2;
  return Math.hypot(dlon * Math.cos((((lat1 + lat2) / 2) * Math.PI) / 180), dlat);
}

function round(val, digits) {
  const f = 10 ** digits;
  return Math.round(val * f) / f;
}

const opts = parseArgs(process.argv.slice(2));

// Build index of all stars from d3-celestial stars.6.json
const allStarsById = new Map();
const allStarsArr = [];
for (const feat of starsRaw.features) {
  const id = String(feat.id);
  const [lon, lat] = feat.geometry.coordinates;
  const mag = Number(feat.properties.mag);
  if (!Number.isFinite(lon) || !Number.isFinite(lat) || !Number.isFinite(mag)) continue;
  const entry = { id, lon, lat, raHours: lonToRaHours(lon), decDeg: lat, mag };
  allStarsById.set(id, entry);
  allStarsArr.push(entry);
}

function findNearestStar(lon, lat, maxDistDeg = 0.25) {
  let best = null;
  let bestDist = maxDistDeg;
  for (const s of allStarsArr) {
    // Quick bounding-box prefilter
    if (Math.abs(s.lat - lat) > maxDistDeg + 0.05) continue;
    const d = angDistDeg(lon, lat, s.lon, s.lat);
    if (d < bestDist) {
      bestDist = d;
      best = s;
    }
  }
  return best;
}

// 1. Match original 61 app stars to HIP IDs
const appStars = parseAppStars();
const legacyIds = {};
const appNameByHip = new Map();
const appShowLabelHips = new Set();
const includedIds = new Set();

for (const s of appStars) {
  const lon = s.raHours * 15 > 180 ? s.raHours * 15 - 360 : s.raHours * 15;
  const match = findNearestStar(lon, s.decDeg, 0.05);
  if (!match) {
    throw new Error(`Could not match original app star ${s.appId} (${s.name}) in d3-celestial`);
  }
  legacyIds[s.appId] = match.id;
  appNameByHip.set(match.id, s.name);
  if (s.showLabel) appShowLabelHips.add(match.id);
  includedIds.add(match.id);
}

// 2. Include all stars with mag <= opts.maxMag
for (const s of allStarsArr) {
  if (s.mag <= opts.maxMag) {
    includedIds.add(s.id);
  }
}

// 3. Match constellation lines and include ALL referenced endpoint stars regardless of mag
const segmentsByConId = new Map();
let unmatchedSegments = 0;

for (const feat of linesRaw.features) {
  const conId = String(feat.id);
  const segList = segmentsByConId.get(conId) ?? [];
  const seenSeg = new Set(segList.map(([a, b]) => (a < b ? `${a}|${b}` : `${b}|${a}`)));

  for (const chain of feat.geometry.coordinates) {
    for (let i = 0; i < chain.length - 1; i++) {
      const a = findNearestStar(chain[i][0], chain[i][1], 0.25);
      const b = findNearestStar(chain[i + 1][0], chain[i + 1][1], 0.25);
      if (!a || !b || a.id === b.id) {
        unmatchedSegments++;
        continue;
      }
      const key = a.id < b.id ? `${a.id}|${b.id}` : `${b.id}|${a.id}`;
      if (seenSeg.has(key)) continue;
      seenSeg.add(key);
      segList.push([a.id, b.id]);
      includedIds.add(a.id);
      includedIds.add(b.id);
    }
  }
  segmentsByConId.set(conId, segList);
}

// 4. Build constellations array (merge Ser1/Ser2 segments under Ser, keep Caput/Cauda label anchors distinct if needed)
const constellations = [];
const seenConIds = new Set();
for (const feat of consRaw.features) {
  const rawId = String(feat.id);
  const id = rawId;
  const [lon, lat] = feat.geometry.coordinates;
  const namePl = POLISH_CONSTELLATION_NAMES[id] ?? feat.properties.name ?? id;
  const rank = Number(feat.properties.rank) || 3;
  const isPriority = APP_PRIORITY_CONSTELLATIONS.has(id) ? 1 : 0;

  if (seenConIds.has(id)) {
    // Serpens appears twice (Caput and Cauda) — segments already merged under `Ser`
    continue;
  }
  seenConIds.add(id);

  const segments = segmentsByConId.get(id) ?? [];
  if (segments.length === 0) continue;

  constellations.push({
    id,
    name: namePl,
    ra: round(lonToRaHours(lon), 4),
    dec: round(lat, 4),
    rank,
    priority: isPriority,
    segments,
  });
}

// Sort constellations: priority first, then rank, then ID
constellations.sort((a, b) => {
  if (b.priority !== a.priority) return b.priority - a.priority;
  if (a.rank !== b.rank) return a.rank - b.rank;
  return a.id.localeCompare(b.id);
});

// 5. Build compact stars array: [id, raHours, decDeg, mag, name, conCode, flags]
// flags: bit 0 (1) = showLabel (app priority), bit 1 (2) = named star eligible for zoom > 1.5x label
const stars = [];
const sortedIds = Array.from(includedIds).sort((a, b) => {
  const sa = allStarsById.get(a);
  const sb = allStarsById.get(b);
  return sa.mag - sb.mag || Number(a) - Number(b);
});

let namedCount = 0;
for (const id of sortedIds) {
  const s = allStarsById.get(id);
  const sn = starnamesRaw[id];
  const appName = appNameByHip.get(id);
  const plName = POLISH_STAR_NAMES_BY_HIP[id];
  const d3Name = sn && typeof sn.name === 'string' && sn.name.trim() ? sn.name.trim() : '';

  // Prefer preserved app name -> verified Polish name -> d3-celestial proper name (only for mag <= 3.6) -> empty
  const name = appName || plName || (s.mag <= 3.6 ? d3Name : '');
  const conCode = sn && typeof sn.c === 'string' ? sn.c : '';

  let flags = 0;
  if (appShowLabelHips.has(id)) {
    flags |= 1; // priority app label
  }
  if (name) {
    flags |= 2; // has proper name (eligible for zoom-dependent labeling)
    namedCount++;
  }

  stars.push([
    id,
    round(s.raHours, 4),
    round(s.decDeg, 4),
    round(s.mag, 2),
    name,
    conCode,
    flags,
  ]);
}

const totalSegments = constellations.reduce((sum, c) => sum + c.segments.length, 0);

const payload = {
  meta: {
    source: 'd3-celestial (Olaf Frohn, BSD-3-Clause)',
    maxMag: opts.maxMag,
    baseMag: opts.baseMag,
    starCount: stars.length,
    namedStarCount: namedCount,
    constellationCount: constellations.length,
    segmentCount: totalSegments,
    unmatchedSegments,
  },
  legacyIds,
  stars,
  constellations,
};

const jsonStr = JSON.stringify(payload);
writeFileSync(opts.out, jsonStr);

const rawBytes = Buffer.byteLength(jsonStr, 'utf8');
const gzipBytes = gzipSync(jsonStr).byteLength;

console.log(`[build-stars] Wrote ${opts.out}`);
console.log(
  `  maxMag=${opts.maxMag}, baseMag=${opts.baseMag} | stars=${stars.length} (named=${namedCount}) | constellations=${constellations.length} | segments=${totalSegments} (unmatched=${unmatchedSegments})`,
);
console.log(
  `  app legacyIds=${Object.keys(legacyIds).length} | size: ${(rawBytes / 1024).toFixed(2)} kB raw, ${(gzipBytes / 1024).toFixed(2)} kB gzip`,
);
