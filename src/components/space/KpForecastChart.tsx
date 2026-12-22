import { useMemo, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { KP_SLOT_MS, type KpForecastSlot, type KpForecastStatus } from '../../lib/api/noaaAurora';
import { AURORA_LEVEL_LABEL, formatKp, type AuroraLevel } from '../../lib/astro/aurora';
import { formatTime } from '../../lib/format';

interface KpForecastChartProps {
  /** Consecutive 3-hour slots to draw. */
  slots: KpForecastSlot[];
  /** Dark periods, shaded behind the bars. */
  nights: { startMs: number; endMs: number }[];
  /** Lowest Kp giving any chance at this location; null when there is none. */
  thresholdKp: number | null;
  /** Level reached at `thresholdKp` (not always "Mała" far north). */
  thresholdLevel: AuroraLevel;
  timeZone: string;
}

const PLOT_HEIGHT_PX = 168;
const Y_TICKS = [0, 3, 6, 9];

const STATUS_LABEL: Record<KpForecastStatus, string> = {
  observed: 'pomiar',
  estimated: 'szacunek NOAA',
  predicted: 'prognoza',
};

function formatDay(ms: number, timeZone: string): string {
  return new Intl.DateTimeFormat('pl-PL', {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    timeZone,
  }).format(new Date(ms));
}

export function KpForecastChart({ slots, nights, thresholdKp, thresholdLevel, timeZone }: KpForecastChartProps) {
  const startMs = slots[0].startMs;
  const endMs = slots[slots.length - 1].startMs + KP_SLOT_MS;
  const xPct = (ms: number) =>
    ((Math.min(endMs, Math.max(startMs, ms)) - startMs) / (endMs - startMs)) * 100;
  const yPct = (kp: number) => (kp / 9) * 100;

  const bars = useMemo(
    () =>
      slots.map((s) => ({
        ...s,
        isNight: nights.some((n) => n.startMs < s.startMs + KP_SLOT_MS && n.endMs > s.startMs),
      })),
    [slots, nights],
  );

  const peakIdx = useMemo(() => {
    const pool = bars.some((b) => b.isNight) ? bars.filter((b) => b.isNight) : bars;
    return bars.indexOf(pool.reduce((a, b) => (b.kp > a.kp ? b : a)));
  }, [bars]);

  const [picked, setPicked] = useState<number | null>(null);
  const activeIdx = picked !== null && picked < bars.length ? picked : peakIdx;
  const active = bars[activeIdx];

  const describe = (s: KpForecastSlot) =>
    `${formatDay(s.startMs, timeZone)}, ${formatTime(new Date(s.startMs), timeZone)}–${formatTime(new Date(s.startMs + KP_SLOT_MS), timeZone)}`;

  // Day captions sit under the part of the axis that belongs to each local day.
  const days = useMemo(() => {
    const out: { label: string; startMs: number; endMs: number }[] = [];
    for (let ms = startMs; ms < endMs; ms += 3_600_000) {
      const label = formatDay(ms, timeZone);
      const last = out[out.length - 1];
      if (last?.label === label) last.endMs = ms + 3_600_000;
      else out.push({ label, startMs: ms, endMs: ms + 3_600_000 });
    }
    return out;
  }, [startMs, endMs, timeZone]);

  const pick = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const idx = Math.floor(((e.clientX - box.left) / box.width) * bars.length);
    setPicked(Math.min(bars.length - 1, Math.max(0, idx)));
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const next = {
      ArrowLeft: activeIdx - 1,
      ArrowDown: activeIdx - 1,
      ArrowRight: activeIdx + 1,
      ArrowUp: activeIdx + 1,
      Home: 0,
      End: bars.length - 1,
    }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    setPicked(Math.min(bars.length - 1, Math.max(0, next)));
  };

  return (
    <div>
      <p className="text-[13px] text-[var(--g-on-surface-variant)]">
        <span className="text-[17px] font-bold text-[var(--g-on-surface)]">
          Kp {formatKp(active.kp)}
        </span>{' '}
        {describe(active)} • {STATUS_LABEL[active.status]}
        {active.isNight ? ' • noc' : ''}
      </p>

      <div className="mt-4 flex gap-2">
        <div className="relative w-3 shrink-0" style={{ height: PLOT_HEIGHT_PX }} aria-hidden="true">
          {Y_TICKS.map((t) => (
            <span
              key={t}
              className="font-mono-tabular absolute right-0 translate-y-1/2 text-[11px] leading-none text-[var(--g-on-surface-variant)]"
              style={{ bottom: `${yPct(t)}%` }}
            >
              {t}
            </span>
          ))}
        </div>

        <div className="min-w-0 flex-1">
          <div
            role="slider"
            tabIndex={0}
            aria-label="Prognoza Kp co 3 godziny"
            aria-valuemin={1}
            aria-valuemax={bars.length}
            aria-valuenow={activeIdx + 1}
            aria-valuetext={`${describe(active)}: Kp ${formatKp(active.kp)}, ${STATUS_LABEL[active.status]}${active.isNight ? ', noc' : ''}`}
            onPointerDown={pick}
            onPointerMove={pick}
            onKeyDown={onKeyDown}
            className="relative cursor-crosshair touch-pan-y"
            style={{ height: PLOT_HEIGHT_PX }}
          >
            {nights.map((n) =>
              n.endMs > startMs && n.startMs < endMs ? (
                <div
                  key={n.startMs}
                  className="absolute inset-y-0 rounded-[6px] bg-[var(--g-surface-container-highest)]"
                  style={{ left: `${xPct(n.startMs)}%`, width: `${xPct(n.endMs) - xPct(n.startMs)}%` }}
                />
              ) : null,
            )}

            {Y_TICKS.map((t) => (
              <div
                key={t}
                className="absolute inset-x-0 border-t border-[var(--g-outline)]"
                style={{ bottom: `${yPct(t)}%`, opacity: t === 0 ? 1 : 0.5 }}
              />
            ))}

            <div className="absolute inset-0 flex items-end">
              {bars.map((b, i) => (
                <div key={b.startMs} className="flex h-full min-w-0 flex-1 items-end justify-center px-px">
                  <div
                    className={`w-full max-w-6 rounded-t-[4px] ${
                      b.isNight ? 'bg-[var(--g-primary)]' : 'bg-[var(--g-outline)]'
                    } ${i === activeIdx ? 'outline-2 outline-offset-1 outline-[var(--g-on-surface-variant)]' : ''}`}
                    style={{ height: `${yPct(b.kp)}%` }}
                  />
                </div>
              ))}
            </div>

            {thresholdKp !== null && (
              <div
                className="pointer-events-none absolute inset-x-0 border-t-[1.5px] border-dashed border-[var(--g-on-surface-variant)]"
                style={{ bottom: `${yPct(thresholdKp)}%` }}
              />
            )}
          </div>

          <div className="relative mt-1.5 h-4 text-[11px] leading-4 text-[var(--g-on-surface-variant)]" aria-hidden="true">
            {days.map((d) => {
              const width = xPct(d.endMs) - xPct(d.startMs);
              return (
                <div
                  key={d.startMs}
                  className="absolute top-0 h-full overflow-visible border-l border-[var(--g-outline)] pl-1.5"
                  style={{ left: `${xPct(d.startMs)}%`, width: `${width}%` }}
                >
                  {width > 16 && <span className="whitespace-nowrap">{d.label}</span>}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11.5px] text-[var(--g-on-surface-variant)]">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-[2px] bg-[var(--g-primary)]" />
          Kp w nocy
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-[2px] bg-[var(--g-outline)]" />
          Kp w dzień
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-4 rounded-[2px] bg-[var(--g-surface-container-highest)]" />
          Noc (ciemne niebo)
        </span>
        {thresholdKp !== null && (
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block w-4 border-t-[1.5px] border-dashed border-[var(--g-on-surface-variant)]" />
            {AURORA_LEVEL_LABEL[thresholdLevel]} szansa od Kp {formatKp(thresholdKp)}
          </span>
        )}
      </div>

      <details className="mt-3 text-[12.5px] text-[var(--g-on-surface-variant)]">
        <summary className="cursor-pointer py-1 font-semibold text-[var(--g-on-surface)]">
          Pokaż jako tabelę
        </summary>
        <table className="mt-2 w-full text-left">
          <thead>
            <tr>
              <th className="py-1 font-semibold">Czas lokalny</th>
              <th className="py-1 font-semibold">Kp</th>
              <th className="py-1 font-semibold">Rodzaj</th>
              <th className="py-1 font-semibold">Pora</th>
            </tr>
          </thead>
          <tbody>
            {bars.map((b) => (
              <tr key={b.startMs} className="border-t border-[var(--g-outline-variant)]">
                <td className="py-1">{describe(b)}</td>
                <td className="font-mono-tabular py-1 text-[var(--g-on-surface)]">{formatKp(b.kp)}</td>
                <td className="py-1">{STATUS_LABEL[b.status]}</td>
                <td className="py-1">{b.isNight ? 'noc' : 'dzień'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
