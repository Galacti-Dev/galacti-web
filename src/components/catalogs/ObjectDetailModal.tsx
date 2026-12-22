import { BookPlus, LineChart, Star } from 'lucide-react';
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  computeDetailedCatalogItem,
  type CatalogComputedItem,
} from '../../lib/astro/catalog';
import { formatMagnitude } from '../../lib/astro/ngc';
import { formatTime } from '../../lib/format';
import { titleWithId } from '../../lib/text';
import { Card } from '../ui/Card';
import { Modal } from '../ui/Modal';
import { AltitudeChart } from './AltitudeCharts';

interface ObjectDetailModalProps {
  entry: CatalogComputedItem | null;
  now: Date;
  lat: number;
  lon: number;
  timeZone: string;
  favorite: boolean;
  onClose: () => void;
  onToggleFavorite: (id: string) => void;
  onLogObservation: (objectId: string, objectName: string) => void;
}

function formatRa(raHours: number): string {
  const norm = ((raHours % 24) + 24) % 24;
  const h = Math.floor(norm);
  const m = Math.floor((norm - h) * 60);
  return `${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m`;
}

function formatDec(decDeg: number): string {
  const sign = decDeg >= 0 ? '+' : '-';
  const abs = Math.abs(decDeg);
  const d = Math.floor(abs);
  const m = Math.floor((abs - d) * 60);
  return `${sign}${d}° ${String(m).padStart(2, '0')}′`;
}

export function ObjectDetailModal({
  entry,
  now,
  lat,
  lon,
  timeZone,
  favorite,
  onClose,
  onToggleFavorite,
  onLogObservation,
}: ObjectDetailModalProps) {
  const detailed = useMemo(() => {
    if (!entry) return null;
    return computeDetailedCatalogItem(entry.item, now, lat, lon);
  }, [entry, now, lat, lon]);

  if (!detailed) return null;

  const {
    item,
    equatorial,
    horizontal,
    curve,
    riseTime,
    culminationTime,
    culminationAltDeg,
    setTime,
    isCircumpolar,
    neverRises,
  } = detailed;

  const sizeText =
    item.angularMajorArcmin === 0
      ? 'brak danych'
      : item.angularMajorArcmin === item.angularMinorArcmin
      ? `${item.angularMajorArcmin.toFixed(1)}′`
      : `${item.angularMajorArcmin.toFixed(1)}′ × ${item.angularMinorArcmin.toFixed(1)}′`;

  const riseLabel = isCircumpolar
    ? 'Okołobiegunowy'
    : neverRises
      ? 'Nie wschodzi'
      : formatTime(riseTime, timeZone);

  const setLabel = isCircumpolar
    ? 'Nie zachodzi'
    : neverRises
      ? '—'
      : formatTime(setTime, timeZone);

  const catalogLabel =
    item.catalog === 'SolarSystem'
      ? 'Układ słoneczny'
      : item.catalog === 'NGC'
        ? 'NGC/IC'
        : item.catalog;

  return (
    <Modal
      open={Boolean(entry)}
      onClose={onClose}
      title={titleWithId(item, ' • ')}
      subtitle={`${item.objectType} • ${item.constellation}`}
      maxWidthClass="max-w-xl"
    >
      <div className="space-y-4">
        {/* Key live metrics */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <Card variant="small" tone="default" className="p-3">
            <p className="text-[11px] text-[var(--g-on-surface-variant)]">Wysokość teraz</p>
            <p className="font-mono-tabular mt-1 text-[18px] font-bold text-[var(--g-on-surface)]">
              {Math.round(horizontal.altitudeDeg)}° {horizontal.compass}
            </p>
          </Card>
          <Card variant="small" tone="default" className="p-3">
            <p className="text-[11px] text-[var(--g-on-surface-variant)]">Magnitudo</p>
            <p className="font-mono-tabular mt-1 text-[18px] font-bold text-[var(--g-on-surface)]">
              {item.magnitudeBand
                ? formatMagnitude(equatorial.magnitude, item.magnitudeBand)
                : equatorial.magnitude.toFixed(1)}
            </p>
          </Card>
          <Card variant="small" tone="default" className="p-3">
            <p className="text-[11px] text-[var(--g-on-surface-variant)]">Rozmiar kątowy</p>
            <p className="font-mono-tabular mt-1 text-[16px] font-bold text-[var(--g-on-surface)]">
              {sizeText}
            </p>
          </Card>
          <Card variant="small" tone="default" className="p-3">
            <p className="text-[11px] text-[var(--g-on-surface-variant)]">Katalog</p>
            <p className="mt-1 truncate text-[15px] font-bold text-[var(--g-on-surface)]">
              {catalogLabel}
            </p>
          </Card>
        </div>

        {/* Altitude chart */}
        <Card variant="card" tone="default" className="p-4">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-[13px] font-semibold text-[var(--g-on-surface)]">
              Wysokość w nocy
            </span>
            <span className="font-mono-tabular text-[11px] text-[var(--g-on-surface-variant)]">
              maks. {Math.round(culminationAltDeg)}° o {formatTime(culminationTime, timeZone)}
            </span>
          </div>
          <AltitudeChart curve={curve} now={now} timeZone={timeZone} />
        </Card>

        {/* Rise / Culmination / Set + RA/Dec */}
        <div className="grid grid-cols-3 gap-2">
          <Card variant="small" tone="default" className="min-w-0 p-2.5 sm:p-3">
            <p className="text-[11px] text-[var(--g-on-surface-variant)]">Wschód</p>
            <p className="mt-1 break-words text-[11px] font-semibold leading-snug text-[var(--g-on-surface)] sm:text-[13px]">
              {riseLabel}
            </p>
          </Card>
          <Card variant="small" tone="default" className="min-w-0 p-2.5 sm:p-3">
            <p className="text-[11px] text-[var(--g-on-surface-variant)]">Kulminacja</p>
            <p className="font-mono-tabular mt-1 text-[11.5px] font-semibold leading-snug text-[var(--g-on-surface)] sm:text-[13px]">
              {formatTime(culminationTime, timeZone)} ({Math.round(culminationAltDeg)}°)
            </p>
          </Card>
          <Card variant="small" tone="default" className="min-w-0 p-2.5 sm:p-3">
            <p className="text-[11px] text-[var(--g-on-surface-variant)]">Zachód</p>
            <p className="mt-1 break-words text-[11px] font-semibold leading-snug text-[var(--g-on-surface)] sm:text-[13px]">
              {setLabel}
            </p>
          </Card>
        </div>

        <p className="font-mono-tabular text-[12px] text-[var(--g-on-surface-variant)]">
          RA {formatRa(equatorial.raHours)} • Dec {formatDec(equatorial.decDeg)} • Azymut{' '}
          {Math.round(horizontal.azimuthDeg)}°
        </p>

        {/* Actions */}
        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <Link
            to={`/katalogi/${encodeURIComponent(item.id)}`}
            onClick={onClose}
            className="inline-flex items-center gap-2 rounded-full bg-[var(--g-primary)] px-4 py-2.5 text-[13px] font-bold text-[var(--g-on-primary)] transition-opacity hover:opacity-90"
          >
            Otwórz stronę obiektu
          </Link>

          <button
            type="button"
            onClick={() => onToggleFavorite(item.id)}
            className={`inline-flex cursor-pointer items-center gap-2 rounded-full px-4 py-2.5 text-[13px] font-semibold transition-colors ${
              favorite
                ? 'bg-[var(--g-surface-container-highest)] text-[var(--g-on-surface)]'
                : 'bg-[var(--g-surface-container)] text-[var(--g-on-surface)] hover:bg-[var(--g-surface-container-high)]'
            }`}
          >
            <Star className={`h-4 w-4 ${favorite ? 'fill-current' : ''}`} />
            {favorite ? 'W ulubionych' : 'Dodaj do ulubionych'}
          </button>

          <button
            type="button"
            onClick={() => onLogObservation(item.id, item.name)}
            className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[var(--g-surface-container)] px-4 py-2.5 text-[13px] font-semibold text-[var(--g-on-surface)] transition-colors hover:bg-[var(--g-surface-container-high)]"
          >
            <BookPlus className="h-4 w-4" />
            Zapisz w dzienniku
          </button>

          <Link
            to={`/narzedzia?tool=altitude&object=${encodeURIComponent(item.id)}`}
            onClick={onClose}
            className="inline-flex items-center gap-2 rounded-full bg-[var(--g-surface-container)] px-4 py-2.5 text-[13px] font-semibold text-[var(--g-on-surface)] transition-colors hover:bg-[var(--g-surface-container-high)]"
          >
            <LineChart className="h-4 w-4" />
            Wykres w Narzędziach
          </Link>
        </div>
      </div>
    </Modal>
  );
}
