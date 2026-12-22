import { useCallback, useEffect, useRef, useState } from 'react';
import { STORAGE_KEYS } from '../lib/constants';
import {
  JOURNAL_IMPORT_MAX_BYTES,
  JournalImportError,
  mergeJournal,
  parseJournalImport,
  serializeJournal,
  type JournalMergeResult,
} from '../lib/journal';
import type { JournalEntry } from '../types';

function readInitialJournal(): JournalEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.journal);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as JournalEntry[]) : [];
  } catch {
    return [];
  }
}

export function useJournal() {
  const [entries, setEntries] = useState<JournalEntry[]>(readInitialJournal);
  const entriesRef = useRef(entries);

  useEffect(() => {
    entriesRef.current = entries;
    try {
      localStorage.setItem(STORAGE_KEYS.journal, JSON.stringify(entries));
    } catch {
      // Ignore storage errors
    }
  }, [entries]);

  const addEntry = useCallback(
    (entry: Omit<JournalEntry, 'id'>) => {
      const id =
        typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : `j-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setEntries((prev) => [{ ...entry, id }, ...prev]);
    },
    [],
  );

  const updateEntry = useCallback((id: string, patch: Partial<Omit<JournalEntry, 'id'>>) => {
    setEntries((prev) =>
      prev.map((entry) => (entry.id === id ? { ...entry, ...patch } : entry)),
    );
  }, []);

  const deleteEntry = useCallback((id: string) => {
    setEntries((prev) => prev.filter((entry) => entry.id !== id));
  }, []);

  const exportJson = useCallback(() => {
    const blob = new Blob([serializeJournal(entries)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `galacti-dziennik-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [entries]);

  /** Rzuca `JournalImportError` z komunikatem dla użytkownika; wtedy dziennik zostaje bez zmian. */
  const importJson = useCallback(async (file: File): Promise<JournalMergeResult> => {
    if (file.size > JOURNAL_IMPORT_MAX_BYTES) {
      throw new JournalImportError('Ten plik jest za duży na dziennik obserwacji (limit 10 MB).');
    }
    let text: string;
    try {
      text = await file.text();
    } catch {
      throw new JournalImportError('Nie udało się odczytać pliku. Spróbuj wybrać go ponownie.');
    }

    const result = mergeJournal(entriesRef.current, parseJournalImport(text));
    if (result.added > 0) {
      // Zapis przed zmianą stanu: import nie może zgłosić sukcesu, jeśli dane się nie zmieściły.
      try {
        localStorage.setItem(STORAGE_KEYS.journal, JSON.stringify(result.entries));
      } catch {
        throw new JournalImportError(
          'Przeglądarka nie pozwoliła zapisać wpisów (brak miejsca lub zablokowany zapis). Niczego nie zaimportowano.',
        );
      }
      setEntries(result.entries);
    }
    return result;
  }, []);

  return { entries, addEntry, updateEntry, deleteEntry, exportJson, importJson };
}
