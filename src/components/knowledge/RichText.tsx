import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { INTERNAL_LINK } from '../../lib/knowledgeLinks';

/** Renders text with internal links written as `[label](/path)`. */
export function RichText({ text }: { text: string }) {
  const parts: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(INTERNAL_LINK)) {
    parts.push(text.slice(last, m.index));
    parts.push(
      <Link
        key={m.index}
        to={m[2]}
        className="font-semibold underline decoration-[var(--g-outline)] underline-offset-4 hover:decoration-[var(--g-on-surface)]"
      >
        {m[1]}
      </Link>,
    );
    last = m.index + m[0].length;
  }
  parts.push(text.slice(last));
  return <>{parts}</>;
}
