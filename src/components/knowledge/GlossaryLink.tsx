import { CircleHelp } from 'lucide-react';
import { Link } from 'react-router-dom';

interface GlossaryLinkProps {
  id: string;
  term: string;
  className?: string;
  onClick?: () => void;
}

/** Small "what is this" icon next to a term. Kept to a few places on purpose. */
export function GlossaryLink({ id, term, className = '', onClick }: GlossaryLinkProps) {
  return (
    <Link
      to={`/wiedza/slowniczek#${id}`}
      onClick={onClick}
      aria-label={`${term}: wyjaśnienie w słowniczku`}
      title="Co to znaczy?"
      className={`-my-1 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full align-middle text-[var(--g-on-surface-variant)] transition-colors hover:text-[var(--g-on-surface)] ${className}`}
    >
      <CircleHelp className="h-3.5 w-3.5" aria-hidden="true" />
    </Link>
  );
}
