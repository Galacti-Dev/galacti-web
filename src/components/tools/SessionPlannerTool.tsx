import { BookPlus, Check } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import catalogRaw from '../../data/catalog.json';
import { useJournal } from '../../hooks/useJournal';
import { useLocation } from '../../hooks/useLocation';
import { useNow } from '../../hooks/useNow';
import {
  generateSessionPlan,
  OPTICS_PRESETS,
  type OpticsPreset,
  type SessionMode,
} from '../../lib/astro/sessionPlanner';
import { STORAGE_KEYS } from '../../lib/constants';
import { formatDuration, formatTime } from '../../lib/format';
import type { CatalogItem } from '../../types';
import { Card } from '../ui/Card';
import { FilterChip } from '../ui/FilterChip';
import { PillTabs } from '../ui/PillTabs';

const catalogItems = catalogRaw as CatalogItem[];

interface CustomEquipment {
  focalLengthMm: number;
  apertureMm: number;
  eyepieceFovDeg: number;
  sensorWidthMm: number;
}

const DEFAULT_CUSTOM_EQUIPMENT: CustomEquipment = {
  focalLengthMm: 750,
  apertureMm: 150,
  eyepieceFovDeg: 1.5,
  sensorWidthMm: 23.5,
};

interface StoredPlanState {
  mode: SessionMode;
  opticsId: string;
  checkedIds: string[];
  customEquipment: CustomEquipment;
}

function readPlanState(): StoredPlanState {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.sessionPlan);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StoredPlanState>;
      const validIds = [...OPTICS_PRESETS.map((o) => o.id), 'custom'];
      const ce = parsed.customEquipment;
      return {
        mode: parsed.mode === 'astrophoto' ? 'astrophoto' : 'visual',
        opticsId:
          typeof parsed.opticsId === 'string' && validIds.includes(parsed.opticsId)
            ? parsed.opticsId
            : OPTICS_PRESETS[1].id,
        checkedIds: Array.isArray(parsed.checkedIds)
          ? parsed.checkedIds.filter((x): x is string => typeof x === 'string')
          : [],
        customEquipment: {
          focalLengthMm:
            typeof ce?.focalLengthMm === 'number' && ce.focalLengthMm > 0
              ? ce.focalLengthMm
              : DEFAULT_CUSTOM_EQUIPMENT.focalLengthMm,
          apertureMm:
            typeof ce?.apertureMm === 'number' && ce.apertureMm > 0
              ? ce.apertureMm
              : DEFAULT_CUSTOM_EQUIPMENT.apertureMm,
          eyepieceFovDeg:
            typeof ce?.eyepieceFovDeg === 'number' && ce.eyepieceFovDeg > 0
              ? ce.eyepieceFovDeg
              : DEFAULT_CUSTOM_EQUIPMENT.eyepieceFovDeg,
          sensorWidthMm:
            typeof ce?.sensorWidthMm === 'number' && ce.sensorWidthMm > 0
              ? ce.sensorWidthMm
              : DEFAULT_CUSTOM_EQUIPMENT.sensorWidthMm,
        },
      };
    }
  } catch {
    // Ignore storage errors
  }
  return {
    mode: 'visual',
    opticsId: OPTICS_PRESETS[1].id,
    checkedIds: [],
    customEquipment: DEFAULT_CUSTOM_EQUIPMENT,
  };
}

export function SessionPlannerTool() {
  const { location } = useLocation();
  const { addEntry } = useJournal();
  const now = useNow(60_000);
  const timeZone = location.timezone ?? 'Europe/Warsaw';

  const [state, setState] = useState<StoredPlanState>(readPlanState);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.sessionPlan, JSON.stringify(state));
    } catch {
      // Ignore storage errors
    }
  }, [state]);

  useEffect(() => {
    if (!savedNotice) return;
    const t = window.setTimeout(() => setSavedNotice(null), 4000);
    return () => window.clearTimeout(t);
  }, [savedNotice]);

  const optics: OpticsPreset = useMemo(() => {
    if (state.opticsId === 'custom') {
      const c = state.customEquipment;
      const safeF = Math.max(20, c.focalLengthMm);
      if (state.mode === 'visual') {
        const refFovArcmin = Math.max(5, c.eyepieceFovDeg * 60);
        const approxMag = Math.max(5, Math.round(safeF / Math.max(4, Math.min(35, refFovArcmin / 15))));
        return {
          id: 'custom',
          label: `Własny (${Math.round(c.apertureMm)}/${Math.round(safeF)} mm)`,
          refFovArcmin,
          magnification: approxMag,
        };
      }
      const sensorFovDeg = 2 * Math.atan(c.sensorWidthMm / (2 * safeF)) * (180 / Math.PI);
      return {
        id: 'custom',
        label: `Własny (${Math.round(safeF)} mm, ${c.sensorWidthMm.toFixed(1)} mm)`,
        refFovArcmin: Math.max(5, sensorFovDeg * 60),
        magnification: 1,
      };
    }
    return OPTICS_PRESETS.find((o) => o.id === state.opticsId) ?? OPTICS_PRESETS[1];
  }, [state.opticsId, state.customEquipment, state.mode]);

  const plan = useMemo(
    () =>
      generateSessionPlan({
        candidates: catalogItems,
        referenceTime: now,
        lat: location.lat,
        lon: location.lon,
        bortle: location.bortle,
        mode: state.mode,
        optics,
        maxTargets: 15,
      }),
    [now, location.lat, location.lon, location.bortle, state.mode, optics],
  );

  const toggleChecked = (id: string) => {
    setState((prev) => ({
      ...prev,
      checkedIds: prev.checkedIds.includes(id)
        ? prev.checkedIds.filter((x) => x !== id)
        : [...prev.checkedIds, id],
    }));
  };

  const updateCustom = (patch: Partial<CustomEquipment>) => {
    setState((prev) => ({
      ...prev,
      customEquipment: { ...prev.customEquipment, ...patch },
    }));
  };

  const handleSaveToJournal = () => {
    const checked = plan.targets.filter((t) => state.checkedIds.includes(t.item.id));
    if (checked.length === 0) {
      setSavedNotice('Zaznacz przynajmniej jeden obiekt przed zapisem do dziennika.');
      return;
    }

    const summary = checked.map((t) => `${t.item.id} (${t.item.name})`).join(', ');
    addEntry({
      objectId: checked[0].item.id,
      objectName:
        checked.length === 1
          ? checked[0].item.name
          : `Sesja (${checked.length} obiektów)`,
      observedAt: new Date().toISOString(),
      locationName: location.name,
      equipment: optics.label,
      seeing: `Bortle ${location.bortle}, Księżyc ${plan.moon.illuminationPct}%`,
      rating: 4,
      notes: `Planer sesji (${state.mode === 'visual' ? 'Wizual' : 'Astrofoto'}). Zaliczone obiekty: ${summary}.`,
    });

    setSavedNotice(`Zapisano ${checked.length} obiektów w Dzienniku Obserwacji.`);
  };

  const nightLabel = plan.usingNauticalFallback
    ? 'Noc żeglarska (biała noc)'
    : 'Noc astronomiczna';
  const windowRange = `${formatTime(plan.darkWindowStart, timeZone)} – ${formatTime(plan.darkWindowEnd, timeZone)}`;

  return (
    <div className="space-y-4">
      <Card variant="hero" tone="high" className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[13px] font-medium text-[var(--g-on-surface-variant)]">
            {nightLabel} • Bortle {location.bortle}
          </span>
          <span className="font-mono-tabular rounded-full bg-[var(--g-surface-container-highest)] px-3 py-1 text-[11px] font-semibold text-[var(--g-on-surface)]">
            {windowRange}
          </span>
        </div>

        <div className="mt-3 flex flex-wrap items-baseline gap-3">
          <p className="text-[34px] font-bold leading-none text-[var(--g-on-surface)] tabular-nums">
            {formatDuration(plan.darkWindowMinutes)}
          </p>
          <p className="font-mono-tabular text-[12px] text-[var(--g-on-surface-variant)]">
            Księżyc: {plan.moonInterferenceLabelPl}
          </p>
        </div>

        <div className="mt-4">
          <PillTabs
            ariaLabel="Tryb sesji"
            value={state.mode}
            onChange={(mode) => setState((prev) => ({ ...prev, mode }))}
            options={[
              { value: 'visual', label: 'Wizual' },
              { value: 'astrophoto', label: 'Astrofoto' },
            ]}
          />
        </div>

        <div className="no-scrollbar mt-3 flex items-center gap-2 overflow-x-auto pb-1">
          {OPTICS_PRESETS.map((preset) => (
            <FilterChip
              key={preset.id}
              active={state.opticsId === preset.id}
              onClick={() => setState((prev) => ({ ...prev, opticsId: preset.id }))}
            >
              {preset.label}
            </FilterChip>
          ))}
          <FilterChip
            active={state.opticsId === 'custom'}
            onClick={() => setState((prev) => ({ ...prev, opticsId: 'custom' }))}
          >
            Własny sprzęt
          </FilterChip>
        </div>

        {state.opticsId === 'custom' && (
          <div className="mt-4 grid grid-cols-2 gap-3 rounded-[20px] bg-[var(--g-surface-container)] p-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="cust-focal"
                className="mb-1 block text-[11px] font-medium text-[var(--g-on-surface-variant)]"
              >
                Ogniskowa (mm)
              </label>
              <input
                id="cust-focal"
                type="number"
                min={20}
                max={6000}
                step={5}
                value={state.customEquipment.focalLengthMm}
                onChange={(e) =>
                  updateCustom({ focalLengthMm: Number.parseFloat(e.target.value) || 750 })
                }
                className="font-mono-tabular w-full rounded-[12px] border border-[var(--g-outline-variant)] bg-[var(--g-surface-container-high)] px-3 py-2 text-[13px] text-[var(--g-on-surface)]"
              />
            </div>

            <div>
              <label
                htmlFor="cust-ap"
                className="mb-1 block text-[11px] font-medium text-[var(--g-on-surface-variant)]"
              >
                Średnica (mm)
              </label>
              <input
                id="cust-ap"
                type="number"
                min={10}
                max={1000}
                step={5}
                value={state.customEquipment.apertureMm}
                onChange={(e) =>
                  updateCustom({ apertureMm: Number.parseFloat(e.target.value) || 150 })
                }
                className="font-mono-tabular w-full rounded-[12px] border border-[var(--g-outline-variant)] bg-[var(--g-surface-container-high)] px-3 py-2 text-[13px] text-[var(--g-on-surface)]"
              />
            </div>

            {state.mode === 'visual' ? (
              <div className="col-span-2 sm:col-span-1">
                <label
                  htmlFor="cust-fov"
                  className="mb-1 block text-[11px] font-medium text-[var(--g-on-surface-variant)]"
                >
                  FOV okularu (°)
                </label>
                <input
                  id="cust-fov"
                  type="number"
                  min={0.1}
                  max={10}
                  step={0.1}
                  value={state.customEquipment.eyepieceFovDeg}
                  onChange={(e) =>
                    updateCustom({ eyepieceFovDeg: Number.parseFloat(e.target.value) || 1.5 })
                  }
                  className="font-mono-tabular w-full rounded-[12px] border border-[var(--g-outline-variant)] bg-[var(--g-surface-container-high)] px-3 py-2 text-[13px] text-[var(--g-on-surface)]"
                />
              </div>
            ) : (
              <div className="col-span-2 sm:col-span-1">
                <label
                  htmlFor="cust-sensor"
                  className="mb-1 block text-[11px] font-medium text-[var(--g-on-surface-variant)]"
                >
                  Rozmiar matrycy (mm)
                </label>
                <input
                  id="cust-sensor"
                  type="number"
                  min={3}
                  max={60}
                  step={0.1}
                  value={state.customEquipment.sensorWidthMm}
                  onChange={(e) =>
                    updateCustom({ sensorWidthMm: Number.parseFloat(e.target.value) || 23.5 })
                  }
                  className="font-mono-tabular w-full rounded-[12px] border border-[var(--g-outline-variant)] bg-[var(--g-surface-container-high)] px-3 py-2 text-[13px] text-[var(--g-on-surface)]"
                />
              </div>
            )}
          </div>
        )}
      </Card>

      {savedNotice && (
        <div
          role="status"
          className="rounded-[14px] border border-[var(--g-outline-variant)] bg-[var(--g-surface-container)] px-4 py-2.5 text-[13px] text-[var(--g-on-surface)]"
        >
          {savedNotice}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-[18px] font-bold text-[var(--g-on-surface)]">
            Plan na noc ({plan.targets.length})
          </h2>
          <p className="text-[12px] text-[var(--g-on-surface-variant)]">
            Kolejność chronologiczna • zaznaczenia zapisywane w localStorage
          </p>
        </div>

        <button
          type="button"
          onClick={handleSaveToJournal}
          className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[var(--g-primary)] px-4 py-2 text-[12.5px] font-bold text-[var(--g-on-primary)] hover:opacity-90"
        >
          <BookPlus className="h-4 w-4" />
          Zapisz do dziennika ({state.checkedIds.length})
        </button>
      </div>

      <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-2">
        {plan.targets.map((t) => {
          const checked = state.checkedIds.includes(t.item.id);
          return (
            <Card key={t.item.id} variant="list" className="flex items-start gap-3 p-4">
              <button
                type="button"
                onClick={() => toggleChecked(t.item.id)}
                aria-label={checked ? `Odznacz ${t.item.name}` : `Zaznacz ${t.item.name}`}
                aria-pressed={checked}
                className={`mt-0.5 flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full border transition-colors ${
                  checked
                    ? 'border-[var(--g-primary)] bg-[var(--g-primary)] text-[var(--g-on-primary)]'
                    : 'border-[var(--g-outline)] bg-transparent text-transparent'
                }`}
              >
                <Check className="h-3.5 w-3.5" />
              </button>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p
                    className={`text-[15px] font-bold ${
                      checked
                        ? 'text-[var(--g-on-surface-variant)] line-through'
                        : 'text-[var(--g-on-surface)]'
                    }`}
                  >
                    {t.item.id} • {t.item.name}
                  </p>
                  <span className="font-mono-tabular rounded-full bg-[var(--g-surface-container-high)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--g-on-surface)]">
                    {t.score}/100
                  </span>
                </div>

                <p className="font-mono-tabular mt-1 text-[12px] text-[var(--g-on-surface)]">
                  {formatTime(t.bestWindowStart, timeZone)} – {formatTime(t.bestWindowEnd, timeZone)}{' '}
                  • kulminacja {formatTime(t.culminationTime, timeZone)}
                </p>

                <p className="mt-1 text-[12px] text-[var(--g-on-surface-variant)]">
                  {t.reasonPl}
                </p>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
