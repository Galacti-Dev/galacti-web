export interface TleRecord {
  name: string;
  line1: string;
  line2: string;
}

/**
 * Parses a 3-line or 2-line TLE text response and extracts a satellite by name match
 * (default: ISS (ZARYA)).
 */
export function parseTleFromText(text: string, nameQuery = 'ISS'): TleRecord | null {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  for (let i = 0; i < lines.length - 1; i++) {
    if (lines[i].startsWith('1 ') && lines[i + 1].startsWith('2 ')) {
      const name =
        i > 0 && !lines[i - 1].startsWith('1 ') && !lines[i - 1].startsWith('2 ')
          ? lines[i - 1]
          : 'ISS (ZARYA)';
      if (!nameQuery || name.toUpperCase().includes(nameQuery.toUpperCase())) {
        return { name, line1: lines[i], line2: lines[i + 1] };
      }
    }
  }
  return null;
}

/** Catalog number from line 1 (columns 3-7), e.g. `25544`. */
export function getNoradId(line1: string): string {
  return line1.slice(2, 7).trim();
}

/** Parses every satellite in a 3-line or 2-line TLE text response. */
export function parseTleList(text: string): TleRecord[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const isElementLine = (l: string) => l.startsWith('1 ') || l.startsWith('2 ');

  const records: TleRecord[] = [];
  for (let i = 0; i < lines.length - 1; i++) {
    if (!lines[i].startsWith('1 ') || !lines[i + 1].startsWith('2 ')) continue;
    const hasName = i > 0 && !isElementLine(lines[i - 1]);
    records.push({
      name: hasName ? lines[i - 1] : `NORAD ${getNoradId(lines[i])}`,
      line1: lines[i],
      line2: lines[i + 1],
    });
    i++;
  }
  return records;
}

/**
 * Parses the epoch timestamp from TLE line 1 columns 19–32 (0-indexed slice 18..32).
 * Years 57–99 map to 1957–1999; 00–56 map to 2000–2056.
 */
export function parseTleEpoch(line1: string): Date | null {
  if (line1.length < 32) return null;
  const epochField = line1.slice(18, 32).trim();
  const match = epochField.match(/^(\d{2})(\d{1,3}(?:\.\d+)?)$/);
  if (!match) return null;

  const yy = Number.parseInt(match[1], 10);
  const dayOfYear = Number.parseFloat(match[2]);
  if (!Number.isFinite(yy) || !Number.isFinite(dayOfYear) || dayOfYear < 1 || dayOfYear >= 367) {
    return null;
  }

  const fullYear = yy >= 57 ? 1900 + yy : 2000 + yy;
  const yearStartMs = Date.UTC(fullYear, 0, 1, 0, 0, 0);
  return new Date(yearStartMs + (dayOfYear - 1) * 86_400_000);
}

/**
 * Returns the age of a TLE record in days relative to `now` (may be negative if epoch is in the future).
 */
export function getTleAgeDays(line1: string, now = new Date()): number | null {
  const epoch = parseTleEpoch(line1);
  if (!epoch) return null;
  return (now.getTime() - epoch.getTime()) / 86_400_000;
}
