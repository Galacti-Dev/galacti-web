import { useIsRestoring, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import type { NewsArticle } from '../lib/api/spaceflightNews';
import { spaceflightArticleQuery } from '../lib/articleQueries';
import { spaceflightNewsQuery } from '../lib/queries';
import { useSavedArticles } from './useSavedArticles';

interface ArticleResult {
  /** `undefined` while looking for it, `null` when there is no such article */
  article: NewsArticle | null | undefined;
  isError: boolean;
  refetch: () => void;
}

/** Looks in the downloaded list, then in the saved articles, and only then asks the API. */
export function useArticle(id: number): ArticleResult {
  const client = useQueryClient();
  const isRestoring = useIsRestoring();
  const saved = useSavedArticles();
  const { data: list } = useQuery(spaceflightNewsQuery);

  const valid = Number.isSafeInteger(id) && id > 0;
  const local = list?.find((item) => item.id === id) ?? saved?.get(id)?.article;
  const query = useQuery({
    ...spaceflightArticleQuery(id),
    enabled: valid && !local && !isRestoring && saved !== null,
  });

  // The list may refresh and drop the article while someone is reading it
  useEffect(() => {
    if (local) client.setQueryData(spaceflightArticleQuery(id).queryKey, local);
  }, [client, id, local]);

  return {
    article: valid ? (local ?? query.data) : null,
    isError: query.isError,
    refetch: () => void query.refetch(),
  };
}
