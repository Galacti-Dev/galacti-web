import type { AltitudePoint } from '../../lib/astro/catalog';
import { formatTime } from '../../lib/format';

interface AltitudeSparklineProps {
  curve: AltitudePoint[];
  width?: number;
  height?: number;
}

export function AltitudeSparkline({
  curve,
  width = 76,
  height = 24,
}: AltitudeSparklineProps) {
  if (curve.length < 2) return null;

  const padX = 2;
  const padY = 3;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  const mapX = (i: number) => padX + (i / (curve.length - 1)) * innerW;
  const mapY = (alt: number) => {
    const clamped = Math.max(-10, Math.min(90, alt));
    return padY + innerH - ((clamped + 10) / 100) * innerH;
  };

  const horizonY = mapY(0);
  const points = curve
    .map((pt, i) => `${mapX(i).toFixed(1)},${mapY(pt.altitudeDeg).toFixed(1)}`)
    .join(' ');

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      aria-hidden="true"
      className="shrink-0 overflow-visible"
    >
      <line
        x1={padX}
        y1={horizonY}
        x2={width - padX}
        y2={horizonY}
        stroke="var(--g-outline-variant)"
        strokeWidth="1"
      />
      <polyline
        fill="none"
        stroke="var(--g-primary)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
    </svg>
  );
}

interface AltitudeChartProps {
  curve: AltitudePoint[];
  now: Date;
  timeZone: string;
  cursorMs?: number | null;
  onCursorChange?: (ms: number) => void;
}

function getFullHourTicks(startMs: number, endMs: number): Date[] {
  const ticks: Date[] = [];
  const hourMs = 3600_000;
  const firstFullHour = Math.ceil(startMs / hourMs) * hourMs;
  const spanHours = (endMs - startMs) / hourMs;
  const stepHours = spanHours > 14 ? 4 : spanHours > 9 ? 3 : 2;

  for (let ms = firstFullHour; ms <= endMs; ms += stepHours * hourMs) {
    ticks.push(new Date(ms));
  }
  return ticks;
}

export function AltitudeChart({
  curve,
  now,
  timeZone,
  cursorMs,
  onCursorChange,
}: AltitudeChartProps) {
  if (curve.length < 2) return null;

  const width = 460;
  const height = 215;
  const padLeft = 34;
  const padRight = 14;
  const padTop = 16;
  const padBottom = 30;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const startMs = curve[0].time.getTime();
  const endMs = curve[curve.length - 1].time.getTime();
  const spanMs = Math.max(1, endMs - startMs);

  const mapX = (ms: number) => padLeft + ((ms - startMs) / spanMs) * innerW;
  const mapY = (alt: number) => {
    const clamped = Math.max(-20, Math.min(90, alt));
    return padTop + innerH - ((clamped + 20) / 110) * innerH;
  };

  const interpolateAlt = (ms: number): number => {
    if (ms <= startMs) return curve[0].altitudeDeg;
    if (ms >= endMs) return curve[curve.length - 1].altitudeDeg;
    for (let i = 0; i < curve.length - 1; i++) {
      const a = curve[i];
      const b = curve[i + 1];
      if (ms >= a.time.getTime() && ms <= b.time.getTime()) {
        const frac = (ms - a.time.getTime()) / Math.max(1, b.time.getTime() - a.time.getTime());
        return a.altitudeDeg + frac * (b.altitudeDeg - a.altitudeDeg);
      }
    }
    return curve[0].altitudeDeg;
  };

  const linePath = curve
    .map(
      (pt, i) =>
        `${i === 0 ? 'M' : 'L'} ${mapX(pt.time.getTime()).toFixed(1)} ${mapY(pt.altitudeDeg).toFixed(1)}`,
    )
    .join(' ');

  const horizonY = mapY(0);
  const nowMs = now.getTime();
  const nowInWindow = nowMs >= startMs && nowMs <= endMs;
  const activeMs =
    cursorMs !== undefined && cursorMs !== null
      ? Math.max(startMs, Math.min(endMs, cursorMs))
      : nowInWindow
        ? nowMs
        : null;

  const yTicks = [0, 30, 60, 90];
  const xTicks = getFullHourTicks(startMs, endMs);

  const handlePointer = (clientX: number, rect: DOMRect) => {
    if (!onCursorChange) return;
    const svgX = ((clientX - rect.left) / Math.max(1, rect.width)) * width;
    const frac = Math.max(0, Math.min(1, (svgX - padLeft) / innerW));
    onCursorChange(startMs + frac * spanMs);
  };

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className={`h-auto w-full ${onCursorChange ? 'cursor-crosshair touch-none select-none' : ''}`}
      role="img"
      aria-label="Wykres wysokości obiektu nad horyzontem"
      onPointerDown={(e) => {
        if (!onCursorChange) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        handlePointer(e.clientX, e.currentTarget.getBoundingClientRect());
      }}
      onPointerMove={(e) => {
        if (!onCursorChange || e.buttons === 0) return;
        handlePointer(e.clientX, e.currentTarget.getBoundingClientRect());
      }}
    >
      {/* Horizontal gridlines */}
      {yTicks.map((deg) => {
        const y = mapY(deg);
        return (
          <g key={deg}>
            <line
              x1={padLeft}
              y1={y}
              x2={width - padRight}
              y2={y}
              stroke={deg === 0 ? 'var(--g-outline)' : 'var(--g-outline-variant)'}
              strokeWidth={deg === 0 ? 1.5 : 1}
              strokeDasharray={deg === 0 ? undefined : '4 4'}
            />
            <text
              x={padLeft - 6}
              y={y + 4}
              textAnchor="end"
              fill="var(--g-on-surface-variant)"
              fontSize="10"
              className="font-mono-tabular"
            >
              {deg}°
            </text>
          </g>
        );
      })}

      {/* Full-hour vertical ticks */}
      {xTicks.map((tick) => {
        const x = mapX(tick.getTime());
        return (
          <g key={tick.getTime()}>
            <line
              x1={x}
              y1={padTop}
              x2={x}
              y2={height - padBottom}
              stroke="var(--g-outline-variant)"
              strokeWidth="0.75"
              strokeDasharray="2 4"
            />
            <text
              x={x}
              y={height - 8}
              textAnchor="middle"
              fill="var(--g-on-surface-variant)"
              fontSize="10"
              className="font-mono-tabular"
            >
              {formatTime(tick, timeZone)}
            </text>
          </g>
        );
      })}

      {/* Active / now vertical cursor */}
      {activeMs !== null && (
        <line
          x1={mapX(activeMs)}
          y1={padTop}
          x2={mapX(activeMs)}
          y2={height - padBottom}
          stroke="var(--g-outline)"
          strokeWidth="1.25"
          strokeDasharray="3 3"
        />
      )}

      {/* Altitude curve */}
      <path
        d={linePath}
        fill="none"
        stroke="var(--g-primary)"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Active / now dot */}
      {activeMs !== null && (
        <circle
          cx={mapX(activeMs)}
          cy={mapY(interpolateAlt(activeMs))}
          r="5"
          fill="var(--g-primary)"
          stroke="var(--g-surface-low)"
          strokeWidth="2"
        />
      )}

      {/* Below-horizon label */}
      <text
        x={width - padRight}
        y={horizonY + 12}
        textAnchor="end"
        fill="var(--g-on-surface-variant)"
        fontSize="9"
        opacity="0.7"
      >
        Horyzont 0°
      </text>
    </svg>
  );
}
