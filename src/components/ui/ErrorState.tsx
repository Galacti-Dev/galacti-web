import { AlertCircle, RotateCcw } from 'lucide-react';
import { Card } from './Card';

interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
}

export function ErrorState({
  title = 'Nie udało się pobrać danych',
  message,
  onRetry,
}: ErrorStateProps) {
  return (
    <Card
      variant="card"
      className="flex flex-col items-start gap-3 border border-[var(--g-outline-variant)] p-5"
    >
      <div className="flex items-center gap-2.5 text-[var(--g-error)]">
        <AlertCircle className="h-5 w-5 shrink-0" />
        <p className="text-[14px] font-semibold">{title}</p>
      </div>
      <p className="text-[13px] leading-relaxed text-[var(--g-on-surface-variant)]">
        {message}
      </p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[var(--g-surface-container-high)] px-4 py-2 text-[13px] font-semibold text-[var(--g-on-surface)] transition-colors hover:bg-[var(--g-surface-container-highest)]"
        >
          <RotateCcw className="h-4 w-4" />
          Spróbuj ponownie
        </button>
      )}
    </Card>
  );
}
