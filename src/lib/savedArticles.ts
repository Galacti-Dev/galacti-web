import { clear, createStore, del, entries, set, type UseStore } from 'idb-keyval';
import { nasaArticleUrl, type FullArticle } from './api/nasaArticle';
import type { NewsArticle } from './api/spaceflightNews';

export interface SavedArticle {
  article: NewsArticle;
  /** Full text of a NASA article, when the proxy allows it */
  content: FullArticle | null;
  savedAt: number;
}

/** Also in `public/sw.js`, which serves the pictures from here */
export const SAVED_IMAGE_CACHE = 'galacti-saved-img-v1';
const API_CACHE = 'galacti-api-v1';
const BROWSED_IMAGE_CACHE = 'galacti-img-v1';

let database: UseStore | undefined;
const store = () => (database ??= createStore('galacti-saved-articles', 'articles'));

type SavedMap = ReadonlyMap<number, SavedArticle>;

/** `null` until IndexedDB has answered */
let saved: SavedMap | null = null;
let loading: Promise<void> | undefined;
const listeners = new Set<() => void>();

function update(next: SavedMap) {
  saved = next;
  for (const listener of listeners) listener();
}

function load(): Promise<void> {
  loading ??= entries<number, SavedArticle>(store()).then(
    (stored) => update(new Map([...stored, ...(saved ?? [])])),
    // Private mode without IndexedDB: saving works until the page is closed
    () => update(saved ?? new Map()),
  );
  return loading;
}

export function subscribeSavedArticles(listener: () => void): () => void {
  listeners.add(listener);
  void load();
  return () => listeners.delete(listener);
}

export const getSavedArticles = (): SavedMap | null => saved;

export function imageUrls({ article, content }: Pick<SavedArticle, 'article' | 'content'>): string[] {
  const inText = content?.blocks.flatMap((block) => (block.type === 'image' ? block.src : [])) ?? [];
  return [...new Set([...(article.imageUrl ? [article.imageUrl] : []), ...inText])];
}

/**
 * Keeps a picture only when its server lets the page read it (CORS). An opaque answer would count
 * as several megabytes in the storage quota.
 */
async function saveImage(url: string): Promise<void> {
  try {
    const cache = await caches.open(SAVED_IMAGE_CACHE);
    if (await cache.match(url, { ignoreVary: true })) return;
    const response = await fetch(url, {
      mode: 'cors',
      credentials: 'omit',
      // The browser may hold a copy fetched without CORS, which would fail here
      cache: 'no-store',
      referrerPolicy: 'no-referrer',
    });
    if (response.type === 'opaque' || response.status !== 200) return;
    await cache.put(url, response);
  } catch {
    // No CORS, no network or no space: the article shows an empty field instead
  }
}

/**
 * Deletes the pictures that no saved article uses any more, also the copies that the service
 * worker made while browsing.
 */
async function deleteImages(urls: string[]): Promise<void> {
  if (urls.length === 0 || typeof caches === 'undefined') return;
  const used = new Set([...(saved?.values() ?? [])].flatMap(imageUrls));
  const unused = urls.filter((url) => !used.has(url));
  for (const name of [SAVED_IMAGE_CACHE, BROWSED_IMAGE_CACHE]) {
    const cache = await caches.open(name);
    await Promise.all(unused.map((url) => cache.delete(url, { ignoreVary: true })));
  }
}

async function write(entry: SavedArticle): Promise<void> {
  const { id } = entry.article;
  update(new Map(saved).set(id, entry));
  await set(id, entry, store()).catch(() => {});
  if (typeof caches === 'undefined') return;
  const urls = imageUrls(entry);
  await Promise.all(urls.map(saveImage));
  // Removed while the pictures were still downloading
  if (!saved?.has(id)) await deleteImages(urls);
}

export async function saveArticle(article: NewsArticle, content: FullArticle | null): Promise<void> {
  await load();
  await write({ article, content, savedAt: Date.now() });
}

/** For text that arrived after the article had been saved */
export async function addSavedContent(id: number, content: FullArticle): Promise<void> {
  await load();
  const entry = saved?.get(id);
  if (entry && !entry.content) await write({ ...entry, content });
}

export async function removeArticle(id: number): Promise<void> {
  await load();
  const entry = saved?.get(id);
  if (!entry) return;
  const next = new Map(saved);
  next.delete(id);
  update(next);
  await del(id, store()).catch(() => {});
  if (typeof caches === 'undefined') return;
  await deleteImages(imageUrls(entry));
  // The copy that the service worker made when the article was opened
  const api = await caches.open(API_CACHE);
  await api.delete(nasaArticleUrl(entry.article.url), { ignoreVary: true });
}

export async function clearSavedArticles(): Promise<void> {
  update(new Map());
  await clear(store()).catch(() => {});
  if (typeof caches !== 'undefined') await caches.delete(SAVED_IMAGE_CACHE);
}
