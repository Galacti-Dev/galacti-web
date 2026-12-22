import { useMemo, useState } from 'react';
import {
  calculateExposure,
  formatExposureSeconds,
  STAR_SHARPNESS_TOLERANCES,
  type StarSharpnessToleranceId,
} from '../../lib/astro/exposure';
import { GlossaryLink } from '../knowledge/GlossaryLink';
import { Card } from '../ui/Card';
import { FilterChip } from '../ui/FilterChip';
import { PillTabs } from '../ui/PillTabs';

const QUICK_LENSES_MM = [14, 24, 35, 50, 85, 135, 200];

const SENSOR_PRESETS = [
  { id: 'ff', label: 'Full Frame (36 mm)', widthMm: 36.0, pixelUm: 5.9 },
  { id: 'apsc', label: 'APS-C (23.5 mm)', widthMm: 23.5, pixelUm: 3.76 },
  { id: 'm43', label: 'Micro 4/3 (17.3 mm)', widthMm: 17.3, pixelUm: 3.3 },
  { id: 'astro533', label: 'IMX533 (11.3 mm)', widthMm: 11.3, pixelUm: 3.76 },
];

function declinationHint(dec: number): string {
  if (dec < 15) return 'Równik niebieski (najszybszy ruch gwiazd)';
  if (dec < 50) return 'Średnie deklinacje (Droga Mleczna / M31)';
  if (dec < 78) return 'Wysokie deklinacje (Kasjopeja / Wielki Wóz)';
  return 'Okolice bieguna niebieskiego (Polaris)';
}

export function ExposureCalculatorTool() {
  const [sensorId, setSensorId] = useState('apsc');
  const [focalLengthMm, setFocalLengthMm] = useState(24);
  const [apertureFNumber, setApertureFNumber] = useState(2.8);
  const [declinationDeg, setDeclinationDeg] = useState(0);
  const [tolerance, setTolerance] = useState<StarSharpnessToleranceId>('balanced');

  const sensor =
    SENSOR_PRESETS.find((s) => s.id === sensorId) ?? SENSOR_PRESETS[1];

  const [pixelSizeUm, setPixelSizeUm] = useState(sensor.pixelUm);
  const [sensorWidthMm, setSensorWidthMm] = useState(sensor.widthMm);

  const selectSensor = (id: string) => {
    setSensorId(id);
    const next = SENSOR_PRESETS.find((s) => s.id === id);
    if (next) {
      setPixelSizeUm(next.pixelUm);
      setSensorWidthMm(next.widthMm);
    }
  };

  const result = useMemo(
    () =>
      calculateExposure({
        focalLengthMm,
        apertureFNumber,
        pixelSizeUm,
        sensorWidthMm,
        declinationDeg,
        tolerance,
      }),
    [focalLengthMm, apertureFNumber, pixelSizeUm, sensorWidthMm, declinationDeg, tolerance],
  );

  const tol = STAR_SHARPNESS_TOLERANCES[tolerance];

  return (
    <div className="space-y-4">
      {/* Sensor preset chips */}
      <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
        {SENSOR_PRESETS.map((preset) => (
          <FilterChip
            key={preset.id}
            active={sensorId === preset.id}
            onClick={() => selectSensor(preset.id)}
          >
            {preset.label}
          </FilterChip>
        ))}
      </div>

      {/* HERO CARD: NPF rule */}
      <Card variant="hero" tone="high" className="p-5 sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[13px] font-medium text-[var(--g-on-surface-variant)]">
            Precyzyjna reguła NPF
            <GlossaryLink id="regula-npf" term="Reguła NPF" />
          </span>
          <span className="rounded-full bg-[var(--g-primary)] px-3 py-1 text-[11px] font-bold text-[var(--g-on-primary)]">
            {tol.labelPl}
          </span>
        </div>

        <p className="mt-3 text-[44px] font-bold leading-none tracking-[-0.03em] text-[var(--g-on-surface)] tabular-nums sm:text-[52px]">
          {formatExposureSeconds(result.npfSeconds)}
        </p>

        <p className="mt-2 text-[13px] text-[var(--g-on-surface-variant)]">
          {tol.descriptionPl}
        </p>

        <p className="font-mono-tabular mt-3 text-[12px] text-[var(--g-on-surface)]">
          Skala {result.imageScaleArcsecPerPx.toFixed(2)}&quot;/px • f/
          {apertureFNumber.toFixed(1)} • Dec {Math.round(declinationDeg)}°
        </p>
      </Card>

      {/* 2-col Bento: Rule 500 vs Star drift */}
      <div className="grid grid-cols-2 gap-3.5 sm:gap-4">
        <Card variant="card" className="flex flex-col justify-between p-4 sm:p-5">
          <p className="text-[12.5px] font-medium text-[var(--g-on-surface-variant)]">
            Klasyczna reguła 500
          </p>
          <p className="mt-3 text-[30px] font-bold leading-none text-[var(--g-on-surface)] tabular-nums sm:text-[36px]">
            {formatExposureSeconds(result.rule500Seconds)}
          </p>
          <p className="font-mono-tabular mt-3 text-[11px] text-[var(--g-on-surface-variant)]">
            Crop {result.cropFactor.toFixed(1)}x (ekwiw.{' '}
            {Math.round(focalLengthMm * result.cropFactor)} mm)
          </p>
        </Card>

        <Card variant="card" className="flex flex-col justify-between p-4 sm:p-5">
          <p className="text-[12.5px] font-medium text-[var(--g-on-surface-variant)]">
            Przesunięcie gwiazdy
          </p>
          <p className="mt-3 text-[30px] font-bold leading-none text-[var(--g-on-surface)] tabular-nums sm:text-[36px]">
            {result.npfTrailPixels.toFixed(1)} px
          </p>
          <p className="font-mono-tabular mt-3 text-[11px] text-[var(--g-on-surface-variant)]">
            Dla reguły 500: {result.rule500TrailPixels.toFixed(1)} px
          </p>
        </Card>
      </div>

      {/* Controls card */}
      <Card variant="hero" className="space-y-5 p-5 sm:p-6">
        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[13px] font-semibold text-[var(--g-on-surface)]">
              Ogniskowa obiektywu
            </span>
            <span className="font-mono-tabular text-[14px] font-bold text-[var(--g-on-surface)]">
              {focalLengthMm} mm
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {QUICK_LENSES_MM.map((fl) => (
              <FilterChip
                key={fl}
                active={focalLengthMm === fl}
                onClick={() => setFocalLengthMm(fl)}
              >
                {fl} mm
              </FilterChip>
            ))}
          </div>
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between">
            <span className="text-[13px] font-semibold text-[var(--g-on-surface)]">
              Przysłona
            </span>
            <span className="font-mono-tabular text-[14px] font-bold text-[var(--g-on-surface)]">
              f/{apertureFNumber.toFixed(1)}
            </span>
          </div>
          <input
            type="range"
            min={1.4}
            max={11}
            step={0.1}
            value={apertureFNumber}
            onChange={(e) => setApertureFNumber(Number.parseFloat(e.target.value))}
            className="w-full cursor-pointer accent-[var(--g-primary)]"
          />
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between">
            <span className="text-[13px] font-semibold text-[var(--g-on-surface)]">
              Deklinacja obszaru nieba
            </span>
            <span className="font-mono-tabular text-[14px] font-bold text-[var(--g-on-surface)]">
              {Math.round(declinationDeg)}°
            </span>
          </div>
          <p className="mb-1.5 text-[12px] text-[var(--g-on-surface-variant)]">
            {declinationHint(declinationDeg)}
          </p>
          <input
            type="range"
            min={0}
            max={90}
            step={1}
            value={declinationDeg}
            onChange={(e) => setDeclinationDeg(Number.parseFloat(e.target.value))}
            className="w-full cursor-pointer accent-[var(--g-primary)]"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="exp-pixel"
              className="mb-1 block text-[12px] font-medium text-[var(--g-on-surface-variant)]"
            >
              Rozmiar piksela (µm)
            </label>
            <input
              id="exp-pixel"
              type="number"
              min={0.5}
              max={25}
              step={0.01}
              value={pixelSizeUm}
              onChange={(e) => setPixelSizeUm(Number.parseFloat(e.target.value) || 3.76)}
              className="font-mono-tabular w-full rounded-[14px] border border-[var(--g-outline-variant)] bg-[var(--g-surface-container-high)] px-3.5 py-2 text-[14px] text-[var(--g-on-surface)] outline-none focus:border-[var(--g-primary)]"
            />
          </div>
          <div>
            <label
              htmlFor="exp-sensor"
              className="mb-1 block text-[12px] font-medium text-[var(--g-on-surface-variant)]"
            >
              Szerokość matrycy (mm)
            </label>
            <input
              id="exp-sensor"
              type="number"
              min={2}
              max={60}
              step={0.1}
              value={sensorWidthMm}
              onChange={(e) => setSensorWidthMm(Number.parseFloat(e.target.value) || 23.5)}
              className="font-mono-tabular w-full rounded-[14px] border border-[var(--g-outline-variant)] bg-[var(--g-surface-container-high)] px-3.5 py-2 text-[14px] text-[var(--g-on-surface)] outline-none focus:border-[var(--g-primary)]"
            />
          </div>
        </div>

        <div>
          <p className="mb-2 text-[13px] font-semibold text-[var(--g-on-surface)]">
            Tolerancja punktowości gwiazd
          </p>
          <PillTabs
            ariaLabel="Tolerancja ostrości gwiazd"
            value={tolerance}
            onChange={setTolerance}
            options={[
              { value: 'strict', label: 'Ścisła' },
              { value: 'balanced', label: 'Optymalna' },
              { value: 'relaxed', label: 'Luźna' },
            ]}
          />
        </div>
      </Card>
    </div>
  );
}
