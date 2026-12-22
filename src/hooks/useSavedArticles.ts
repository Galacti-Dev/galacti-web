import { useSyncExternalStore } from 'react';
import { getSavedArticles, subscribeSavedArticles } from '../lib/savedArticles';

/** `null` while the list is being read from the device */
export function useSavedArticles() {
  return useSyncExternalStore(subscribeSavedArticles, getSavedArticles, getSavedArticles);
}
