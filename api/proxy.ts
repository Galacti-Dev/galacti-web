import { getCache } from '@vercel/functions';
import { DomUtils, parseDocument } from 'htmlparser2';

const USER_AGENT = 'GalactiWeb/1.0 (+https://github.com/Galacti-Dev/galacti-web)';

interface ProxyTarget {
  /** `date` arrives only at targets with `acceptsDate`, already checked. */
  getUrl: (date?: string) => string;
  acceptsDate?: boolean;
  /** Rewrites the answer. Throws when there is nothing to show, which ends in a 502. */
  transform?: (body: string) => string;
  cacheSeconds: number;
  contentType: string;
}

const TARGETS: Record<string, ProxyTarget> = {
  ll2: {
    getUrl: () => 'https://ll.thespacedevs.com/2.2.0/launch/upcoming/?limit=15&mode=normal',
    cacheSeconds: 600, // 10 min (respect LL2 rate limit)
    contentType: 'application/json; charset=utf-8',
  },
  noaa: {
    getUrl: () => 'https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json',
    cacheSeconds: 300, // 5 min
    contentType: 'application/json; charset=utf-8',
  },
  'noaa-kp-forecast': {
    getUrl: () => 'https://services.swpc.noaa.gov/products/noaa-planetary-k-index-forecast.json',
    cacheSeconds: 900, // 15 min
    contentType: 'application/json; charset=utf-8',
  },
  'noaa-wind-speed': {
    getUrl: () => 'https://services.swpc.noaa.gov/products/summary/solar-wind-speed.json',
    cacheSeconds: 300, // 5 min
    contentType: 'application/json; charset=utf-8',
  },
  'noaa-wind-mag': {
    getUrl: () => 'https://services.swpc.noaa.gov/products/summary/solar-wind-mag-field.json',
    cacheSeconds: 300, // 5 min
    contentType: 'application/json; charset=utf-8',
  },
  apod: {
    getUrl: (date) => {
      const url = 'https://science.nasa.gov/wp-json/wp/v2/apod-basic';
      // One day is addressed as YYMMDD. Without a date it is a list, newest first
      return date ? `${url}/${date.slice(2).replaceAll('-', '')}` : `${url}?per_page=1`;
    },
    acceptsDate: true,
    transform: convertApod,
    cacheSeconds: 3600, // 1 h
    contentType: 'application/json; charset=utf-8',
  },
  'apod-rss': {
    getUrl: () => 'https://science.nasa.gov/feed/apod-basic/',
    cacheSeconds: 3600, // 1 h
    contentType: 'application/xml; charset=utf-8',
  },
};

const FIRST_APOD = '1995-06-16';
/** Pictures of past days no longer change. */
const PAST_APOD_CACHE_SEC = 24 * 60 * 60;

/** NASA publishes a new picture at midnight US Eastern time. */
function latestApodDate(): string {
  // The Swedish locale writes dates as YYYY-MM-DD
  return new Date().toLocaleDateString('sv-SE', { timeZone: 'America/New_York' });
}

/** Returns the reason why `date` cannot be used, or null when it is fine. */
function findApodDateError(date: string | string[]): string | null {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return 'Invalid date. Expected one date as YYYY-MM-DD.';
  }
  const parsed = new Date(`${date}T00:00:00Z`);
  // 2026-02-30 is either invalid or moved to March, depending on the engine
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
    return 'Invalid date. There is no such day.';
  }
  const latest = latestApodDate();
  if (date < FIRST_APOD || date > latest) {
    return `Date out of range. Allowed: ${FIRST_APOD} to ${latest}.`;
  }
  return null;
}

/** NASA fills in this picture when it has moved the text of an old entry, but not the picture. */
const APOD_PLACEHOLDER = '/news-thumbnail.png';

function htmlToText(html: unknown): string {
  if (typeof html !== 'string') return '';
  return DomUtils.textContent(parseDocument(html.replace(/<br\s*\/?>/gi, ' ')))
    .replace(/\s+/g, ' ')
    .replace(/ ([,.;:!?)])/g, '$1')
    .replace(/\( /g, '(')
    .trim();
}

function httpsUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string' || !raw) return undefined;
  try {
    // Embedded players are given as //www.youtube.com/...
    const url = new URL(raw, 'https://science.nasa.gov');
    return url.protocol === 'https:' ? url.href : undefined;
  } catch {
    return undefined;
  }
}

/** The entry itself names only a still frame. The video is in the page NASA adds to it. */
function findVideoUrl(html: unknown): string | undefined {
  if (typeof html !== 'string') return undefined;
  const player = DomUtils.findOne(
    ({ name, attribs }) => ['iframe', 'video', 'source'].includes(name) && Boolean(attribs.src),
    parseDocument(html).children,
  );
  return httpsUrl(player?.attribs.src);
}

/**
 * NASA moved APOD from api.nasa.gov to science.nasa.gov in 2026 and changed the answer: `url` is now
 * a web page and the texts are HTML. The mobile app and the website read the old format, so this
 * returns it.
 */
export function convertApod(body: string): string {
  const parsed = JSON.parse(body) as unknown;
  const entry = (Array.isArray(parsed) ? parsed[0] : parsed) as Record<string, unknown> | undefined;
  const title = htmlToText(entry?.title);
  if (!entry || !title || typeof entry.date !== 'string') throw new Error('APOD: unexpected answer');

  const isVideo = entry.media_type === 'video';
  const picture = httpsUrl(entry.hdurl);
  const hdurl = picture?.endsWith(APOD_PLACEHOLDER) ? undefined : picture;
  const url = isVideo ? findVideoUrl(entry.basic_html) : hdurl;
  if (!url) throw new Error(`APOD: no ${isVideo ? 'video' : 'picture'} for ${entry.date}`);

  const explanation = htmlToText(entry.explanation)
    .replace(/^Explanation: /, '')
    .replace(/ ?Tomorrow['’]s picture:.*$/, '');
  const copyright = htmlToText(entry.copyright).replace(
    /^(?:(?:Images?|Video) )?Credits?(?: (?:&|and) (?:Copyright|License))?: /i,
    '',
  );
  return JSON.stringify({
    date: entry.date,
    title,
    explanation,
    media_type: isVideo ? 'video' : 'image',
    url,
    ...(hdurl && { hdurl }),
    ...(copyright && { copyright }),
  });
}

/*
 * CelesTrak. Its usage policy (https://celestrak.org/usage-policy.php) allows one download per
 * 2-hour update and tells software to stop asking after any answer other than HTTP 200.
 * The CDN cache alone cannot promise that: it is separate in every region, starts empty after a
 * deployment and never stores errors. The Runtime Cache covers those gaps.
 */
const CELESTRAK_GROUPS: Record<string, string> = {
  'celestrak-stations': 'stations',
  'celestrak-active': 'active',
};

/** The only columns the app needs to compute positions. */
const ORBIT_COLUMNS = [
  'OBJECT_NAME',
  'NORAD_CAT_ID',
  'EPOCH',
  'MEAN_MOTION',
  'ECCENTRICITY',
  'INCLINATION',
  'RA_OF_ASC_NODE',
  'ARG_OF_PERICENTER',
  'MEAN_ANOMALY',
  'BSTAR',
];

const MINUTE_MS = 60_000;
const UPDATE_CYCLE_MS = 120 * MINUTE_MS;
/** After HTTP 500, 503 and timeouts. CelesTrak asks for at least 15 minutes. */
const OVERLOAD_PAUSE_MS = 30 * MINUTE_MS;
/** After every other error. They do not go away by themselves. */
const ERROR_PAUSE_MS = 120 * MINUTE_MS;
/** Long enough to have something to serve while CelesTrak is unavailable. */
const KEEP_LAST_GOOD_SEC = 7 * 24 * 60 * 60;
const CELESTRAK_TIMEOUT_MS = 20_000;
/** Shared by all groups: when CelesTrak refuses one, it wants all queries to stop. */
const PAUSE_KEY = 'celestrak-pause';

interface OrbitEntry {
  fetchedAt: number;
  /** Gzip + base64: a Runtime Cache item may have at most 2 MB, the plain list is close to that */
  body: string;
}

interface CelestrakPause {
  until: number;
  reason: string;
}

class CelestrakError extends Error {
  readonly pauseMs: number;

  constructor(message: string, pauseMs = ERROR_PAUSE_MS) {
    super(message);
    this.pauseMs = pauseMs;
  }
}

/** Second copy, in case the Runtime Cache is unavailable or has evicted the entry. */
const memory = new Map<string, unknown>();
const downloads = new Map<string, Promise<OrbitEntry>>();

/** For tests: a new function instance starts with nothing in memory. */
export function resetInstanceMemory(): void {
  memory.clear();
  downloads.clear();
}

async function readStore<T>(key: string): Promise<T | undefined> {
  try {
    const value = await getCache().get(key);
    if (value) return value as T;
  } catch (err) {
    console.error('Runtime Cache read failed', err);
  }
  return memory.get(key) as T | undefined;
}

async function writeStore(key: string, value: unknown, ttl: number): Promise<void> {
  memory.set(key, value);
  try {
    await getCache().set(key, value, { ttl });
  } catch (err) {
    console.error('Runtime Cache write failed', err);
  }
}

async function pack(text: string): Promise<string> {
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

async function unpack(packed: string): Promise<string> {
  const bytes = Uint8Array.from(atob(packed), (c) => c.charCodeAt(0));
  return new Response(
    new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')),
  ).text();
}

/** Raw fields, quotes included, so that they can be joined back unchanged. */
function splitCsvLine(line: string): string[] {
  // The slow pattern skips commas inside quotes. CelesTrak names have had neither so far.
  return line.includes('"') ? line.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/) : line.split(',');
}

/** Drops the columns the app does not use. Throws when the text is not an element list. */
export function reduceOrbitCsv(csv: string): string {
  const lines = csv.split(/\r?\n/).filter(Boolean);
  const header = splitCsvLine(lines[0] ?? '');
  const indexes = ORBIT_COLUMNS.map((column) => header.indexOf(column));
  if (indexes.includes(-1) || lines.length < 2) {
    throw new CelestrakError('CelesTrak: unexpected response format');
  }
  const rows = lines.slice(1).map((line) => {
    const fields = splitCsvLine(line);
    return indexes.map((i) => fields[i] ?? '').join(',');
  });
  return [ORBIT_COLUMNS.join(','), ...rows].join('\n');
}

async function downloadGroup(group: string): Promise<OrbitEntry> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), CELESTRAK_TIMEOUT_MS);
  let text: string;
  try {
    const upstream = await fetch(
      `https://celestrak.org/NORAD/elements/gp.php?GROUP=${group}&FORMAT=csv`,
      // A redirect means a wrong address. The policy wants it reported, not followed.
      { signal: controller.signal, headers: { 'User-Agent': USER_AGENT }, redirect: 'manual' },
    );
    if (upstream.status !== 200) {
      // CelesTrak explains blocks in the body. Only for the server log.
      const explanation = (await upstream.text()).replace(/<[^>]*>|\s+/g, ' ').slice(0, 500);
      console.error(`CelesTrak HTTP ${upstream.status} (${group}): ${explanation}`);
      throw new CelestrakError(
        `CelesTrak HTTP ${upstream.status}`,
        upstream.status === 500 || upstream.status === 503 ? OVERLOAD_PAUSE_MS : ERROR_PAUSE_MS,
      );
    }
    text = await upstream.text();
  } catch (err) {
    if (controller.signal.aborted) {
      throw new CelestrakError('CelesTrak: timeout', OVERLOAD_PAUSE_MS);
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }

  const entry = { fetchedAt: Date.now(), body: await pack(reduceOrbitCsv(text)) };
  await writeStore(`celestrak-${group}`, entry, KEEP_LAST_GOOD_SEC);
  return entry;
}

/** Requests that arrive during a download wait for it instead of starting another one. */
function downloadOnce(group: string): Promise<OrbitEntry> {
  let download = downloads.get(group);
  if (!download) {
    download = downloadGroup(group).finally(() => downloads.delete(group));
    downloads.set(group, download);
  }
  return download;
}

async function handleCelestrak(group: string, res: VercelRes): Promise<void> {
  const sendOrbits = async (entry: OrbitEntry, freshUntil: number) => {
    const body = await unpack(entry.body);
    const maxAge = Math.max(1, Math.ceil((freshUntil - Date.now()) / 1000));
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Cache-Control', `public, s-maxage=${maxAge}`);
    res.setHeader('X-Orbits-Fetched-At', new Date(entry.fetchedAt).toISOString());
    res.status(200).send(body);
  };

  const saved = await readStore<OrbitEntry>(`celestrak-${group}`);
  if (saved && Date.now() - saved.fetchedAt < UPDATE_CYCLE_MS) {
    await sendOrbits(saved, saved.fetchedAt + UPDATE_CYCLE_MS);
    return;
  }

  let pause = await readStore<CelestrakPause>(PAUSE_KEY);
  if (!pause || pause.until <= Date.now()) {
    try {
      const entry = await downloadOnce(group);
      await sendOrbits(entry, entry.fetchedAt + UPDATE_CYCLE_MS);
      return;
    } catch (err) {
      const pauseMs = err instanceof CelestrakError ? err.pauseMs : ERROR_PAUSE_MS;
      pause = {
        until: Date.now() + pauseMs,
        reason: err instanceof Error ? err.message : 'CelesTrak: download failed',
      };
      console.error(
        `${pause.reason} (${group}). No CelesTrak requests until ${new Date(pause.until).toISOString()}`,
      );
      await writeStore(PAUSE_KEY, pause, Math.ceil(pauseMs / 1000));
    }
  }

  if (saved) {
    await sendOrbits(saved, pause.until);
    return;
  }
  res.setHeader('Retry-After', String(Math.max(1, Math.ceil((pause.until - Date.now()) / 1000))));
  res.status(502).json({ error: pause.reason });
}

type VercelReq = {
  query?: Record<string, string | string[] | undefined>;
  url?: string;
};

type VercelRes = {
  setHeader: (name: string, value: string) => void;
  status: (code: number) => {
    json: (body: unknown) => void;
    send: (body: string) => void;
  };
};

export default async function handler(req: VercelReq, res: VercelRes) {
  const rawService = req.query?.service;
  const service = Array.isArray(rawService) ? rawService[0] : rawService;

  const celestrakGroup = service ? CELESTRAK_GROUPS[service] : undefined;
  if (celestrakGroup) {
    await handleCelestrak(celestrakGroup, res);
    return;
  }

  const target = service ? TARGETS[service] : undefined;
  if (!target) {
    res.status(400).json({
      error: `Unknown proxy service. Allowed: ${[...Object.keys(CELESTRAK_GROUPS), ...Object.keys(TARGETS)].join(', ')}`,
    });
    return;
  }

  const rawDate = target.acceptsDate ? req.query?.date : undefined;
  if (rawDate !== undefined) {
    const dateError = findApodDateError(rawDate);
    if (dateError) {
      res.status(400).json({ error: dateError });
      return;
    }
  }
  const date = rawDate as string | undefined;

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10_000);
    const upstream = await fetch(target.getUrl(date), {
      signal: controller.signal,
      headers: {
        'User-Agent': USER_AGENT,
      },
    }).finally(() => clearTimeout(timeoutId));

    if (!upstream.ok) {
      res.status(upstream.status).json({
        error: `Upstream error (${upstream.status}) for ${service}`,
      });
      return;
    }

    const text = await upstream.text();
    const body = target.transform ? target.transform(text) : text;
    const cacheSeconds =
      date && date < latestApodDate() ? PAST_APOD_CACHE_SEC : target.cacheSeconds;
    const swr = cacheSeconds * 2;
    res.setHeader('Content-Type', target.contentType);
    res.setHeader(
      'Cache-Control',
      `public, s-maxage=${cacheSeconds}, stale-while-revalidate=${swr}`,
    );
    res.status(200).send(body);
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Proxy fetch failed',
    });
  }
}
