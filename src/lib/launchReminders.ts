import { formatLaunchTitle, formatTime } from './format';
import type { LaunchReminder } from '../types';

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

/** A reminder missed at its time can still fire until this long after the planned launch. */
export const REMINDER_LATE_WINDOW_MS = 5 * MINUTE_MS;
/** After a notification, only a shift at least this big triggers another one. */
export const REMINDER_RESCHEDULE_MIN_MS = 5 * MINUTE_MS;
/** Old reminders are kept this long, so a launch postponed by months can still be followed. */
export const REMINDER_RETENTION_MS = 180 * DAY_MS;

/** The fields of a Launch Library launch that reminders depend on. */
export interface LaunchSchedule {
  id: string;
  name: string;
  net: string;
}

export interface ReminderAlert {
  launchId: string;
  kind: 'upcoming' | 'delisted';
  title: string;
  body: string;
}

function isLaunchReminder(value: unknown): value is LaunchReminder {
  if (!value || typeof value !== 'object') return false;
  const r = value as Partial<LaunchReminder>;
  return (
    typeof r.launchId === 'string' &&
    typeof r.name === 'string' &&
    typeof r.net === 'string' &&
    typeof r.minutesBefore === 'number' &&
    Number.isFinite(r.minutesBefore)
  );
}

export function parseReminders(raw: string | null): LaunchReminder[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.filter(isLaunchReminder) : [];
  } catch {
    return [];
  }
}

function syncReminder(reminder: LaunchReminder, launch: LaunchSchedule): LaunchReminder {
  const newMs = Date.parse(launch.net);
  if (!Number.isFinite(newMs)) return reminder;
  if (launch.net === reminder.net && launch.name === reminder.name && !reminder.delisted) {
    return reminder;
  }

  const next: LaunchReminder = { ...reminder, name: launch.name, net: launch.net };
  delete next.delisted;
  if (!reminder.notified) return next;

  // Compare with the time the user was told about, so that many small shifts add up.
  const announcedNet = reminder.notifiedNet ?? reminder.net;
  const shiftMs = Math.abs(newMs - Date.parse(announcedNet));
  if (reminder.delisted || !(shiftMs < REMINDER_RESCHEDULE_MIN_MS)) {
    next.notified = false;
    delete next.notifiedNet;
  } else {
    next.notifiedNet = announcedNet;
  }
  return next;
}

/**
 * Copies current launch times into saved reminders, matching by launch id.
 * Returns the same array when nothing changed.
 */
export function syncReminders(
  reminders: LaunchReminder[],
  launches: readonly LaunchSchedule[],
): LaunchReminder[] {
  const byId = new Map(launches.map((launch) => [launch.id, launch]));
  let changed = false;
  const next = reminders.map((reminder) => {
    const launch = byId.get(reminder.launchId);
    const synced = launch ? syncReminder(reminder, launch) : reminder;
    if (synced !== reminder) changed = true;
    return synced;
  });
  return changed ? next : reminders;
}

export function isReminderDue(reminder: LaunchReminder, nowMs: number): boolean {
  if (reminder.notified) return false;
  const launchMs = Date.parse(reminder.net);
  return (
    Number.isFinite(launchMs) &&
    nowMs >= launchMs - reminder.minutesBefore * MINUTE_MS &&
    nowMs < launchMs + REMINDER_LATE_WINDOW_MS
  );
}

/**
 * The feed holds only the nearest launches, sorted by time. A launch missing from it, although
 * its saved time falls within the feed's range, no longer has that time.
 */
function isDelisted(
  reminder: LaunchReminder,
  launches: readonly LaunchSchedule[],
  nowMs: number,
): boolean {
  const launchMs = Date.parse(reminder.net);
  if (nowMs >= launchMs) return false; // may simply have been launched
  return (
    !launches.some((launch) => launch.id === reminder.launchId) &&
    launches.some((launch) => Date.parse(launch.net) > launchMs)
  );
}

function buildAlert(
  reminder: LaunchReminder,
  delisted: boolean,
  nowMs: number,
  timeZone: string,
): ReminderAlert {
  const name = formatLaunchTitle(reminder.name);
  if (delisted) {
    return {
      launchId: reminder.launchId,
      kind: 'delisted',
      title: 'Sprawdź termin startu',
      body: `${name}: tego startu nie ma już na liście najbliższych. Jeśli na nią wróci, przypomnimy ponownie.`,
    };
  }
  const launchMs = Date.parse(reminder.net);
  const time = formatTime(new Date(launchMs), timeZone);
  const minutesLeft = Math.round((launchMs - nowMs) / MINUTE_MS);
  return {
    launchId: reminder.launchId,
    kind: 'upcoming',
    title: 'Zbliża się start!',
    body:
      minutesLeft >= 1
        ? `${name} za ok. ${minutesLeft} min (${time})`
        : `${name}: planowany start o ${time}`,
  };
}

/**
 * Picks reminders to announce now and marks them as announced.
 * `launches` is the current feed, or null when it could not be fetched: then saved times decide.
 */
export function takeDueReminders(
  reminders: LaunchReminder[],
  launches: readonly LaunchSchedule[] | null,
  nowMs: number,
  timeZone = 'Europe/Warsaw',
): { reminders: LaunchReminder[]; alerts: ReminderAlert[] } {
  const synced = launches ? syncReminders(reminders, launches) : reminders;
  const kept = synced.filter((r) => !(nowMs - Date.parse(r.net) > REMINDER_RETENTION_MS));
  const alerts: ReminderAlert[] = [];

  const next = kept.map((reminder) => {
    if (!isReminderDue(reminder, nowMs)) return reminder;
    const delisted = launches !== null && isDelisted(reminder, launches, nowMs);
    alerts.push(buildAlert(reminder, delisted, nowMs, timeZone));
    const announced: LaunchReminder = {
      ...reminder,
      notified: true,
      notifiedNet: reminder.net,
    };
    return delisted ? { ...announced, delisted: true } : announced;
  });

  const unchanged = alerts.length === 0 && kept.length === reminders.length;
  return { reminders: unchanged ? synced : next, alerts };
}

/**
 * How often to re-check launch times: every 10 min in the last day before a launch (and up to
 * an hour past it, when countdown holds happen), hourly for later ones, never without reminders.
 */
export function launchRefreshInterval(
  reminders: readonly LaunchReminder[],
  nowMs: number,
): number | false {
  const upcoming = reminders
    .map((r) => Date.parse(r.net))
    .filter((launchMs) => launchMs + HOUR_MS > nowMs);
  if (upcoming.length === 0) return false;
  return Math.min(...upcoming) - nowMs <= DAY_MS ? 10 * MINUTE_MS : HOUR_MS;
}
