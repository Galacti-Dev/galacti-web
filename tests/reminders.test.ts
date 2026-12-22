import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  isReminderDue,
  launchRefreshInterval,
  parseReminders,
  syncReminders,
  takeDueReminders,
} from '../src/lib/launchReminders';
import type { LaunchReminder } from '../src/types';

const at = (iso: string) => Date.parse(iso);

const reminder = (patch: Partial<LaunchReminder> = {}): LaunchReminder => ({
  launchId: 'a',
  name: 'Falcon 9 Block 5 | Starlink',
  net: '2026-12-22T18:00:00Z',
  minutesBefore: 30,
  notified: false,
  ...patch,
});

const launch = (net: string, id = 'a') => ({ id, name: 'Falcon 9 Block 5 | Starlink', net });
const laterLaunch = launch('2026-12-28T10:00:00Z', 'z');

describe('due time', () => {
  it('fires from 30 min before the launch until 5 min after it', () => {
    const r = reminder();
    expect(isReminderDue(r, at('2026-12-22T17:29:59Z'))).toBe(false);
    expect(isReminderDue(r, at('2026-12-22T17:30:00Z'))).toBe(true);
    expect(isReminderDue(r, at('2026-12-22T18:04:59Z'))).toBe(true);
    expect(isReminderDue(r, at('2026-12-22T18:05:00Z'))).toBe(false);
    expect(isReminderDue(reminder({ notified: true }), at('2026-12-22T17:45:00Z'))).toBe(false);
  });

  it('announces the real time left and the local hour, once', () => {
    const now = at('2026-12-22T17:42:00Z');
    const first = takeDueReminders([reminder()], null, now);
    expect(first.alerts).toEqual([
      {
        launchId: 'a',
        kind: 'upcoming',
        title: 'Zbliża się start!',
        body: 'Falcon 9 Block 5 • Starlink za ok. 18 min (19:00)',
      },
    ]);
    expect(first.reminders[0]).toMatchObject({
      notified: true,
      notifiedNet: '2026-12-22T18:00:00Z',
    });
    expect(takeDueReminders(first.reminders, null, now + 30_000).alerts).toEqual([]);
  });

  it('does not claim minutes left once the planned time has passed', () => {
    const { alerts } = takeDueReminders([reminder()], null, at('2026-12-22T18:02:00Z'));
    expect(alerts[0].body).toBe('Falcon 9 Block 5 • Starlink: planowany start o 19:00');
  });
});

describe('changed launch time', () => {
  it('waits for the new time when the launch is postponed', () => {
    const feed = [launch('2026-12-22T20:15:00Z'), laterLaunch];
    const early = takeDueReminders([reminder()], feed, at('2026-12-22T17:30:00Z'));
    expect(early.alerts).toEqual([]);
    expect(early.reminders[0].net).toBe('2026-12-22T20:15:00Z');

    const onTime = takeDueReminders(early.reminders, feed, at('2026-12-22T19:45:00Z'));
    expect(onTime.alerts[0].body).toBe('Falcon 9 Block 5 • Starlink za ok. 30 min (21:15)');
  });

  it('fires earlier when the launch is brought forward', () => {
    const feed = [launch('2026-12-22T17:00:00Z'), laterLaunch];
    const { alerts } = takeDueReminders([reminder()], feed, at('2026-12-22T16:35:00Z'));
    expect(alerts[0].body).toBe('Falcon 9 Block 5 • Starlink za ok. 25 min (18:00)');
  });

  it('reminds again when the launch slips after the notification', () => {
    const announced = reminder({ notified: true, notifiedNet: '2026-12-22T18:00:00Z' });
    const [synced] = syncReminders([announced], [launch('2026-12-22T19:00:00Z')]);
    expect(synced).toEqual(reminder({ net: '2026-12-22T19:00:00Z' }));
  });

  it('ignores shifts under 5 min after the notification, but adds them up', () => {
    let list = [reminder({ notified: true, notifiedNet: '2026-12-22T18:00:00Z' })];
    list = syncReminders(list, [launch('2026-12-22T18:03:00Z')]);
    expect(list[0]).toMatchObject({ notified: true, net: '2026-12-22T18:03:00Z' });
    list = syncReminders(list, [launch('2026-12-22T18:06:00Z')]);
    expect(list[0]).toMatchObject({ notified: false, net: '2026-12-22T18:06:00Z' });
  });

  it('handles reminders saved by the previous version', () => {
    const old = reminder({ notified: true });
    expect(syncReminders([old], [launch('2026-12-22T18:01:00Z')])[0].notified).toBe(true);
    expect(syncReminders([old], [launch('2026-12-23T18:00:00Z')])[0].notified).toBe(false);
  });

  it('keeps the same array when nothing changed and ignores an invalid time', () => {
    const list = [reminder()];
    expect(syncReminders(list, [launch('2026-12-22T18:00:00Z')])).toBe(list);
    expect(syncReminders(list, [launch('')])).toBe(list);
  });
});

describe('launch missing from the feed', () => {
  const now = at('2026-12-22T17:30:00Z');

  it('asks to check the date instead of announcing a launch, then re-arms on return', () => {
    const { alerts, reminders } = takeDueReminders([reminder()], [laterLaunch], now);
    expect(alerts).toHaveLength(1);
    expect(alerts[0]).toMatchObject({ kind: 'delisted', title: 'Sprawdź termin startu' });
    expect(takeDueReminders(reminders, [laterLaunch], now + 30_000).alerts).toEqual([]);

    const [back] = syncReminders(reminders, [launch('2027-02-10T09:00:00Z')]);
    expect(back).toEqual(reminder({ net: '2027-02-10T09:00:00Z' }));
  });

  it('trusts the saved time when the feed is unavailable, empty, or ends earlier', () => {
    const shortFeed = [launch('2026-12-22T17:50:00Z', 'b')];
    for (const feed of [null, [], shortFeed]) {
      expect(takeDueReminders([reminder()], feed, now).alerts[0].kind).toBe('upcoming');
    }
  });
});

describe('housekeeping', () => {
  it('checks launch times every 10 min in the last day, hourly before, never without need', () => {
    const list = [reminder()];
    expect(launchRefreshInterval(list, at('2026-12-21T18:00:00Z'))).toBe(600_000);
    expect(launchRefreshInterval(list, at('2026-12-21T17:59:00Z'))).toBe(3_600_000);
    expect(launchRefreshInterval(list, at('2026-12-22T18:59:00Z'))).toBe(600_000);
    expect(launchRefreshInterval(list, at('2026-12-22T19:00:00Z'))).toBe(false);
    expect(launchRefreshInterval([], at('2026-12-22T18:00:00Z'))).toBe(false);
  });

  it('drops reminders 180 days after the launch', () => {
    const list = [reminder()];
    expect(takeDueReminders(list, null, at('2027-06-20T17:00:00Z')).reminders).toHaveLength(1);
    expect(takeDueReminders(list, null, at('2027-06-20T19:00:00Z')).reminders).toEqual([]);
  });

  it('skips damaged entries in storage', () => {
    expect(parseReminders('{oops')).toEqual([]);
    expect(parseReminders('{"a":1}')).toEqual([]);
    expect(parseReminders(JSON.stringify([null, { launchId: 'x' }, reminder()]))).toEqual([
      reminder(),
    ]);
  });
});

describe('reminder store', () => {
  let data: Map<string, string>;

  beforeEach(() => {
    vi.resetModules();
    data = new Map();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => void data.set(key, value),
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('starts each change from storage, so another tab is not overwritten or repeated', async () => {
    const { getReminders, updateReminders } = await import('../src/lib/reminderStore');
    updateReminders((list) => [...list, reminder()]);
    expect(getReminders()).toBe(getReminders());

    // Another tab announces "a" and adds "b"
    const other = [reminder({ notified: true }), reminder({ launchId: 'b', notified: true })];
    data.set('galacti_reminders', JSON.stringify(other));

    let alertCount = -1;
    updateReminders((list) => {
      const result = takeDueReminders(list, null, at('2026-12-22T17:40:00Z'));
      alertCount = result.alerts.length;
      return result.reminders;
    });
    expect(alertCount).toBe(0);
    expect(getReminders().map((r) => r.launchId)).toEqual(['a', 'b']);
  });

  it('keeps reminders in memory when storage rejects writes', async () => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    });
    const { getReminders, updateReminders } = await import('../src/lib/reminderStore');
    updateReminders((list) => [...list, reminder()]);
    expect(getReminders()).toEqual([reminder()]);
  });
});
