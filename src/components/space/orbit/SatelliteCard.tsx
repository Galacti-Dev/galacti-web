import { X } from 'lucide-react';
import { Card } from '../../ui/Card';

export interface SatelliteDetails {
  name: string;
  noradId: string;
  group: string;
  periodMin: number;
  epochMs: number;
  /** Null when SGP4 fails at the shown moment */
  current: { heightKm: number; speedKmS: number } | null;
}

function formatNumber(value: number, digits: number): string {
  return value.toLocaleString('pl-PL', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function formatPeriod(minutes: number): string {
  return minutes < 180 ? `${formatNumber(minutes, 1)} min` : `${formatNumber(minutes / 60, 1)} h`;
}

/** CelesTrak also publishes elements for a moment slightly ahead of now. */
export function formatElementsAge(ageMs: number): string {
  const hours = Math.abs(ageMs) / 3_600_000;
  const text = hours < 48 ? `${formatNumber(hours, 1)} h` : `${formatNumber(hours / 24, 1)} dnia`;
  return ageMs < 0 ? `na ${text} naprzód` : text;
}

export function SatelliteCard({
  details,
  nowMs,
  onClose,
}: {
  details: SatelliteDetails;
  nowMs: number;
  onClose: () => void;
}) {
  const { current } = details;
  const rows = [
    ['NORAD', details.noradId],
    ['Wysokość', current ? `${formatNumber(current.heightKm, 0)} km` : 'brak danych'],
    ['Prędkość', current ? `${formatNumber(current.speedKmS, 2)} km/s` : 'brak danych'],
    ['Okres obiegu', formatPeriod(details.periodMin)],
    ['Wiek danych', formatElementsAge(nowMs - details.epochMs)],
    ['Grupa', details.group],
  ];
  return (
    <Card variant="card" className="p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <h2 className="min-w-0 break-words text-[17px] font-bold text-[var(--g-on-surface)]">
          {details.name}
        </h2>
        <button
          type="button"
          aria-label="Zamknij kartę obiektu"
          onClick={onClose}
          className="-mr-2 -mt-2 flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--g-on-surface-variant)] hover:bg-[var(--g-surface-container-high)]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <dl className="mt-2 grid grid-cols-3 gap-x-3 gap-y-3">
        {rows.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-[11px] font-semibold text-[var(--g-on-surface-variant)]">{label}</dt>
            <dd className="font-mono-tabular mt-0.5 break-words text-[13px] font-bold text-[var(--g-on-surface)]">
              {value}
            </dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}
