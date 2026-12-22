import { useCallback, useLayoutEffect } from 'react';
import { useLocation as useRoute, useNavigationType } from 'react-router-dom';

const STORAGE_KEY = 'galacti_list_position';

interface ListPosition {
  /** Router key of the history entry with the list */
  entry: string;
  articleId: number;
  /** Distance of the article from the top of the window */
  top: number;
  scrollY: number;
}

function readPosition(entry: string): ListPosition | null {
  try {
    const position = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? 'null') as ListPosition | null;
    return position?.entry === entry ? position : null;
  } catch {
    return null;
  }
}

/**
 * Brings a list of articles back to the same place after "Back". The position is tied to the
 * article that was opened, not to pixels, because new articles may have arrived at the top.
 * Mark every item with `data-article-id` and call the returned function when it is opened.
 */
export function useListPosition(ready: boolean): (articleId: number) => void {
  const { key } = useRoute();
  const navigationType = useNavigationType();

  useLayoutEffect(() => {
    if (!ready || navigationType !== 'POP') return;
    const position = readPosition(key);
    if (!position) return;
    sessionStorage.removeItem(STORAGE_KEY);
    const item = document.querySelector(`[data-article-id="${position.articleId}"]`);
    const y = item
      ? window.scrollY + item.getBoundingClientRect().top - position.top
      : position.scrollY;
    window.scrollTo(0, y);
    // Entries opened from here copy this setting
    history.scrollRestoration = 'auto';
  }, [ready, key, navigationType]);

  return useCallback(
    (articleId: number) => {
      const item = document.querySelector(`[data-article-id="${articleId}"]`);
      if (!item) return;
      const position: ListPosition = {
        entry: key,
        articleId,
        top: item.getBoundingClientRect().top,
        scrollY: window.scrollY,
      };
      try {
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(position));
        // For this history entry only: the browser must not scroll to the old pixels afterwards
        history.scrollRestoration = 'manual';
      } catch {
        // Without storage the browser restores the position by itself
      }
    },
    [key],
  );
}
