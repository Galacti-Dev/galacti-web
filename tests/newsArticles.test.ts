import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FullArticle } from '../src/lib/api/nasaArticle';
import { isNasaArticle } from '../src/lib/api/nasaArticle';
import {
  fetchSpaceflightArticle,
  parseSpaceflightNewsPayload,
  type NewsArticle,
} from '../src/lib/api/spaceflightNews';
import { formatDateTime } from '../src/lib/format';
import { findRelatedArticles } from '../src/lib/relatedArticles';

const database = vi.hoisted(() => new Map<number, unknown>());
vi.mock('idb-keyval', () => ({
  createStore: () => ({}),
  entries: async () => [...database],
  set: async (key: number, value: unknown) => void database.set(key, structuredClone(value)),
  del: async (key: number) => void database.delete(key),
  clear: async () => database.clear(),
}));

const article = (id: number, title: string, extra: Partial<NewsArticle> = {}): NewsArticle => ({
  id,
  title,
  url: `https://www.nasa.gov/news-release/${id}/`,
  imageUrl: `https://www.nasa.gov/${id}.jpg`,
  newsSite: 'NASA',
  summary: '',
  publishedAt: '2026-12-21T21:27:20Z',
  ...extra,
});

const content = (...images: string[]): FullArticle => ({
  status: 'full',
  blocks: [
    { type: 'paragraph', content: [{ text: 'Pełna treść' }] },
    ...images.map((src) => ({ type: 'image' as const, src, alt: '', caption: '', credit: 'NASA' })),
  ],
  lead: null,
  omittedImages: false,
  omittedMedia: false,
});

afterEach(() => vi.unstubAllGlobals());

describe('lista aktualności', () => {
  it('zastępuje logo NASA brakiem zdjęcia i czyta identyfikatory startów', () => {
    const image = (image_url: string) =>
      parseSpaceflightNewsPayload({ results: [{ id: 1, title: 'A', image_url }] })[0].imageUrl;
    // Addresses from the API, 22.12.2026
    expect(image('https://www.nasa.gov/wp-content/uploads/2022/02/nasa_meatball_large.jpg')).toBeNull();
    expect(
      image('https://blogs.nasa.gov/spacestation/wp-content/uploads/sites/240/2023/01/nasa-logo-web-rgb.png'),
    ).toBeNull();
    expect(image('https://www.nasa.gov/wp-content/uploads/2026/12/jsc2026e434193.jpg')).toContain('jsc2026');

    const [parsed] = parseSpaceflightNewsPayload({
      results: [{ id: 2, title: 'B', launches: [{ launch_id: '22e117bf' }, {}] }],
    });
    expect(parsed.launchIds).toEqual(['22e117bf']);
  });

  it('pobiera artykuł po numerze, a dla nieznanego zwraca null', async () => {
    const fetchMock = vi.fn(async (url: string) =>
      url.endsWith('/41528/')
        ? Response.json({ id: 41528, title: 'Moon Joy', url: 'https://www.nasa.gov/a/' })
        : new Response('{}', { status: 404 }),
    );
    vi.stubGlobal('fetch', fetchMock);
    expect((await fetchSpaceflightArticle(41528))?.title).toBe('Moon Joy');
    expect(await fetchSpaceflightArticle(99999999)).toBeNull();
    expect(fetchMock.mock.calls[0][0]).toBe('https://api.spaceflightnewsapi.net/v4/articles/41528/');
  });

  it('prosi proxy o treść tylko dla dwóch domen NASA', () => {
    expect(isNasaArticle('https://www.nasa.gov/news-release/a/')).toBe(true);
    expect(isNasaArticle('https://science.nasa.gov/blog/a/')).toBe(true);
    for (const url of [
      'https://www.nasaspaceflight.com/2026/12/a/',
      'https://spaceflightnow.com/a/',
      'https://www.jpl.nasa.gov/news/a/',
      'https://www.nasa.gov.example.com/a/',
      'http://www.nasa.gov/a/',
    ]) {
      expect(isNasaArticle(url), url).toBe(false);
    }
  });

  it('podaje datę publikacji w strefie obserwatora', () => {
    expect(formatDateTime('2026-12-21T21:27:20Z')).toBe('21.12.2026, 22:27');
    expect(formatDateTime('2026-12-31T23:30:00Z')).toBe('01.01.2027, 00:30');
    expect(formatDateTime('')).toBe('');
  });
});

describe('podobne artykuły', () => {
  const starship = article(1, 'Live coverage: SpaceX attempts full rocket recovery with Starship Flight 16');
  const list = [
    starship,
    article(2, 'Starship Flight 16 Lifts Off, Booster Returns for a Catch'),
    article(3, 'NASA Awards Contracts to Expand Moon Base Development'),
    article(4, 'NASA Looks Ahead to Moon Base Mission Control'),
    article(5, 'Curiosity Blog, Sols 5104-5110: Imaging Sedimentological Features'),
    article(6, 'Ariane 6 to launch MetOp-SGB1 weather satellite', { launchIds: ['metop'] }),
    article(7, 'European rocket ready in Kourou', { launchIds: ['metop'] }),
    article(8, 'Starship moves to Pad 2 for tanking test', { publishedAt: '2026-12-19T06:01:22Z' }),
  ];
  const related = (id: number) =>
    findRelatedArticles(list.find((item) => item.id === id)!, list).map((item) => item.id);

  it('łączy artykuły o wspólnych nazwach, bez samego siebie', () => {
    expect(related(1)).toEqual([2, 8]);
    expect(related(3)).toEqual([4]);
  });

  it('łączy artykuły o tym samym starcie', () => {
    expect(related(6)).toEqual([7]);
  });

  it('nic nie dobiera na siłę i nie przekracza 3 pozycji', () => {
    expect(related(5)).toEqual([]);
    const many = Array.from({ length: 6 }, (_, i) => article(10 + i, `Starship news ${i}`));
    expect(findRelatedArticles(starship, many)).toHaveLength(3);
  });
});

describe('zapisane na później', () => {
  let images: Map<string, Response>;
  let api: Map<string, Response>;
  let browsed: Map<string, Response>;
  let fetchMock: ReturnType<typeof vi.fn<(url: string, init: RequestInit) => Promise<Response>>>;
  let saved: typeof import('../src/lib/savedArticles');

  const cacheOf = (entries: Map<string, Response>) => ({
    match: async (url: string) => entries.get(url),
    put: async (url: string, response: Response) => void entries.set(url, response),
    delete: async (url: string) => entries.delete(url),
  });

  beforeEach(async () => {
    database.clear();
    images = new Map();
    api = new Map();
    browsed = new Map();
    const byName = new Map([
      ['galacti-saved-img-v1', images],
      ['galacti-img-v1', browsed],
      ['galacti-api-v1', api],
    ]);
    vi.stubGlobal('caches', {
      open: async (name: string) => cacheOf(byName.get(name)!),
      delete: async () => images.clear(),
    });
    fetchMock = vi.fn(async () => new Response('jpg'));
    vi.stubGlobal('fetch', fetchMock);
    vi.resetModules();
    saved = await import('../src/lib/savedArticles');
  });

  it('zapisuje tekst i zdjęcia z CORS', async () => {
    await saved.saveArticle(article(1, 'A'), content('https://www.nasa.gov/w-tekscie.jpg'));
    expect(database.get(1)).toMatchObject({
      article: { title: 'A' },
      content: { blocks: [{ content: [{ text: 'Pełna treść' }] }, {}] },
    });
    expect([...images.keys()].sort()).toEqual([
      'https://www.nasa.gov/1.jpg',
      'https://www.nasa.gov/w-tekscie.jpg',
    ]);
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ mode: 'cors', credentials: 'omit' });
  });

  it('bez CORS zapisuje sam tekst, a odpowiedzi „opaque” nigdy', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await saved.saveArticle(article(1, 'A'), null);
    const opaque = new Response(null);
    Object.defineProperty(opaque, 'type', { value: 'opaque' });
    fetchMock.mockResolvedValueOnce(opaque);
    await saved.saveArticle(article(2, 'B'), null);
    fetchMock.mockResolvedValueOnce(new Response('', { status: 404 }));
    await saved.saveArticle(article(3, 'C'), null);
    expect([...database.keys()]).toEqual([1, 2, 3]);
    expect(images.size).toBe(0);
  });

  it('usunięcie kasuje treść, zdjęcia i kopie service workera', async () => {
    const own = article(1, 'A');
    browsed.set('https://www.nasa.gov/1.jpg', new Response('jpg'));
    browsed.set('https://www.nasa.gov/inne.jpg', new Response('jpg'));
    api.set(`/api/nasa-article?url=${encodeURIComponent(own.url)}`, new Response('{}'));
    await saved.saveArticle(own, content('https://www.nasa.gov/w-tekscie.jpg'));
    expect(images.size).toBe(2);
    await saved.removeArticle(1);
    expect(database.size).toBe(0);
    expect(images.size).toBe(0);
    expect(api.size).toBe(0);
    expect([...browsed.keys()]).toEqual(['https://www.nasa.gov/inne.jpg']);
    expect(saved.getSavedArticles()?.size).toBe(0);
  });

  it('zostawia zdjęcie, którego używa inny zapisany artykuł', async () => {
    const shared = 'https://www.nasa.gov/wspolne.jpg';
    await saved.saveArticle(article(1, 'A', { imageUrl: shared }), null);
    await saved.saveArticle(article(2, 'B', { imageUrl: shared }), null);
    await saved.removeArticle(1);
    expect([...images.keys()]).toEqual([shared]);
    await saved.removeArticle(2);
    expect(images.size).toBe(0);
  });

  it('nie zostawia zdjęć, gdy artykuł usunięto w trakcie ich pobierania', async () => {
    let finish = (_: Response) => {};
    fetchMock.mockImplementationOnce(() => new Promise((resolve) => (finish = resolve)));
    const saving = saved.saveArticle(article(1, 'A'), null);
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled());
    await saved.removeArticle(1);
    finish(new Response('jpg'));
    await saving;
    expect(images.size).toBe(0);
    expect(database.size).toBe(0);
  });

  it('dopisuje treść wczytaną po zapisaniu, ale tylko do zapisanego artykułu', async () => {
    await saved.saveArticle(article(1, 'A'), null);
    await saved.addSavedContent(1, content());
    await saved.addSavedContent(2, content());
    expect(database.get(1)).toMatchObject({ content: { status: 'full' } });
    expect(database.has(2)).toBe(false);
  });

  it('czyta zapisane po ponownym otwarciu aplikacji i czyści wszystko na żądanie', async () => {
    await saved.saveArticle(article(1, 'A'), content());
    vi.resetModules();
    const reopened = await import('../src/lib/savedArticles');
    expect(reopened.getSavedArticles()).toBeNull();
    const stop = reopened.subscribeSavedArticles(() => {});
    await vi.waitFor(() => expect(reopened.getSavedArticles()?.get(1)?.article.title).toBe('A'));
    stop();
    await reopened.clearSavedArticles();
    expect(database.size).toBe(0);
    expect(images.size).toBe(0);
  });
});
