import { useQuery } from '@tanstack/react-query';
import { Camera, CloudOff, Compass, MapPin } from 'lucide-react';
import { useMemo } from 'react';
import { useAuroraWorker } from '../../hooks/useEventsWorker';
import { useLocation } from '../../hooks/useLocation';
import { useNow } from '../../hooks/useNow';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import { KP_SLOT_MS, parseNoaaTimeTag } from '../../lib/api/noaaAurora';
import {
  assessAurora,
  AURORA_LEVEL_LABEL,
  cloudPctAt,
  formatAuroraNight,
  formatKp,
  geomagneticLatitudeDeg,
  geomagneticLevel,
  minKpForLevel,
  pickBestAuroraNight,
  type AuroraLevel,
  type AuroraNight,
  type AuroraOutlook,
  type AuroraWindow,
} from '../../lib/astro/aurora';
import { formatTime } from '../../lib/format';
import {
  kpForecastQuery,
  noaaKpQuery,
  openMeteoHourlyQuery,
  QUERY_STALE_TIMES,
  solarWindQuery,
} from '../../lib/queries';
import { GlossaryLink } from '../knowledge/GlossaryLink';
import { Card } from '../ui/Card';
import { DataAgeBadge } from '../ui/DataAgeBadge';
import { ErrorState } from '../ui/ErrorState';
import { OfflineEmptyState } from '../ui/OfflineEmptyState';
import { AuroraSkeleton } from './AuroraSkeleton';
import { KpForecastChart } from './KpForecastChart';

const FIVE_MIN_MS = 5 * 60_000;

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function LevelPill({ level }: { level: AuroraLevel }) {
  const tone =
    level === 'none'
      ? 'bg-[var(--g-surface-container-high)] text-[var(--g-on-surface)]'
      : level === 'low'
        ? 'bg-[var(--g-surface-container-highest)] text-[var(--g-on-surface)] ring-1 ring-[var(--g-outline)]'
        : 'bg-[var(--g-primary)] text-[var(--g-on-primary)]';
  return (
    <span className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1 text-[12px] font-bold ${tone}`}>
      {AURORA_LEVEL_LABEL[level]}
    </span>
  );
}

function windowDetails(w: AuroraWindow): string {
  const clouds = w.avgCloudPct === null ? 'brak prognozy chmur' : `chmury ${w.avgCloudPct}%`;
  const moon =
    w.moonAltitudeDeg > 0
      ? `Księżyc ${Math.round(w.moonIllumPct)}%, ${Math.round(w.moonAltitudeDeg)}° nad horyzontem`
      : 'Księżyc pod horyzontem';
  return `Kp ${formatKp(w.kp)} • ${clouds} • ${moon}`;
}

function NightRow({ night, nowMs, timeZone }: { night: AuroraNight; nowMs: number; timeZone: string }) {
  const time = (ms: number) => formatTime(new Date(ms), timeZone);
  return (
    <li className="rounded-[20px] bg-[var(--g-surface-container)] p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-[15px] font-bold text-[var(--g-on-surface)]">
          {capitalize(formatAuroraNight(night, nowMs, timeZone))}
        </h3>
        <LevelPill level={night.level} />
      </div>
      <p className="mt-2 text-[13px] leading-snug text-[var(--g-on-surface)]">{night.reason}</p>
      <p className="mt-1.5 text-[12px] leading-snug text-[var(--g-on-surface-variant)]">
        Ciemno {time(night.startMs)}–{time(night.endMs)} • Kp do {formatKp(night.maxKp)}
        {night.isPartial && ' • prognoza Kp nie obejmuje końca nocy'}
        {night.usingNauticalFallback && ' • bez pełnej nocy astronomicznej'}
      </p>
    </li>
  );
}

function NowCard({ lat, lon, outlook, clouds, timeZone }: {
  lat: number;
  lon: number;
  outlook: AuroraOutlook;
  clouds: { timeIso: string; cloudCoverPct: number }[] | undefined;
  timeZone: string;
}) {
  const kpQuery = useQuery(noaaKpQuery);
  const windQuery = useQuery(solarWindQuery);

  const current = useMemo(() => {
    if (!kpQuery.data) return null;
    let startMs: number;
    try {
      startMs = parseNoaaTimeTag(kpQuery.data.observedAt.replace(' ', 'T').replace(/\.\d+$/, ''));
    } catch {
      return null;
    }
    const { nowMs, nights, moonAltitudeDeg, moonIllumPct } = outlook;
    // NOAA publishes an interval after it ends, so the newest one is up to two intervals old.
    const isFresh = nowMs - startMs < 3 * KP_SLOT_MS;
    const assessment = isFresh
      ? assessAurora({
          geomagLatDeg: geomagneticLatitudeDeg(lat, lon),
          kp: kpQuery.data.value,
          isDark: nights.some((n) => nowMs >= n.startMs && nowMs < n.endMs),
          cloudPct: cloudPctAt(clouds, nowMs),
          moonAltitudeDeg,
          moonIllumPct,
        })
      : null;
    return { startMs, assessment };
  }, [kpQuery.data, clouds, lat, lon, outlook]);

  const time = (ms: number) => formatTime(new Date(ms), timeZone);

  return (
    <Card variant="card" className="order-4 p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[16px] font-bold text-[var(--g-on-surface)]">Teraz</h2>
        {current?.assessment && <LevelPill level={current.assessment.level} />}
      </div>
      {current?.assessment && (
        <p className="mt-2 text-[13px] leading-snug text-[var(--g-on-surface)]">
          {current.assessment.reason}
        </p>
      )}

      <dl className="mt-4 grid grid-cols-3 gap-3">
        <div>
          <dt className="text-[12px] text-[var(--g-on-surface-variant)]">Ostatnie Kp</dt>
          <dd className="mt-1 text-[22px] font-bold leading-none text-[var(--g-on-surface)]">
            {kpQuery.data ? formatKp(kpQuery.data.value) : '–'}
          </dd>
          {current && (
            <dd className="mt-1.5 text-[11px] text-[var(--g-on-surface-variant)]">
              {time(current.startMs)}–{time(current.startMs + KP_SLOT_MS)}
            </dd>
          )}
        </div>
        <div>
          <dt className="text-[12px] text-[var(--g-on-surface-variant)]">Bz</dt>
          <dd className="mt-1 text-[22px] font-bold leading-none text-[var(--g-on-surface)]">
            {windQuery.data ? windQuery.data.bzNt.toLocaleString('pl-PL') : '–'}
            <span className="text-[12px] font-medium"> nT</span>
          </dd>
          {windQuery.data && (
            <dd className="mt-1.5 text-[11px] text-[var(--g-on-surface-variant)]">
              {time(windQuery.data.bzAtMs)}
            </dd>
          )}
        </div>
        <div>
          <dt className="text-[12px] text-[var(--g-on-surface-variant)]">Wiatr słon.</dt>
          <dd className="mt-1 whitespace-nowrap text-[22px] font-bold leading-none text-[var(--g-on-surface)]">
            {windQuery.data ? Math.round(windQuery.data.speedKmS) : '–'}
            <span className="text-[12px] font-medium"> km/s</span>
          </dd>
          {windQuery.data && (
            <dd className="mt-1.5 text-[11px] text-[var(--g-on-surface-variant)]">
              {time(windQuery.data.speedAtMs)}
            </dd>
          )}
        </div>
      </dl>

      {(kpQuery.isError || windQuery.isError) && (!kpQuery.data || !windQuery.data) && (
        <p className="mt-3 text-[12px] text-[var(--g-error)]">
          Części bieżących danych NOAA nie udało się pobrać.
        </p>
      )}
      <p className="mt-3 text-[12px] leading-snug text-[var(--g-on-surface-variant)]">
        Ujemne Bz (pole skierowane na południe) i szybki wiatr słoneczny sprzyjają burzom
        geomagnetycznym. Te dwie wartości nie wpływają na ocenę szansy.
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        <DataAgeBadge
          dataUpdatedAt={kpQuery.data ? kpQuery.dataUpdatedAt : 0}
          staleTimeMs={QUERY_STALE_TIMES.kp}
        />
      </div>
    </Card>
  );
}

export function AuroraTab() {
  const { location } = useLocation();
  const { lat, lon } = location;
  const timeZone = location.timezone ?? 'Europe/Warsaw';
  const isOnline = useOnlineStatus();
  const now = useNow(60_000);
  const nowMs = Math.floor(now.getTime() / FIVE_MIN_MS) * FIVE_MIN_MS;

  const { data: slots, isLoading, error, refetch, dataUpdatedAt } = useQuery(kpForecastQuery);
  const weatherQuery = useQuery(openMeteoHourlyQuery(lat, lon));
  const clouds = weatherQuery.data?.points;

  // Clouds can turn any level into "Brak szans", so wait for them instead of showing a guess.
  const { outlook, error: outlookError } = useAuroraWorker(
    weatherQuery.isLoading ? undefined : slots,
    clouds,
    lat,
    lon,
    nowMs,
  );
  const upcoming = useMemo(
    () => (slots ?? []).filter((s) => s.startMs + KP_SLOT_MS > nowMs),
    [slots, nowMs],
  );
  const thresholds = useMemo(() => {
    const geomagLat = geomagneticLatitudeDeg(lat, lon);
    const low = minKpForLevel(geomagLat, 'low');
    return {
      geomagLat,
      low,
      lowestLevel: low === null ? ('none' as const) : geomagneticLevel(geomagLat, low),
      real: minKpForLevel(geomagLat, 'real'),
      high: minKpForLevel(geomagLat, 'high'),
    };
  }, [lat, lon]);

  if (!slots) {
    if (isLoading) {
      return <AuroraSkeleton />;
    }
    if (!isOnline) return <OfflineEmptyState title="Brak zapisanej prognozy zorzy" />;
    return (
      <ErrorState
        title="Nie udało się pobrać prognozy zorzy"
        message={error instanceof Error ? error.message : 'NOAA nie zwróciła prognozy Kp.'}
        onRetry={() => refetch()}
      />
    );
  }

  if (upcoming.length === 0) {
    return (
      <ErrorState
        title="Zapisana prognoza zorzy wygasła"
        message="Połącz się z internetem, żeby pobrać nową prognozę Kp."
        onRetry={() => refetch()}
      />
    );
  }

  if (!outlook) {
    return outlookError ? (
      <ErrorState title="Nie udało się obliczyć szansy na zorzę" message={outlookError} />
    ) : (
      <AuroraSkeleton />
    );
  }

  const { nights } = outlook;
  const best = pickBestAuroraNight(nights);
  const time = (ms: number) => formatTime(new Date(ms), timeZone);
  const south = thresholds.geomagLat < 0;
  const scale = [
    // Skip a level when a higher one starts at the same Kp.
    thresholds.low !== null && thresholds.low !== thresholds.real && `mała od Kp ${formatKp(thresholds.low)}`,
    thresholds.real !== null && thresholds.real !== thresholds.high && `realna od Kp ${formatKp(thresholds.real)}`,
    thresholds.high !== null && `duża od Kp ${formatKp(thresholds.high)}`,
  ].filter(Boolean);

  return (
    <div className="space-y-4">
      {/* One column on mobile (ordered by `order-*`), two independent columns from lg up. */}
      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-12 lg:items-start">
        <div className="contents lg:col-span-7 lg:flex lg:flex-col lg:gap-4">
          <Card variant="hero" className="order-1 p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h1 className="text-[13px] font-medium text-[var(--g-on-surface-variant)] sm:text-[14px]">
                Szansa na zorzę w ciągu 3 dni
              </h1>
              <DataAgeBadge
                dataUpdatedAt={dataUpdatedAt}
                staleTimeMs={QUERY_STALE_TIMES.kpForecast}
              />
            </div>

            {best ? (
              <>
                <p className="mt-3 text-[34px] font-bold leading-none tracking-[-0.02em] text-[var(--g-on-surface)] sm:text-[40px]">
                  {AURORA_LEVEL_LABEL[best.level]}
                </p>
                <p className="mt-3 text-[14px] leading-snug text-[var(--g-on-surface)]">
                  {best.level !== 'none' && `${capitalize(formatAuroraNight(best, nowMs, timeZone))}. `}
                  {best.reason}
                </p>
                {best.bestWindow ? (
                  <div className="mt-4 rounded-[16px] bg-[var(--g-surface-container-high)] p-3.5">
                    <p className="text-[12px] text-[var(--g-on-surface-variant)]">
                      Najlepsze okno, {formatAuroraNight(best, nowMs, timeZone)}
                    </p>
                    <p className="mt-1 text-[20px] font-bold text-[var(--g-on-surface)]">
                      {time(best.bestWindow.startMs)}–{time(best.bestWindow.endMs)}
                    </p>
                    <p className="mt-1 text-[12.5px] leading-snug text-[var(--g-on-surface-variant)]">
                      {windowDetails(best.bestWindow)}
                    </p>
                  </div>
                ) : (
                  <p className="mt-3 text-[12.5px] text-[var(--g-on-surface-variant)]">
                    Żadna z najbliższych nocy nie ma okna wartego czuwania.
                  </p>
                )}
              </>
            ) : (
              <p className="mt-3 text-[14px] leading-snug text-[var(--g-on-surface)]">
                W najbliższych dniach nie zapada tu wystarczająca ciemność, żeby zobaczyć zorzę.
              </p>
            )}

            {nights.some((n) => n.missingClouds) && (
              <p role="status" className="mt-3 flex items-start gap-2 text-[12.5px] leading-snug text-[var(--g-on-surface)]">
                <CloudOff className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                {nights.every((n) => n.hours.every((h) => h.cloudPct === null))
                  ? 'Brak prognozy pogody, więc ocena nie uwzględnia chmur.'
                  : 'Brak prognozy pogody dla części godzin, więc ocena nie uwzględnia tam chmur.'}
              </p>
            )}
          </Card>

          <Card variant="card" className="order-2 p-5 sm:p-6">
            <h2 className="mb-3 text-[16px] font-bold text-[var(--g-on-surface)]">
              Prognoza Kp na 3 dni
              <GlossaryLink id="indeks-kp" term="Indeks Kp" className="ml-1" />
            </h2>
            <KpForecastChart
              slots={upcoming}
              nights={nights}
              thresholdKp={thresholds.low}
              thresholdLevel={thresholds.lowestLevel}
              timeZone={timeZone}
            />
          </Card>

          <Card variant="card" className="order-5 p-5 sm:p-6">
            <h2 className="text-[16px] font-bold text-[var(--g-on-surface)]">Jak obserwować</h2>
            <ul className="mt-3 space-y-2.5 text-[13px] leading-snug text-[var(--g-on-surface)]">
              <li className="flex items-start gap-2.5">
                <Compass className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                Patrz na {south ? 'południe' : 'północ'}, z odsłoniętym horyzontem.
              </li>
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                Wybierz ciemne miejsce, z dala od świateł miasta.
              </li>
              <li className="flex items-start gap-2.5">
                <Camera className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                Zrób zdjęcie z ekspozycją 5–15 s: aparat pokaże więcej niż oko.
              </li>
            </ul>
          </Card>
        </div>

        <div className="contents lg:col-span-5 lg:flex lg:flex-col lg:gap-4">
          {nights.length > 0 && (
            <section aria-label="Najbliższe noce" className="order-3">
              <ul className="space-y-2.5">
                {nights.map((n) => (
                  <NightRow key={n.startMs} night={n} nowMs={nowMs} timeZone={timeZone} />
                ))}
              </ul>
            </section>
          )}

          <NowCard
            lat={lat}
            lon={lon}
            outlook={outlook}
            clouds={clouds}
            timeZone={timeZone}
          />
        </div>
      </div>

      <p className="px-1 text-[12px] leading-relaxed text-[var(--g-on-surface-variant)]">
        {location.name}: szerokość geomagnetyczna{' '}
        {thresholds.geomagLat.toLocaleString('pl-PL', { maximumFractionDigits: 1 })}°.
        {scale.length > 0 && ` Szansa: ${scale.join(', ')}.`} Zależność od Kp jest przybliżona i
        uśredniona. Dane: NOAA SWPC, pogoda: Open-Meteo.
      </p>
    </div>
  );
}
