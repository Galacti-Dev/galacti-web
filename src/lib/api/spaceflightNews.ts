export interface NewsArticle {
  id: number;
  title: string;
  url: string;
  imageUrl: string | null;
  newsSite: string;
  summary: string;
  publishedAt: string;
  /** Launch Library 2 ids. Lists saved by older versions do not have them. */
  launchIds?: string[];
}

interface RawArticle {
  id?: number;
  title?: string;
  url?: string;
  image_url?: string | null;
  news_site?: string;
  summary?: string;
  published_at?: string;
  launches?: { launch_id?: string }[];
}

/** The API uses the NASA logo as the picture of articles that have none. The logo is protected. */
const NASA_LOGO = /meatball|nasa[-_]?(?:logo|insignia|worm)/i;

const MENU_JUNK_PATTERNS = [
  /archive\s+submissions\s+index/i,
  /submissions\s+index\s+search\s+calendar/i,
  /today['’]s\s+apod\s+archive/i,
];

/**
 * Truncates a news summary after the first sentence when it contains scraped
 * site-menu fragments such as "Archive Submissions Index".
 */
export function cleanNewsSummary(summary: string): string {
  const trimmed = summary.trim().replace(/\s+/g, ' ');
  if (!trimmed) return '';
  if (!MENU_JUNK_PATTERNS.some((re) => re.test(trimmed))) {
    return trimmed;
  }
  const firstSentence = trimmed.match(/^(.+?[.!?])(?:\s|$)/);
  if (firstSentence) {
    return firstSentence[1].trim();
  }
  return trimmed.split(/archive\s+submissions\s+index/i)[0].trim();
}

export function isApodArticle(article: { title: string }): boolean {
  return article.title.trim().toUpperCase().startsWith('APOD:');
}

function parseArticle(a: RawArticle): NewsArticle {
  const imageUrl = a.image_url || null;
  return {
    id: Number(a.id ?? 0),
    title: String(a.title ?? ''),
    url: String(a.url ?? ''),
    imageUrl: imageUrl && !NASA_LOGO.test(imageUrl) ? imageUrl : null,
    newsSite: String(a.news_site ?? 'Spaceflight News'),
    summary: cleanNewsSummary(String(a.summary ?? '')),
    publishedAt: String(a.published_at ?? ''),
    launchIds: (a.launches ?? []).flatMap((launch) => launch.launch_id ?? []),
  };
}

export function parseSpaceflightNewsPayload(data: { results?: RawArticle[] }): NewsArticle[] {
  return (data.results ?? []).map(parseArticle).filter((a) => !isApodArticle(a));
}

const ARTICLES_URL = 'https://api.spaceflightnewsapi.net/v4/articles/';

export async function fetchSpaceflightNews(limit = 20): Promise<NewsArticle[]> {
  const res = await fetch(`${ARTICLES_URL}?limit=${limit}`);
  if (!res.ok) {
    throw new Error(`Spaceflight News HTTP ${res.status}`);
  }
  const data = (await res.json()) as { results?: RawArticle[] };
  return parseSpaceflightNewsPayload(data);
}

/** One article, also when it has left the list. `null` when the API does not know it. */
export async function fetchSpaceflightArticle(id: number): Promise<NewsArticle | null> {
  const res = await fetch(`${ARTICLES_URL}${id}/`);
  if (res.status === 404) return null;
  if (!res.ok) {
    throw new Error(`Spaceflight News HTTP ${res.status}`);
  }
  return parseArticle((await res.json()) as RawArticle);
}
