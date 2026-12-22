import { Horizon, Observer } from 'astronomy-engine';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import catalogRaw from '../../data/catalog.json';
import { useLocation } from '../../hooks/useLocation';
import { useNgcLookup } from '../../hooks/useNgcCatalog';
import { useNow } from '../../hooks/useNow';
import {
  angularSeparationDeg,
  computeDetailedCatalogItem,
  getTargetEquatorial,
} from '../../lib/astro/catalog';
import { formatMagnitude, normalizeNgcId } from '../../lib/astro/ngc';
import { azimuthToCompass, formatTime } from '../../lib/format';
import { titleWithId } from '../../lib/text';
import type { CatalogItem } from '../../types';
import { AltitudeChart } from '../catalogs/AltitudeCharts';
import { OpenNgcCredit } from '../catalogs/OpenNgcCredit';
import { Card } from '../ui/Card';
import { FilterChip } from '../ui/FilterChip';
import { Skeleton } from '../ui/Skeleton';

const catalogItems = catalogRaw as CatalogItem[];
const QUICK_TARGETS = ['JUP', 'SAT', 'MAR', 'VEN', 'M42', 'M31', 'M45', 'M13', 'MOON'];
const MOON_ITEM = catalogItems.find((c) => c.isMoon)!;

interface ElevationToolProps {
  initialObjectId?: string | null;
  onObjectChange?: (id: string) => void;
}

export function ElevationTool({ initialObjectId, onObjectChange }: ElevationToolProps) {
  const { location } = useLocation();
  const [selectedId, setSelectedId] = useState<string>(
    initialObjectId && catalogItems.some((c) => c.id === initialObjectId)
      ? initialObjectId
      : (normalizeNgcId(initialObjectId) ?? 'JUP'),
  );
  // NGC/IC objects come from the worker; the select then lists the opened one too
  const ngcLookup = useNgcLookup(normalizeNgcId(selectedId));
  const ngcItem = ngcLookup.status === 'found' ? ngcLookup.item : null;
  useEffect(() => {
    if (ngcLookup.status === 'redirect') setSelectedId(ngcLookup.to);
    else if (ngcLookup.status === 'missing' || ngcLookup.status === 'error') setSelectedId('JUP');
  }, [ngcLookup]);
  const [cursorMs, setCursorMs] = useState<number | null>(null);
  const now = useNow(60_000);
  const timeZone = location.timezone ?? 'Europe/Warsaw';

  const target = useMemo(
    () => ngcItem ?? catalogItems.find((c) => c.id === selectedId) ?? catalogItems[0],
    [ngcItem, selectedId],
  );

  const detailed = useMemo(
    () => computeDetailedCatalogItem(target, now, location.lat, location.lon),
    [target, now, location.lat, location.lon],
  );

  const activeTime = useMemo(() => {
    const startMs = detailed.windowStart.getTime();
    const endMs = detailed.windowEnd.getTime();
    const fallbackMs =
      now.getTime() >= startMs && now.getTime() <= endMs ? now.getTime() : startMs;
    return new Date(cursorMs !== null ? Math.max(startMs, Math.min(endMs, cursorMs)) : fallbackMs);
  }, [cursorMs, detailed.windowStart, detailed.windowEnd, now]);

  const readout = useMemo(() => {
    const observer = new Observer(location.lat, location.lon, 0);
    const activeEq = getTargetEquatorial(target, activeTime, observer);
    const hor = Horizon(
      activeTime,
      observer,
      activeEq.raHours,
      activeEq.decDeg,
      'normal',
    );
    const az = ((hor.azimuth % 360) + 360) % 360;
    const moonEq = getTargetEquatorial(MOON_ITEM, activeTime, observer);
    const moonSep = target.isMoon
      ? 0
      : angularSeparationDeg(activeEq, {
          raHours: moonEq.raHours,
          decDeg: moonEq.decDeg,
        });
    return {
      altDeg: hor.altitude,
      azDeg: az,
      compass: azimuthToCompass(az),
      magnitude: activeEq.magnitude,
      moonSepDeg: moonSep,
    };
  }, [activeTime, location.lat, location.lon, target]);

  const handleSelect = (id: string) => {
    setSelectedId(id);
    setCursorMs(null);
    onObjectChange?.(id);
  };

  const riseLabel = detailed.isCircumpolar
    ? 'Okołobiegunowy'
    : detailed.neverRises
      ? 'Nie wschodzi'
      : formatTime(detailed.riseTime, timeZone);
  const setLabel = detailed.isCircumpolar
    ? 'Nie zachodzi'
    : detailed.neverRises
      ? '—'
      : formatTime(detailed.setTime, timeZone);

  if (ngcLookup.status === 'loading') {
    return (
      <div className="space-y-4" aria-busy="true">
        <Skeleton className="h-[180px] w-full rounded-[28px]" />
        <Skeleton className="h-[320px] w-full rounded-[28px]" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
        {QUICK_TARGETS.map((code) => {
          const obj = catalogItems.find((c) => c.id === code);
          if (!obj) return null;
          const label = obj.planet || obj.isMoon ? obj.name : `${obj.id} ${obj.name.split(' ')[0]}`;
          return (
            <FilterChip
              key={code}
              active={selectedId === code}
              onClick={() => handleSelect(code)}
            >
              {label}
            </FilterChip>
          );
        })}
      </div>

      <div>
        <label
          htmlFor="elev-object-select"
          className="mb-1.5 block text-[12px] font-medium text-[var(--g-on-surface-variant)]"
        >
          Dowolny obiekt z katalogu (128)
        </label>
        <select
          id="elev-object-select"
          value={selectedId}
          onChange={(e) => handleSelect(e.target.value)}
          className="w-full rounded-full border border-[var(--g-outline-variant)] bg-[var(--g-surface-container)] px-4 py-3 text-[14px] text-[var(--g-on-surface)] outline-none focus:border-[var(--g-primary)]"
        >
          {ngcItem && (
            <option value={ngcItem.id}>
              {titleWithId(ngcItem, ' — ')} ({ngcItem.constellation})
            </option>
          )}
          {catalogItems.map((c) => (
            <option key={c.id} value={c.id}>
              {c.id} — {c.name} ({c.constellation})
            </option>
          ))}
        </select>
      </div>

      {/* Live readout card matching elevation_chart_screen.dart */}
      <Card variant="hero" tone="high" className="p-5 sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-[13px] font-medium text-[var(--g-on-surface-variant)]">
            {target.name} • {target.constellation}
          </span>
          <span className="font-mono-tabular rounded-full bg-[var(--g-primary)] px-3 py-1 text-[12px] font-bold text-[var(--g-on-primary)]">
            {formatTime(activeTime, timeZone)}
          </span>
        </div>

        <p className="font-mono-tabular mt-3 text-[26px] font-bold text-[var(--g-on-surface)] sm:text-[32px]">
          Alt {Math.round(readout.altDeg)}° • Az {Math.round(readout.azDeg)}° {readout.compass}
        </p>

        <p className="mt-1.5 text-[13px] text-[var(--g-on-surface-variant)]">
          Przeciągnij lub kliknij wykres, aby sprawdzić pozycję w nocy •{' '}
          {target.magnitudeBand ? 'Jasność' : 'Mag'}{' '}
          <span className="font-mono-tabular">
            {target.magnitudeBand
              ? formatMagnitude(readout.magnitude, target.magnitudeBand)
              : readout.magnitude.toFixed(1)}
          </span>
          {!target.isMoon && (
            <>
              {' '}
              • Separacja od Księżyca{' '}
              <span className="font-mono-tabular">{Math.round(readout.moonSepDeg)}°</span>
            </>
          )}
        </p>

        <div className="mt-3">
          <Link
            to={`/katalogi/${encodeURIComponent(target.id)}`}
            className="inline-flex items-center rounded-full bg-[var(--g-surface-container-highest)] px-3.5 py-1.5 text-[12px] font-semibold text-[var(--g-on-surface)] transition-opacity hover:opacity-85"
          >
            Otwórz stronę obiektu →
          </Link>
        </div>
      </Card>

      {/* Interactive Chart Card */}
      <Card variant="hero" className="p-4 sm:p-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[13px] font-semibold text-[var(--g-on-surface)]">
            Krzywa wysokości ({formatTime(detailed.windowStart, timeZone)} –{' '}
            {formatTime(detailed.windowEnd, timeZone)})
          </span>
          <span className="font-mono-tabular text-[12px] text-[var(--g-on-surface-variant)]">
            Max {Math.round(detailed.culminationAltDeg)}° (
            {formatTime(detailed.culminationTime, timeZone)})
          </span>
        </div>

        <AltitudeChart
          curve={detailed.curve}
          now={now}
          timeZone={timeZone}
          cursorMs={cursorMs}
          onCursorChange={setCursorMs}
        />
      </Card>

      <div className="grid grid-cols-3 gap-2.5">
        <Card variant="small" className="min-w-0 p-3">
          <p className="text-[11px] text-[var(--g-on-surface-variant)]">Wschód</p>
          <p className="mt-1 break-words text-[12px] font-semibold text-[var(--g-on-surface)] sm:text-[14px]">
            {riseLabel}
          </p>
        </Card>
        <Card variant="small" className="min-w-0 p-3">
          <p className="text-[11px] text-[var(--g-on-surface-variant)]">Kulminacja</p>
          <p className="font-mono-tabular mt-1 text-[12px] font-semibold text-[var(--g-on-surface)] sm:text-[14px]">
            {formatTime(detailed.culminationTime, timeZone)} ({Math.round(detailed.culminationAltDeg)}°)
          </p>
        </Card>
        <Card variant="small" className="min-w-0 p-3">
          <p className="text-[11px] text-[var(--g-on-surface-variant)]">Zachód</p>
          <p className="mt-1 break-words text-[12px] font-semibold text-[var(--g-on-surface)] sm:text-[14px]">
            {setLabel}
          </p>
        </Card>
      </div>

      {ngcItem && <OpenNgcCredit />}
    </div>
  );
}
