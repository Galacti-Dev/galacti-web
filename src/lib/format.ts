const COMPASS_POINTS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const;

export function azimuthToCompass(azimuthDeg: number): string {
  const normalized = ((azimuthDeg % 360) + 360) % 360;
  const idx = Math.round(normalized / 45) % 8;
  return COMPASS_POINTS[idx];
}

export function formatTime(date: Date | null | undefined, timeZone = 'Europe/Warsaw'): string {
  if (!date || Number.isNaN(date.getTime())) return '--:--';
  try {
    return new Intl.DateTimeFormat('pl-PL', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone,
    }).format(date);
  } catch {
    return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  }
}

export function formatDateShort(date: Date | null | undefined, timeZone = 'Europe/Warsaw'): string {
  if (!date || Number.isNaN(date.getTime())) return '--.-- • --:--';
  try {
    const parts = new Intl.DateTimeFormat('pl-PL', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone,
    }).formatToParts(date);
    const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '--';
    return `${get('day')}.${get('month')} • ${get('hour')}:${get('minute')}`;
  } catch {
    return formatTime(date, timeZone);
  }
}

/** `21.12.2026, 22:27`, or an empty string when there is no valid date */
export function formatDateTime(isoDate: string, timeZone = 'Europe/Warsaw'): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('pl-PL', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone,
  }).format(date);
}

export function formatDuration(totalMinutes: number): string {
  if (!Number.isFinite(totalMinutes) || totalMinutes <= 0) return '0h 00m';
  const rounded = Math.round(totalMinutes);
  const h = Math.floor(rounded / 60);
  const m = rounded % 60;
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

export function formatCountdown(targetIso: string, nowMs = Date.now()): string {
  const targetMs = Date.parse(targetIso);
  if (!Number.isFinite(targetMs)) return 'T---:--:--';
  const diffSec = Math.floor((targetMs - nowMs) / 1000);
  const sign = diffSec >= 0 ? 'T-' : 'T+';
  const abs = Math.abs(diffSec);
  const h = Math.floor(abs / 3600);
  const m = Math.floor((abs % 3600) / 60);
  const s = abs % 60;
  return `${sign}${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function formatRelativePassDay(
  date: Date,
  now = new Date(),
  timeZone = 'Europe/Warsaw',
): string {
  const fmtDay = (d: Date) =>
    new Intl.DateTimeFormat('pl-PL', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      timeZone,
    }).format(d);

  const todayStr = fmtDay(now);
  const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const tomorrowStr = fmtDay(tomorrow);
  const targetStr = fmtDay(date);
  const hhmm = formatTime(date, timeZone);

  if (targetStr === todayStr) return `dzisiaj ${hhmm}`;
  if (targetStr === tomorrowStr) return `jutro ${hhmm}`;

  const dayMonth = new Intl.DateTimeFormat('pl-PL', {
    day: '2-digit',
    month: '2-digit',
    timeZone,
  }).format(date);
  return `${dayMonth} ${hhmm}`;
}

export function formatRelativeHoursAgo(isoDate: string, nowMs = Date.now()): string {
  const ts = Date.parse(isoDate);
  if (!Number.isFinite(ts)) return '';
  const diffMin = Math.max(0, Math.floor((nowMs - ts) / 60000));
  if (diffMin < 1) return 'przed chwilą';
  if (diffMin < 60) return `${diffMin} min temu`;
  const diffH = Math.floor(diffMin / 60);
  if (diffH < 24) return `${diffH}h temu`;
  const diffD = Math.floor(diffH / 24);
  if (diffD === 1) return '1 dzień temu';
  return `${diffD} dni temu`;
}

export function formatWind(speedKmh: number, unit: 'km/h' | 'm/s'): string {
  if (!Number.isFinite(speedKmh)) return `-- ${unit}`;
  if (unit === 'm/s') {
    return `${(speedKmh / 3.6).toFixed(1)} m/s`;
  }
  return `${Math.round(speedKmh)} km/h`;
}

export function formatLaunchTitle(name: string): string {
  return name.replace(/\s*\|\s*/g, ' • ').trim();
}
