import { RefreshCw, X } from 'lucide-react';
import { useServiceWorkerUpdate } from '../../hooks/useServiceWorker';

export function UpdateToast() {
  const { updateAvailable, applyUpdate, dismissUpdate } = useServiceWorkerUpdate();

  if (!updateAvailable) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed right-4 bottom-24 left-4 z-50 flex justify-center lg:bottom-6 lg:left-auto"
    >
      <div className="flex w-full max-w-sm items-center justify-between gap-3 rounded-full border border-[var(--g-outline)] bg-[var(--g-surface-container-highest)] py-2 pr-2 pl-4 text-[13px] font-semibold text-[var(--g-on-surface)]">
        <span className="truncate">Dostępna nowa wersja</span>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={applyUpdate}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[var(--g-primary)] px-3.5 py-1.5 text-[12px] font-bold text-[var(--g-on-primary)] transition-opacity hover:opacity-90"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Odśwież
          </button>
          <button
            type="button"
            onClick={dismissUpdate}
            aria-label="Zamknij powiadomienie o aktualizacji"
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[var(--g-on-surface-variant)] hover:bg-[var(--g-surface-container-high)] hover:text-[var(--g-on-surface)]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
