#!/usr/bin/env node
/**
 * Generates the compact NGC/IC dataset (`src/data/ngc-ic.json`) from a pinned OpenNGC release.
 *
 * OpenNGC: Mattia Verga, https://github.com/mattiaverga/OpenNGC, CC BY-SA 4.0.
 * The generated file is adapted material, so it is CC BY-SA 4.0 too. Keep it separate from
 * `catalog.json`, which is not under that licence.
 *
 * Usage:
 *   npm run build:ngc                              # downloads the pinned release
 *   node scripts/build-ngc.mjs --src=path/NGC.csv  # uses a local copy (same checksum required)
 *   node scripts/build-ngc.mjs --max-mag=11
 *
 * Behind an HTTPS proxy run it with NODE_USE_ENV_PROXY=1.
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const VERSION = 'v20260501';
const SOURCE_URL = `https://raw.githubusercontent.com/mattiaverga/OpenNGC/${VERSION}/database_files/NGC.csv`;
const SOURCE_SHA256 = '840fe0c9ee1332e551b2e722a0e92726cd7b157914a3d2177602832aadd3aa9e';

/** Nebulae without any magnitude are kept from this size up. */
const MIN_NEBULA_ARCMIN = 10;

/** Single and double stars, novae, unknown, duplicate and non-existent entries are left out. */
const DEEP_SKY_TYPES = new Set([
  'G', 'GPair', 'GTrpl', 'GGroup', 'OCl', 'GCl', '*Ass', 'Cl+N', 'PN', 'HII', 'EmN', 'RfN', 'Neb', 'SNR',
]);
const NEBULA_TYPES = new Set(['HII', 'EmN', 'RfN', 'Neb', 'SNR', 'Cl+N']);

/**
 * Entries that OpenNGC names after an object the app already has:
 * "Rosette Nebula" and "Rosette B" (C49), "Eagle Nebula" (M16).
 */
const EXTRA_REDIRECTS = { NGC2238: 'C49', NGC2246: 'C49', IC4703: 'M16' };

/** OpenNGC v20260501 gives IC 434 the name of NGC 2024. The project removed it after this release. */
const WRONG_NAMES = { IC434: ['Flame Nebula'] };

const opts = { maxMag: 12, src: null, out: resolve(ROOT, 'src/data/ngc-ic.json') };
for (const arg of process.argv.slice(2)) {
  const [key, value] = arg.split('=');
  if (key === '--max-mag' && Number.isFinite(Number(value))) opts.maxMag = Number(value);
  else if (key === '--src') opts.src = resolve(value);
  else if (key === '--out') opts.out = resolve(ROOT, value);
  else throw new Error(`Unknown argument: ${arg}`);
}

async function loadSource() {
  if (opts.src) return readFileSync(opts.src);
  const res = await fetch(SOURCE_URL);
  if (!res.ok) throw new Error(`Download failed: HTTP ${res.status} ${SOURCE_URL}`);
  return Buffer.from(await res.arrayBuffer());
}

/** Semicolon-separated values with optional double quotes (notes contain semicolons). */
function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') field += c;
      else if (text[i + 1] === '"') field += text[++i];
      else quoted = false;
    } else if (c === '"' && field === '') quoted = true;
    else if (c === ';') {
      row.push(field);
      field = '';
    } else if (c === '\n') {
      row.push(field.replace(/\r$/, ''));
      rows.push(row);
      row = [];
      field = '';
    } else field += c;
  }
  if (field || row.length) rows.push([...row, field]);
  const [header, ...body] = rows;
  return body.map((r) => {
    if (r.length !== header.length) throw new Error(`Bad row: ${r[0]}`);
    return Object.fromEntries(r.map((v, i) => [header[i], v]));
  });
}

/** `NGC0457` -> `NGC457`, `IC4837A` -> `IC4837A`. */
const shortId = (name) => name.replace(/^(NGC|IC)0+/, '$1');
const round = (n, digits) => Number(n.toFixed(digits));

function sexagesimal(value) {
  const sign = value.startsWith('-') ? -1 : 1;
  const [a, b, c] = value.replace(/^[+-]/, '').split(':').map(Number);
  return sign * (a + b / 60 + c / 3600);
}

const buffer = await loadSource();
const sha = createHash('sha256').update(buffer).digest('hex');
if (sha !== SOURCE_SHA256) throw new Error(`Checksum mismatch: ${sha}`);
const rows = parseCsv(buffer.toString('utf8'));
const byId = new Map(rows.map((r) => [shortId(r.Name), r]));

/** Follows duplicate entries (`NGC 2244` -> `NGC 2239`) to the entry that holds the data. */
function canonicalId(id) {
  let current = id;
  for (let i = 0; i < 5; i++) {
    const row = byId.get(current);
    if (row?.Type !== 'Dup') return current;
    const next = row.NGC ? `NGC${row.NGC.split(',')[0]}` : row.IC ? `IC${row.IC.split(',')[0]}` : null;
    if (!next) return current;
    current = shortId(next.replace(/\s/g, ''));
  }
  return current;
}

// 1. NGC/IC numbers of objects the app already has
const catalog = JSON.parse(readFileSync(resolve(ROOT, 'src/data/catalog.json'), 'utf8'));
const aliases = JSON.parse(readFileSync(resolve(ROOT, 'src/data/aliases.json'), 'utf8'));
const redirects = { ...EXTRA_REDIRECTS };
for (const { id: appId } of catalog) {
  for (const alias of aliases[appId] ?? []) {
    const m = /^(NGC|IC) ?(\d+)$/.exec(alias);
    if (!m) continue;
    redirects[`${m[1]}${m[2]}`] = appId;
    redirects[canonicalId(`${m[1]}${m[2]}`)] = appId;
  }
}

// 2. Objects within the limit
const constellationNames = Object.fromEntries(
  JSON.parse(readFileSync(resolve(ROOT, 'src/data/stars-extended.json'), 'utf8')).constellations.map(
    (c) => [c.id, c.name],
  ),
);
// Serpens has two separate parts
constellationNames.Se1 = constellationNames.Ser;
constellationNames.Se2 = constellationNames.Ser;

/** A group without a magnitude takes the data of its only real component (NGC 4656). */
function withComponentData(row) {
  if (row['V-Mag'] || row['B-Mag'] || !/^G(Pair|Trpl|Group)$/.test(row.Type)) return row;
  const parts = rows.filter((r) => r.Name.startsWith(`${row.Name} NED`) && r.Type !== 'Dup');
  return parts.length === 1 ? { ...parts[0], Name: row.Name } : row;
}

const objects = [];
const usedConstellations = {};
for (const raw of rows) {
  const r = withComponentData(raw);
  const id = shortId(r.Name);
  // "NED01" rows are components of an entry that is listed on its own
  if (!/^(NGC|IC)\d+[A-Z]?$/.test(id) || !DEEP_SKY_TYPES.has(r.Type) || redirects[id]) continue;

  const band = r['V-Mag'] ? 'V' : r['B-Mag'] ? 'B' : null;
  const mag = band ? Number(r[`${band}-Mag`]) : null;
  const major = r.MajAx ? Number(r.MajAx) : 0;
  const wanted = band ? mag <= opts.maxMag : NEBULA_TYPES.has(r.Type) && major >= MIN_NEBULA_ARCMIN;
  if (!wanted) continue;

  const constellation = constellationNames[r.Const];
  if (!constellation) throw new Error(`Unknown constellation ${r.Const} (${id})`);
  const con = r.Const.startsWith('Se') && r.Const !== 'Sex' ? 'Ser' : r.Const;
  usedConstellations[con] = constellation;

  const caldwell = /\bC (\d{3})\b/.exec(r.Identifiers);
  const names = r['Common names']
    .split(',')
    .map((n) => n.trim().replace(/^the /, ''))
    .filter((n) => n && !WRONG_NAMES[id]?.includes(n));

  objects.push([
    id,
    r.Type,
    con,
    round(sexagesimal(r.RA), 5),
    round(sexagesimal(r.Dec), 4),
    mag,
    band ?? '',
    major,
    r.MinAx ? Number(r.MinAx) : 0,
    r.Type === 'G' ? r.Hubble : '',
    caldwell ? Number(caldwell[1]) : 0,
    names,
  ]);
}

const order = (id) => [id.startsWith('NGC') ? 0 : 1, Number(/\d+/.exec(id)[0]), id];
objects.sort(([a], [b]) => {
  const [ca, na, sa] = order(a);
  const [cb, nb, sb] = order(b);
  return ca - cb || na - nb || (sa < sb ? -1 : 1);
});

// 3. Second numbers of the listed objects
const listed = new Set(objects.map(([id]) => id));
for (const [id, r] of byId) {
  if (r.Type !== 'Dup' || redirects[id]) continue;
  const target = canonicalId(id);
  if (redirects[target]) redirects[id] = redirects[target];
  else if (listed.has(target)) redirects[id] = target;
}

const payload = {
  meta: {
    source: 'OpenNGC, Mattia Verga',
    sourceUrl: 'https://github.com/mattiaverga/OpenNGC',
    version: VERSION,
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    changes:
      'Selected objects and columns, converted coordinates to decimal, added Polish constellation names, removed objects already present in the app.',
    maxMag: opts.maxMag,
    minNebulaArcmin: MIN_NEBULA_ARCMIN,
    count: objects.length,
  },
  constellations: usedConstellations,
  redirects: Object.fromEntries(Object.entries(redirects).sort(([a], [b]) => (a < b ? -1 : 1))),
  objects,
};

// One object per line keeps diffs readable
const { objects: list, ...rest } = payload;
const json = `${JSON.stringify(rest, null, 1).slice(0, -2)},\n "objects": [\n${list
  .map((o) => JSON.stringify(o))
  .join(',\n')}\n]}\n`;
JSON.parse(json);
writeFileSync(opts.out, json);

const count = (fn) => objects.filter(fn).length;
console.log(`${opts.out}: ${objects.length} objects, ${Object.keys(redirects).length} redirects`);
console.log(`V: ${count((o) => o[6] === 'V')}, B only: ${count((o) => o[6] === 'B')}, no magnitude: ${count((o) => !o[6])}, no size: ${count((o) => !o[7])}`);
console.log(`${(json.length / 1024).toFixed(1)} kB, gzip ${(gzipSync(json).length / 1024).toFixed(1)} kB`);
