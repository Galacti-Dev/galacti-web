import { CalendarCheck2, Camera, LineChart, Satellite } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { Card } from '../components/ui/Card';

const TOOLS = [
  {
    id: 'altitude',
    title: 'Wykres wysokości',
    description: 'Przebieg wysokości obiektu przez całą noc, kulminacja i wschód/zachód.',
    icon: LineChart,
  },
  {
    id: 'satellites',
    title: 'Przeloty satelitów',
    description: 'Widoczne przeloty ISS na najbliższe 48h na podstawie TLE CelesTrak.',
    icon: Satellite,
  },
  {
    id: 'exposure',
    title: 'Kalkulator ekspozycji',
    description: 'Reguła 500 i NPF dla astrofotografii ze statywu bez prowadzenia.',
    icon: Camera,
  },
  {
    id: 'planner',
    title: 'Planer sesji',
    description: 'Wybór celów na nocną sesję i sortowanie po najlepszym oknie ciemności.',
    icon: CalendarCheck2,
  },
];

export function ToolsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTool = searchParams.get('tool');

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-[24px] font-bold tracking-[-0.02em] text-[var(--g-on-surface)]">
          Narzędzia
        </h1>
        <p className="mt-1 text-[14px] text-[var(--g-on-surface-variant)]">
          Webowy zestaw narzędzi obserwacyjnych (bez narzędzi kamerowych i czujników).
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {TOOLS.map((tool) => {
          const Icon = tool.icon;
          const active = activeTool === tool.id;
          return (
            <button
              key={tool.id}
              type="button"
              onClick={() => setSearchParams({ tool: tool.id })}
              className="cursor-pointer text-left"
            >
              <Card
                variant="card"
                tone={active ? 'high' : 'default'}
                className={`h-full border p-5 transition-colors hover:bg-[var(--g-surface-container-high)] ${
                  active
                    ? 'border-[var(--g-outline)]'
                    : 'border-transparent'
                }`}
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-[var(--g-surface-container-high)]">
                  <Icon className="h-5 w-5 text-[var(--g-on-surface)]" />
                </div>
                <h2 className="mt-4 text-[18px] font-bold text-[var(--g-on-surface)]">
                  {tool.title}
                </h2>
                <p className="mt-1.5 text-[14px] leading-relaxed text-[var(--g-on-surface-variant)]">
                  {tool.description}
                </p>
                {active && (
                  <p className="mt-3 text-[12px] font-semibold text-[var(--g-on-surface)]">
                    Wybrane narzędzie — pełna funkcjonalność w Etapie 5.
                  </p>
                )}
              </Card>
            </button>
          );
        })}
      </div>
    </div>
  );
}
