import {
  ChevronRight,
  Eclipse,
  Moon,
  Orbit,
  Sparkles,
  Sun,
  Telescope,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLocation } from '../../hooks/useLocation';
import {
  computeAstronomicalCalendar,
  type AstroEvent,
  type AstroEventIcon,
} from '../../lib/astro/events';
import { formatDateShort } from '../../lib/format';
import { Card } from '../ui/Card';

function EventSmallIcon({ icon }: { icon: AstroEventIcon }) {
  switch (icon) {
    case 'moon-phase':
    case 'moon-apsis':
      return <Moon className="h-4 w-4" />;
    case 'season':
      return <Sun className="h-4 w-4" />;
    case 'eclipse-lunar':
    case 'eclipse-solar':
      return <Eclipse className="h-4 w-4" />;
    case 'planet':
      return <Orbit className="h-4 w-4" />;
    case 'conjunction':
      return <Telescope className="h-4 w-4" />;
    case 'meteor':
      return <Sparkles className="h-4 w-4" />;
  }
}

export function NextEventsCard() {
  const { location } = useLocation();
  const timeZone = location.timezone ?? 'Europe/Warsaw';
  const [todayKey] = useState(() => new Date().toISOString().slice(0, 10));
  const [upcoming, setUpcoming] = useState<AstroEvent[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    const compute = () => {
      if (cancelled) return;
      const start = new Date(`${todayKey}T00:00:00Z`);
      const nowMs = Date.now();
      // 2-month window yields upcoming events while staying lightweight
      const events = computeAstronomicalCalendar(
        start,
        location.lat,
        location.lon,
        timeZone,
        2,
      )
        .filter((e) => e.date.getTime() >= nowMs - 3600_000)
        .slice(0, 3);
      if (!cancelled) setUpcoming(events);
    };

    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };

    if (typeof win.requestIdleCallback === 'function') {
      const id = win.requestIdleCallback(compute, { timeout: 600 });
      return () => {
        cancelled = true;
        win.cancelIdleCallback?.(id);
      };
    }

    const timer = window.setTimeout(compute, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [todayKey, location.lat, location.lon, timeZone]);

  return (
    <Card variant="card" className="p-5 sm:p-6">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-[16px] font-bold text-[var(--g-on-surface)]">
          Najbliższe zjawisko
        </h2>
        <Link
          to="/kosmos/kalendarz"
          className="inline-flex items-center gap-1 rounded-full bg-[var(--g-surface-container-high)] px-3 py-1.5 text-[12px] font-semibold text-[var(--g-on-surface)] transition-colors hover:bg-[var(--g-surface-container-highest)]"
        >
          Kalendarz
          <ChevronRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {upcoming === null ? (
        <div className="space-y-3" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex items-center gap-3 py-1.5">
              <div className="h-9 w-9 shrink-0 animate-pulse rounded-[12px] bg-[var(--g-surface-container-high)]" />
              <div className="flex-1 space-y-1.5">
                <div className="h-3.5 w-2/3 animate-pulse rounded bg-[var(--g-surface-container-high)]" />
                <div className="h-3 w-1/2 animate-pulse rounded bg-[var(--g-surface-container-high)]" />
              </div>
            </div>
          ))}
        </div>
      ) : upcoming.length === 0 ? (
        <p className="text-[13px] text-[var(--g-on-surface-variant)]">
          Brak nadchodzących zjawisk w najbliższym czasie.
        </p>
      ) : (
        <div className="divide-y divide-[var(--g-outline-variant)]">
          {upcoming.map((ev) => (
            <Link
              key={ev.id}
              to="/kosmos/kalendarz"
              className="flex items-center gap-3 py-3 transition-opacity first:pt-1 last:pb-0 hover:opacity-80"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-[var(--g-surface-container-high)] text-[var(--g-on-surface)]">
                <EventSmallIcon icon={ev.icon} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-semibold text-[var(--g-on-surface)]">
                  {ev.titlePl}
                </p>
                <p className="font-mono-tabular mt-0.5 text-[11.5px] text-[var(--g-on-surface-variant)]">
                  {formatDateShort(ev.date, timeZone)} • {ev.visibilityLabel}
                </p>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-[var(--g-on-surface-variant)]" />
            </Link>
          ))}
        </div>
      )}
    </Card>
  );
}
