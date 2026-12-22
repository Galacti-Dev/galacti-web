import { useEffect, useState, useSyncExternalStore } from 'react';
import { getReminders, subscribeReminders, updateReminders } from '../lib/reminderStore';

/** Saved launch reminders. `useReminderScheduler` announces them, on every screen. */
export function useReminders() {
  const reminders = useSyncExternalStore(subscribeReminders, getReminders);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!feedback) return;
    const t = window.setTimeout(() => setFeedback(null), 4500);
    return () => window.clearTimeout(t);
  }, [feedback]);

  const hasReminder = (launchId: string) => reminders.some((r) => r.launchId === launchId);

  const toggleReminder = async (
    launch: { id: string; name: string; net: string },
    minutesBefore = 30,
  ) => {
    setFeedback(null);
    if (hasReminder(launch.id)) {
      updateReminders((prev) => prev.filter((r) => r.launchId !== launch.id));
      setFeedback('Usunięto przypomnienie.');
      return;
    }

    if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
      try {
        await Notification.requestPermission();
      } catch {
        // Keep localStorage reminder even if prompt is dismissed
      }
    }

    updateReminders((prev) => [
      ...prev.filter((r) => r.launchId !== launch.id),
      {
        launchId: launch.id,
        name: launch.name,
        net: launch.net,
        minutesBefore,
        notified: false,
      },
    ]);

    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      setFeedback(
        `Zapisano przypomnienie (${minutesBefore} min przed startem). Działa, gdy Galacti jest otwarta.`,
      );
    } else {
      setFeedback(
        `Zapisano przypomnienie (${minutesBefore} min przed startem). Pokaże się w otwartej Galacti, bo powiadomienia przeglądarki są niedostępne lub zablokowane.`,
      );
    }
  };

  return { reminders, hasReminder, toggleReminder, feedback };
}
