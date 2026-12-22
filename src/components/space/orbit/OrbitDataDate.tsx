interface OrbitDataDateProps {
  fetchedAt: number;
  /** The list is older than it should be, because a newer one could not be downloaded */
  refreshFailed: boolean;
  timeZone: string;
}

function formatDateTime(ms: number, timeZone: string): string {
  return new Date(ms).toLocaleString('pl-PL', {
    timeZone,
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function OrbitDataDate({ fetchedAt, refreshFailed, timeZone }: OrbitDataDateProps) {
  return (
    <span className="text-right">
      dane z:{' '}
      <span className="font-mono-tabular font-semibold text-[var(--g-on-surface)]">
        {formatDateTime(fetchedAt, timeZone)}
      </span>
      {refreshFailed && <span className="block">nie udało się odświeżyć</span>}
    </span>
  );
}
