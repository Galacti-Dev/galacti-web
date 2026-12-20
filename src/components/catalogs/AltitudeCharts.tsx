import type { AltitudePoint } from '../../lib/astro/catalog';
import { formatTime } from '../../lib/format';

interface AltitudeSparklineProps {
  curve: AltitudePoint[];
  width?: number;
  height?: number;
}

export function AltitudeSparkline({
  curve,
  width = 88,
  height = 28,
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
}

export function AltitudeChart({ curve, now, timeZone }: AltitudeChartProps) {
  if (curve.length < 2) return null;

  const width = 460;
  const height = 210;
  const padLeft = 34;
  const padRight = 14;
  const padTop = 16;
  const padBottom = 30;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const startMs = curve[0].time.getTime();
  const endMs = curve[curve.length - 1].time.getTime();
  const spanMs = Math.max(1, endMs - startMs);

  const mapX = (t: Date) => padLeft + ((t.getTime() - startMs) / spanMs) * innerW;
  const mapY = (alt: number) => {
    const clamped = Math.max(-20, Math.min(90, alt));
    return padTop + innerH - ((clamped + 20) / 110) * innerH;
  };

  const linePath = curve
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${mapX(pt.time).toFixed(1)} ${mapY(pt.altitudeDeg).toFixed(1)}`)
    .join(' ');

  const horizonY = mapY(0);
  const nowInWindow = now.getTime() >= startMs && now.getTime() <= endMs;
  const nowX = mapX(now);

  // Interpolate altitude at `now` for the marker dot
  let nowAlt = curve[0].altitudeDeg;
  if (nowInWindow) {
    for (let i = 0; i < curve.length - 1; i++) {
      const a = curve[i];
      const b = curve[i + 1];
      if (now.getTime() >= a.time.getTime() && now.getTime() <= b.time.getTime()) {
        const frac =
          (now.getTime() - a.time.getTime()) /
          Math.max(1, b.time.getTime() - a.time.getTime());
        nowAlt = a.altitudeDeg + frac * (b.altitudeDeg - a.altitudeDeg);
        break;
      }
    }
  }

  const yTicks = [0, 30, 60, 90];
  const xTickIndices = [0, Math.floor((curve.length - 1) / 3), Math.floor(((curve.length - 1) * 2) / 3), curve.length - 1];

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="h-auto w-full"
      role="img"
      aria-label="Wykres wysokości obiektu nad horyzontem"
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

      {/* Now vertical marker */}
      {nowInWindow && (
        <line
          x1={nowX}
          y1={padTop}
          x2={nowX}
          y2={height - padBottom}
          stroke="var(--g-outline)"
          strokeWidth="1"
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

      {/* Current position dot */}
      {nowInWindow && (
        <circle
          cx={nowX}
          cy={mapY(nowAlt)}
          r="5"
          fill="var(--g-primary)"
          stroke="var(--g-surface-low)"
          strokeWidth="2"
        />
      )}

      {/* X-axis time labels */}
      {xTickIndices.map((idx) => {
        const pt = curve[idx];
        if (!pt) return null;
        return (
          <text
            key={idx}
            x={mapX(pt.time)}
            y={height - 8}
            textAnchor={
              idx === 0 ? 'start' : idx === curve.length - 1 ? 'end' : 'middle'
            }
            fill="var(--g-on-surface-variant)"
            fontSize="10"
            className="font-mono-tabular"
          >
            {formatTime(pt.time, timeZone)}
          </text>
        );
      })}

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
