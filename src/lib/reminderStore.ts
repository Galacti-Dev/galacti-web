import { STORAGE_KEYS } from './constants';
import { parseReminders } from './launchReminders';
import type { LaunchReminder } from '../types';

/**
 * Launch reminders shared by the whole app and by other open tabs. localStorage is the source
 * of truth, so every change starts from its current content, not from a copy in memory.
 */
let snapshot: LaunchReminder[] = [];
let snapshotRaw: string | null = null;
let memoryOnly = false;
const listeners = new Set<() => void>();

export function getReminders(): LaunchReminder[] {
  if (memoryOnly) return snapshot;
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.reminders);
    if (raw !== snapshotRaw) {
      snapshotRaw = raw;
      snapshot = parseReminders(raw);
    }
  } catch {
    // Storage unavailable: keep what is in memory
  }
  return snapshot;
}

export function updateReminders(change: (current: LaunchReminder[]) => LaunchReminder[]): void {
  const current = getReminders();
  const next = change(current);
  if (next === current) return;
  snapshot = next;
  snapshotRaw = JSON.stringify(next);
  try {
    localStorage.setItem(STORAGE_KEYS.reminders, snapshotRaw);
  } catch {
    memoryOnly = true;
  }
  listeners.forEach((listener) => listener());
}

function handleStorage(event: StorageEvent): void {
  if (event.key === null || event.key === STORAGE_KEYS.reminders) {
    listeners.forEach((listener) => listener());
  }
}

export function subscribeReminders(listener: () => void): () => void {
  if (listeners.size === 0) window.addEventListener('storage', handleStorage);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener('storage', handleStorage);
  };
}
