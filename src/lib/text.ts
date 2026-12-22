/**
 * Normalizes text for case- and Polish-diacritic-insensitive search.
 */
export function normalizeSearchText(value: string): string {
  return value
    .replace(/ł/g, 'l')
    .replace(/Ł/g, 'L')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}
