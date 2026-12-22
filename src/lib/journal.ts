import type { CatalogItem, JournalEntry } from '../types';
import { titleWithId } from './text';

/** Limit chroni przed wczytaniem przypadkowego dużego pliku; localStorage i tak mieści ok. 5 MB. */
export const JOURNAL_IMPORT_MAX_BYTES = 10 * 1024 * 1024;

const TEXT_FIELDS = [
  'id',
  'objectId',
  'objectName',
  'observedAt',
  'locationName',
  'equipment',
  'seeing',
  'notes',
] as const satisfies readonly (keyof JournalEntry)[];

const REQUIRED_TEXT_FIELDS: readonly (keyof JournalEntry)[] = ['id', 'objectId', 'objectName'];
const KNOWN_FIELDS: ReadonlySet<string> = new Set<string>([...TEXT_FIELDS, 'rating']);

/** Błąd pliku importu; `message` jest gotowym komunikatem dla użytkownika. */
export class JournalImportError extends Error {
  override name = 'JournalImportError';
}

export interface JournalMergeResult {
  entries: JournalEntry[];
  added: number;
  /** Wpisy z pliku identyczne z już zapisanymi. */
  unchanged: number;
  /** Wpisy o znanym id, ale innej treści; zostaje wersja z przeglądarki. */
  keptLocal: number;
}

export function serializeJournal(entries: readonly JournalEntry[]): string {
  return JSON.stringify(entries, null, 2);
}

/** Aplikacja zapisuje daty przez `toISOString()`, więc poprawna data musi przejść pełny obieg. */
function isIsoInstant(value: string): boolean {
  const date = new Date(value);
  return !Number.isNaN(date.getTime()) && date.toISOString() === value;
}

function isSameEntry(a: JournalEntry, b: JournalEntry): boolean {
  return a.rating === b.rating && TEXT_FIELDS.every((field) => a[field] === b[field]);
}

function parseEntry(value: unknown, position: number): JournalEntry {
  const fail = (reason: string): never => {
    throw new JournalImportError(`Wpis nr ${position}: ${reason} Niczego nie zaimportowano.`);
  };

  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return fail('to nie jest wpis dziennika.');
  }
  const record = value as Record<string, unknown>;

  for (const field of TEXT_FIELDS) {
    if (typeof record[field] !== 'string') fail(`brak pola „${field}” lub nie jest ono tekstem.`);
  }
  for (const field of REQUIRED_TEXT_FIELDS) {
    if ((record[field] as string).trim() === '') fail(`pole „${field}” jest puste.`);
  }
  if (!isIsoInstant(record.observedAt as string)) {
    fail('pole „observedAt” nie zawiera poprawnej daty.');
  }
  const rating = record.rating;
  if (typeof rating !== 'number' || !Number.isInteger(rating) || rating < 1 || rating > 5) {
    fail('pole „rating” musi być liczbą całkowitą od 1 do 5.');
  }
  const unknownField = Object.keys(record).find((key) => !KNOWN_FIELDS.has(key));
  if (unknownField !== undefined) fail(`nieznane pole „${unknownField.slice(0, 40)}”.`);

  return record as unknown as JournalEntry;
}

/** Sprawdza cały plik; jeden błędny wpis odrzuca wszystko, żeby import nigdy nie był częściowy. */
export function parseJournalImport(text: string): JournalEntry[] {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new JournalImportError(
      'To nie jest poprawny plik JSON. Wybierz plik zapisany przyciskiem „Eksport JSON”.',
    );
  }
  if (!Array.isArray(data)) {
    throw new JournalImportError(
      'Ten plik nie zawiera dziennika Galacti. Wybierz plik zapisany przyciskiem „Eksport JSON”.',
    );
  }
  if (data.length === 0) {
    throw new JournalImportError('Ten plik nie zawiera żadnych wpisów.');
  }

  const entries = data.map((value, index) => parseEntry(value, index + 1));
  const seen = new Set<string>();
  entries.forEach((entry, index) => {
    if (seen.has(entry.id)) {
      throw new JournalImportError(
        `Wpis nr ${index + 1}: identyfikator powtarza się w pliku. Niczego nie zaimportowano.`,
      );
    }
    seen.add(entry.id);
  });
  return entries;
}

/** Dokłada brakujące wpisy za istniejącymi. Istniejących nigdy nie zmienia ani nie usuwa. */
export function mergeJournal(
  existing: readonly JournalEntry[],
  imported: readonly JournalEntry[],
): JournalMergeResult {
  const byId = new Map(existing.map((entry) => [entry.id, entry]));
  const fresh: JournalEntry[] = [];
  let unchanged = 0;
  let keptLocal = 0;

  for (const entry of imported) {
    const current = byId.get(entry.id);
    if (!current) fresh.push(entry);
    else if (isSameEntry(current, entry)) unchanged++;
    else keptLocal++;
  }

  return { entries: [...existing, ...fresh], added: fresh.length, unchanged, keptLocal };
}

export function describeJournalMerge(result: JournalMergeResult): string {
  const parts = [
    result.added > 0 ? `Dodane wpisy: ${result.added}.` : 'Nie było nowych wpisów do dodania.',
  ];
  if (result.unchanged > 0) parts.push(`Już zapisane, pominięte: ${result.unchanged}.`);
  if (result.keptLocal > 0) {
    parts.push(
      `Różniące się od zapisanych: ${result.keptLocal}. Została wersja z tej przeglądarki.`,
    );
  }
  return parts.join(' ');
}

/** Obiekt wpisu: id i nazwa zapisane razem, także dla obiektów spoza `catalog.json` (NGC/IC). */
export interface JournalObject {
  id: string;
  name: string;
}

/**
 * Pozycje pola wyboru obiektu. Obiekt spoza katalogu (NGC/IC, import z pliku) trafia na początek,
 * bo bez własnej pozycji pole pokazałoby inny obiekt niż ten zapisany we wpisie.
 */
export function journalObjectOptions(
  catalog: readonly CatalogItem[],
  extra: JournalObject | null,
): { id: string; label: string }[] {
  const options = catalog.map((c) => ({ id: c.id, label: `${c.id} — ${c.name} (${c.constellation})` }));
  if (!extra || catalog.some((c) => c.id === extra.id)) return options;
  return [{ id: extra.id, label: titleWithId(extra, ' — ') }, ...options];
}

/**
 * Id i nazwa do zapisania. Niezmieniony obiekt (`original`) zachowuje zapisaną nazwę,
 * a nowo wybrany dostaje ją z katalogu.
 */
export function resolveJournalObject(
  catalog: readonly CatalogItem[],
  selectedId: string,
  original: JournalObject | null,
): Pick<JournalEntry, 'objectId' | 'objectName'> {
  const objectName =
    original?.id === selectedId
      ? original.name
      : (catalog.find((c) => c.id === selectedId)?.name ?? selectedId);
  return { objectId: selectedId, objectName };
}
