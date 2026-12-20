import { Calendar, ChevronRight, Satellite } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Card } from '../components/ui/Card';
import { useLocation } from '../hooks/useLocation';

export function TodayPage() {
  const { location } = useLocation();

  return (
    <div className="space-y-4">
      {/* ISS pass banner */}
      <Link
        to="/narzedzia?tool=satellites"
        className="flex h-12 items-center justify-between gap-3 rounded-full bg-[var(--g-surface-container)] px-4 transition-colors hover:bg-[var(--g-surface-container-high)]"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <Satellite className="h-4 w-4 shrink-0 text-[var(--g-on-surface)]" />
          <span className="font-mono-tabular truncate text-[13px] font-medium text-[var(--g-on-surface)]">
            Przeloty ISS • oczekiwanie na TLE (Etap 2)
          </span>
        </div>
        <ChevronRight className="h-4 w-4 shrink-0 text-[var(--g-on-surface-variant)]" />
      </Link>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Astronomical Night hero card */}
        <Card variant="hero" className="p-4 sm:p-6 lg:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-[13px] font-medium text-[var(--g-on-surface-variant)] sm:text-[14px]">
              Noc astronomiczna
            </span>
            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <Link
                to="/narzedzia?tool=planner"
                className="inline-flex items-center gap-1 rounded-full bg-[var(--g-surface-container-high)] px-2.5 py-1 text-[11px] font-semibold text-[var(--g-on-surface)] transition-colors hover:bg-[var(--g-surface-container-highest)] sm:gap-1.5 sm:px-3.5 sm:py-1.5 sm:text-[12px]"
              >
                <Calendar className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                Planuj
              </Link>
              <span className="font-mono-tabular whitespace-nowrap rounded-full bg-[var(--g-surface-container-high)] px-2.5 py-1 text-[11px] font-medium text-[var(--g-on-surface)] sm:px-3.5 sm:py-1.5 sm:text-[12px]">
                --:-- - --:--
              </span>
            </div>
          </div>

          <p className="mt-4 text-[44px] font-bold leading-none tracking-[-0.03em] text-[var(--g-on-surface)] tabular-nums sm:text-[48px]">
            --h --m
          </p>
          <p className="mt-2.5 text-[13px] text-[var(--g-on-surface-variant)]">
            {location.name} • {location.lat.toFixed(2)}°N, {location.lon.toFixed(2)}°E • SQM{' '}
            {location.sqm.toFixed(2)}
          </p>

          <div className="mt-6 flex items-center gap-1.5 sm:gap-2">
            <span className="h-3 w-3 rounded-full bg-[var(--g-surface-container-highest)] sm:h-3.5 sm:w-3.5" />
            <span className="h-3 w-3 rounded-full bg-[var(--g-surface-container-highest)] sm:h-3.5 sm:w-3.5" />
            <span className="h-3 w-3 rounded-full bg-[var(--g-outline)] sm:h-3.5 sm:w-3.5" />
            <div className="relative h-3 flex-1 rounded-full bg-[var(--g-primary)] sm:h-3.5">
              <span className="absolute top-1/2 left-1/3 h-6 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[var(--g-surface)] bg-[var(--g-primary)]" />
            </div>
            <span className="h-3 w-3 rounded-full bg-[var(--g-outline)] sm:h-3.5 sm:w-3.5" />
            <span className="h-3 w-3 rounded-full bg-[var(--g-surface-container-highest)] sm:h-3.5 sm:w-3.5" />
            <span className="h-3 w-3 rounded-full bg-[var(--g-surface-container-highest)] sm:h-3.5 sm:w-3.5" />
          </div>

          <div className="font-mono-tabular mt-3 flex items-center justify-between text-[11px] text-[var(--g-on-surface-variant)] sm:text-[12px]">
            <span>--:-- Zachód</span>
            <span>--:-- Północ</span>
            <span>--:-- Wschód</span>
          </div>
        </Card>

        {/* Right column cards on mobile: Moon left, Seeing + Kp right */}
        <div className="grid grid-cols-2 gap-3.5 sm:gap-4 lg:col-span-5">
          <Card variant="card" className="row-span-2 flex flex-col justify-between p-4 sm:p-5">
            <div>
              <p className="text-[13px] text-[var(--g-on-surface-variant)] sm:text-[14px]">Księżyc</p>
              <p className="mt-0.5 text-[13px] font-medium text-[var(--g-on-surface-variant)] sm:text-[14px]">
                Etap 2: efemerydy
              </p>
            </div>
            <div className="my-4 flex items-center justify-center">
              <div className="h-24 w-24 rounded-full border border-[var(--g-outline-variant)] bg-[var(--g-surface-container-high)] sm:h-28 sm:w-28" />
            </div>
            <div>
              <p className="text-[38px] font-bold leading-none text-[var(--g-on-surface)] tabular-nums sm:text-[40px]">
                --%
              </p>
              <p className="font-mono-tabular mt-2 text-[12px] text-[var(--g-on-surface-variant)]">
                Zachód --:--
              </p>
              <p className="font-mono-tabular text-[12px] text-[var(--g-on-surface-variant)]">
                Wschód --:--
              </p>
            </div>
          </Card>

          <Card variant="card" className="flex flex-col justify-between p-4 sm:p-5">
            <div className="flex items-start justify-between gap-1.5">
              <span className="text-[13px] leading-tight text-[var(--g-on-surface-variant)] sm:text-[14px]">
                Seeing <span className="text-[11px] opacity-80">(szac.)</span>
              </span>
              <span className="shrink-0 rounded-full bg-[var(--g-surface-container-high)] px-2 py-0.5 text-[11px] font-semibold text-[var(--g-on-surface-variant)]">
                --
              </span>
            </div>
            <div className="mt-3">
              <p className="text-[32px] font-bold leading-none text-[var(--g-on-surface)] tabular-nums">
                --&quot;
              </p>
              <p className="mt-2 text-[12px] leading-snug text-[var(--g-on-surface-variant)]">
                Open-Meteo w Etapie 2
              </p>
            </div>
          </Card>

          <Card variant="card" className="flex flex-col justify-between p-4 sm:p-5">
            <span className="text-[13px] text-[var(--g-on-surface-variant)] sm:text-[14px]">Indeks Kp</span>
            <div className="mt-3">
              <div className="flex items-end justify-between gap-1.5">
                <p className="whitespace-nowrap text-[32px] font-bold leading-none text-[var(--g-on-surface)] tabular-nums">
                  --
                </p>
                <div className="mb-1 flex shrink-0 items-center gap-1">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <span
                      key={i}
                      className="h-2 w-2 rounded-full bg-[var(--g-surface-container-highest)]"
                    />
                  ))}
                </div>
              </div>
              <p className="mt-2 text-[12px] leading-snug text-[var(--g-on-surface-variant)]">
                NOAA SWPC w Etapie 2
              </p>
            </div>
          </Card>
        </div>

        {/* Next launch card */}
        <Card variant="card" className="p-5 sm:p-6 lg:col-span-12">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[14px] text-[var(--g-on-surface-variant)]">
              Najbliższy start
            </span>
            <span className="rounded-full bg-[var(--g-primary)] px-3 py-1 text-[11px] font-bold text-[var(--g-on-primary)]">
              GO
            </span>
          </div>
          <p className="mt-2 text-[20px] font-bold tracking-[-0.02em] text-[var(--g-on-surface)]">
            Launch Library 2 — dane na żywo w Etapie 2
          </p>
          <p className="mt-1 text-[13px] text-[var(--g-on-surface-variant)]">
            Przejdź do sekcji{' '}
            <Link to="/kosmos/starty" className="underline hover:text-[var(--g-on-surface)]">
              Kosmos → Starty
            </Link>{' '}
            lub poczekaj na Etap 2.
          </p>
        </Card>
      </div>
    </div>
  );
}
