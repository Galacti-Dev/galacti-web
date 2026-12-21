export interface ApodData {
  title: string;
  date: string;
  explanation: string;
  url: string;
  hdurl?: string;
  mediaType: 'image' | 'video';
  copyright?: string;
  source?: 'nasa-api' | 'nasa-rss';
}

export function parseApodJson(payload: unknown): ApodData {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Niekompletna odpowiedź NASA APOD.');
  }
  const data = payload as {
    title?: unknown;
    date?: unknown;
    explanation?: unknown;
    url?: unknown;
    hdurl?: unknown;
    media_type?: unknown;
    copyright?: unknown;
  };

  if (typeof data.url !== 'string' || !data.url || typeof data.title !== 'string' || !data.title) {
    throw new Error('Brak wymaganych pól title/url w odpowiedzi NASA APOD.');
  }

  return {
    title: data.title.trim(),
    date: typeof data.date === 'string' ? data.date.trim() : '',
    explanation: typeof data.explanation === 'string' ? data.explanation.trim() : '',
    url: data.url.trim(),
    hdurl: typeof data.hdurl === 'string' ? data.hdurl.trim() : undefined,
    mediaType: data.media_type === 'video' ? 'video' : 'image',
    copyright: typeof data.copyright === 'string' ? data.copyright.trim() : undefined,
    source: 'nasa-api',
  };
}

function stripCdataAndHtml(raw: string): string {
  const withoutCdata = raw.replace(/^\s*<!\[CDATA\[/, '').replace(/\]\]>\s*$/, '');
  return withoutCdata
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#0?39;/gi, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function extractTag(xml: string, tag: string): string | null {
  const re = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, 'i');
  const match = xml.match(re);
  return match ? match[1] : null;
}

/**
 * Parses NASA's official APOD Basic RSS feed (`https://science.nasa.gov/feed/apod-basic/`).
 * Works cleanly in both browser and Node/Vitest environments without DOMParser.
 */
export function parseApodRss(xmlText: string): ApodData {
  const itemMatch = xmlText.match(/<item>([\s\S]*?)<\/item>/i);
  if (!itemMatch) {
    throw new Error('Brak wpisu <item> w kanale RSS NASA APOD.');
  }
  const item = itemMatch[1];

  const rawTitle = extractTag(item, 'title');
  const title = rawTitle ? stripCdataAndHtml(rawTitle) : '';
  if (!title) {
    throw new Error('Brak tytułu w kanale RSS NASA APOD.');
  }

  const hdurlRaw = extractTag(item, 'apod:hdurl');
  const hdurl = hdurlRaw ? stripCdataAndHtml(hdurlRaw) : undefined;
  const ogImgMatch = item.match(
    /<meta\s+property=["']og:image["']\s+content=["']([^"']+)["']/i,
  );
  const ogImage = ogImgMatch ? ogImgMatch[1].replace(/&#038;/g, '&') : undefined;
  const imageUrl = hdurl || ogImage;
  if (!imageUrl) {
    throw new Error('Brak adresu obrazu w kanale RSS NASA APOD.');
  }

  const pubDateRaw = extractTag(item, 'pubDate');
  let date = '';
  if (pubDateRaw) {
    const d = new Date(stripCdataAndHtml(pubDateRaw));
    if (!Number.isNaN(d.getTime())) {
      date = d.toISOString().slice(0, 10);
    }
  }

  const rawExp =
    extractTag(item, 'apod:explanation') ?? extractTag(item, 'description') ?? '';
  const explanation = stripCdataAndHtml(rawExp).replace(/^Explanation:\s*/i, '');

  const rawCopy = extractTag(item, 'apod:copyright') ?? extractTag(item, 'apod:credit');
  const copyright = rawCopy ? stripCdataAndHtml(rawCopy) : undefined;

  return {
    title,
    date,
    explanation,
    url: imageUrl,
    hdurl: hdurl || undefined,
    mediaType: 'image',
    copyright: copyright || undefined,
    source: 'nasa-rss',
  };
}

async function fetchWithTimeout(url: string, timeoutMs = 8_000): Promise<Response> {
  const controller = new AbortController();
  const id = globalThis.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    globalThis.clearTimeout(id);
  }
}

export async function fetchNasaApod(): Promise<ApodData> {
  // 1) Try server-side proxy (uses NASA_API_KEY env var on Vercel, cached 1h)
  try {
    const res = await fetchWithTimeout('/api/proxy/apod', 8_000);
    if (res.ok) {
      const json: unknown = await res.json();
      return parseApodJson(json);
    }
  } catch {
    // Fall through to RSS fallback
  }

  // 2) Fallback: official NASA APOD Basic RSS feed via proxy (or direct if allowed)
  const rssUrls = ['/api/proxy/apod-rss', 'https://science.nasa.gov/feed/apod-basic/'];
  let lastError: unknown;
  for (const url of rssUrls) {
    try {
      const res = await fetchWithTimeout(url, 8_000);
      if (!res.ok) throw new Error(`APOD RSS HTTP ${res.status}`);
      const xml = await res.text();
      return parseApodRss(xml);
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError instanceof Error
    ? new Error(`Brak odpowiedzi NASA APOD (${lastError.message}). Spróbuj ponownie za chwilę.`)
    : new Error('Brak odpowiedzi z serwera NASA APOD. Spróbuj ponownie za chwilę.');
}
