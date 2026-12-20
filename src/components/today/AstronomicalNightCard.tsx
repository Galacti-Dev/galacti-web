import { Calendar } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { AstronomicalNightInfo } from '../../lib/astro/twilight';
import { formatDuration, formatTime } from '../../lib/format';
import { Card } from '../ui/Card';

interface AstronomicalNightCardProps {
  info: AstronomicalNightInfo;
  now: Date;
  timeZone: string;
}

export function AstronomicalNightCard({
  info,
  now,
  timeZone,
}: AstronomicalNightCardProps) {
  const darkRange =
    info.astroDusk && info.astroDawn
      ? `${formatTime(info.astroDusk, timeZone)} - ${formatTime(info.astroDawn, timeZone)}`
      : info.sunset && info.sunrise
        ? `${formatTime(info.sunset, timeZone)} - ${formatTime(info.sunrise, timeZone)}`
        : '--:-- - --:--';

  const durationText =
    info.darkDurationMinutes > 0
      ? formatDuration(info.darkDurationMinutes)
      : 'Brak nocy';

  const markerLeftPct = `${Math.max(4, Math.min(96, Math.round(info.progress * 100)))}%`;

  return (
    <Card variant="hero" className="flex flex-col justify-between p-4 sm:p-6 lg:col-span-7">
      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-[13px] font-medium text-[var(--g-on-surface-variant)] sm:text-[14px]">
            Noc astronomiczna
          </span>
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <Link
              to="/narzedzia?tool=planner"
              className="inline-flex items-center gap-1 rounded-full bg-[var(--g-surface-container-high)] px-2.5 py-1 text-[11px] font-semibold text-[var(--g-on-surface)] transition-colors hover:bg-[var(--g-surface-container-highest)] sm:gap-1.5 sm:px-3.5 sm:py-1.5 sm:text-[12px]"
            >
              <Calendar className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
              Planuj
            </Link>
            <span className="font-mono-tabular whitespace-nowrap rounded-full bg-[var(--g-surface-container-high)] px-2.5 py-1 text-[11px] font-medium text-[var(--g-on-surface)] sm:px-3.5 sm:py-1.5 sm:text-[12px]">
              {darkRange}
            </span>
          </div>
        </div>

        <p className="mt-4 text-[44px] font-bold leading-none tracking-[-0.03em] text-[var(--g-on-surface)] tabular-nums sm:text-[52px]">
          {durationText}
        </p>
        <p className="mt-2.5 text-[13px] text-[var(--g-on-surface-variant)]">
          {info.statusText} • teraz{' '}
          <span className="font-mono-tabular">{formatTime(now, timeZone)}</span>
        </p>
      </div>

      <div className="mt-6">
        <div
          className="flex items-center gap-1.5 sm:gap-2"
          role="progressbar"
          aria-valuenow={Math.round(info.progress * 100)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`Postęp nocy astronomicznej: ${Math.round(info.progress * 100)}%`}
        >
          <span className="h-3 w-3 rounded-full bg-[var(--g-surface-container-highest)] sm:h-3.5 sm:w-3.5" />
          <span className="h-3 w-3 rounded-full bg-[var(--g-surface-container-highest)] opacity-80 sm:h-3.5 sm:w-3.5" />
          <span className="h-3 w-3 rounded-full bg-[var(--g-outline)] sm:h-3.5 sm:w-3.5" />
          <div className="relative h-3 flex-1 rounded-full bg-[var(--g-primary)] sm:h-3.5">
            {info.isDarkNow && (
              <span
                style={{ left: markerLeftPct }}
                className="absolute top-1/2 h-6 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[var(--g-surface)] bg-[var(--g-primary)]"
              />
            )}
          </div>
          <span className="h-3 w-3 rounded-full bg-[var(--g-outline)] sm:h-3.5 sm:w-3.5" />
          <span className="h-3 w-3 rounded-full bg-[var(--g-surface-container-highest)] opacity-80 sm:h-3.5 sm:w-3.5" />
          <span className="h-3 w-3 rounded-full bg-[var(--g-surface-container-highest)] sm:h-3.5 sm:w-3.5" />
        </div>

        <div className="font-mono-tabular mt-3 flex items-center justify-between text-[11px] text-[var(--g-on-surface-variant)] sm:text-[12px]">
          <span>{formatTime(info.sunset, timeZone)} Zachód</span>
          <span>{formatTime(info.midnight, timeZone)} Północ</span>
          <span>{formatTime(info.sunrise, timeZone)} Wschód</span>
        </div>

        {/* Desktop-only twilight schedule to balance hero card height */}
        <div className="mt-5 hidden grid-cols-3 gap-2.5 border-t border-[var(--g-outline-variant)] pt-4 lg:grid">
          <div className="rounded-[14px] bg-[var(--g-surface-container-high)] px-3 py-2.5">
            <p className="text-[11px] text-[var(--g-on-surface-variant)]">Zmierzch / świt cywilny</p>
            <p className="font-mono-tabular mt-1 text-[12.5px] font-semibold text-[var(--g-on-surface)]">
              {formatTime(info.civilDusk, timeZone)} • {formatTime(info.civilDawn, timeZone)}
            </p>
          </div>
          <div className="rounded-[14px] bg-[var(--g-surface-container-high)] px-3 py-2.5">
            <p className="text-[11px] text-[var(--g-on-surface-variant)]">Zmierzch / świt żeglarski</p>
            <p className="font-mono-tabular mt-1 text-[12.5px] font-semibold text-[var(--g-on-surface)]">
              {formatTime(info.nauticalDusk, timeZone)} • {formatTime(info.nauticalDawn, timeZone)}
            </p>
          </div>
          <div className="rounded-[14px] bg-[var(--g-surface-container-high)] px-3 py-2.5">
            <p className="text-[11px] text-[var(--g-on-surface-variant)]">Noc astronomiczna</p>
            <p className="font-mono-tabular mt-1 text-[12.5px] font-semibold text-[var(--g-on-surface)]">
              {formatTime(info.astroDusk, timeZone)} • {formatTime(info.astroDawn, timeZone)}
            </p>
          </div>
        </div>
      </div>
    </Card>
  );
}
