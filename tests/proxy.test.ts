import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import sampleCsv from './fixtures/celestrak-active-2026-12-22.csv?raw';

// The Runtime Cache of Vercel, which outlives a function instance
const runtimeCache = vi.hoisted(() => ({
  entries: new Map<string, { value: unknown; expires: number }>(),
  broken: false,
}));
vi.mock('@vercel/functions', () => ({
  getCache: () => ({
    get: async (key: string) => {
      if (runtimeCache.broken) throw new Error('unavailable');
      const entry = runtimeCache.entries.get(key);
      return entry && entry.expires > Date.now() ? entry.value : undefined;
    },
    set: async (key: string, value: unknown, { ttl }: { ttl: number }) => {
      if (runtimeCache.broken) throw new Error('unavailable');
      runtimeCache.entries.set(key, { value, expires: Date.now() + ttl * 1000 });
    },
  }),
}));

import handler, { reduceOrbitCsv, resetInstanceMemory } from '../api/proxy';
import { parseApodJson } from '../src/lib/api/nasaApod';
import { parseOmmCsv } from '../src/lib/astro/orbitRecord';

const START = Date.parse('2026-12-22T13:00:00Z');
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

async function request(service: string, query: Record<string, string | string[]> = {}) {
  const headers: Record<string, string> = {};
  let status = 0;
  let body: unknown;
  await handler(
    { query: { service, ...query } },
    {
      setHeader: (name, value) => {
        headers[name] = value;
      },
      status: (code) => {
        status = code;
        return {
          json: (value) => {
            body = value;
          },
          send: (value) => {
            body = value;
          },
        };
      },
    },
  );
  return { status, headers, body };
}

let celestrak: ReturnType<typeof vi.fn<(url: string, init: RequestInit) => Promise<Response>>>;

beforeEach(() => {
  vi.useFakeTimers({ now: START, toFake: ['Date', 'setTimeout', 'clearTimeout'] });
  vi.spyOn(console, 'error').mockImplementation(() => {});
  runtimeCache.entries.clear();
  runtimeCache.broken = false;
  resetInstanceMemory();
  celestrak = vi.fn(async () => new Response(sampleCsv));
  vi.stubGlobal('fetch', celestrak);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('CelesTrak proxy', () => {
  it('asks for CSV and returns only the needed columns', async () => {
    const { status, body, headers } = await request('celestrak-active');
    expect(status).toBe(200);
    expect(celestrak.mock.calls[0][0]).toBe(
      'https://celestrak.org/NORAD/elements/gp.php?GROUP=active&FORMAT=csv',
    );
    expect(String(body).split('\n')[0]).toBe(
      'OBJECT_NAME,NORAD_CAT_ID,EPOCH,MEAN_MOTION,ECCENTRICITY,INCLINATION,RA_OF_ASC_NODE,ARG_OF_PERICENTER,MEAN_ANOMALY,BSTAR',
    );
    expect(parseOmmCsv(String(body))).toEqual(parseOmmCsv(sampleCsv));
    expect(headers['X-Orbits-Fetched-At']).toBe('2026-12-22T13:00:00.000Z');
    expect(headers['Cache-Control']).toBe('public, s-maxage=7200');
  });

  it.each(['celestrak-active', 'celestrak-stations'])(
    'downloads %s once per 2 hours, also after a new deployment',
    async (service) => {
      await request(service);
      vi.setSystemTime(START + 2 * HOUR - MINUTE);
      resetInstanceMemory();
      const late = await request(service);
      expect(late.headers['Cache-Control']).toBe('public, s-maxage=60');
      expect(celestrak).toHaveBeenCalledTimes(1);
      vi.setSystemTime(START + 2 * HOUR);
      await request(service);
      expect(celestrak).toHaveBeenCalledTimes(2);
    },
  );

  it('shares one download between simultaneous requests', async () => {
    await Promise.all([1, 2, 3].map(() => request('celestrak-active')));
    expect(celestrak).toHaveBeenCalledTimes(1);
  });

  it.each([
    [500, 30],
    [503, 30],
    [403, 120],
    [404, 120],
    [301, 120],
    [502, 120],
  ])('after HTTP %i waits %i minutes, for both lists', async (code, minutes) => {
    celestrak.mockImplementation(async () => new Response('', { status: code }));
    const failed = await request('celestrak-active');
    expect(failed.status).toBe(502);
    expect(failed.headers['Retry-After']).toBe(String(minutes * 60));

    vi.setSystemTime(START + minutes * MINUTE - 1000);
    resetInstanceMemory();
    expect((await request('celestrak-active')).status).toBe(502);
    expect((await request('celestrak-stations')).status).toBe(502);
    expect(celestrak).toHaveBeenCalledTimes(1);

    vi.setSystemTime(START + minutes * MINUTE);
    celestrak.mockImplementation(async () => new Response(sampleCsv));
    expect((await request('celestrak-active')).status).toBe(200);
    expect(celestrak).toHaveBeenCalledTimes(2);
  });

  it('waits 30 minutes after a timeout', async () => {
    celestrak.mockImplementation(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init.signal!.addEventListener('abort', () => reject(new Error('aborted')));
        }),
    );
    const pending = request('celestrak-active');
    await vi.advanceTimersByTimeAsync(20_000);
    const { status, headers } = await pending;
    expect(status).toBe(502);
    expect(headers['Retry-After']).toBe('1800');
  });

  it('waits 2 hours after a message instead of a list or a lost connection', async () => {
    celestrak.mockImplementation(async () => new Response('No GP data found'));
    expect((await request('celestrak-active')).headers['Retry-After']).toBe('7200');
    vi.setSystemTime(START + 2 * HOUR);
    celestrak.mockImplementation(async () => {
      throw new TypeError('fetch failed');
    });
    expect((await request('celestrak-active')).headers['Retry-After']).toBe('7200');
  });

  it('serves the last good list with its date for 7 days while CelesTrak fails', async () => {
    const good = await request('celestrak-active');
    celestrak.mockImplementation(async () => new Response('', { status: 503 }));

    vi.setSystemTime(START + 7 * 24 * HOUR - HOUR);
    resetInstanceMemory();
    const old = await request('celestrak-active');
    expect(old.status).toBe(200);
    expect(old.body).toBe(good.body);
    expect(old.headers['X-Orbits-Fetched-At']).toBe('2026-12-22T13:00:00.000Z');
    // The CDN asks again when the pause ends
    expect(old.headers['Cache-Control']).toBe('public, s-maxage=1800');

    vi.setSystemTime(START + 7 * 24 * HOUR + MINUTE);
    resetInstanceMemory();
    expect((await request('celestrak-active')).status).toBe(502);
  });

  it('keeps to the limits in memory when the Runtime Cache is unavailable', async () => {
    runtimeCache.broken = true;
    await request('celestrak-active');
    expect((await request('celestrak-active')).status).toBe(200);
    expect(celestrak).toHaveBeenCalledTimes(1);
  });

  it('keeps quoted names whole', () => {
    const [header, first] = sampleCsv.split('\n');
    const quoted = ['"A, B"', ...first.split(',').slice(1)].join(',');
    expect(parseOmmCsv(reduceOrbitCsv(`${header}\n${quoted}`))[0].name).toBe('A, B');
  });
});

describe('APOD proxy', () => {
  // The same stub of fetch as above, under a fitting name
  const nasa = () => celestrak;
  const NASA_API = 'https://science.nasa.gov/wp-json/wp/v2/apod-basic';
  const FILES = 'https://assets.science.nasa.gov/content/dam/science';
  const PLACEHOLDER = `${FILES}/astro/programs/cosmic-origins/images/misc/news-thumbnail.png`;

  // Shortened answers of NASA from 2026-12-23
  const SUNSETS = {
    date: '2026-12-20',
    post_id: 1539706,
    title: 'Solstice: A Year of California Sunsets',
    permalink:
      'https://science.nasa.gov/image-article/apod-2026-december-20-solstice-a-year-of-california-sunsets/',
    media_type: 'image',
    explanation:
      '<strong>Explanation:</strong> Does the Sun always set in the same direction? No. As the months change, the <a href="https://science.nasa.gov/earth/earth-observatory/an-epic-view-of-the-seasons/">direction toward</a> the setting Sun changes, too.',
    credit: '<a href="https://www.instagram.com/siderevs_nuncivs">Aaron Wilhelm</a>',
    copyright: '<a href="https://www.instagram.com/siderevs_nuncivs">Aaron Wilhelm</a>',
    url: 'https://science.nasa.gov/image-article/apod-2026-december-20-solstice-a-year-of-california-sunsets/',
    hdurl: `${FILES}/cds/apod/apod/2026/december/SunsetsCal_Wilhelm_2211.jpg`,
    basic_html: '<!doctype html><html><body></body></html>',
  };
  const GAIA = {
    ...SUNSETS,
    date: '2026-12-22',
    title: 'Stars Dance and Sing with Gaia',
    media_type: 'video',
    explanation:
      "<strong>Explanation:</strong> How do stars move across the sky?<br><br><strong>Tomorrow's picture:</strong> a big bubble",
    hdurl: `${FILES}/cds/apod/apod/2026/december/gaia-frame.png`,
    basic_html:
      '<center><iframe width="960" height="540" src="//www.youtube.com/embed/_3pqiS2mtrI?rel=0" allowfullscreen></iframe></center>',
  };

  const answerWith = (entry: unknown) =>
    nasa().mockImplementation(async () => new Response(JSON.stringify(entry)));
  const convert = async (entry: unknown) => {
    answerWith(entry);
    const { status, body } = await request('apod');
    return { status, apod: status === 200 ? JSON.parse(body as string) : body };
  };

  beforeEach(() => {
    answerWith(SUNSETS);
  });

  it('without a date takes the newest entry of the list and returns the old format', async () => {
    answerWith([SUNSETS]);
    const { status, body, headers } = await request('apod');
    expect(status).toBe(200);
    expect(JSON.parse(body as string)).toEqual({
      date: '2026-12-20',
      title: 'Solstice: A Year of California Sunsets',
      explanation:
        'Does the Sun always set in the same direction? No. As the months change, the direction toward the setting Sun changes, too.',
      media_type: 'image',
      url: SUNSETS.hdurl,
      hdurl: SUNSETS.hdurl,
      copyright: 'Aaron Wilhelm',
    });
    expect(nasa().mock.calls[0][0]).toBe(`${NASA_API}?per_page=1`);
    expect(headers['Cache-Control']).toBe('public, s-maxage=3600, stale-while-revalidate=7200');
    expect(headers['Content-Type']).toBe('application/json; charset=utf-8');
  });

  it('gives the website something it can read', async () => {
    const { apod } = await convert([SUNSETS]);
    expect(parseApodJson(apod)).toMatchObject({ date: '2026-12-20', url: SUNSETS.hdurl });
  });

  it('passes a past date on and keeps the answer for a day', async () => {
    const { status, headers } = await request('apod', { date: '2026-07-20' });
    expect(status).toBe(200);
    expect(nasa().mock.calls[0][0]).toBe(`${NASA_API}/260720`);
    expect(headers['Cache-Control']).toBe('public, s-maxage=86400, stale-while-revalidate=172800');
  });

  it('takes the address of a player from the page and skips the hint about tomorrow', async () => {
    const { apod } = await convert([GAIA]);
    expect(apod).toMatchObject({
      media_type: 'video',
      url: 'https://www.youtube.com/embed/_3pqiS2mtrI?rel=0',
      hdurl: GAIA.hdurl,
      explanation: 'How do stars move across the sky?',
    });
  });

  it('takes the address of a video file', async () => {
    const file = `${FILES}/cds/apod/apod/2026/december/SolarWindSounds_Parker.mp4`;
    const { apod } = await convert({
      ...GAIA,
      basic_html: `<video controls><source src="${file}" type="video/mp4"></video>`,
    });
    expect(apod.url).toBe(file);
  });

  it('does not present the placeholder of NASA as the picture of the day', async () => {
    const image = await convert({ ...SUNSETS, date: '1995-06-16', hdurl: PLACEHOLDER });
    expect(image).toEqual({ status: 502, apod: { error: 'APOD: no picture for 1995-06-16' } });

    const video = await convert({ ...GAIA, hdurl: PLACEHOLDER });
    expect(video.status).toBe(200);
    expect(video.apod).not.toHaveProperty('hdurl');
  });

  it.each([
    ['<b> Image Credit &amp; <a href="x">Copyright</a>: </b> <a href="y">John Kraus</a>', 'John Kraus'],
    ['<b> Image Credit: </b> <a href="x">Mars Pathfinder</a> , JPL , <a href="y">NASA</a>', 'Mars Pathfinder, JPL, NASA'],
    ['<b> Credit: </b> X-ray - NASA , R.Kraft ( <a href="x">CfA</a> )', 'X-ray - NASA, R.Kraft (CfA)'],
    ['', undefined],
  ])('reads the author from %s', async (copyright, expected) => {
    expect((await convert({ ...SUNSETS, copyright })).apod.copyright).toBe(expected);
  });

  it.each([
    ['an empty list', []],
    ['a video without an address', { ...GAIA, basic_html: '' }],
    ['a script in place of an address', { ...GAIA, basic_html: '<iframe src="javascript:alert(1)">' }],
    ['a page in place of an entry', '<html>'],
  ])('answers 502 for %s', async (_, entry) => {
    const { status, headers } = await (answerWith(entry), request('apod'));
    expect(status).toBe(502);
    expect(headers).not.toHaveProperty('Cache-Control');
  });

  it('answers 502 when NASA does not send JSON', async () => {
    nasa().mockImplementation(async () => new Response('<html>503</html>'));
    expect((await request('apod')).status).toBe(502);
  });

  it.each(['1995-06-16', '2024-02-29', '2026-12-22'])('accepts %s', async (date) => {
    expect((await request('apod', { date })).status).toBe(200);
  });

  it('keeps today only for an hour', async () => {
    const { headers } = await request('apod', { date: '2026-12-22' });
    expect(headers['Cache-Control']).toBe('public, s-maxage=3600, stale-while-revalidate=7200');
  });

  it.each([
    ['no value', ''],
    ['a wrong order', '20-07-2026'],
    ['a missing zero', '2026-7-20'],
    ['another parameter smuggled in', '2026-07-20&count=100'],
    ['a line break', '2026-07-20\n'],
    ['two dates', ['2026-07-20', '2026-07-21']],
    ['a day that does not exist', '2026-02-30'],
    ['a month that does not exist', '2026-13-01'],
    ['a day before the first APOD', '1995-06-15'],
    ['tomorrow', '2026-12-23'],
  ])('refuses %s without asking NASA', async (_, date) => {
    const { status, body } = await request('apod', { date });
    expect(status).toBe(400);
    expect(body).toHaveProperty('error', expect.stringMatching(/date/i));
    expect(nasa()).not.toHaveBeenCalled();
  });

  it('changes the day at midnight US Eastern time, like NASA', async () => {
    vi.setSystemTime(Date.parse('2026-12-23T04:59:00Z'));
    expect((await request('apod', { date: '2026-12-23' })).status).toBe(400);
    vi.setSystemTime(Date.parse('2026-12-23T05:00:00Z'));
    expect((await request('apod', { date: '2026-12-23' })).status).toBe(200);
  });

  it('ignores a date for other services', async () => {
    expect((await request('apod-rss', { date: 'x' })).status).toBe(200);
    expect(nasa().mock.calls[0][0]).toBe('https://science.nasa.gov/feed/apod-basic/');
  });
});
