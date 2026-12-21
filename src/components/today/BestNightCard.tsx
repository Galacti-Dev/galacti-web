import { useQuery } from '@tanstack/react-query';
import { CloudOff, Droplets, Sparkles, Star } from 'lucide-react';
import { useState } from 'react';
import { useBestNightWorker } from '../../hooks/useEventsWorker';
import { useLocation } from '../../hooks/useLocation';
import { useNow } from '../../hooks/useNow';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import type { NightSummary } from '../../lib/astro/bestNight';
import { formatTime } from '../../lib/format';
import { openMeteoHourlyQuery, QUERY_STALE_TIMES } from '../../lib/queries';
import { Card } from '../ui/Card';
import { DataAgeBadge } from '../ui/DataAgeBadge';
import { ErrorState } from '../ui/ErrorState';
import { OfflineEmptyState } from '../ui/OfflineEmptyState';
import { Skeleton } from '../ui/Skeleton';

function formatNightDay(date: Date, idx: number, timeZone: string): string {
  if (idx === 0) return 'Dziś';
  if (idx === 1) return 'Jutro';
  try {
    const str = new Intl.DateTimeFormat('pl-PL', {
      weekday: 'short',
      day: '2-digit',
      month: '2-digit',
      timeZone,
    }).format(date);
    return str.charAt(0).toUpperCase() + str.slice(1);
  } catch {
    return date.toISOString().slice(5, 10);
  }
}

function NightTimelineSvg({
  night,
  timeZone,
}: {
  night: NightSummary;
  timeZone: string;
}) {
  const width = 560;
  const height = 160;
  const padL = 28;
  const padR = 14;
  const padT = 18;
  const padB = 26;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const n = night.hours.length;
  const colW = n > 0 ? plotW / n : plotW;
  const barW = Math.max(4, colW * 0.68);

  const win = night.bestWindowResult.window;
  let winX = 0;
  let winW = 0;
  if (win && n > 0) {
    const startIdx = night.hours.findIndex((h) => h.time.getTime() === win.start.getTime());
    if (startIdx >= 0) {
      winX = padL + startIdx * colW;
      winW = Math.min(colW * 2, padL + plotW - winX);
    }
  }

  // Moon altitude line normalized 0..90° across plotH (clamped at horizon)
  const moonPoints = night.hours
    .map((h, i) => {
      const cx = padL + i * colW + colW / 2;
      const altClamped = Math.max(0, Math.min(90, h.moonAltitudeDeg));
      const y = padT + plotH - (altClamped / 90) * plotH;
      return `${cx.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  const tickStep = n > 10 ? 2 : 1;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label="Oś czasu zachmurzenia i wysokości Księżyca w nocy"
      className="h-auto w-full select-none"
    >
      {/* Gridlines */}
      {[0, 50, 100].map((pct) => {
        const y = padT + plotH - (pct / 100) * plotH;
        return (
          <g key={pct}>
            <line
              x1={padL}
              y1={y}
              x2={padL + plotW}
              y2={y}
              stroke="var(--g-outline-variant)"
              strokeDasharray="3 4"
              strokeWidth="1"
            />
            <text
              x={padL - 6}
              y={y + 3.5}
              textAnchor="end"
              fill="var(--g-on-surface-variant)"
              fontSize="9.5"
              className="font-mono-tabular"
            >
              {pct}%
            </text>
          </g>
        );
      })}

      {/* Best 2-hour window highlight */}
      {win && winW > 0 && (
        <g>
          <rect
            x={winX}
            y={padT - 4}
            width={winW}
            height={plotH + 4}
            rx={6}
            fill="var(--g-primary)"
            fillOpacity={0.14}
            stroke="var(--g-primary)"
            strokeOpacity={0.7}
            strokeWidth={1.2}
          />
          <text
            x={winX + winW / 2}
            y={padT - 7}
            textAnchor="middle"
            fill="var(--g-on-surface)"
            fontSize="9"
            fontWeight="700"
          >
            Najlepsze okno
          </text>
        </g>
      )}

      {/* Stacked hourly cloud cover bars: low (brightest), mid (medium), high (faintest) */}
      {night.hours.map((h, i) => {
        const x = padL + i * colW + (colW - barW) / 2;
        const lowPct = Math.max(0, Math.min(100, h.cloudLowPct));
        const midPct = Math.max(0, Math.min(100 - lowPct, h.cloudMidPct));
        const highPct = Math.max(0, Math.min(100 - lowPct - midPct, h.cloudHighPct));

        const hLow = (lowPct / 100) * plotH;
        const hMid = (midPct / 100) * plotH;
        const hHigh = (highPct / 100) * plotH;

        const yLow = padT + plotH - hLow;
        const yMid = yLow - hMid;
        const yHigh = yMid - hHigh;

        return (
          <g key={h.timeIso}>
            {hLow > 0.5 && (
              <rect
                x={x}
                y={yLow}
                width={barW}
                height={hLow}
                rx={1.5}
                fill="var(--g-on-surface)"
                fillOpacity={0.82}
              />
            )}
            {hMid > 0.5 && (
              <rect
                x={x}
                y={yMid}
                width={barW}
                height={hMid}
                rx={1.5}
                fill="var(--g-on-surface)"
                fillOpacity={0.48}
              />
            )}
            {hHigh > 0.5 && (
              <rect
                x={x}
                y={yHigh}
                width={barW}
                height={hHigh}
                rx={1.5}
                fill="var(--g-on-surface)"
                fillOpacity={0.22}
              />
            )}
            {h.precipProbPct > 15 && (
              <circle
                cx={x + barW / 2}
                cy={padT + plotH - 3}
                r={2}
                fill="var(--g-primary)"
              />
            )}
            {(i % tickStep === 0 || i === n - 1) && (
              <text
                x={padL + i * colW + colW / 2}
                y={height - 7}
                textAnchor="middle"
                fill="var(--g-on-surface-variant)"
                fontSize="9.5"
                className="font-mono-tabular"
              >
                {formatTime(h.time, timeZone).slice(0, 2)}h
              </text>
            )}
          </g>
        );
      })}

      {/* Moon altitude polyline */}
      {n > 1 && (
        <polyline
          fill="none"
          stroke="var(--g-primary)"
          strokeWidth="2"
          strokeDasharray="4 3"
          points={moonPoints}
        />
      )}
    </svg>
  );
}

export function BestNightCard() {
  const { location } = useLocation();
  const isOnline = useOnlineStatus();
  const now = useNow(5 * 60_000);
  const timeZone = location.timezone ?? 'Europe/Warsaw';
  const [selectedNightIdx, setSelectedNightIdx] = useState(0);
  const qOpts = openMeteoHourlyQuery(location.lat, location.lon);

  const { data: forecast, isLoading, isError, error, refetch, dataUpdatedAt } = useQuery(qOpts);

  const dayBucket = Math.floor(now.getTime() / (15 * 60_000));
  const { nights: workerNights, loading: workerLoading } = useBestNightWorker(
    forecast,
    location.lat,
    location.lon,
    dayBucket * 15 * 60_000,
  );
  const nights = workerNights ?? [];

  if (!forecast && !isOnline) {
    return <OfflineEmptyState title="Brak zapisanej prognozy na 7 nocy" />;
  }

  if ((isLoading && !forecast) || (forecast && (workerNights === null || workerLoading))) {
    return (
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card variant="hero" className="space-y-3 p-5 sm:p-6 lg:col-span-7">
          <Skeleton className="h-5 w-44" />
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-40 w-full rounded-[16px]" />
        </Card>
        <Card variant="card" className="space-y-2.5 p-5 sm:p-6 lg:col-span-5">
          <Skeleton className="h-5 w-36" />
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-8 w-full" />
          ))}
        </Card>
      </div>
    );
  }

  if (!forecast || isError || nights.length === 0) {
    return (
      <ErrorState
        title="Brak prognozy godzinowej (7 nocy)"
        message={
          error instanceof Error
            ? error.message
            : 'Nie udało się pobrać godzinowej prognozy zachmurzenia z Open-Meteo.'
        }
        onRetry={() => refetch()}
      />
    );
  }

  const activeIdx = Math.min(selectedNightIdx, nights.length - 1);
  const activeNight = nights[activeIdx];
  const win = activeNight.bestWindowResult.window;
  const activeTitle =
    activeIdx === 0
      ? 'Najlepsze okno dziś'
      : `Okno: ${formatNightDay(activeNight.date, activeIdx, timeZone)}`;

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* Best window timeline card */}
      <Card variant="hero" className="p-5 sm:p-6 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[13px] font-medium text-[var(--g-on-surface-variant)] sm:text-[14px]">
              {activeTitle}
            </span>
            <DataAgeBadge
              dataUpdatedAt={dataUpdatedAt}
              staleTimeMs={QUERY_STALE_TIMES.hourly}
              prefix="ostatni odczyt"
            />
            {activeIdx !== 0 && (
              <button
                type="button"
                onClick={() => setSelectedNightIdx(0)}
                className="cursor-pointer rounded-full bg-[var(--g-surface-container-high)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--g-on-surface)] hover:bg-[var(--g-surface-container-highest)]"
              >
                Wróć do dziś
              </button>
            )}
          </div>
          <span className="font-mono-tabular rounded-full bg-[var(--g-surface-container-high)] px-3 py-1 text-[11.5px] font-semibold text-[var(--g-on-surface)]">
            {formatTime(activeNight.windowStart, timeZone)} –{' '}
            {formatTime(activeNight.windowEnd, timeZone)}
          </span>
        </div>

        {win ? (
          <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2">
            <p className="font-mono-tabular text-[30px] font-bold leading-none tracking-[-0.02em] text-[var(--g-on-surface)] sm:text-[34px]">
              {formatTime(win.start, timeZone)} – {formatTime(win.end, timeZone)}
            </p>
            <p className="font-mono-tabular text-[12px] text-[var(--g-on-surface-variant)]">
              Chmury {win.avgCloudPct}% • Porywy {win.maxGustsKmh} km/h • Księżyc{' '}
              {win.avgMoonAltDeg > 0 ? `${win.avgMoonAltDeg}°` : 'pod horyzontem'}
            </p>
          </div>
        ) : (
          <div className="mt-3 flex items-start gap-2.5 rounded-[16px] bg-[var(--g-surface-container-high)] p-3.5">
            <CloudOff className="mt-0.5 h-5 w-5 shrink-0 text-[var(--g-on-surface-variant)]" />
            <div>
              <p className="text-[15px] font-bold text-[var(--g-on-surface)]">
                {activeIdx === 0 ? 'Dziś bez szans' : 'Brak dobrego okna'}
              </p>
              <p className="mt-0.5 text-[12.5px] text-[var(--g-on-surface-variant)]">
                {activeNight.bestWindowResult.reasonPl}
              </p>
            </div>
          </div>
        )}

        {activeNight.dewRisk && (
          <div
            role="status"
            className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-[var(--g-outline)] bg-[var(--g-surface-container-high)] px-3 py-1 text-[11.5px] font-semibold text-[var(--g-on-surface)]"
          >
            <Droplets className="h-3.5 w-3.5" />
            Ryzyko rosy (T − punkt rosy &lt; 2 °C)
          </div>
        )}

        <div className="mt-4">
          <NightTimelineSvg night={activeNight} timeZone={timeZone} />
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[var(--g-on-surface-variant)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-[2px] bg-[var(--g-on-surface)] opacity-85" />
            Niskie chmury
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-[2px] bg-[var(--g-on-surface)] opacity-50" />
            Średnie
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-[2px] bg-[var(--g-on-surface)] opacity-25" />
            Wysokie
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-0.5 w-3.5 border-t-2 border-dashed border-[var(--g-primary)]" />
            Księżyc
          </span>
        </div>
      </Card>

      {/* Next 7 nights card */}
      <Card variant="card" className="flex flex-col justify-between p-5 sm:p-6 lg:col-span-5">
        <div>
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-[16px] font-bold text-[var(--g-on-surface)]">
              Najbliższe 7 nocy
            </h2>
            <span className="text-[11px] text-[var(--g-on-surface-variant)]">
              Chmury 60% • Księżyc 25% • Pogoda 15%
            </span>
          </div>

          <div className="space-y-1.5">
            {nights.map((n, idx) => {
              const selected = idx === activeIdx;
              return (
                <button
                  key={n.windowStart.toISOString()}
                  type="button"
                  onClick={() => setSelectedNightIdx(idx)}
                  aria-pressed={selected}
                  className={`flex w-full cursor-pointer items-center gap-2.5 rounded-[14px] px-3 py-2 text-left transition-colors ${
                    selected
                      ? 'bg-[var(--g-surface-container-highest)] ring-1 ring-[var(--g-outline)]'
                      : 'bg-[var(--g-surface-container)] hover:bg-[var(--g-surface-container-high)]'
                  }`}
                >
                  <span className="w-[72px] shrink-0 text-[12.5px] font-semibold text-[var(--g-on-surface)]">
                    {formatNightDay(n.date, idx, timeZone)}
                  </span>

                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--g-surface-lowest)]">
                    <div
                      className="h-full rounded-full bg-[var(--g-primary)] transition-all"
                      style={{
                        width: `${Math.max(4, n.score)}%`,
                        opacity: n.isBestOfWeek ? 1 : 0.45 + (n.score / 100) * 0.4,
                      }}
                    />
                  </div>

                  <span className="font-mono-tabular w-9 shrink-0 text-right text-[12.5px] font-bold text-[var(--g-on-surface)]">
                    {n.score}
                  </span>

                  <span className="w-[62px] shrink-0 text-right">
                    {n.isBestOfWeek ? (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-[var(--g-primary)] px-2 py-0.5 text-[10px] font-bold text-[var(--g-on-primary)]">
                        <Star className="h-2.5 w-2.5" />
                        Top
                      </span>
                    ) : (
                      <span className="font-mono-tabular text-[11px] text-[var(--g-on-surface-variant)]">
                        {n.avgCloudPct}% ch.
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <p className="mt-3 flex items-center gap-1.5 text-[11.5px] text-[var(--g-on-surface-variant)]">
          <Sparkles className="h-3.5 w-3.5 shrink-0" />
          Kliknij dowolną noc, aby zobaczyć jej oś zachmurzenia.
        </p>
      </Card>
    </div>
  );
}
