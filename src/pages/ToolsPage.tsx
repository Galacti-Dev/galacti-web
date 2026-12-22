import {
  ArrowLeft,
  CalendarCheck2,
  Camera,
  ChevronRight,
  Compass,
  LineChart,
  Satellite,
  Sparkles,
} from 'lucide-react';
import { lazy, Suspense, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ElevationTool } from '../components/tools/ElevationTool';
import { ExposureCalculatorTool } from '../components/tools/ExposureCalculatorTool';
import { SatellitesTool } from '../components/tools/SatellitesTool';
import { SessionPlannerTool } from '../components/tools/SessionPlannerTool';
import { Card } from '../components/ui/Card';
import { Skeleton } from '../components/ui/Skeleton';
import catalogRaw from '../data/catalog.json';
import { useLocation } from '../hooks/useLocation';
import { calculateExposure } from '../lib/astro/exposure';
import { generateSessionPlan, OPTICS_PRESETS } from '../lib/astro/sessionPlanner';
import type { CatalogItem } from '../types';

const SkyMapTool = lazy(() =>
  import('../components/tools/SkyMapTool').then((m) => ({ default: m.SkyMapTool })),
);

type ToolId = 'altitude' | 'satellites' | 'exposure' | 'planner' | 'skymap';

const catalogItems = catalogRaw as CatalogItem[];

const TOOL_TITLES: Record<ToolId, string> = {
  planner: 'Planer Sesji',
  skymap: 'Mapa Nieba',
  altitude: 'Wykres wysokości',
  satellites: 'Przeloty ISS i satelitów',
  exposure: 'Kalkulator ekspozycji',
};

export function ToolsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { location } = useLocation();
  const rawTool = searchParams.get('tool');
  const objectParam = searchParams.get('object');

  const activeTool: ToolId | null =
    rawTool === 'altitude' ||
    rawTool === 'satellites' ||
    rawTool === 'exposure' ||
    rawTool === 'planner' ||
    rawTool === 'skymap'
      ? rawTool
      : null;

  const summary = useMemo(() => {
    if (activeTool) return null;
    const plan = generateSessionPlan({
      candidates: catalogItems,
      referenceTime: new Date(),
      lat: location.lat,
      lon: location.lon,
      bortle: location.bortle,
      mode: 'visual',
      optics: OPTICS_PRESETS[1],
      maxTargets: 15,
    });
    const sampleNpf = calculateExposure({
      focalLengthMm: 24,
      apertureFNumber: 2.8,
      pixelSizeUm: 3.76,
      sensorWidthMm: 23.5,
      declinationDeg: 0,
      tolerance: 'balanced',
    });
    return {
      targetCount: plan.targets.length,
      moonPct: plan.moon.illuminationPct,
      npf24: sampleNpf.npfSeconds.toFixed(1),
    };
  }, [activeTool, location.lat, location.lon, location.bortle]);

  if (activeTool) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setSearchParams({})}
            aria-label="Wróć do listy narzędzi"
            className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[var(--g-surface-container)] text-[var(--g-on-surface)] transition-colors hover:bg-[var(--g-surface-container-high)]"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <h1 className="text-[22px] font-bold tracking-[-0.02em] text-[var(--g-on-surface)]">
            {TOOL_TITLES[activeTool]}
          </h1>
        </div>

        {activeTool === 'skymap' && (
          <Suspense
            fallback={
              <div className="space-y-4">
                <Skeleton className="h-[460px] w-full rounded-[28px]" />
                <Skeleton className="h-28 w-full rounded-[24px]" />
              </div>
            }
          >
            <SkyMapTool />
          </Suspense>
        )}
        {activeTool === 'altitude' && (
          <ElevationTool
            initialObjectId={objectParam}
            onObjectChange={(id) => setSearchParams({ tool: 'altitude', object: id })}
          />
        )}
        {activeTool === 'satellites' && <SatellitesTool />}
        {activeTool === 'exposure' && <ExposureCalculatorTool />}
        {activeTool === 'planner' && <SessionPlannerTool />}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-[26px] font-bold tracking-[-0.02em] text-[var(--g-on-surface)]">
          Narzędzia
        </h1>
        <p className="mt-1 text-[14px] text-[var(--g-on-surface-variant)]">
          Narzędzia obserwacyjne, efemerydy i kalkulatory (bez narzędzi kamerowych i czujników).
        </p>
      </div>

      {/* Featured hero tile matching tools_hub_screen.dart */}
      <button
        type="button"
        onClick={() => setSearchParams({ tool: 'planner' })}
        className="block w-full cursor-pointer text-left"
      >
        <Card
          variant="hero"
          tone="high"
          className="flex items-center gap-4 p-5 transition-colors hover:bg-[var(--g-surface-container-highest)] sm:p-6"
        >
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[18px] bg-[var(--g-primary)] text-[var(--g-on-primary)]">
            <Sparkles className="h-7 w-7" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-[19px] font-bold text-[var(--g-on-surface)]">
              Planer Sesji
            </h2>
            <p className="mt-0.5 text-[13px] text-[var(--g-on-surface-variant)]">
              Inteligentny dobór celów pod optykę, Bortle i fazę Księżyca
            </p>
            <p className="font-mono-tabular mt-2 text-[11.5px] font-semibold text-[var(--g-on-surface)]">
              {summary ? `${summary.targetCount} polecanych celów • Księżyc ${summary.moonPct}%` : '—'}
            </p>
          </div>
          <ChevronRight className="h-5 w-5 shrink-0 text-[var(--g-on-surface-variant)]" />
        </Card>
      </button>

      {/* Remaining 4 web tool tiles */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4 sm:gap-4">
        <button
          type="button"
          onClick={() => setSearchParams({ tool: 'skymap' })}
          className="cursor-pointer text-left"
        >
          <Card
            variant="hero"
            className="flex h-full flex-col justify-between p-5 transition-colors hover:bg-[var(--g-surface-container-high)]"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-[var(--g-surface-container-high)]">
              <Compass className="h-5 w-5 text-[var(--g-on-surface)]" />
            </div>
            <div className="mt-6">
              <h2 className="text-[17px] font-bold text-[var(--g-on-surface)]">
                Mapa Nieba
              </h2>
              <p className="mt-1 text-[13px] text-[var(--g-on-surface-variant)]">
                Interaktywna kopuła nieba, konstelacje, planety i tor stacji
              </p>
              <p className="font-mono-tabular mt-3 text-[12px] font-semibold text-[var(--g-on-surface)]">
                2854 gwiazdy • 88 gwiazdozb.
              </p>
            </div>
          </Card>
        </button>

        <button
          type="button"
          onClick={() => setSearchParams({ tool: 'altitude' })}
          className="cursor-pointer text-left"
        >
          <Card
            variant="hero"
            className="flex h-full flex-col justify-between p-5 transition-colors hover:bg-[var(--g-surface-container-high)]"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-[var(--g-surface-container-high)]">
              <LineChart className="h-5 w-5 text-[var(--g-on-surface)]" />
            </div>
            <div className="mt-6">
              <h2 className="text-[17px] font-bold text-[var(--g-on-surface)]">
                Wykres wysokości
              </h2>
              <p className="mt-1 text-[13px] text-[var(--g-on-surface-variant)]">
                Efemerydy Alt/Az, kulminacja i separacja od Księżyca
              </p>
              <p className="font-mono-tabular mt-3 text-[12px] font-semibold text-[var(--g-on-surface)]">
                128 obiektów
              </p>
            </div>
          </Card>
        </button>

        <button
          type="button"
          onClick={() => setSearchParams({ tool: 'satellites' })}
          className="cursor-pointer text-left"
        >
          <Card
            variant="hero"
            className="flex h-full flex-col justify-between p-5 transition-colors hover:bg-[var(--g-surface-container-high)]"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-[var(--g-surface-container-high)]">
              <Satellite className="h-5 w-5 text-[var(--g-on-surface)]" />
            </div>
            <div className="mt-6">
              <h2 className="text-[17px] font-bold text-[var(--g-on-surface)]">
                Przeloty ISS
              </h2>
              <p className="mt-1 text-[13px] text-[var(--g-on-surface-variant)]">
                ISS, Tiangong i inne stacje na 48 h (TLE CelesTrak / SGP4)
              </p>
              <p className="font-mono-tabular mt-3 text-[12px] font-semibold text-[var(--g-on-surface)]">
                Oświetlone • Słońce &lt; -6°
              </p>
            </div>
          </Card>
        </button>

        <button
          type="button"
          onClick={() => setSearchParams({ tool: 'exposure' })}
          className="cursor-pointer text-left"
        >
          <Card
            variant="hero"
            className="flex h-full flex-col justify-between p-5 transition-colors hover:bg-[var(--g-surface-container-high)]"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-[var(--g-surface-container-high)]">
              <Camera className="h-5 w-5 text-[var(--g-on-surface)]" />
            </div>
            <div className="mt-6">
              <h2 className="text-[17px] font-bold text-[var(--g-on-surface)]">
                Kalkulator ekspozycji
              </h2>
              <p className="mt-1 text-[13px] text-[var(--g-on-surface-variant)]">
                Reguła NPF, reguła 500 i smużenie w pikselach
              </p>
              <p className="font-mono-tabular mt-3 text-[12px] font-semibold text-[var(--g-on-surface)]">
                {summary ? `24 mm NPF ${summary.npf24}s` : 'NPF / reguła 500'}
              </p>
            </div>
          </Card>
        </button>
      </div>

      <Card variant="card" className="flex items-center gap-3 p-4">
        <CalendarCheck2 className="h-5 w-5 shrink-0 text-[var(--g-on-surface-variant)]" />
        <p className="text-[12.5px] text-[var(--g-on-surface-variant)]">
          Przycisk <strong className="text-[var(--g-on-surface)]">Planuj</strong> na ekranie
          Dzisiaj przenosi bezpośrednio do Planera Sesji.
        </p>
      </Card>
    </div>
  );
}
