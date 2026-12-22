import { describe, expect, it } from 'vitest';
import {
  JournalImportError,
  describeJournalMerge,
  mergeJournal,
  parseJournalImport,
  serializeJournal,
} from '../src/lib/journal';
import type { JournalEntry } from '../src/types';

const m31: JournalEntry = {
  id: '3f0c1c52-8a57-4d0e-9a55-0f6f6f1f7a01',
  objectId: 'M31',
  objectName: 'Galaktyka Andromedy',
  observedAt: '2026-10-14T20:35:00.000Z',
  locationName: 'Pewel Wielka',
  equipment: 'Dobson 8″, ES 14mm',
  seeing: 'Dobry',
  rating: 4,
  notes: 'Widoczne „pasy pyłowe”.\nZażółć gęślą jaźń.',
};
/** Kształt zapisywany w przeglądarkach bez crypto.randomUUID, z pustymi polami opcjonalnymi. */
const m42: JournalEntry = {
  id: 'j-1765400000000-ab12c',
  objectId: 'M42',
  objectName: 'Wielka Mgławica w Orionie',
  observedAt: '2026-12-10T22:05:00.000Z',
  locationName: '',
  equipment: '',
  seeing: '',
  rating: 5,
  notes: '',
};

const parseWith = (patch: Record<string, unknown>) =>
  parseJournalImport(JSON.stringify([m31, { ...m42, ...patch }]));

describe('eksport i ponowny import dziennika', () => {
  it('odtwarza w pustym dzienniku te same wpisy w tej samej kolejności', () => {
    const result = mergeJournal([], parseJournalImport(serializeJournal([m42, m31])));
    expect(result).toEqual({ entries: [m42, m31], added: 2, unchanged: 0, keptLocal: 0 });
  });

  it('nie dubluje wpisów przy powtórnym imporcie', () => {
    const imported = parseJournalImport(serializeJournal([m42, m31]));
    const result = mergeJournal([m42, m31], imported);
    expect(result).toEqual({ entries: [m42, m31], added: 0, unchanged: 2, keptLocal: 0 });
  });

  it('dokłada brakujące wpisy, a istniejące zostawia na miejscu', () => {
    const local = { ...m31, id: 'nowy-lokalny', observedAt: '2026-12-20T18:00:00.000Z' };
    const result = mergeJournal([local, m31], [m42, m31]);
    expect(result.entries).toEqual([local, m31, m42]);
    expect(result).toMatchObject({ added: 1, unchanged: 1, keptLocal: 0 });
  });

  it('przy tym samym id i innej treści zostawia wersję z przeglądarki', () => {
    const edited = { ...m31, notes: 'Poprawiona notatka', rating: 5 };
    const result = mergeJournal([edited], [m31]);
    expect(result).toEqual({ entries: [edited], added: 0, unchanged: 0, keptLocal: 1 });
    expect(describeJournalMerge(result)).toBe(
      'Nie było nowych wpisów do dodania. Różniące się od zapisanych: 1. Została wersja z tej przeglądarki.',
    );
  });
});

describe('ścisła walidacja pliku importu', () => {
  it.each([
    ['uszkodzony JSON', '[{"id": "a"', /poprawny plik JSON/],
    ['pusty plik', '', /poprawny plik JSON/],
    ['obiekt zamiast listy', '{"entries": []}', /nie zawiera dziennika Galacti/],
    ['null', 'null', /nie zawiera dziennika Galacti/],
    ['pusta lista', '[]', /nie zawiera żadnych wpisów/],
    ['lista liczb', '[1]', /Wpis nr 1: to nie jest wpis dziennika/],
  ])('odrzuca: %s', (_name, text, message) => {
    expect(() => parseJournalImport(text)).toThrow(JournalImportError);
    expect(() => parseJournalImport(text)).toThrow(message);
  });

  it.each([
    ['brak notatki', { notes: undefined }, /Wpis nr 2: brak pola „notes”/],
    ['liczba zamiast tekstu', { objectName: 42 }, /Wpis nr 2: brak pola „objectName”/],
    ['puste id', { id: ' ' }, /Wpis nr 2: pole „id” jest puste/],
    ['data nie jest datą', { observedAt: 'wczoraj' }, /„observedAt”/],
    ['30 lutego', { observedAt: '2026-02-30T20:00:00.000Z' }, /„observedAt”/],
    ['data bez strefy', { observedAt: '2026-12-10T22:05' }, /„observedAt”/],
    ['ocena 0', { rating: 0 }, /„rating”/],
    ['ocena 6', { rating: 6 }, /„rating”/],
    ['ocena 4,5', { rating: 4.5 }, /„rating”/],
    ['ocena jako tekst', { rating: '4' }, /„rating”/],
    ['nieznane pole', { extra: true }, /nieznane pole „extra”/],
    ['powtórzone id', { id: m31.id }, /Wpis nr 2: identyfikator powtarza się/],
  ])('odrzuca cały plik: %s', (_name, patch, message) => {
    expect(() => parseWith(patch)).toThrow(JournalImportError);
    expect(() => parseWith(patch)).toThrow(message);
  });
});
