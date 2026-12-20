export interface NewsArticle {
  id: number;
  title: string;
  url: string;
  imageUrl: string | null;
  newsSite: string;
  summary: string;
  publishedAt: string;
}

interface RawArticle {
  id?: number;
  title?: string;
  url?: string;
  image_url?: string | null;
  news_site?: string;
  summary?: string;
  published_at?: string;
}

export async function fetchSpaceflightNews(limit = 20): Promise<NewsArticle[]> {
  const res = await fetch(
    `https://api.spaceflightnewsapi.net/v4/articles/?limit=${limit}`,
  );
  if (!res.ok) {
    throw new Error(`Spaceflight News HTTP ${res.status}`);
  }
  const data = (await res.json()) as { results?: RawArticle[] };
  return (data.results ?? []).map((a) => ({
    id: Number(a.id ?? 0),
    title: String(a.title ?? ''),
    url: String(a.url ?? ''),
    imageUrl: a.image_url ?? null,
    newsSite: String(a.news_site ?? 'Spaceflight News'),
    summary: String(a.summary ?? ''),
    publishedAt: String(a.published_at ?? ''),
  }));
}
