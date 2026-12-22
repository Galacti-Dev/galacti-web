import { Star } from 'lucide-react';
import { memo } from 'react';
import type { CatalogComputedItem } from '../../lib/astro/catalog';
import { formatMagnitude } from '../../lib/astro/ngc';
import { Card } from '../ui/Card';
import { AltitudeSparkline } from './AltitudeCharts';

interface CatalogRowProps {
  entry: CatalogComputedItem;
  favorite: boolean;
  onToggleFavorite: (id: string) => void;
  onSelect: (entry: CatalogComputedItem) => void;
}

export const CatalogRow = memo(function CatalogRow({
  entry,
  favorite,
  onToggleFavorite,
  onSelect,
}: CatalogRowProps) {
  const { item, equatorial, horizontal, curve } = entry;
  const altRounded = Math.round(horizontal.altitudeDeg);

  return (
    <Card
      variant="list"
      className="flex items-center gap-3 px-3.5 py-3 transition-colors hover:bg-[var(--g-surface-container-high)] [contain-intrinsic-size:0_76px] [content-visibility:auto] sm:gap-3.5 sm:px-4 sm:py-3.5"
    >
      <button
        type="button"
        onClick={() => onSelect(entry)}
        className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-left sm:gap-3.5"
      >
        <div className="font-mono-tabular flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] bg-[var(--g-surface-container-high)] text-[12.5px] font-semibold text-[var(--g-on-surface)] sm:w-14 sm:text-[14px]">
          {item.catalog === 'NGC' ? (
            <span className="text-center text-[11.5px] leading-tight sm:text-[12.5px]">
              {item.id.replace(/\d.*/, '')}
              <br />
              {item.id.replace(/^\D+/, '')}
            </span>
          ) : (
            item.id
          )}
        </div>

        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 text-[14.5px] font-bold leading-tight text-[var(--g-on-surface)] sm:text-[16px]">
            {item.name}
          </p>
          <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-snug text-[var(--g-on-surface-variant)] sm:text-[13px]">
            {item.objectType} • {item.constellation}
          </p>
        </div>

        <div className="flex w-[108px] shrink-0 flex-col items-end gap-1 sm:w-[120px]">
          <p className="font-mono-tabular whitespace-nowrap text-right text-[10.5px] font-medium text-[var(--g-on-surface)] sm:text-[12px]">
            {formatMagnitude(equatorial.magnitude, item.magnitudeBand)}
            {/* Longer magnitude texts take the position to a second line */}
            {item.magnitudeBand ? <br /> : ' • '}
            {altRounded}° {horizontal.compass}
          </p>
          <AltitudeSparkline curve={curve} width={76} height={24} />
        </div>
      </button>

      <button
        type="button"
        onClick={() => onToggleFavorite(item.id)}
        aria-label={favorite ? `Usuń ${item.name} z ulubionych` : `Dodaj ${item.name} do ulubionych`}
        aria-pressed={favorite}
        className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--g-on-surface-variant)] transition-colors hover:bg-[var(--g-surface-container-highest)] hover:text-[var(--g-on-surface)]"
      >
        <Star
          className={`h-5 w-5 ${
            favorite
              ? 'fill-[var(--g-primary)] text-[var(--g-primary)]'
              : 'text-[var(--g-on-surface-variant)]'
          }`}
        />
      </button>
    </Card>
  );
});
