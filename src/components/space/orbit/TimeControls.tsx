import { Pause, Play } from 'lucide-react';
import { isLive, TIME_RATES, type SimClock } from '../../../lib/orbit/simClock';

interface TimeControlsProps {
  clock: SimClock;
  simMs: number;
  timeZone: string;
  onRate: (rate: number) => void;
  onNow: () => void;
}

const CHIP_CLASS =
  'flex h-11 cursor-pointer items-center justify-center rounded-full text-[12px] font-bold transition-colors';
const IDLE_CLASS =
  'bg-[var(--g-surface-container)] text-[var(--g-on-surface)] hover:bg-[var(--g-surface-container-high)]';
const ACTIVE_CLASS = 'bg-[var(--g-primary)] text-[var(--g-on-primary)]';

function clockStatus(clock: SimClock): string {
  if (clock.rate === 0) return 'pauza';
  if (isLive(clock)) return 'na żywo';
  return clock.rate === 1 ? 'inny czas niż teraz' : `${clock.rate}× szybciej`;
}

export function TimeControls({ clock, simMs, timeZone, onRate, onNow }: TimeControlsProps) {
  const paused = clock.rate === 0;
  return (
    <div>
      <div role="group" aria-label="Upływ czasu" className="flex gap-1.5">
        <button
          type="button"
          aria-label={paused ? 'Wznów' : 'Pauza'}
          onClick={() => onRate(paused ? 1 : 0)}
          className={`${CHIP_CLASS} flex-1 ${paused ? ACTIVE_CLASS : IDLE_CLASS}`}
        >
          {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
        </button>
        {TIME_RATES.map((rate) => (
          <button
            key={rate}
            type="button"
            aria-pressed={clock.rate === rate}
            onClick={() => onRate(rate)}
            className={`${CHIP_CLASS} font-mono-tabular flex-1 ${
              clock.rate === rate ? ACTIVE_CLASS : IDLE_CLASS
            }`}
          >
            {rate}×
          </button>
        ))}
        <button
          type="button"
          onClick={onNow}
          disabled={isLive(clock)}
          className={`${CHIP_CLASS} flex-[1.4] ${IDLE_CLASS} disabled:cursor-default disabled:text-[var(--g-on-surface-variant)]`}
        >
          Teraz
        </button>
      </div>
      <p className="mt-2 flex justify-between gap-3 px-1 text-[12px] text-[var(--g-on-surface-variant)]">
        <span className="font-mono-tabular font-semibold text-[var(--g-on-surface)]">
          {new Date(simMs).toLocaleString('pl-PL', {
            timeZone,
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          })}
        </span>
        <span>{clockStatus(clock)}</span>
      </p>
    </div>
  );
}
