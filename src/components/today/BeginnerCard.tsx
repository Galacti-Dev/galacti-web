import { BookOpen, X } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { STORAGE_KEYS } from '../../lib/constants';

function wasDismissed(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEYS.beginnerCardDismissed) === '1';
  } catch {
    return false;
  }
}

/** Entry to the knowledge base for newcomers. Once closed, it never comes back. */
export function BeginnerCard() {
  const [hidden, setHidden] = useState(wasDismissed);
  if (hidden) return null;

  const dismiss = () => {
    setHidden(true);
    try {
      localStorage.setItem(STORAGE_KEYS.beginnerCardDismissed, '1');
    } catch {
      // Ignore storage errors
    }
  };

  return (
    <div className="flex items-center gap-1 rounded-[24px] bg-[var(--g-surface-container)] pr-2">
      <Link
        to="/wiedza/pierwsza-noc"
        className="flex min-w-0 flex-1 items-center gap-3.5 rounded-l-[24px] p-4 sm:p-5"
      >
        <BookOpen className="h-5 w-5 shrink-0 text-[var(--g-on-surface)]" aria-hidden="true" />
        <span className="min-w-0">
          <span className="block text-[15px] font-bold text-[var(--g-on-surface)]">Zaczynasz?</span>
          <span className="block text-[13px] leading-snug text-[var(--g-on-surface-variant)]">
            Poradnik: pierwsza noc pod niebem
          </span>
        </span>
      </Link>
      <button
        type="button"
        onClick={dismiss}
        aria-label="Zamknij kartę „Zaczynasz?”"
        className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--g-on-surface-variant)] transition-colors hover:bg-[var(--g-surface-container-high)] hover:text-[var(--g-on-surface)]"
      >
        <X className="h-5 w-5" aria-hidden="true" />
      </button>
    </div>
  );
}
