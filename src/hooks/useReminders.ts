import { useEffect, useState } from 'react';
import { STORAGE_KEYS } from '../lib/constants';
import { formatLaunchTitle } from '../lib/format';
import type { LaunchReminder } from '../types';

function readReminders(): LaunchReminder[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.reminders);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as LaunchReminder[]) : [];
  } catch {
    return [];
  }
}

export function useReminders() {
  const [reminders, setReminders] = useState<LaunchReminder[]>(readReminders);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.reminders, JSON.stringify(reminders));
    } catch {
      // Ignore storage errors
    }
  }, [reminders]);

  useEffect(() => {
    if (!feedback) return;
    const t = window.setTimeout(() => setFeedback(null), 4000);
    return () => window.clearTimeout(t);
  }, [feedback]);

  // Periodically check active reminders while the app tab is open
  useEffect(() => {
    if (reminders.length === 0) return;
    const id = window.setInterval(() => {
      const nowMs = Date.now();
      let changed = false;
      const updated = reminders.map((r) => {
        if (r.notified) return r;
        const launchMs = Date.parse(r.net);
        const triggerMs = launchMs - r.minutesBefore * 60_000;
        if (Number.isFinite(launchMs) && nowMs >= triggerMs && nowMs < launchMs + 5 * 60_000) {
          if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
            new Notification('Galacti — zbliża się start!', {
              body: `${formatLaunchTitle(r.name)} za ok. ${r.minutesBefore} min`,
            });
          }
          changed = true;
          return { ...r, notified: true };
        }
        return r;
      });
      if (changed) setReminders(updated);
    }, 30_000);

    return () => window.clearInterval(id);
  }, [reminders]);

  const hasReminder = (launchId: string) => reminders.some((r) => r.launchId === launchId);

  const toggleReminder = async (
    launch: { id: string; name: string; net: string },
    minutesBefore = 30,
  ) => {
    setFeedback(null);
    if (hasReminder(launch.id)) {
      setReminders((prev) => prev.filter((r) => r.launchId !== launch.id));
      setFeedback('Usunięto przypomnienie.');
      return;
    }

    if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
      try {
        await Notification.requestPermission();
      } catch {
        // Proceed with localStorage reminder even if permission prompt is dismissed
      }
    }

    setReminders((prev) => [
      ...prev,
      {
        launchId: launch.id,
        name: launch.name,
        net: launch.net,
        minutesBefore,
        notified: false,
      },
    ]);

    if (typeof Notification === 'undefined') {
      setFeedback('Zapisano lokalnie (przeglądarka nie wspiera Web Notifications).');
    } else if (Notification.permission === 'denied') {
      setFeedback('Zapisano lokalnie. Powiadomienia są zablokowane w ustawieniach przeglądarki.');
    } else {
      setFeedback(`Ustawiono przypomnienie ${minutesBefore} min przed startem.`);
    }
  };

  return { reminders, hasReminder, toggleReminder, feedback };
}
