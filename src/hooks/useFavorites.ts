import { useCallback, useEffect, useState } from 'react';
import catalogRaw from '../data/catalog.json';
import { STORAGE_KEYS } from '../lib/constants';
import type { CatalogItem } from '../types';

const defaultIds = (catalogRaw as CatalogItem[])
  .filter((item) => item.defaultFavorite)
  .map((item) => item.id);

function readInitialFavorites(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.favorites);
    if (!raw) return defaultIds;
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed)) {
      return parsed.filter((x): x is string => typeof x === 'string');
    }
  } catch {
    // Ignore storage errors
  }
  return defaultIds;
}

export function useFavorites() {
  const [favoriteIds, setFavoriteIds] = useState<string[]>(readInitialFavorites);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.favorites, JSON.stringify(favoriteIds));
    } catch {
      // Ignore storage errors
    }
  }, [favoriteIds]);

  const isFavorite = useCallback(
    (id: string) => favoriteIds.includes(id),
    [favoriteIds],
  );

  const toggleFavorite = useCallback((id: string) => {
    setFavoriteIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }, []);

  return { favoriteIds, isFavorite, toggleFavorite };
}
