import { WifiOff } from 'lucide-react';
import { Card } from './Card';

interface OfflineEmptyStateProps {
  title?: string;
  compact?: boolean;
}

export function OfflineEmptyState({
  title = 'Brak zapisanych danych',
  compact = false,
}: OfflineEmptyStateProps) {
  if (compact) {
    return (
      <div className="space-y-1">
        <p className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[var(--g-on-surface)]">
          <WifiOff className="h-3.5 w-3.5 shrink-0 text-[var(--g-on-surface-variant)]" />
          Brak zapisanych danych
        </p>
        <p className="text-[11.5px] leading-snug text-[var(--g-on-surface-variant)]">
          Połącz się z internetem, żeby je pobrać.
        </p>
      </div>
    );
  }

  return (
    <Card variant="card" className="flex flex-col items-center justify-center gap-2 p-6 text-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--g-surface-container-high)] text-[var(--g-on-surface-variant)]">
        <WifiOff className="h-5 w-5" />
      </div>
      <p className="text-[15px] font-bold text-[var(--g-on-surface)]">{title}</p>
      <p className="max-w-sm text-[13px] leading-relaxed text-[var(--g-on-surface-variant)]">
        Brak zapisanych danych. Połącz się z internetem, żeby je pobrać.
      </p>
    </Card>
  );
}
