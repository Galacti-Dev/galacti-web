import { BookPlus, Check } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import catalogRaw from '../../data/catalog.json';
import { useJournal } from '../../hooks/useJournal';
import { useLocation } from '../../hooks/useLocation';
import {
  generateSessionPlan,
  OPTICS_PRESETS,
  type SessionMode,
} from '../../lib/astro/sessionPlanner';
import { STORAGE_KEYS } from '../../lib/constants';
import { formatDuration, formatTime } from '../../lib/format';
import type { CatalogItem } from '../../types';
import { Card } from '../ui/Card';
import { FilterChip } from '../ui/FilterChip';
import { PillTabs } from '../ui/PillTabs';

const catalogItems = catalogRaw as CatalogItem[];

interface StoredPlanState {
  mode: SessionMode;
  opticsId: string;
  checkedIds: string[];
}

function readPlanState(): StoredPlanState {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.sessionPlan);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StoredPlanState>;
      return {
        mode: parsed.mode === 'astrophoto' ? 'astrophoto' : 'visual',
        opticsId:
          typeof parsed.opticsId === 'string' &&
          OPTICS_PRESETS.some((o) => o.id === parsed.opticsId)
            ? parsed.opticsId
            : OPTICS_PRESETS[1].id,
        checkedIds: Array.isArray(parsed.checkedIds)
          ? parsed.checkedIds.filter((x): x is string => typeof x === 'string')
          : [],
      };
    }
  } catch {
    // Ignore storage errors
  }
  return { mode: 'visual', opticsId: OPTICS_PRESETS[1].id, checkedIds: [] };
}

export function SessionPlannerTool() {
  const { location } = useLocation();
  const { addEntry } = useJournal();
  const timeZone = location.timezone ?? 'Europe/Warsaw';

  const [state, setState] = useState<StoredPlanState>(readPlanState);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [now] = useState(() => new Date());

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

  const optics =
    OPTICS_PRESETS.find((o) => o.id === state.opticsId) ?? OPTICS_PRESETS[1];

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

  const handleSaveToJournal = () => {
    const checked = plan.targets.filter((t) => state.checkedIds.includes(t.item.id));
    if (checked.length === 0) {
      setSavedNotice('Zaznacz przynajmniej jeden obiekt przed zapisem do dziennika.');
      return;
    }

    const summary = checked
      .map((t) => `${t.item.id} (${t.item.name})`)
      .join(', ');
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
        </div>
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

      <div className="space-y-2.5">
        {plan.targets.map((t) => {
          const checked = state.checkedIds.includes(t.item.id);
          return (
            <Card
              key={t.item.id}
              variant="list"
              className="flex items-start gap-3 p-4"
            >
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
