import { BookOpen, DraftingCompass, Globe2, Moon } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { NavLink, useLocation as useRoute } from 'react-router-dom';
import { useLocation } from '../../hooks/useLocation';
import { LocationModal } from './LocationModal';
import { OfflineBanner } from '../ui/OfflineBanner';
import { SettingsModal } from './SettingsModal';
import { ShellActionsContext } from './ShellActions';
import { TopBar } from './TopBar';

interface NavItem {
  to: string;
  label: string;
  icon: typeof Moon;
  end?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Dzisiaj', icon: Moon, end: true },
  { to: '/kosmos', label: 'Kosmos', icon: Globe2 },
  { to: '/narzedzia', label: 'Narzędzia', icon: DraftingCompass },
  { to: '/katalogi', label: 'Katalogi', icon: BookOpen },
];

export function AppShell({ children }: { children: ReactNode }) {
  const [locationOpen, setLocationOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const { location } = useLocation();
  const { pathname } = useRoute();
  const shellActions = useMemo(() => ({ openLocation: () => setLocationOpen(true) }), []);
  // The knowledge base is a tab of Katalogi with its own address.
  const isKnowledge = /^\/wiedza(\/|$)/.test(pathname);

  return (
    <div className="flex min-h-dvh w-full bg-[var(--g-surface)] text-[var(--g-on-surface)]">
      {/* Desktop sidebar */}
      <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:shrink-0 lg:flex-col lg:justify-between lg:border-r lg:border-[var(--g-outline-variant)] lg:bg-[var(--g-surface-low)] lg:p-5">
        <div>
          <div className="mb-8 flex items-center gap-3 px-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-[14px] bg-[var(--g-surface-container)]">
              <Moon className="h-5 w-5 text-[var(--g-on-surface)]" />
            </div>
            <div>
              <p className="text-[17px] font-bold leading-tight tracking-[-0.02em] text-[var(--g-on-surface)]">
                Galacti
              </p>
              <p className="text-[11px] font-medium text-[var(--g-on-surface-variant)]">
                Astronomia i Kosmos
              </p>
            </div>
          </div>

          <nav aria-label="Nawigacja główna" className="space-y-1.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-full px-4 py-3 text-[14px] transition-colors ${
                      isActive || (isKnowledge && item.to === '/katalogi')
                        ? 'bg-[var(--g-secondary-container)] font-bold text-[var(--g-on-secondary-container)]'
                        : 'font-medium text-[var(--g-on-surface-variant)] hover:bg-[var(--g-surface-container)] hover:text-[var(--g-on-surface)]'
                    }`
                  }
                >
                  <Icon className="h-5 w-5 shrink-0" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>

        <button
          type="button"
          onClick={() => setLocationOpen(true)}
          className="cursor-pointer rounded-[20px] bg-[var(--g-surface-container)] p-4 text-left transition-colors hover:bg-[var(--g-surface-container-high)]"
        >
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--g-on-surface-variant)]">
            Niebo
          </p>
          <p className="mt-1 truncate text-[14px] font-semibold text-[var(--g-on-surface)]">
            {location.name}
          </p>
          <p className="font-mono-tabular mt-1 text-[12px] text-[var(--g-on-surface-variant)]">
            {location.lat.toFixed(2)}°N, {location.lon.toFixed(2)}°E
          </p>
          <p className="font-mono-tabular mt-0.5 text-[12px] text-[var(--g-on-surface-variant)]">
            Bortle {location.bortle} • SQM {location.sqm.toFixed(2)}
          </p>
        </button>
      </aside>

      {/* Main area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <OfflineBanner />
        <div className="mx-auto flex w-full max-w-[1160px] flex-1 flex-col px-4 pb-28 sm:px-6 lg:px-10 lg:pb-12">
          <TopBar
            onOpenLocation={() => setLocationOpen(true)}
            onOpenSettings={() => setSettingsOpen(true)}
          />
          <main className="mt-1 flex-1">
            <ShellActionsContext value={shellActions}>{children}</ShellActionsContext>
          </main>
        </div>
      </div>

      {/* Mobile bottom navigation bar */}
      <nav
        aria-label="Nawigacja dolna"
        className="fixed right-0 bottom-0 left-0 z-40 flex h-[76px] items-center justify-around border-t border-[var(--g-outline-variant)] bg-[var(--g-surface-low)] px-2 lg:hidden"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className="flex flex-1 flex-col items-center justify-center gap-1 py-1.5"
            >
              {({ isActive: isRouteActive }) => {
                const isActive = isRouteActive || (isKnowledge && item.to === '/katalogi');
                return (
                  <>
                    <span
                      className={`flex h-8 w-16 items-center justify-center rounded-full transition-colors ${
                        isActive ? 'bg-[var(--g-secondary-container)]' : 'bg-transparent'
                      }`}
                    >
                      <Icon
                        className={`h-5 w-5 ${
                          isActive
                            ? 'text-[var(--g-on-secondary-container)]'
                            : 'text-[var(--g-on-surface-variant)]'
                        }`}
                      />
                    </span>
                    <span
                      className={`text-[12px] leading-none ${
                        isActive
                          ? 'font-bold text-[var(--g-on-surface)]'
                          : 'font-medium text-[var(--g-on-surface-variant)]'
                      }`}
                    >
                      {item.label}
                    </span>
                  </>
                );
              }}
            </NavLink>
          );
        })}
      </nav>

      <LocationModal open={locationOpen} onClose={() => setLocationOpen(false)} />
      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
}
