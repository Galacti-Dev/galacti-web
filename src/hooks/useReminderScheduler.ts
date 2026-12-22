import { useIsRestoring, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { LaunchItem } from '../lib/api/launchLibrary';
import {
  isReminderDue,
  launchRefreshInterval,
  syncReminders,
  takeDueReminders,
  type ReminderAlert,
} from '../lib/launchReminders';
import { upcomingLaunchesQuery } from '../lib/queries';
import { getReminders, updateReminders } from '../lib/reminderStore';
import { useLocation } from './useLocation';
import { useReminders } from './useReminders';

const CHECK_INTERVAL_MS = 30_000;
/** Launch times older than this are fetched again just before a reminder is announced. */
const PRE_ALERT_STALE_MS = 2 * 60_000;
const PRE_ALERT_TIMEOUT_MS = 8_000;

/** Local notification through the Service Worker. Returns false if it could not be shown. */
async function showSystemNotification(alert: ReminderAlert): Promise<boolean> {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return false;
  try {
    const registration = await navigator.serviceWorker.getRegistration();
    if (!registration) return false;
    const options: NotificationOptions & { renotify: boolean } = {
      body: alert.body,
      icon: '/favicon.svg',
      tag: `galacti-launch-${alert.launchId}`,
      renotify: true, // a second alert for the same launch means its time has changed
    };
    await registration.showNotification(`Galacti — ${alert.title}`, options);
    return true;
  } catch {
    return false;
  }
}

/** Current launches, or null when offline, on error, or when the network is too slow. */
async function loadCurrentLaunches(client: QueryClient): Promise<LaunchItem[] | null> {
  if (!navigator.onLine) return null;
  let timer = 0;
  const timeout = new Promise<null>((resolve) => {
    timer = window.setTimeout(() => resolve(null), PRE_ALERT_TIMEOUT_MS);
  });
  const request = client
    .fetchQuery({ ...upcomingLaunchesQuery, staleTime: PRE_ALERT_STALE_MS })
    .catch(() => null);
  const launches = await Promise.race([request, timeout]);
  window.clearTimeout(timer);
  return launches;
}

/**
 * Announces launch reminders on every screen and keeps their times in step with Launch Library.
 * Mount once, at the app root. Returns alerts that need an in-app message because the browser
 * could not show a notification.
 */
export function useReminderScheduler() {
  const client = useQueryClient();
  const isRestoring = useIsRestoring();
  const { location } = useLocation();
  const { reminders } = useReminders();
  const [inAppAlerts, setInAppAlerts] = useState<ReminderAlert[]>([]);
  const checkingRef = useRef(false);
  const timeZone = location.timezone ?? 'Europe/Warsaw';

  const { data: launches } = useQuery({
    ...upcomingLaunchesQuery,
    enabled: reminders.length > 0,
    refetchInterval: () => launchRefreshInterval(reminders, Date.now()),
    refetchIntervalInBackground: true,
  });

  const check = useCallback(async () => {
    if (checkingRef.current) return;
    if (!getReminders().some((r) => isReminderDue(r, Date.now()))) return;
    checkingRef.current = true;
    try {
      const current = await loadCurrentLaunches(client);
      // Marked as announced in one synchronous step, so another open tab does not repeat it.
      let alerts: ReminderAlert[] = [];
      updateReminders((saved) => {
        const result = takeDueReminders(saved, current, Date.now(), timeZone);
        alerts = result.alerts;
        return result.reminders;
      });
      for (const alert of alerts) {
        if (await showSystemNotification(alert)) continue;
        setInAppAlerts((prev) => [...prev.filter((a) => a.launchId !== alert.launchId), alert]);
      }
    } finally {
      checkingRef.current = false;
    }
  }, [client, timeZone]);

  useEffect(() => {
    if (isRestoring) return;
    if (launches) updateReminders((saved) => syncReminders(saved, launches));
    void check();
  }, [check, isRestoring, launches]);

  useEffect(() => {
    if (isRestoring) return;
    const id = window.setInterval(() => void check(), CHECK_INTERVAL_MS);
    // Background timers are throttled, so catch up as soon as the tab is visible again
    const onVisible = () => {
      if (document.visibilityState === 'visible') void check();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [check, isRestoring]);

  const dismissAlert = useCallback((launchId: string) => {
    setInAppAlerts((prev) => prev.filter((a) => a.launchId !== launchId));
  }, []);

  return { inAppAlerts, dismissAlert };
}
