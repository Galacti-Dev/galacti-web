import { ExternalLink } from 'lucide-react';
import { KNOWLEDGE_SOURCES, type SourceId } from '../../data/knowledge/sources';
import { Card } from '../ui/Card';

export function SourceList({ ids }: { ids: readonly SourceId[] }) {
  return (
    <Card variant="card" className="p-5 sm:p-6">
      <h2 className="text-[16px] font-bold text-[var(--g-on-surface)]">Źródła</h2>
      <ul className="mt-2">
        {ids.map((id) => {
          const { publisher, title, url } = KNOWLEDGE_SOURCES[id];
          return (
            <li key={id}>
              <a
                href={url}
                target="_blank"
                rel="noreferrer"
                className="flex min-h-11 items-center justify-between gap-3 py-2 text-[13px] leading-snug text-[var(--g-on-surface)] hover:underline"
              >
                <span>
                  <span className="text-[var(--g-on-surface-variant)]">{publisher}: </span>
                  <span lang="en">{title}</span>
                </span>
                <ExternalLink
                  className="h-3.5 w-3.5 shrink-0 text-[var(--g-on-surface-variant)]"
                  aria-hidden="true"
                />
              </a>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-[12px] leading-snug text-[var(--g-on-surface-variant)]">
        Strony po angielsku, sprawdzone 22.12.2026. Tekst napisaliśmy własnymi słowami.
      </p>
    </Card>
  );
}
