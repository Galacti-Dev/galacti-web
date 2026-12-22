/** `M13 Wielka Gromada`, but only `NGC 7789` for an object whose number is its whole name. */
export function titleWithId(item: { id: string; name: string }, separator = ' '): string {
  return item.name.replace(/\s/g, '') === item.id ? item.name : `${item.id}${separator}${item.name}`;
}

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
