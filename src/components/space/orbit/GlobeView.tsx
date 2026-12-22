import { Minus, Plus, RotateCcw } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  type Ref,
} from 'react';
import {
  cameraEye,
  clampCamera,
  earthRadiusPx,
  fitDistance,
  projectPoint,
  viewProjection,
  type Camera,
} from '../../../lib/orbit/camera';
import { interpolate, type FramePair } from '../../../lib/orbit/frames';
import { gmstRad, isBehindEarth, observerFrame, type Vec3 } from '../../../lib/orbit/geometry';
import { GlobeRenderer, readGlobeColors } from '../../../lib/orbit/globeRenderer';

export interface GlobeHandle {
  /** Turns the globe so that this point faces the viewer */
  lookAt: (position: Vec3) => void;
  /** Zooms so that a sphere of this radius (in Earth radii) fits */
  fit: (radius: number) => void;
}

interface GlobeViewProps {
  ref?: Ref<GlobeHandle>;
  framesNow: () => { pair: FramePair | null; simMs: number; rate: number };
  groups: Uint8Array | null;
  visible: Uint8Array | null;
  selectedIndex: number | null;
  path: Float32Array | null;
  lat: number;
  lon: number;
  onSelect: (index: number) => void;
  onUnsupported: () => void;
  children?: ReactNode;
}

/** Radius around the Earth that fits in the start view, enough for low orbits */
export const START_RADIUS = 1.45;
const AUTO_ROTATION_RAD_PER_MS = ((1.5 * Math.PI) / 180) / 1000;
const ANIMATION_MS = 500;
/** At normal speed satellites move less than a pixel in this time */
const IDLE_FRAME_MS = 100;
/** The slow rotation moves a few pixels per second, so a full frame rate would only use battery */
const AUTO_ROTATION_FRAME_MS = 50;
const TAP_TOLERANCE_PX = 8;

const BUTTON_CLASS =
  'flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-[var(--g-surface-container-high)] text-[var(--g-on-surface)] transition-colors hover:bg-[var(--g-surface-container-highest)]';

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function GlobeView({
  ref,
  framesNow,
  groups,
  visible,
  selectedIndex,
  path,
  lat,
  lon,
  onSelect,
  onUnsupported,
  children,
}: GlobeViewProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<GlobeRenderer | null>(null);
  const cameraRef = useRef<Camera | null>(null);
  const animationRef = useRef<{ from: Camera; to: Camera; startMs: number } | null>(null);
  const autoRotateRef = useRef(false);
  const dirtyRef = useRef(true);
  const [contextVersion, setContextVersion] = useState(0);
  // Read by the drawing loop, which must not restart on every change
  const sceneRef = useRef({ framesNow, selectedIndex, lat, lon, onUnsupported });
  useEffect(() => {
    sceneRef.current = { framesNow, selectedIndex, lat, lon, onUnsupported };
    dirtyRef.current = true;
  });

  const aspect = () => {
    const canvas = canvasRef.current;
    return canvas && canvas.clientHeight > 0 ? canvas.clientWidth / canvas.clientHeight : 1;
  };

  const startCamera = useCallback((): Camera => {
    const scene = sceneRef.current;
    return clampCamera({
      lon: (scene.lon * Math.PI) / 180 + gmstRad(scene.framesNow().simMs),
      lat: (scene.lat * 0.7 * Math.PI) / 180,
      distance: fitDistance(START_RADIUS, aspect()),
    });
  }, []);

  const moveTo = useCallback((target: Camera) => {
    const to = clampCamera(target);
    autoRotateRef.current = false;
    dirtyRef.current = true;
    const from = cameraRef.current;
    if (!from || prefersReducedMotion()) {
      cameraRef.current = to;
      return;
    }
    // The shorter way around
    const turn = Math.atan2(Math.sin(to.lon - from.lon), Math.cos(to.lon - from.lon));
    animationRef.current = {
      from,
      to: { ...to, lon: from.lon + turn },
      startMs: performance.now(),
    };
  }, []);

  /** Direct control by the user: no animation, and the automatic rotation ends. */
  const steer = useCallback((change: (camera: Camera) => Camera) => {
    if (!cameraRef.current) return;
    animationRef.current = null;
    autoRotateRef.current = false;
    dirtyRef.current = true;
    cameraRef.current = clampCamera(change(cameraRef.current));
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      lookAt: (position) => {
        const camera = cameraRef.current;
        if (!camera) return;
        const radius = Math.hypot(...position);
        moveTo({
          lon: Math.atan2(position[1], position[0]),
          lat: Math.asin(position[2] / radius) * 0.7,
          distance: Math.max(camera.distance, fitDistance(radius * 1.15, aspect())),
        });
      },
      fit: (radius) => {
        const camera = animationRef.current?.to ?? cameraRef.current;
        if (camera) moveTo({ ...camera, distance: fitDistance(radius, aspect()) });
      },
    }),
    [moveTo],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let renderer: GlobeRenderer;
    try {
      renderer = new GlobeRenderer(canvas);
    } catch (err) {
      console.warn(err);
      sceneRef.current.onUnsupported();
      return;
    }
    rendererRef.current = renderer;
    if (!cameraRef.current) {
      cameraRef.current = startCamera();
      autoRotateRef.current = !prefersReducedMotion();
    }

    let pixelRatio = 1;
    const resize = () => {
      pixelRatio = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(canvas.clientWidth * pixelRatio);
      canvas.height = Math.round(canvas.clientHeight * pixelRatio);
      dirtyRef.current = true;
    };
    resize();
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas);

    let theme: string | null = null;
    let colors = readGlobeColors(canvas);
    let requestId = 0;
    let previousMs = performance.now();
    let drawnMs = 0;

    const drawFrame = (nowMs: number) => {
      requestId = requestAnimationFrame(drawFrame);
      const elapsedMs = Math.min(100, nowMs - previousMs);
      previousMs = nowMs;
      const scene = sceneRef.current;
      const { pair, simMs, rate } = scene.framesNow();

      const animation = animationRef.current;
      if (animation) {
        const t = Math.max(0, Math.min(1, (nowMs - animation.startMs) / ANIMATION_MS));
        const eased = t * t * (3 - 2 * t);
        const { from, to } = animation;
        cameraRef.current = {
          lon: from.lon + (to.lon - from.lon) * eased,
          lat: from.lat + (to.lat - from.lat) * eased,
          distance: from.distance + (to.distance - from.distance) * eased,
        };
        if (t === 1) animationRef.current = null;
        dirtyRef.current = true;
      } else if (autoRotateRef.current && cameraRef.current) {
        cameraRef.current.lon += AUTO_ROTATION_RAD_PER_MS * elapsedMs;
      }

      const currentTheme = document.documentElement.getAttribute('data-theme');
      if (currentTheme !== theme) {
        theme = currentTheme;
        colors = readGlobeColors(canvas);
        dirtyRef.current = true;
      }

      const sinceDrawnMs = nowMs - drawnMs;
      const due =
        rate > 1 ||
        (rate === 1 && sinceDrawnMs >= IDLE_FRAME_MS) ||
        (autoRotateRef.current && sinceDrawnMs >= AUTO_ROTATION_FRAME_MS);
      if ((!dirtyRef.current && !due) || !cameraRef.current || canvas.width === 0) return;
      dirtyRef.current = false;
      drawnMs = nowMs;
      const observer = observerFrame(scene.lat, scene.lon, simMs).position;
      const isShown = scene.selectedIndex !== null && pair?.from.valid[scene.selectedIndex];
      renderer.draw(
        {
          viewProjection: viewProjection(cameraRef.current, canvas.width / canvas.height),
          eye: cameraEye(cameraRef.current),
          gmst: gmstRad(simMs),
          pair,
          observer: observer.map((value) => value * 1.006) as Vec3,
          selected:
            isShown && pair && scene.selectedIndex !== null
              ? interpolate(pair, scene.selectedIndex).position
              : null,
          colors,
        },
        pixelRatio,
      );
    };

    const start = () => {
      cancelAnimationFrame(requestId);
      previousMs = performance.now();
      requestId = requestAnimationFrame(drawFrame);
    };
    const handleVisibility = () => {
      if (document.hidden) cancelAnimationFrame(requestId);
      else start();
    };
    const handleLost = (event: Event) => {
      event.preventDefault();
      cancelAnimationFrame(requestId);
    };
    const handleRestored = () => setContextVersion((version) => version + 1);
    // React attaches wheel listeners as passive, so the page would scroll along
    const handleWheel = (event: WheelEvent) => {
      event.preventDefault();
      steer((camera) => ({
        ...camera,
        distance: camera.distance * Math.exp(Math.max(-100, Math.min(100, event.deltaY)) * 0.002),
      }));
    };

    document.addEventListener('visibilitychange', handleVisibility);
    canvas.addEventListener('webglcontextlost', handleLost);
    canvas.addEventListener('webglcontextrestored', handleRestored);
    canvas.addEventListener('wheel', handleWheel, { passive: false });
    if (!document.hidden) start();

    return () => {
      cancelAnimationFrame(requestId);
      resizeObserver.disconnect();
      document.removeEventListener('visibilitychange', handleVisibility);
      canvas.removeEventListener('webglcontextlost', handleLost);
      canvas.removeEventListener('webglcontextrestored', handleRestored);
      canvas.removeEventListener('wheel', handleWheel);
      rendererRef.current = null;
      renderer.dispose();
    };
  }, [contextVersion, startCamera, steer]);

  // These run after the effect above, so a renderer rebuilt after a lost context gets its data back
  useEffect(() => {
    if (groups) rendererRef.current?.setShapes(groups);
  }, [groups, contextVersion]);
  useEffect(() => {
    if (visible) rendererRef.current?.setVisible(visible);
  }, [visible, contextVersion]);
  useEffect(() => {
    rendererRef.current?.setPath(path);
  }, [path, contextVersion]);
  useEffect(() => {
    if (selectedIndex !== null) autoRotateRef.current = false;
  }, [selectedIndex]);

  const pointersRef = useRef(new Map<number, { x: number; y: number }>());
  const tapRef = useRef<{ x: number; y: number } | null>(null);

  const handlePointerDown = (event: PointerEvent<HTMLCanvasElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    const point = { x: event.clientX, y: event.clientY };
    pointersRef.current.set(event.pointerId, point);
    tapRef.current = pointersRef.current.size === 1 ? point : null;
    steer((camera) => camera);
  };

  const handlePointerMove = (event: PointerEvent<HTMLCanvasElement>) => {
    const pointers = pointersRef.current;
    const previous = pointers.get(event.pointerId);
    if (!previous) return;
    const point = { x: event.clientX, y: event.clientY };
    const tap = tapRef.current;
    if (tap) {
      if (Math.hypot(point.x - tap.x, point.y - tap.y) < TAP_TOLERANCE_PX) return;
      tapRef.current = null;
    }
    const other = [...pointers].find(([id]) => id !== event.pointerId)?.[1];
    pointers.set(event.pointerId, point);

    if (other) {
      const before = Math.hypot(previous.x - other.x, previous.y - other.y);
      const after = Math.hypot(point.x - other.x, point.y - other.y);
      if (before > 0 && after > 0) {
        steer((camera) => ({ ...camera, distance: (camera.distance * before) / after }));
      }
      return;
    }
    const height = event.currentTarget.clientHeight;
    steer((camera) => {
      // The surface follows the finger, but a distant, small globe does not spin wildly
      const radPerPx = 1 / Math.max(90, earthRadiusPx(camera.distance, height));
      return {
        ...camera,
        lon: camera.lon - (point.x - previous.x) * radPerPx,
        lat: camera.lat + (point.y - previous.y) * radPerPx,
      };
    });
  };

  const pick = (event: PointerEvent<HTMLCanvasElement>) => {
    const camera = cameraRef.current;
    const { pair } = framesNow();
    if (!camera || !pair || !visible) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const matrix = viewProjection(camera, rect.width / rect.height);
    const eye = cameraEye(camera);
    let best = -1;
    let bestDistance = event.pointerType === 'mouse' ? 12 : 24;
    visible.forEach((isVisible, i) => {
      if (!isVisible) return;
      const { position } = interpolate(pair, i);
      const point = projectPoint(matrix, position, rect.width, rect.height);
      if (!point) return;
      const distance = Math.hypot(point.x - x, point.y - y);
      if (distance < bestDistance && !isBehindEarth(eye, position)) {
        best = i;
        bestDistance = distance;
      }
    });
    if (best >= 0) onSelect(best);
  };

  const handlePointerEnd = (event: PointerEvent<HTMLCanvasElement>) => {
    pointersRef.current.delete(event.pointerId);
    if (event.type === 'pointerup' && tapRef.current) pick(event);
    tapRef.current = null;
  };

  const zoom = (factor: number) =>
    steer((camera) => ({ ...camera, distance: camera.distance * factor }));

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return;
    const turn = 0.1;
    const actions: Record<string, () => void> = {
      ArrowLeft: () => steer((camera) => ({ ...camera, lon: camera.lon - turn })),
      ArrowRight: () => steer((camera) => ({ ...camera, lon: camera.lon + turn })),
      ArrowUp: () => steer((camera) => ({ ...camera, lat: camera.lat + turn })),
      ArrowDown: () => steer((camera) => ({ ...camera, lat: camera.lat - turn })),
      '+': () => zoom(0.8),
      '=': () => zoom(0.8),
      '-': () => zoom(1.25),
      '0': () => moveTo(startCamera()),
    };
    const action = actions[event.key];
    if (!action) return;
    event.preventDefault();
    action();
  };

  return (
    <div
      role="application"
      tabIndex={0}
      aria-label="Glob 3D z satelitami. Strzałki obracają, plus i minus zmieniają przybliżenie, zero przywraca widok. Obiekt można też wybrać z listy."
      onKeyDown={handleKeyDown}
      className={`relative overflow-hidden rounded-[24px] border border-[var(--g-outline-variant)] bg-[var(--g-surface-lowest)] lg:h-[640px] ${
        selectedIndex === null ? 'h-[360px]' : 'h-[300px]'
      }`}
    >
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="h-full w-full cursor-grab touch-none active:cursor-grabbing"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
      />
      <div className="absolute right-3 top-3 grid gap-2">
        <button type="button" aria-label="Przybliż" onClick={() => zoom(0.7)} className={BUTTON_CLASS}>
          <Plus className="h-4 w-4" />
        </button>
        <button type="button" aria-label="Oddal" onClick={() => zoom(1.4)} className={BUTTON_CLASS}>
          <Minus className="h-4 w-4" />
        </button>
        <button
          type="button"
          aria-label="Przywróć widok"
          onClick={() => moveTo(startCamera())}
          className={BUTTON_CLASS}
        >
          <RotateCcw className="h-4 w-4" />
        </button>
      </div>
      {children}
    </div>
  );
}
