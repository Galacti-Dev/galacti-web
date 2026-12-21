import { useQueryClient } from '@tanstack/react-query';
import { WifiOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useLocation } from '../../hooks/useLocation';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import { shouldPersistQueryKey } from '../../lib/cachePolicy';
import { formatTime } from '../../lib/format';

/**
 * Reserved-height top status bar (h-7) so appearing offline never shifts layout (CLS = 0)
 * and never overlaps the TopBar location pill.
 */
export function OfflineBanner() {
  const isOnline = useOnlineStatus();
  const queryClient = useQueryClient();
  const { location } = useLocation();
  const [latestUpdatedAt, setLatestUpdatedAt] = useState<number>(0);

  useEffect(() => {
    if (isOnline) return;
    const computeLatest = () => {
      const queries = queryClient.getQueryCache().getAll();
      let maxTs = 0;
      for (const q of queries) {
        if (shouldPersistQueryKey(q.queryKey) && q.state.dataUpdatedAt > maxTs) {
          maxTs = q.state.dataUpdatedAt;
        }
      }
      setLatestUpdatedAt(maxTs);
    };
    computeLatest();
    return queryClient.getQueryCache().subscribe(computeLatest);
  }, [isOnline, queryClient]);

  const timeZone = location.timezone ?? 'Europe/Warsaw';
  const text =
    latestUpdatedAt > 0
      ? `Tryb offline. Pokazuję dane z ${formatTime(new Date(latestUpdatedAt), timeZone)}`
      : 'Tryb offline. Brak zapisanych danych z sieci';

  return (
    <div
      className={`sticky top-0 z-40 flex h-7 w-full items-center justify-center px-3 transition-opacity duration-200 ${
        isOnline
          ? 'pointer-events-none opacity-0'
          : 'border-b border-[var(--g-outline)] bg-[var(--g-surface-container-highest)] opacity-100'
      }`}
      aria-hidden={isOnline}
    >
      {!isOnline && (
        <div
          role="status"
          aria-live="polite"
          className="inline-flex max-w-full items-center gap-1.5 text-[11px] font-semibold text-[var(--g-on-surface)]"
        >
          <WifiOff className="h-3 w-3 shrink-0 text-[var(--g-primary)]" />
          <span className="font-mono-tabular truncate">{text}</span>
        </div>
      )}
    </div>
  );
}
