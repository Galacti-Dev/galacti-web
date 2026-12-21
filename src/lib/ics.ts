export interface IcsEventInput {
  uid: string;
  title: string;
  description: string;
  start: Date;
  end?: Date;
  location?: string;
}

function toIcsTimestamp(date: Date): string {
  const y = date.getUTCFullYear();
  const mo = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  const h = String(date.getUTCHours()).padStart(2, '0');
  const mi = String(date.getUTCMinutes()).padStart(2, '0');
  const s = String(date.getUTCSeconds()).padStart(2, '0');
  return `${y}${mo}${d}T${h}${mi}${s}Z`;
}

function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

/**
 * Generates an RFC 5545 iCalendar string for a single astronomical event.
 */
export function buildIcsEvent(input: IcsEventInput): string {
  const dtEnd = input.end ?? new Date(input.start.getTime() + 60 * 60_000);
  const dtStamp = toIcsTimestamp(new Date());

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Galacti Web//Kalendarz zjawisk//PL',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${escapeIcsText(input.uid)}@galacti-web`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART:${toIcsTimestamp(input.start)}`,
    `DTEND:${toIcsTimestamp(dtEnd)}`,
    `SUMMARY:${escapeIcsText(input.title)}`,
    `DESCRIPTION:${escapeIcsText(input.description)}`,
  ];

  if (input.location) {
    lines.push(`LOCATION:${escapeIcsText(input.location)}`);
  }

  lines.push('END:VEVENT', 'END:VCALENDAR');
  return `${lines.join('\r\n')}\r\n`;
}

/**
 * Triggers a client-side download of a single `.ics` calendar file.
 */
export function downloadIcsEvent(input: IcsEventInput): void {
  const ics = buildIcsEvent(input);
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const safeName = input.uid.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 60) || 'zjawisko';
  const a = document.createElement('a');
  a.href = url;
  a.download = `galacti-${safeName}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
