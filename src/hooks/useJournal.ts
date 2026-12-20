import { useCallback, useEffect, useState } from 'react';
import { STORAGE_KEYS } from '../lib/constants';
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

  useEffect(() => {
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
    const blob = new Blob([JSON.stringify(entries, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `galacti-dziennik-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [entries]);

  return { entries, addEntry, updateEntry, deleteEntry, exportJson };
}
