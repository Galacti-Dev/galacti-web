import { ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

/** One step back in the app, or to the news list when this page was opened from a link. */
export function BackButton() {
  const navigate = useNavigate();
  const goBack = () => {
    const index = (window.history.state as { idx?: number } | null)?.idx ?? 0;
    if (index > 0) void navigate(-1);
    else void navigate('/kosmos/aktualnosci', { replace: true });
  };
  return (
    <button
      type="button"
      onClick={goBack}
      aria-label="Wstecz"
      className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[var(--g-surface-container)] text-[var(--g-on-surface)] transition-colors hover:bg-[var(--g-surface-container-high)]"
    >
      <ArrowLeft className="h-5 w-5" aria-hidden="true" />
    </button>
  );
}
