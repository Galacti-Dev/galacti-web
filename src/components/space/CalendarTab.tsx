import {
  CalendarPlus,
  Compass,
  Eclipse,
  Moon,
  Orbit,
  Sparkles,
  Sun,
  Telescope,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLocation } from '../../hooks/useLocation';
import {
  computeAstronomicalCalendar,
  type AstroEvent,
  type AstroEventCategory,
  type AstroEventIcon,
  type VisibilityGrade,
} from '../../lib/astro/events';
import { downloadIcsEvent } from '../../lib/ics';
import { Card } from '../ui/Card';
import { FilterChip } from '../ui/FilterChip';

type CalendarFilter = 'all' | AstroEventCategory;

const FILTERS: { value: CalendarFilter; label: string }[] = [
  { value: 'all', label: 'Wszystkie' },
  { value: 'moon', label: 'Księżyc' },
  { value: 'planets', label: 'Planety' },
  { value: 'eclipses', label: 'Zaćmienia' },
  { value: 'meteors', label: 'Meteory' },
];

function EventIcon({ icon }: { icon: AstroEventIcon }) {
  switch (icon) {
    case 'moon-phase':
    case 'moon-apsis':
      return <Moon className="h-5 w-5" />;
    case 'season':
      return <Sun className="h-5 w-5" />;
    case 'eclipse-lunar':
    case 'eclipse-solar':
      return <Eclipse className="h-5 w-5" />;
    case 'planet':
      return <Orbit className="h-5 w-5" />;
    case 'conjunction':
      return <Telescope className="h-5 w-5" />;
    case 'meteor':
      return <Sparkles className="h-5 w-5" />;
  }
}

function visibilityBadgeClass(grade: VisibilityGrade): string {
  switch (grade) {
    case 'good':
      return 'bg-[var(--g-primary)] text-[var(--g-on-primary)]';
    case 'fair':
      return 'bg-[var(--g-surface-container-highest)] text-[var(--g-on-surface)]';
    case 'poor':
      return 'bg-[var(--g-surface-container-high)] text-[var(--g-on-surface-variant)]';
    default:
      return 'bg-[var(--g-surface-container-high)] text-[var(--g-on-surface)]';
  }
}

function formatEventDateTime(date: Date, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat('pl-PL', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone,
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 16).replace('T', ' ');
  }
}

function formatMonthHeading(date: Date, timeZone: string): string {
  try {
    const str = new Intl.DateTimeFormat('pl-PL', {
      month: 'long',
      year: 'numeric',
      timeZone,
    }).format(date);
    return str.charAt(0).toUpperCase() + str.slice(1);
  } catch {
    return date.toISOString().slice(0, 7);
  }
}

function getMonthKey(date: Date, timeZone: string): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      year: 'numeric',
      month: '2-digit',
      timeZone,
    }).formatToParts(date);
    const y = parts.find((p) => p.type === 'year')?.value ?? '0000';
    const m = parts.find((p) => p.type === 'month')?.value ?? '00';
    return `${y}-${m}`;
  } catch {
    return date.toISOString().slice(0, 7);
  }
}

export function CalendarTab() {
  const { location } = useLocation();
  const timeZone = location.timezone ?? 'Europe/Warsaw';
  const [filter, setFilter] = useState<CalendarFilter>('all');

  const todayKey = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const events = useMemo(() => {
    const start = new Date(`${todayKey}T00:00:00Z`);
    return computeAstronomicalCalendar(start, location.lat, location.lon, timeZone, 12);
  }, [todayKey, location.lat, location.lon, timeZone]);

  const filtered = useMemo(
    () => (filter === 'all' ? events : events.filter((e) => e.category === filter)),
    [events, filter],
  );

  const grouped = useMemo(() => {
    const map = new Map<string, { label: string; items: AstroEvent[] }>();
    for (const ev of filtered) {
      const key = getMonthKey(ev.date, timeZone);
      const existing = map.get(key);
      if (existing) {
        existing.items.push(ev);
      } else {
        map.set(key, { label: formatMonthHeading(ev.date, timeZone), items: [ev] });
      }
    }
    return Array.from(map.entries());
  }, [filtered, timeZone]);

  const handleAddToCalendar = (ev: AstroEvent) => {
    const desc = [ev.descriptionPl, ev.meta, `Widoczność: ${ev.visibilityLabel}`]
      .filter(Boolean)
      .join(' | ');
    downloadIcsEvent({
      uid: ev.id,
      title: ev.titlePl,
      description: desc,
      start: ev.date,
      end: ev.endDate,
      location: `${location.name} (${location.lat.toFixed(2)}°N, ${location.lon.toFixed(2)}°E)`,
    });
  };

  return (
    <div className="space-y-4">
      <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
        {FILTERS.map((f) => (
          <FilterChip
            key={f.value}
            active={filter === f.value}
            onClick={() => setFilter(f.value)}
          >
            {f.label}
          </FilterChip>
        ))}
      </div>

      {grouped.length === 0 ? (
        <Card variant="card" className="p-6 text-center">
          <p className="text-[15px] font-semibold text-[var(--g-on-surface)]">
            Brak zjawisk w wybranej kategorii
          </p>
          <p className="mt-1 text-[13px] text-[var(--g-on-surface-variant)]">
            W najbliższych 12 miesiącach nie znaleziono zdarzeń spełniających ten filtr.
          </p>
        </Card>
      ) : (
        <div className="space-y-6">
          {grouped.map(([monthKey, group]) => (
            <section key={monthKey} className="space-y-3">
              <div className="flex items-center justify-between px-1">
                <h2 className="text-[16px] font-bold tracking-[-0.01em] text-[var(--g-on-surface)]">
                  {group.label}
                </h2>
                <span className="font-mono-tabular text-[12px] text-[var(--g-on-surface-variant)]">
                  {group.items.length}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                {group.items.map((ev) => (
                  <Card
                    key={ev.id}
                    variant="card"
                    className="flex flex-col justify-between gap-3 p-4 sm:p-5"
                  >
                    <div className="flex items-start gap-3.5">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-[var(--g-surface-container-high)] text-[var(--g-on-surface)]">
                        <EventIcon icon={ev.icon} />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <h3 className="text-[15.5px] font-bold leading-snug text-[var(--g-on-surface)]">
                            {ev.titlePl}
                          </h3>
                        </div>

                        <p className="font-mono-tabular mt-1 text-[12px] text-[var(--g-on-surface-variant)]">
                          {formatEventDateTime(ev.date, timeZone)}
                        </p>

                        <p className="mt-1.5 text-[13px] leading-relaxed text-[var(--g-on-surface-variant)]">
                          {ev.descriptionPl}
                        </p>

                        {ev.meta && (
                          <p className="font-mono-tabular mt-1.5 text-[11.5px] text-[var(--g-on-surface)]">
                            {ev.meta}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--g-outline-variant)] pt-3">
                      <span
                        className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${visibilityBadgeClass(
                          ev.visibilityGrade,
                        )}`}
                      >
                        {ev.visibilityLabel}
                      </span>

                      <div className="flex flex-wrap items-center gap-2">
                        {ev.showerId && (
                          <Link
                            to={`/narzedzia?tool=skymap&radiant=${encodeURIComponent(ev.showerId)}`}
                            aria-label={`Pokaż radiant ${ev.titlePl} na mapie nieba`}
                            className="inline-flex items-center gap-1.5 rounded-full bg-[var(--g-surface-container-high)] px-3 py-1.5 text-[12px] font-semibold text-[var(--g-on-surface)] transition-colors hover:bg-[var(--g-surface-container-highest)]"
                          >
                            <Compass className="h-3.5 w-3.5" />
                            Pokaż na mapie
                          </Link>
                        )}
                        <button
                          type="button"
                          onClick={() => handleAddToCalendar(ev)}
                          aria-label={`Dodaj ${ev.titlePl} do kalendarza (.ics)`}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[var(--g-surface-container-high)] px-3 py-1.5 text-[12px] font-semibold text-[var(--g-on-surface)] transition-colors hover:bg-[var(--g-surface-container-highest)]"
                        >
                          <CalendarPlus className="h-3.5 w-3.5" />
                          Dodaj do kalendarza
                        </button>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
