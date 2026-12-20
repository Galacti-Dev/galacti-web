import { Compass } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Card } from '../components/ui/Card';

export function NotFoundPage() {
  return (
    <div className="flex min-h-[60dvh] items-center justify-center py-10">
      <Card
        variant="hero"
        className="flex w-full max-w-md flex-col items-center p-8 text-center"
      >
        <div className="flex h-14 w-14 items-center justify-center rounded-[18px] bg-[var(--g-surface-container-high)] text-[var(--g-on-surface)]">
          <Compass className="h-7 w-7" />
        </div>
        <p className="font-mono-tabular mt-4 text-[13px] font-semibold text-[var(--g-on-surface-variant)]">
          404
        </p>
        <h1 className="mt-1 text-[22px] font-bold tracking-[-0.02em] text-[var(--g-on-surface)]">
          Nie znaleziono strony
        </h1>
        <p className="mt-2 text-[14px] leading-relaxed text-[var(--g-on-surface-variant)]">
          Podany adres nie istnieje lub został przeniesiony.
        </p>
        <Link
          to="/"
          className="mt-6 inline-flex items-center rounded-full bg-[var(--g-primary)] px-6 py-2.5 text-[14px] font-bold text-[var(--g-on-primary)] transition-opacity hover:opacity-90"
        >
          Wróć do Dzisiaj
        </Link>
      </Card>
    </div>
  );
}
