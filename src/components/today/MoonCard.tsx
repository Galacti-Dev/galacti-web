import type { MoonInfo } from '../../lib/astro/moon';
import { formatTime } from '../../lib/format';
import { Card } from '../ui/Card';

interface MoonCardProps {
  info: MoonInfo;
  timeZone: string;
}

/**
 * Draws the lunar disc in SVG using the exact lit fraction and waxing/waning side.
 * Uses CSS variables so red-light mode automatically tints the Moon red.
 */
function MoonPhaseSvg({ fraction, isWaxing }: { fraction: number; isWaxing: boolean }) {
  const r = 46;
  const cx = 50;
  const cy = 50;

  // Build lit hemisphere + terminator ellipse path
  // For k = fraction in [0, 1]:
  // terminator x-radius = r * |1 - 2k|
  const k = Math.max(0, Math.min(1, fraction));
  const rx = r * Math.abs(1 - 2 * k);

  let litPath = '';
  if (k <= 0.005) {
    litPath = '';
  } else if (k >= 0.995) {
    litPath = `M ${cx} ${cy - r} A ${r} ${r} 0 1 1 ${cx} ${cy + r} A ${r} ${r} 0 1 1 ${cx} ${cy - r} Z`;
  } else if (isWaxing) {
    // Northern hemisphere: lit on right side when waxing
    const outerSweep = 1; // top -> bottom on right
    const innerSweep = k > 0.5 ? 1 : 0; // bulge left when gibbous, curve right when crescent
    litPath = `M ${cx} ${cy - r} A ${r} ${r} 0 0 ${outerSweep} ${cx} ${cy + r} A ${rx} ${r} 0 0 ${innerSweep} ${cx} ${cy - r} Z`;
  } else {
    // Waning: lit on left side
    const outerSweep = 0; // top -> bottom on left
    const innerSweep = k > 0.5 ? 0 : 1;
    litPath = `M ${cx} ${cy - r} A ${r} ${r} 0 0 ${outerSweep} ${cx} ${cy + r} A ${rx} ${r} 0 0 ${innerSweep} ${cx} ${cy - r} Z`;
  }

  return (
    <svg
      viewBox="0 0 100 100"
      className="h-24 w-24 sm:h-28 sm:w-28"
      role="img"
      aria-label={`Faza Księżyca: ${Math.round(k * 100)}% oświetlenia`}
    >
      <defs>
        <clipPath id="galacti-moon-clip">
          <circle cx={cx} cy={cy} r={r} />
        </clipPath>
      </defs>
      {/* Dark limb base */}
      <circle
        cx={cx}
        cy={cy}
        r={r}
        fill="var(--g-surface-lowest)"
        stroke="var(--g-outline-variant)"
        strokeWidth="1.5"
      />
      {/* Lit surface */}
      {litPath && (
        <g clipPath="url(#galacti-moon-clip)">
          <path d={litPath} fill="var(--g-primary)" />
          {/* Subtle maria spots for authentic look matching 01-dzisiaj.png */}
          <circle cx="64" cy="41" r="6" fill="var(--g-surface-container-highest)" opacity="0.28" />
          <circle cx="71" cy="54" r="3.8" fill="var(--g-surface-container-highest)" opacity="0.24" />
          <circle cx="52" cy="63" r="4.5" fill="var(--g-surface-container-highest)" opacity="0.16" />
        </g>
      )}
    </svg>
  );
}

export function MoonCard({ info, timeZone }: MoonCardProps) {
  return (
    <Card variant="card" className="row-span-2 flex flex-col justify-between p-4 sm:p-5">
      <div>
        <p className="text-[13px] text-[var(--g-on-surface-variant)] sm:text-[14px]">
          Księżyc
        </p>
        <p className="mt-0.5 text-[13px] font-medium leading-snug text-[var(--g-on-surface-variant)] sm:text-[14px]">
          {info.phaseName}
        </p>
      </div>

      <div className="my-4 flex items-center justify-center">
        <MoonPhaseSvg fraction={info.fraction} isWaxing={info.isWaxing} />
      </div>

      <div>
        <p className="text-[38px] font-bold leading-none text-[var(--g-on-surface)] tabular-nums sm:text-[44px]">
          {info.illuminationPct}%
        </p>
        <p className="font-mono-tabular mt-2.5 text-[12px] text-[var(--g-on-surface-variant)]">
          Zachód {formatTime(info.moonset, timeZone)}
        </p>
        <p className="font-mono-tabular text-[12px] text-[var(--g-on-surface-variant)]">
          Wschód {formatTime(info.moonrise, timeZone)}
        </p>
      </div>
    </Card>
  );
}
