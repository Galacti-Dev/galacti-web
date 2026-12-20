import { ChevronDown, Eye, EyeOff, MapPin, SlidersHorizontal } from 'lucide-react';
import { useLocation } from '../../hooks/useLocation';
import { useTheme } from '../../hooks/useTheme';

interface TopBarProps {
  onOpenLocation: () => void;
  onOpenSettings: () => void;
}

export function TopBar({ onOpenLocation, onOpenSettings }: TopBarProps) {
  const { location } = useLocation();
  const { theme, toggleTheme } = useTheme();
  const isRed = theme === 'red-light';

  return (
    <header className="flex w-full items-center justify-between gap-2 py-3 sm:gap-3 lg:py-5">
      <button
        type="button"
        onClick={onOpenLocation}
        aria-label={`Lokalizacja obserwacyjna: ${location.name}, Bortle ${location.bortle}`}
        className="flex h-10 min-w-0 cursor-pointer items-center gap-1.5 rounded-full bg-[var(--g-surface-container)] px-3 text-[13px] font-semibold text-[var(--g-on-surface)] transition-colors hover:bg-[var(--g-surface-container-high)] sm:h-11 sm:gap-2 sm:px-4 sm:text-[14px]"
      >
        <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--g-on-surface)] sm:h-4 sm:w-4" />
        <span className="truncate whitespace-nowrap">
          {location.name} • Bortle {location.bortle}
        </span>
        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[var(--g-on-surface-variant)] sm:h-4 sm:w-4" />
      </button>

      <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={
            isRed
              ? 'Przełącz na motyw ciemny (monochrome)'
              : 'Przełącz na tryb nocny (red light)'
          }
          title={isRed ? 'Tryb nocny (red light) aktywny' : 'Włącz tryb nocny (red light)'}
          aria-pressed={isRed}
          className={`flex h-10 w-10 cursor-pointer items-center justify-center rounded-full transition-colors sm:h-12 sm:w-12 ${
            isRed
              ? 'bg-[var(--g-primary)] text-[var(--g-on-primary)]'
              : 'bg-[var(--g-surface-container)] text-[var(--g-on-surface)] hover:bg-[var(--g-surface-container-high)]'
          }`}
        >
          {isRed ? <EyeOff className="h-4.5 w-4.5 sm:h-5 sm:w-5" /> : <Eye className="h-4.5 w-4.5 sm:h-5 sm:w-5" />}
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Ustawienia"
          title="Ustawienia"
          className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-[var(--g-surface-container)] text-[var(--g-on-surface)] transition-colors hover:bg-[var(--g-surface-container-high)] sm:h-12 sm:w-12"
        >
          <SlidersHorizontal className="h-4.5 w-4.5 sm:h-5 sm:w-5" />
        </button>
      </div>
    </header>
  );
}
