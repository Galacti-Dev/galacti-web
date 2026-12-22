import { queryOptions } from '@tanstack/react-query';
import { fetchNasaArticle } from './api/nasaArticle';
import { fetchSpaceflightArticle } from './api/spaceflightNews';

/** Without a network the screen should say so at once, instead of waiting for a second attempt */
const OFFLINE_FAST = {
  networkMode: 'offlineFirst',
  retry: (failures: number) => navigator.onLine && failures < 1,
} as const;

export const spaceflightArticleQuery = (id: number) =>
  queryOptions({
    queryKey: ['spaceflight-article', id] as const,
    queryFn: () => fetchSpaceflightArticle(id),
    staleTime: Infinity,
    ...OFFLINE_FAST,
  });

/** Not kept in IndexedDB: the service worker has the last answers, saved articles their own copy. */
export const nasaArticleQuery = (url: string) =>
  queryOptions({
    queryKey: ['nasa-article', url] as const,
    queryFn: () => fetchNasaArticle(url),
    staleTime: 6 * 60 * 60 * 1000,
    ...OFFLINE_FAST,
  });
