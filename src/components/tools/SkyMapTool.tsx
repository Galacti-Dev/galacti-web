import { useQuery } from '@tanstack/react-query';
import {
  ArrowUpRight,
  Compass,
  LineChart,
  RotateCcw,
  Satellite,
  Sparkles,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useLocation } from '../../hooks/useLocation';
import { useNgcForSkyMap } from '../../hooks/useNgcCatalog';
import { useNow } from '../../hooks/useNow';
import { useTheme } from '../../hooks/useTheme';
import { computeDetailedCatalogItem } from '../../lib/astro/catalog';
import { ngcMapMagnitudeLimit, normalizeNgcId } from '../../lib/astro/ngc';
import type { SatellitePass, SatelliteTrajectoryPoint } from '../../lib/astro/satellites';
import {
  clampSkyZoom,
  computeRadiantHorizontal,
  computeSkyScene,
  findMeteorShowerById,
  formatLstHours,
  formatShowerPeakShort,
  formatTimeOffsetLabel,
  getShowerPeakDate,
  hitTestSkyObject,
  magnitudeLimit,
  parseSkyMapParams,
  projectSkyPoint,
  roundToMinuteMs,
  SKY_MAP_SLIDER_MAX_MIN,
  SKY_MAP_SLIDER_MIN_MIN,
  SKY_MAP_ZOOM_MAX,
  SKY_MAP_ZOOM_MIN,
  starLabelLimit,
  type SkyMapObject,
  type SkyPoint2D,
} from '../../lib/astro/skymap';
import {
  loadExtendedStarCatalog,
  type ExtendedStarCatalog,
} from '../../lib/astro/starsExtended';
import { findStation, ISS_NORAD_ID, stationLabel } from '../../lib/astro/stations';
import { formatDateShort, formatTime } from '../../lib/format';
import { stationOrbitsQuery } from '../../lib/queries';
import { OpenNgcCredit } from '../catalogs/OpenNgcCredit';
import { Card } from '../ui/Card';

interface ThemePalette {
  surface: string;
  surfaceLowest: string;
  surfaceCard: string;
  primary: string;
  onPrimary: string;
  onSurface: string;
  onSurfaceVariant: string;
  outline: string;
  outlineVariant: string;
}

interface PlacedRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface ActivePassOverlay {
  pass: SatellitePass;
  trajectory: SatelliteTrajectoryPoint[];
}

function readThemePalette(): ThemePalette {
  const cs = getComputedStyle(document.documentElement);
  const v = (name: string) => cs.getPropertyValue(name).trim();
  return {
    surface: v('--g-surface'),
    surfaceLowest: v('--g-surface-lowest'),
    surfaceCard: v('--g-surface-container'),
    primary: v('--g-primary'),
    onPrimary: v('--g-on-primary'),
    onSurface: v('--g-on-surface'),
    onSurfaceVariant: v('--g-on-surface-variant'),
    outline: v('--g-outline'),
    outlineVariant: v('--g-outline-variant'),
  };
}

function colorWithAlpha(cssColor: string, alpha: number): string {
  const c = cssColor.trim();
  if (c.startsWith('#')) {
    let hex = c.slice(1);
    if (hex.length === 3) {
      hex = hex
        .split('')
        .map((ch) => ch + ch)
        .join('');
    }
    if (hex.length >= 6) {
      const r = parseInt(hex.slice(0, 2), 16);
      const g = parseInt(hex.slice(2, 4), 16);
      const b = parseInt(hex.slice(4, 6), 16);
      if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) {
        return `rgba(${r}, ${g}, ${b}, ${alpha})`;
      }
    }
  }
  const rgbMatch = c.match(/^rgba?\(([^)]+)\)$/i);
  if (rgbMatch) {
    const parts = rgbMatch[1].split(',').map((p) => p.trim());
    if (parts.length >= 3) {
      return `rgba(${parts[0]}, ${parts[1]}, ${parts[2]}, ${alpha})`;
    }
  }
  return c;
}

function rectsOverlap(a: PlacedRect, b: PlacedRect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function isRectInsideCircle(r: PlacedRect, cx: number, cy: number, radius: number): boolean {
  const rSq = radius * radius;
  const corners: Array<[number, number]> = [
    [r.x, r.y],
    [r.x + r.w, r.y],
    [r.x, r.y + r.h],
    [r.x + r.w, r.y + r.h],
  ];
  return corners.every(([x, y]) => {
    const dx = x - cx;
    const dy = y - cy;
    return dx * dx + dy * dy <= rSq;
  });
}

const labelWidthCache = new Map<string, number>();

function getCachedTextWidth(ctx: CanvasRenderingContext2D, font: string, text: string): number {
  const key = `${font}\0${text}`;
  const hit = labelWidthCache.get(key);
  if (hit !== undefined) return hit;
  ctx.font = font;
  const w = ctx.measureText(text).width;
  if (labelWidthCache.size > 600) labelWidthCache.clear();
  labelWidthCache.set(key, w);
  return w;
}

function tryDrawLabel(
  ctx: CanvasRenderingContext2D,
  text: string,
  anchor: SkyPoint2D,
  cx: number,
  cy: number,
  radius: number,
  placed: PlacedRect[],
  options: {
    color: string;
    font: string;
    fontHeightPx: number;
    dotGap?: number;
    centered?: boolean;
    force?: boolean;
  },
) {
  const { color, font, fontHeightPx, dotGap = 7, centered = false, force = false } = options;
  ctx.font = font;
  const w = getCachedTextWidth(ctx, font, text);
  const h = fontHeightPx;
  const safeR = radius - 3;

  const candidates: SkyPoint2D[] = [];
  if (centered) {
    candidates.push({ x: anchor.x - w / 2, y: anchor.y - h / 2 });
  } else {
    const nearRight = anchor.x > cx + radius * 0.4;
    const nearBottom = anchor.y > cy + radius * 0.4;
    const right = { x: anchor.x + dotGap, y: anchor.y - h / 2 };
    const left = { x: anchor.x - dotGap - w, y: anchor.y - h / 2 };
    const top = { x: anchor.x - w / 2, y: anchor.y - dotGap - h };
    const bottom = { x: anchor.x - w / 2, y: anchor.y + dotGap };
    candidates.push(nearRight ? left : right);
    candidates.push(nearBottom ? top : bottom);
    candidates.push(nearRight ? right : left);
    candidates.push(nearBottom ? bottom : top);
  }

  let chosen: PlacedRect | null = null;
  let fallbackInside: PlacedRect | null = null;

  for (const c of candidates) {
    const rect: PlacedRect = { x: c.x, y: c.y, w, h };
    const inside = isRectInsideCircle(rect, cx, cy, safeR);
    if (inside && !fallbackInside) {
      fallbackInside = rect;
    }
    if (!inside) continue;

    const padded: PlacedRect = { x: rect.x - 2, y: rect.y - 2, w: rect.w + 4, h: rect.h + 4 };
    if (!placed.some((p) => rectsOverlap(p, padded))) {
      chosen = rect;
      break;
    }
  }

  const target =
    chosen ??
    (force
      ? (fallbackInside ?? { x: candidates[0].x, y: candidates[0].y, w, h })
      : null);
  if (!target) return;

  placed.push({ x: target.x - 1.5, y: target.y - 1.5, w: target.w + 3, h: target.h + 3 });
  ctx.fillStyle = color;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(text, target.x, target.y);
}

function drawDashedSegment(
  ctx: CanvasRenderingContext2D,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  dash = 5,
  gap = 4,
) {
  ctx.save();
  ctx.setLineDash([dash, gap]);
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(bx, by);
  ctx.stroke();
  ctx.restore();
}

export function SkyMapTool() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { location } = useLocation();
  const { theme } = useTheme();
  const now = useNow(60_000);
  const timeZone = location.timezone ?? 'Europe/Warsaw';

  const parsedParams = useMemo(() => parseSkyMapParams(searchParams), [searchParams]);

  // Anchor time is null in live mode (uses rounded `now`), or fixed epoch ms when launched
  // from a meteor radiant peak or a distant `?t=` parameter (> 12h from now).
  const [anchorTimeMs, setAnchorTimeMs] = useState<number | null>(() => {
    if (parsedParams.radiantId) {
      const shower = findMeteorShowerById(parsedParams.radiantId);
      if (shower) return roundToMinuteMs(getShowerPeakDate(shower, new Date()).getTime());
    }
    if (parsedParams.timeMs !== null) {
      const diffMin = Math.round((parsedParams.timeMs - Date.now()) / 60_000);
      if (Math.abs(diffMin) > SKY_MAP_SLIDER_MAX_MIN) {
        return roundToMinuteMs(parsedParams.timeMs);
      }
    }
    return null;
  });

  const [sliderOffsetMin, setSliderOffsetMin] = useState<number>(() => {
    if (parsedParams.radiantId) return 0;
    if (parsedParams.timeMs !== null) {
      const diffMin = Math.round((parsedParams.timeMs - Date.now()) / 60_000);
      if (Math.abs(diffMin) <= SKY_MAP_SLIDER_MAX_MIN) {
        // Snap to 15-min slider step
        return Math.round(diffMin / 15) * 15;
      }
    }
    return 0;
  });

  const [selectedId, setSelectedId] = useState<string | null>(parsedParams.selectId);
  const [showConstellations, setShowConstellations] = useState(true);
  const [showDso, setShowDso] = useState(true);
  const [activePassId, setActivePassId] = useState<string | null>(parsedParams.passId);
  const [activeRadiantId, setActiveRadiantId] = useState<string | null>(parsedParams.radiantId);

  // Camera gesture state
  const [zoom, setZoom] = useState(1);
  const [rotationRad, setRotationRad] = useState(0);
  const [pan, setPan] = useState<SkyPoint2D>({ x: 0, y: 0 });
  const [canvasSize, setCanvasSize] = useState({ width: 0, height: 0 });

  // Sync URL param updates when navigating between deep links while mounted
  const lastSearchRef = useRef(searchParams.toString());
  useEffect(() => {
    const current = searchParams.toString();
    if (current === lastSearchRef.current) return;
    lastSearchRef.current = current;

    setSelectedId(parsedParams.selectId);
    setActivePassId(parsedParams.passId);
    setActiveRadiantId(parsedParams.radiantId);

    if (parsedParams.radiantId) {
      const shower = findMeteorShowerById(parsedParams.radiantId);
      if (shower) {
        setAnchorTimeMs(roundToMinuteMs(getShowerPeakDate(shower, new Date()).getTime()));
        setSliderOffsetMin(0);
      }
    } else if (parsedParams.timeMs !== null) {
      const diffMin = Math.round((parsedParams.timeMs - Date.now()) / 60_000);
      if (Math.abs(diffMin) <= SKY_MAP_SLIDER_MAX_MIN) {
        setAnchorTimeMs(null);
        setSliderOffsetMin(Math.round(diffMin / 15) * 15);
      } else {
        setAnchorTimeMs(roundToMinuteMs(parsedParams.timeMs));
        setSliderOffsetMin(0);
      }
    }
  }, [searchParams, parsedParams]);

  const baseTimeMs = anchorTimeMs ?? roundToMinuteMs(now.getTime());
  const displayTimeMs = roundToMinuteMs(baseTimeMs + sliderOffsetMin * 60_000);
  const displayTime = useMemo(() => new Date(displayTimeMs), [displayTimeMs]);

  const activeShower = useMemo(
    () => findMeteorShowerById(activeRadiantId),
    [activeRadiantId],
  );

  // Lazy orbit fetch only when a pass overlay is explicitly requested via `?pass=`
  const { data: orbits } = useQuery({
    ...stationOrbitsQuery,
    enabled: Boolean(activePassId),
  });
  const passSatId = parsedParams.satId ?? ISS_NORAD_ID;
  const orbit = useMemo(() => orbits && findStation(orbits, passSatId), [orbits, passSatId]);
  const passLabel = stationLabel(passSatId, orbit?.name ?? `NORAD ${passSatId}`);

  const [passOverlay, setPassOverlay] = useState<ActivePassOverlay | null>(null);
  useEffect(() => {
    if (!activePassId || !orbit) {
      setPassOverlay(null);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const mod = await import('../../lib/astro/satellites');
        const targetMs =
          parsedParams.timeMs ??
          (/^\d+$/.test(activePassId) ? Number(activePassId) : displayTimeMs);
        // Search around targetMs (start 24h earlier or 1h earlier for accuracy)
        const searchStart = new Date(targetMs - 2 * 3600_000);
        const passes = mod.predictSatellitePasses(
          orbit,
          location.lat,
          location.lon,
          searchStart,
          4,
          10,
          15,
          -6,
          true,
        );
        // Find closest pass by culmination time, or fallback to trajectory window around targetMs
        const matched =
          passes.length > 0
            ? [...passes].sort(
                (a, b) =>
                  Math.abs(a.maxTime.getTime() - targetMs) -
                  Math.abs(b.maxTime.getTime() - targetMs),
              )[0]
            : null;

        const usePass: SatellitePass =
          matched && Math.abs(matched.maxTime.getTime() - targetMs) <= 20 * 60_000
            ? matched
            : {
                noradId: passSatId,
                name: orbit.name,
                startTime: new Date(targetMs - 5 * 60_000),
                maxTime: new Date(targetMs),
                endTime: new Date(targetMs + 5 * 60_000),
                maxElevationDeg: 0,
                startAzimuthDeg: 0,
                maxAzimuthDeg: 0,
                endAzimuthDeg: 0,
                durationSec: 600,
                approxMagnitude: null,
                sunAltitudeDeg: -10,
              };

        // Pad arc slightly so shadow entry/exit is visible on the sky dome
        const trajStart = new Date(usePass.startTime.getTime() - 2 * 60_000);
        const trajEnd = new Date(usePass.endTime.getTime() + 3 * 60_000);
        const trajectory = mod.computePassTrajectory(
          orbit,
          trajStart,
          trajEnd,
          location.lat,
          location.lon,
          15,
        );

        if (trajectory.length >= 2) {
          const peakPt = trajectory.reduce(
            (best, pt) => (pt.altitudeDeg > best.altitudeDeg ? pt : best),
            trajectory[0],
          );
          if (usePass.maxElevationDeg === 0) {
            usePass.maxElevationDeg = Math.round(peakPt.altitudeDeg);
            usePass.maxTime = peakPt.time;
            usePass.startTime = trajectory[0].time;
            usePass.endTime = trajectory[trajectory.length - 1].time;
          }
        }

        if (!cancelled && trajectory.length >= 2) {
          setPassOverlay({ pass: usePass, trajectory });
        } else if (!cancelled) {
          setPassOverlay(null);
        }
      } catch {
        if (!cancelled) setPassOverlay(null);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [activePassId, orbit, passSatId, parsedParams.timeMs, displayTimeMs, location.lat, location.lon]);

  // Lazily load extended star & 88-constellation catalog chunk (shows 61 built-in stars meanwhile)
  const [extendedCatalog, setExtendedCatalog] = useState<ExtendedStarCatalog | null>(null);
  useEffect(() => {
    let active = true;
    loadExtendedStarCatalog()
      .then((cat) => {
        if (active) setExtendedCatalog(cat);
      })
      .catch(() => {
        // Fallback to built-in 61-star catalog gracefully
      });
    return () => {
      active = false;
    };
  }, []);

  // NGC/IC objects appear in steps while zooming in; a selected one stays visible at any zoom
  const ngcMagLimit = ngcMapMagnitudeLimit(zoom);
  const selectedNgcId = normalizeNgcId(selectedId);
  const ngcItems = useNgcForSkyMap(showDso && (ngcMagLimit !== null || selectedNgcId !== null));
  const extraDso = useMemo(
    () =>
      ngcItems.filter(
        (item) =>
          item.id === selectedNgcId || (ngcMagLimit !== null && item.magnitude <= ngcMagLimit),
      ),
    [ngcItems, ngcMagLimit, selectedNgcId],
  );

  // Compute star, constellation, ecliptic, and object positions ONLY when time/location/showDso/catalog changes
  const scene = useMemo(
    () =>
      computeSkyScene(displayTime, location.lat, location.lon, {
        showDso,
        starCatalog: extendedCatalog,
        extraDso,
      }),
    [displayTime, location.lat, location.lon, showDso, extendedCatalog, extraDso],
  );

  const radiantCoords = useMemo(
    () =>
      activeShower
        ? computeRadiantHorizontal(activeShower, displayTime, location.lat, location.lon)
        : null,
    [activeShower, displayTime, location.lat, location.lon],
  );

  const selectedObject = useMemo(
    () => scene.objects.find((o) => o.id === selectedId) ?? null,
    [scene.objects, selectedId],
  );

  const selectedDetail = useMemo(() => {
    if (!selectedObject?.catalogItem) return null;
    return computeDetailedCatalogItem(
      selectedObject.catalogItem,
      displayTime,
      location.lat,
      location.lon,
    );
  }, [selectedObject, displayTime, location.lat, location.lon]);

  // Keep projected objects ref synced for accurate tap hit-testing
  const projectedObjectsRef = useRef<Array<{ obj: SkyMapObject; point: SkyPoint2D }>>([]);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);

  // Measure canvas container via ResizeObserver
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      const w = Math.floor(rect.width);
      const h = Math.floor(rect.height);
      setCanvasSize((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Read theme CSS tokens reliably whenever data-theme changes (avoids reading stale styles before ThemeProvider's effect runs)
  const [palette, setPalette] = useState<ThemePalette>(() => readThemePalette());
  useEffect(() => {
    const sync = () => setPalette(readThemePalette());
    sync();
    const mo = new MutationObserver(sync);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => mo.disconnect();
  }, [theme]);

  // Render Canvas strictly on change via requestAnimationFrame (zero idle loop)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || canvasSize.width < 10 || canvasSize.height < 10) return;

    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = canvasSize.width;
      const height = canvasSize.height;

      if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const cx = width / 2 + pan.x;
      const cy = height / 2 + pan.y;
      const radius = Math.min(width, height) * 0.42 * zoom;

      // 1. Sky dome background & horizon ring
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fillStyle = palette.surface;
      ctx.fill();
      ctx.strokeStyle = palette.outline;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // 2. Compass labels around horizon (N, NE, E, SE, S, SW, W, NW)
      const compass: Array<[number, string, boolean]> = [
        [0, 'N', true],
        [45, 'NE', false],
        [90, 'E', true],
        [135, 'SE', false],
        [180, 'S', true],
        [225, 'SW', false],
        [270, 'W', true],
        [315, 'NW', false],
      ];
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const [azDeg, label, cardinal] of compass) {
        const angle = -Math.PI / 2 - (azDeg * Math.PI) / 180 + rotationRad;
        const lr = radius + 16;
        ctx.font = cardinal
          ? '700 12px "Plus Jakarta Sans", system-ui, sans-serif'
          : '500 10px "Plus Jakarta Sans", system-ui, sans-serif';
        ctx.fillStyle = cardinal ? palette.primary : palette.onSurfaceVariant;
        ctx.fillText(label, cx + lr * Math.cos(angle), cy + lr * Math.sin(angle));
      }

      // Clip interior elements to sky dome
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.clip();

      // 3. Altitude grid circles (30°, 60°) + zenith cross
      ctx.strokeStyle = colorWithAlpha(palette.outlineVariant, 0.7);
      ctx.lineWidth = 1;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.font = '500 9px "JetBrains Mono", ui-monospace, monospace';
      for (const altDeg of [30, 60]) {
        const r = radius * Math.tan((((90 - altDeg) / 2) * Math.PI) / 180);
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = colorWithAlpha(palette.onSurfaceVariant, 0.6);
        ctx.fillText(`${altDeg}°`, cx + 4, cy - r + 2);
      }
      ctx.beginPath();
      ctx.moveTo(cx - 5, cy);
      ctx.lineTo(cx + 5, cy);
      ctx.moveTo(cx, cy - 5);
      ctx.lineTo(cx, cy + 5);
      ctx.stroke();

      // 4. Live Ecliptic line
      ctx.strokeStyle = colorWithAlpha(palette.onSurfaceVariant, 0.38);
      ctx.lineWidth = 1.2;
      let prevEcl: SkyPoint2D | null = null;
      ctx.beginPath();
      for (const ptCoords of scene.eclipticPoints) {
        if (ptCoords.altitudeDeg >= 0) {
          const pt = projectSkyPoint(ptCoords, cx, cy, radius, rotationRad);
          if (prevEcl && Math.hypot(pt.x - prevEcl.x, pt.y - prevEcl.y) < radius * 0.4) {
            ctx.moveTo(prevEcl.x, prevEcl.y);
            ctx.lineTo(pt.x, pt.y);
          }
          prevEcl = pt;
        } else {
          prevEcl = null;
        }
      }
      ctx.stroke();

      // 5. Filter & project visible stars once per frame (skip below horizon & fainter than magnitudeLimit)
      const magLim = magnitudeLimit(zoom);
      const starPos: Record<string, SkyPoint2D> = {};
      // 6 discrete radius buckets => only 6 ctx.fill() calls for thousands of stars!
      const STAR_BUCKET_RADII = [0.85, 1.15, 1.5, 1.95, 2.6, 3.6];
      const buckets: Array<Array<[number, number]>> = [[], [], [], [], [], []];

      for (const s of scene.stars) {
        if (s.altitudeDeg < 0) continue;
        const withinMag = s.magnitude <= magLim;
        const neededForLine = showConstellations && s.isLineStar;
        if (!withinMag && !neededForLine) continue;

        const pt = projectSkyPoint(s, cx, cy, radius, rotationRad);
        starPos[s.id] = pt;

        // Rough viewport cull when zoomed in
        if (pt.x < -8 || pt.x > width + 8 || pt.y < -8 || pt.y > height + 8) continue;

        const rawR = Math.max(0.85, Math.min(3.8, 3.1 - s.magnitude * 0.5));
        let bIdx = 0;
        if (rawR >= 3.0) bIdx = 5;
        else if (rawR >= 2.25) bIdx = 4;
        else if (rawR >= 1.72) bIdx = 3;
        else if (rawR >= 1.32) bIdx = 2;
        else if (rawR >= 1.0) bIdx = 1;
        buckets[bIdx].push([pt.x, pt.y]);
      }

      // 6. Constellation stick lines batched into 2 stroke calls (priority 9 vs remaining 79)
      const conLabels: Array<{ text: string; pt: SkyPoint2D; priority: boolean; rank: number }> = [];
      if (showConstellations) {
        const prioSegs: Array<[SkyPoint2D, SkyPoint2D]> = [];
        const otherSegs: Array<[SkyPoint2D, SkyPoint2D]> = [];
        for (const con of scene.constellations) {
          const target = con.priority ? prioSegs : otherSegs;
          for (const [aId, bId] of con.segments) {
            const p1 = starPos[aId];
            const p2 = starPos[bId];
            if (p1 && p2) target.push([p1, p2]);
          }
        }

        if (otherSegs.length > 0) {
          ctx.strokeStyle = colorWithAlpha(palette.onSurfaceVariant, 0.22);
          ctx.lineWidth = 0.85;
          ctx.beginPath();
          for (const [p1, p2] of otherSegs) {
            ctx.moveTo(p1.x, p1.y);
            ctx.lineTo(p2.x, p2.y);
          }
          ctx.stroke();
        }

        if (prioSegs.length > 0) {
          ctx.strokeStyle = colorWithAlpha(palette.onSurfaceVariant, 0.42);
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          for (const [p1, p2] of prioSegs) {
            ctx.moveTo(p1.x, p1.y);
            ctx.lineTo(p2.x, p2.y);
          }
          ctx.stroke();
        }

        for (const cl of scene.constellationLabels) {
          if (cl.altitudeDeg >= 8) {
            conLabels.push({
              text: cl.nameUpper,
              pt: projectSkyPoint(cl, cx, cy, radius, rotationRad),
              priority: cl.priority,
              rank: cl.rank,
            });
          }
        }
        // Priority constellations first, then rank 1 -> 2 -> 3
        conLabels.sort((a, b) => {
          if (a.priority !== b.priority) return a.priority ? -1 : 1;
          return a.rank - b.rank;
        });
      }

      // 7. Stars drawn in 6 batched paths (brighter buckets full opacity, faintest slightly dimmer)
      for (let b = 0; b < buckets.length; b++) {
        const pts = buckets[b];
        if (pts.length === 0) continue;
        const r = STAR_BUCKET_RADII[b];
        ctx.fillStyle =
          b === 0
            ? colorWithAlpha(palette.onSurface, 0.55)
            : b === 1
              ? colorWithAlpha(palette.onSurface, 0.78)
              : palette.onSurface;
        ctx.beginPath();
        for (let i = 0; i < pts.length; i++) {
          const x = pts[i][0];
          const y = pts[i][1];
          ctx.moveTo(x + r, y);
          ctx.arc(x, y, r, 0, Math.PI * 2);
        }
        ctx.fill();
      }

      // 8. Objects (Sun, Moon, Planets, DSOs)
      const projectedObjects: Array<{ obj: SkyMapObject; point: SkyPoint2D }> = [];
      for (const obj of scene.objects) {
        const pt = projectSkyPoint(obj, cx, cy, radius, rotationRad);
        projectedObjects.push({ obj, point: pt });

        if (obj.id === selectedId) {
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 13, 0, Math.PI * 2);
          ctx.strokeStyle = palette.primary;
          ctx.lineWidth = 1.8;
          ctx.stroke();
        }

        if (obj.kind === 'sun') {
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 7, 0, Math.PI * 2);
          ctx.fillStyle = palette.primary;
          ctx.fill();
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 10, 0, Math.PI * 2);
          ctx.strokeStyle = colorWithAlpha(palette.primary, 0.45);
          ctx.lineWidth = 1.5;
          ctx.stroke();
        } else if (obj.kind === 'moon') {
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 6.5, 0, Math.PI * 2);
          ctx.fillStyle = palette.primary;
          ctx.fill();
        } else if (obj.kind === 'planet') {
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 4.5, 0, Math.PI * 2);
          ctx.fillStyle = palette.primary;
          ctx.fill();
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 7.5, 0, Math.PI * 2);
          ctx.strokeStyle = colorWithAlpha(palette.primary, 0.6);
          ctx.lineWidth = 1.3;
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.ellipse(pt.x, pt.y, 5, 3.5, 0, 0, Math.PI * 2);
          ctx.strokeStyle = colorWithAlpha(palette.onSurface, 0.78);
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
      }
      projectedObjectsRef.current = projectedObjects;

      // 8b. Priority-ordered non-overlapping labels (Selected > Solar System > DSO > Stars > Constellations)
      // Reserve dot footprints around every object so constellation labels never cover object markers.
      const placed: PlacedRect[] = [];
      for (const entry of projectedObjects) {
        const pad = entry.obj.kind === 'dso' ? 8 : 10;
        placed.push({
          x: entry.point.x - pad,
          y: entry.point.y - pad,
          w: pad * 2,
          h: pad * 2,
        });
      }

      const solarSystemEntries = projectedObjects
        .filter((e) => e.obj.kind !== 'dso')
        .sort((a, b) => {
          const aSel = a.obj.id === selectedId ? 0 : 1;
          const bSel = b.obj.id === selectedId ? 0 : 1;
          if (aSel !== bSel) return aSel - bSel;
          return a.obj.magnitude - b.obj.magnitude;
        });

      for (const entry of solarSystemEntries) {
        tryDrawLabel(ctx, entry.obj.label, entry.point, cx, cy, radius, placed, {
          color: palette.primary,
          font: '700 10px "Plus Jakarta Sans", system-ui, sans-serif',
          fontHeightPx: 12,
          dotGap: entry.obj.kind === 'sun' ? 11 : 9,
          force:
            entry.obj.id === selectedId ||
            entry.obj.kind === 'sun' ||
            entry.obj.kind === 'moon',
        });
      }

      for (const entry of projectedObjects) {
        if (entry.obj.kind !== 'dso') continue;
        tryDrawLabel(ctx, entry.obj.id, entry.point, cx, cy, radius, placed, {
          color: colorWithAlpha(palette.onSurface, 0.85),
          font: '600 9px "JetBrains Mono", ui-monospace, monospace',
          fontHeightPx: 11,
          // Zoomed in, the label has to clear the 8 px footprint reserved around the object
          dotGap: zoom >= 2 ? 11 : 7,
          force: entry.obj.id === selectedId,
        });
      }

      // Named stars: priority app stars first, then brightest named stars up to starLabelLimit(zoom)
      if (zoom >= 0.95) {
        const labelCap = starLabelLimit(zoom);
        const candidates = scene.stars
          .filter((s) => s.isNamed && s.name && starPos[s.id] && s.magnitude <= magLim)
          .sort((a, b) => {
            if (a.showLabel !== b.showLabel) return a.showLabel ? -1 : 1;
            return a.magnitude - b.magnitude;
          })
          .slice(0, labelCap);
        for (const s of candidates) {
          tryDrawLabel(ctx, s.name, starPos[s.id], cx, cy, radius, placed, {
            color: colorWithAlpha(palette.onSurfaceVariant, 0.88),
            font: '500 9px "Plus Jakarta Sans", system-ui, sans-serif',
            fontHeightPx: 11,
            dotGap: 6,
          });
        }
      }

      // Constellation names: STRICTLY LOWEST PRIORITY — drawn only if zero collision with objects, stars, or other labels
      for (const cl of conLabels) {
        tryDrawLabel(ctx, cl.text, cl.pt, cx, cy, radius, placed, {
          color: colorWithAlpha(palette.onSurfaceVariant, cl.priority ? 0.56 : 0.42),
          font: cl.priority
            ? '600 8.5px "Plus Jakarta Sans", system-ui, sans-serif'
            : '500 8px "Plus Jakarta Sans", system-ui, sans-serif',
          fontHeightPx: 10,
          centered: true,
          force: false,
        });
      }

      // 9. Optional Satellite Pass Trajectory
      if (passOverlay && passOverlay.trajectory.length >= 2) {
        const pts = passOverlay.trajectory;
        let peakPos: SkyPoint2D | null = null;
        let peakAlt = -90;
        let shadowEntryPos: SkyPoint2D | null = null;

        for (let i = 0; i < pts.length - 1; i++) {
          const a = pts[i];
          const b = pts[i + 1];
          const oa = projectSkyPoint(a, cx, cy, radius, rotationRad);
          const ob = projectSkyPoint(b, cx, cy, radius, rotationRad);

          if (a.altitudeDeg > peakAlt) {
            peakAlt = a.altitudeDeg;
            peakPos = oa;
          }
          if (!shadowEntryPos && a.isSunlit && !b.isSunlit) {
            shadowEntryPos = ob;
          }

          if (a.isSunlit && b.isSunlit) {
            ctx.strokeStyle = palette.primary;
            ctx.lineWidth = 2.5;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(oa.x, oa.y);
            ctx.lineTo(ob.x, ob.y);
            ctx.stroke();
          } else {
            ctx.strokeStyle = colorWithAlpha(palette.onSurfaceVariant, 0.78);
            ctx.lineWidth = 1.8;
            ctx.lineCap = 'round';
            drawDashedSegment(ctx, oa.x, oa.y, ob.x, ob.y);
          }
        }

        // Start marker
        const startPos = projectSkyPoint(pts[0], cx, cy, radius, rotationRad);
        ctx.beginPath();
        ctx.arc(startPos.x, startPos.y, 4, 0, Math.PI * 2);
        ctx.fillStyle = palette.primary;
        ctx.fill();
        ctx.font = '700 9.5px "JetBrains Mono", ui-monospace, monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillStyle = palette.primary;
        ctx.fillText(
          `${passLabel} ${formatTime(passOverlay.pass.startTime, timeZone)}`,
          startPos.x + 6,
          startPos.y - 12,
        );

        // Peak culmination marker
        if (peakPos) {
          ctx.beginPath();
          ctx.arc(peakPos.x, peakPos.y, 5, 0, Math.PI * 2);
          ctx.fillStyle = palette.primary;
          ctx.fill();
          ctx.beginPath();
          ctx.arc(peakPos.x, peakPos.y, 8.5, 0, Math.PI * 2);
          ctx.strokeStyle = colorWithAlpha(palette.primary, 0.45);
          ctx.lineWidth = 1.4;
          ctx.stroke();
          ctx.fillStyle = palette.primary;
          ctx.fillText(
            `MAX ${Math.round(passOverlay.pass.maxElevationDeg || peakAlt)}°`,
            peakPos.x + 8,
            peakPos.y - 6,
          );
        }

        // Shadow entry marker
        if (shadowEntryPos) {
          ctx.beginPath();
          ctx.arc(shadowEntryPos.x, shadowEntryPos.y, 3.5, 0, Math.PI * 2);
          ctx.fillStyle = palette.onSurfaceVariant;
          ctx.fill();
          ctx.fillStyle = palette.onSurfaceVariant;
          ctx.font = '700 9px "Plus Jakarta Sans", system-ui, sans-serif';
          ctx.fillText('CIEŃ', shadowEntryPos.x + 6, shadowEntryPos.y + 2);
        }
      }

      // 9b. Optional Meteor Shower Radiant Burst Marker
      if (activeShower && radiantCoords && radiantCoords.altitudeDeg >= 0) {
        const rPos = projectSkyPoint(radiantCoords, cx, cy, radius, rotationRad);
        ctx.strokeStyle = palette.primary;
        ctx.lineWidth = 1.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (let k = 0; k < 8; k++) {
          const a = (k * Math.PI) / 4;
          ctx.moveTo(rPos.x + 5 * Math.cos(a), rPos.y + 5 * Math.sin(a));
          ctx.lineTo(rPos.x + 14 * Math.cos(a), rPos.y + 14 * Math.sin(a));
        }
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(rPos.x, rPos.y, 3.2, 0, Math.PI * 2);
        ctx.stroke();

        ctx.font = '700 10px "Plus Jakarta Sans", system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillStyle = palette.primary;
        ctx.fillText(
          `RADIANT • ${activeShower.namePl}`,
          rPos.x + 16,
          rPos.y - 6,
        );
      }

      ctx.restore();
    });

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [
    canvasSize,
    scene,
    palette,
    zoom,
    rotationRad,
    pan,
    showConstellations,
    selectedId,
    passOverlay,
    activeShower,
    radiantCoords,
    timeZone,
  ]);

  // Pointer Events gestures: 1-pointer pan/tap, 2-pointer pinch-zoom & rotate
  const pointersRef = useRef<Map<number, SkyPoint2D>>(new Map());
  const gestureRef = useRef<{
    startDist: number;
    startAngle: number;
    startZoom: number;
    startRotation: number;
    lastMid: SkyPoint2D;
    downPos: SkyPoint2D;
    moved: boolean;
  } | null>(null);

  const getLocalPoint = (e: React.PointerEvent<HTMLCanvasElement>): SkyPoint2D => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getLocalPoint(e);
    pointersRef.current.set(e.pointerId, pt);
    const pts = Array.from(pointersRef.current.values());

    if (pts.length === 1) {
      gestureRef.current = {
        startDist: 0,
        startAngle: 0,
        startZoom: zoom,
        startRotation: rotationRad,
        lastMid: pt,
        downPos: pt,
        moved: false,
      };
    } else if (pts.length === 2) {
      const dx = pts[1].x - pts[0].x;
      const dy = pts[1].y - pts[0].y;
      gestureRef.current = {
        startDist: Math.hypot(dx, dy) || 1,
        startAngle: Math.atan2(dy, dx),
        startZoom: zoom,
        startRotation: rotationRad,
        lastMid: { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 },
        downPos: pt,
        moved: true,
      };
    }
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!pointersRef.current.has(e.pointerId) || !gestureRef.current) return;
    const pt = getLocalPoint(e);
    pointersRef.current.set(e.pointerId, pt);
    const pts = Array.from(pointersRef.current.values());
    const g = gestureRef.current;

    if (pts.length === 1) {
      const dx = pt.x - g.lastMid.x;
      const dy = pt.y - g.lastMid.y;
      if (Math.hypot(pt.x - g.downPos.x, pt.y - g.downPos.y) > 6) {
        g.moved = true;
      }
      if (g.moved) {
        setPan((prev) => ({ x: prev.x + dx, y: prev.y + dy }));
      }
      g.lastMid = pt;
    } else if (pts.length >= 2) {
      const dx = pts[1].x - pts[0].x;
      const dy = pts[1].y - pts[0].y;
      const dist = Math.hypot(dx, dy) || 1;
      const angle = Math.atan2(dy, dx);
      const mid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };

      setZoom(clampSkyZoom(g.startZoom * (dist / g.startDist)));
      setRotationRad(g.startRotation + (angle - g.startAngle));
      setPan((prev) => ({ x: prev.x + (mid.x - g.lastMid.x), y: prev.y + (mid.y - g.lastMid.y) }));
      g.lastMid = mid;
      g.moved = true;
    }
  };

  const onPointerUpOrCancel = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getLocalPoint(e);
    const wasSingleTap =
      pointersRef.current.size === 1 && gestureRef.current && !gestureRef.current.moved;
    pointersRef.current.delete(e.pointerId);

    if (wasSingleTap) {
      const hit = hitTestSkyObject(projectedObjectsRef.current, pt.x, pt.y);
      setSelectedId(hit ? hit.id : null);
    }

    if (pointersRef.current.size === 0) {
      gestureRef.current = null;
    } else if (pointersRef.current.size === 1 && gestureRef.current) {
      const remaining = Array.from(pointersRef.current.values())[0];
      gestureRef.current.lastMid = remaining;
      gestureRef.current.downPos = remaining;
      gestureRef.current.moved = true;
    }
  };

  // Attach non-passive wheel listener for smooth zoom without scrolling the page
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.12 : 0.89;
      setZoom((prev) => clampSkyZoom(prev * factor));
    };
    canvas.addEventListener('wheel', handleWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', handleWheel);
  }, []);

  const resetView = useCallback(() => {
    setZoom(1);
    setRotationRad(0);
    setPan({ x: 0, y: 0 });
  }, []);

  const resetToLive = useCallback(() => {
    setAnchorTimeMs(null);
    setSliderOffsetMin(0);
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.delete('t');
      next.delete('radiant');
      return next;
    }, { replace: true });
    setActiveRadiantId(null);
  }, [setSearchParams]);

  const dismissPass = useCallback(() => {
    setActivePassId(null);
    setPassOverlay(null);
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.delete('pass');
      next.delete('sat');
      return next;
    }, { replace: true });
  }, [setSearchParams]);

  const dismissRadiant = useCallback(() => {
    setActiveRadiantId(null);
    setAnchorTimeMs(null);
    setSliderOffsetMin(0);
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.delete('radiant');
      return next;
    }, { replace: true });
  }, [setSearchParams]);

  const sortedVisibleObjects = useMemo(() => {
    const kindOrder: Record<SkyMapObject['kind'], number> = {
      sun: 0,
      moon: 1,
      planet: 2,
      dso: 3,
    };
    return [...scene.objects].sort((a, b) => {
      if (kindOrder[a.kind] !== kindOrder[b.kind]) return kindOrder[a.kind] - kindOrder[b.kind];
      return b.altitudeDeg - a.altitudeDeg;
    });
  }, [scene.objects]);

  const isLive = anchorTimeMs === null && sliderOffsetMin === 0;
  const hudTimeLabel =
    anchorTimeMs !== null
      ? formatDateShort(displayTime, timeZone)
      : `${formatTime(displayTime, timeZone)} • ${formatTimeOffsetLabel(sliderOffsetMin)}`;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_320px]">
        {/* Left/Main: Interactive Sky Canvas */}
        <div className="flex flex-col gap-3">
          <Card variant="hero" className="overflow-hidden p-0">
            {/* Top HUD header bar (non-overlapping on mobile & desktop) */}
            <div className="flex flex-col gap-2 border-b border-[var(--g-outline-variant)] bg-[var(--g-surface-container)] px-3.5 py-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 rounded-full bg-[var(--g-surface-container-high)] px-3 py-1 text-[11.5px] font-semibold text-[var(--g-on-surface)]">
                  <span className="font-mono-tabular">{hudTimeLabel}</span>
                  <span className="text-[var(--g-on-surface-variant)]">•</span>
                  <span className="font-mono-tabular text-[var(--g-on-surface-variant)]">
                    LST {formatLstHours(scene.lstHours)}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={resetView}
                  aria-label="Resetuj widok mapy nieba"
                  className="flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-[var(--g-outline-variant)] bg-[var(--g-surface-container-high)] px-3 text-[11.5px] font-semibold text-[var(--g-on-surface)] transition-colors hover:bg-[var(--g-surface-container-highest)]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Resetuj widok</span>
                </button>
              </div>

              {/* Active overlay pills (Station Pass / Meteor Shower Radiant) */}
              {(activePassId || activeShower) && (
                <div className="flex flex-wrap gap-2">
                  {activePassId && (
                    <div className="flex items-center gap-2 rounded-full border border-[var(--g-outline)] bg-[var(--g-surface-container-high)] px-3 py-1 text-[11.5px] font-semibold text-[var(--g-on-surface)]">
                      <Satellite className="h-3.5 w-3.5 text-[var(--g-primary)]" />
                      <span className="font-mono-tabular">
                        {passOverlay
                          ? `Tor ${passLabel} • MAX ${Math.round(passOverlay.pass.maxElevationDeg)}° (${formatTime(passOverlay.pass.maxTime, timeZone)})`
                          : `Tor ${passLabel} • ${orbits && !orbit ? 'brak orbity' : 'ładowanie orbity…'}`}
                      </span>
                      <button
                        type="button"
                        onClick={dismissPass}
                        aria-label={`Ukryj tor ${passLabel}`}
                        className="cursor-pointer rounded-full p-0.5 hover:bg-[var(--g-surface-container-highest)]"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}

                  {activeShower && (
                    <div className="flex items-center gap-2 rounded-full border border-[var(--g-outline)] bg-[var(--g-surface-container-high)] px-3 py-1 text-[11.5px] font-semibold text-[var(--g-on-surface)]">
                      <Sparkles className="h-3.5 w-3.5 text-[var(--g-primary)]" />
                      <span>
                        Radiant: {activeShower.namePl}, {formatShowerPeakShort(activeShower)}
                      </span>
                      <button
                        type="button"
                        onClick={dismissRadiant}
                        aria-label="Ukryj radiant roju"
                        className="cursor-pointer rounded-full p-0.5 hover:bg-[var(--g-surface-container-highest)]"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Canvas Dome Container */}
            <div
              ref={containerRef}
              className="relative h-[355px] w-full bg-[var(--g-surface-lowest)] sm:h-[490px] lg:h-[560px]"
            >
              <canvas
                ref={canvasRef}
                role="img"
                data-star-count={scene.stars.length}
                data-constellation-count={scene.constellations.length}
                data-ngc-count={extraDso.length}
                data-mag-limit={magnitudeLimit(zoom).toFixed(2)}
                aria-label={`Interaktywna mapa nieba nad ${location.name} o godzinie ${formatTime(displayTime, timeZone)}`}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUpOrCancel}
                onPointerCancel={onPointerUpOrCancel}
                className="block h-full w-full cursor-grab touch-none active:cursor-grabbing"
              />
            </div>

            {/* Selected Object Floating Bottom Panel */}
            {selectedObject && (
              <div className="border-t border-[var(--g-outline-variant)] bg-[var(--g-surface-container)] p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="text-[16px] font-bold text-[var(--g-on-surface)]">
                      {selectedObject.label}
                    </h2>
                    <p className="mt-0.5 text-[12.5px] text-[var(--g-on-surface-variant)]">
                      {selectedObject.subtitle}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedId(null)}
                    aria-label="Zamknij szczegóły obiektu"
                    className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[var(--g-surface-container-high)] text-[var(--g-on-surface)] hover:bg-[var(--g-surface-container-highest)]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2 text-[12px] sm:grid-cols-4">
                  <div className="rounded-[12px] bg-[var(--g-surface-container-high)] px-3 py-2">
                    <p className="text-[10.5px] text-[var(--g-on-surface-variant)]">Wysokość</p>
                    <p className="font-mono-tabular font-semibold text-[var(--g-on-surface)]">
                      {Math.round(selectedObject.altitudeDeg)}°
                    </p>
                  </div>
                  <div className="rounded-[12px] bg-[var(--g-surface-container-high)] px-3 py-2">
                    <p className="text-[10.5px] text-[var(--g-on-surface-variant)]">Azymut</p>
                    <p className="font-mono-tabular truncate font-semibold text-[var(--g-on-surface)]">
                      {Math.round(selectedObject.azimuthDeg)}° {selectedObject.compass}
                    </p>
                  </div>
                  <div className="rounded-[12px] bg-[var(--g-surface-container-high)] px-3 py-2">
                    <p className="text-[10.5px] text-[var(--g-on-surface-variant)]">Jasność</p>
                    <p className="font-mono-tabular font-semibold text-[var(--g-on-surface)]">
                      {selectedObject.magnitude.toFixed(1)} mag
                    </p>
                  </div>
                  <div className="rounded-[12px] bg-[var(--g-surface-container-high)] px-3 py-2">
                    <p className="text-[10.5px] text-[var(--g-on-surface-variant)]">
                      Wschód / Zachód
                    </p>
                    <p className="font-mono-tabular truncate font-semibold text-[var(--g-on-surface)]">
                      {selectedDetail
                        ? selectedDetail.isCircumpolar
                          ? 'Okołobiegunowy'
                          : selectedDetail.neverRises
                            ? 'Nie wschodzi'
                            : `${formatTime(selectedDetail.riseTime, timeZone)} / ${formatTime(selectedDetail.setTime, timeZone)}`
                        : '—'}
                    </p>
                  </div>
                </div>

                {selectedObject.catalogItem && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Link
                      to={`/katalogi/${encodeURIComponent(selectedObject.catalogItem.id)}`}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[var(--g-primary)] px-4 py-2 text-[12.5px] font-semibold text-[var(--g-on-primary)] transition-opacity hover:opacity-90"
                    >
                      <span>Otwórz stronę obiektu</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                    <Link
                      to={`/narzedzia?tool=altitude&object=${encodeURIComponent(selectedObject.catalogItem.id)}`}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[var(--g-outline)] bg-[var(--g-surface-container-high)] px-4 py-2 text-[12.5px] font-semibold text-[var(--g-on-surface)] transition-colors hover:bg-[var(--g-surface-container-highest)]"
                    >
                      <LineChart className="h-3.5 w-3.5" />
                      <span>Wykres wysokości</span>
                    </Link>
                  </div>
                )}
              </div>
            )}
          </Card>

          {/* Bottom Controls Card */}
          <Card variant="card" className="space-y-2 p-3 sm:space-y-3 sm:p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  role="switch"
                  aria-checked={showConstellations}
                  onClick={() => setShowConstellations((v) => !v)}
                  className={`cursor-pointer rounded-full border px-3 py-1 text-[11.5px] font-semibold transition-colors sm:px-3.5 sm:py-1.5 sm:text-[12px] ${
                    showConstellations
                      ? 'border-[var(--g-primary)] bg-[var(--g-primary)] text-[var(--g-on-primary)]'
                      : 'border-[var(--g-outline-variant)] bg-[var(--g-surface-container-high)] text-[var(--g-on-surface)]'
                  }`}
                >
                  Konstelacje
                </button>
                <button
                  type="button"
                  role="switch"
                  aria-checked={showDso}
                  aria-label="Obiekty głębokiego nieba"
                  onClick={() => setShowDso((v) => !v)}
                  className={`cursor-pointer rounded-full border px-3 py-1 text-[11.5px] font-semibold transition-colors sm:px-3.5 sm:py-1.5 sm:text-[12px] ${
                    showDso
                      ? 'border-[var(--g-primary)] bg-[var(--g-primary)] text-[var(--g-on-primary)]'
                      : 'border-[var(--g-outline-variant)] bg-[var(--g-surface-container-high)] text-[var(--g-on-surface)]'
                  }`}
                >
                  <span className="sm:hidden">DSO</span>
                  <span className="hidden sm:inline">Obiekty głębokiego nieba</span>
                </button>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2">
                <span className="font-mono-tabular hidden text-[11.5px] text-[var(--g-on-surface-variant)] sm:inline">
                  Zoom {zoom.toFixed(1)}× ({SKY_MAP_ZOOM_MIN}–{SKY_MAP_ZOOM_MAX}) • ≤{magnitudeLimit(zoom).toFixed(1)} mag
                </span>
                <span className="font-mono-tabular text-[11px] text-[var(--g-on-surface-variant)] sm:hidden">
                  {zoom.toFixed(1)}× • ≤{magnitudeLimit(zoom).toFixed(1)}m
                </span>
                {!isLive && (
                  <button
                    type="button"
                    onClick={resetToLive}
                    aria-label="Wróć do aktualnego czasu"
                    className="cursor-pointer rounded-full border border-[var(--g-outline)] bg-[var(--g-surface-container-high)] px-2.5 py-1 text-[11px] font-semibold text-[var(--g-on-surface)] hover:bg-[var(--g-surface-container-highest)] sm:px-3 sm:text-[11.5px]"
                  >
                    Teraz
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-0.5 sm:space-y-1">
              <div className="flex items-center justify-between text-[11px] sm:text-[11.5px]">
                <label
                  htmlFor="skymap-time-slider"
                  className="font-semibold text-[var(--g-on-surface-variant)]"
                >
                  Przesunięcie czasu
                </label>
                <span className="font-mono-tabular font-semibold text-[var(--g-on-surface)]">
                  {formatTimeOffsetLabel(sliderOffsetMin)}
                </span>
              </div>
              <input
                id="skymap-time-slider"
                type="range"
                min={SKY_MAP_SLIDER_MIN_MIN}
                max={SKY_MAP_SLIDER_MAX_MIN}
                step={15}
                value={sliderOffsetMin}
                onChange={(e) => setSliderOffsetMin(Number(e.target.value))}
                aria-label="Przesunięcie czasu na mapie nieba"
                className="h-2 w-full cursor-pointer accent-[var(--g-primary)]"
              />
              <div className="font-mono-tabular flex justify-between text-[10px] text-[var(--g-on-surface-variant)] sm:text-[10.5px]">
                <span>-12h</span>
                <span>0h</span>
                <span>+12h</span>
              </div>
            </div>
          </Card>
        </div>

        {/* Right/Secondary: Accessible list of visible sky objects */}
        <Card variant="card" className="flex flex-col p-4">
          <div className="flex items-center justify-between gap-2 pb-3">
            <div className="flex items-center gap-2">
              <Compass className="h-4 w-4 text-[var(--g-on-surface-variant)]" />
              <h2 className="text-[15px] font-bold text-[var(--g-on-surface)]">
                Widoczne obiekty ({sortedVisibleObjects.length})
              </h2>
            </div>
          </div>

          <p className="mb-3 text-[11.5px] text-[var(--g-on-surface-variant)]">
            {location.name} • Kliknij obiekt, aby zaznaczyć go na mapie.
          </p>

          <ul
            aria-label="Lista obiektów widocznych na mapie nieba"
            className="max-h-[420px] space-y-1.5 overflow-y-auto pr-1 lg:max-h-[600px]"
          >
            {sortedVisibleObjects.map((obj) => {
              const isSelected = obj.id === selectedId;
              return (
                <li key={obj.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(obj.id)}
                    aria-pressed={isSelected}
                    className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-[14px] px-3 py-2.5 text-left transition-colors ${
                      isSelected
                        ? 'bg-[var(--g-primary)] text-[var(--g-on-primary)]'
                        : 'bg-[var(--g-surface-container-high)] text-[var(--g-on-surface)] hover:bg-[var(--g-surface-container-highest)]'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-semibold">{obj.label}</p>
                      <p
                        className={`truncate text-[11px] ${
                          isSelected
                            ? 'text-[var(--g-on-primary)]/80'
                            : 'text-[var(--g-on-surface-variant)]'
                        }`}
                      >
                        {obj.compassPl}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-mono-tabular text-[12px] font-bold">
                        {Math.round(obj.altitudeDeg)}°
                      </p>
                      <p
                        className={`font-mono-tabular text-[10.5px] ${
                          isSelected
                            ? 'text-[var(--g-on-primary)]/80'
                            : 'text-[var(--g-on-surface-variant)]'
                        }`}
                      >
                        {obj.magnitude.toFixed(1)} mag
                      </p>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </Card>
      </div>

      {extraDso.length > 0 && <OpenNgcCredit />}
    </div>
  );
}
