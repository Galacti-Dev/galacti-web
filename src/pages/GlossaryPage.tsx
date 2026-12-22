import { ArrowLeft, ChevronRight, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Card } from '../components/ui/Card';
import { FilterChip } from '../components/ui/FilterChip';
import {
  GLOSSARY,
  GLOSSARY_GROUP_LABEL,
  searchGlossary,
  type GlossaryGroup,
  type GlossaryTerm,
} from '../data/knowledge/glossary';
import { KNOWLEDGE_SOURCES } from '../data/knowledge/sources';
import { useDocumentMeta } from '../hooks/useDocumentMeta';

const GROUPS = Object.keys(GLOSSARY_GROUP_LABEL) as GlossaryGroup[];

function countLabel(n: number): string {
  const few = n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14);
  return `${n} ${n === 1 ? 'pojęcie' : few ? 'pojęcia' : 'pojęć'}`;
}

function TermCard({ term, active }: { term: GlossaryTerm; active: boolean }) {
  return (
    <li
      id={term.id}
      className={`scroll-mt-4 rounded-[20px] border bg-[var(--g-surface-container)] p-4 sm:p-5 ${
        active ? 'border-[var(--g-primary)]' : 'border-transparent'
      }`}
    >
      <h2 className="text-[16px] font-bold text-[var(--g-on-surface)]">{term.term}</h2>
      <p className="mt-1 text-[14px] leading-relaxed text-[var(--g-on-surface)]">
        {term.definition}
      </p>
      {term.see && (
        <Link
          to={term.see.to}
          className="mt-1.5 inline-flex min-h-8 items-center gap-1 text-[13px] font-semibold text-[var(--g-on-surface)] underline decoration-[var(--g-outline)] underline-offset-4"
        >
          {term.see.label}
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      )}
      <p className="mt-1.5 text-[12px] text-[var(--g-on-surface-variant)]">
        Źródło:{' '}
        {term.sources.map((id, i) => {
          const { publisher, title, url } = KNOWLEDGE_SOURCES[id];
          const className = 'inline-block py-1 underline underline-offset-2';
          return (
            <span key={id}>
              {i > 0 && ', '}
              {url.startsWith('/') ? (
                <Link to={url} title={title} className={className}>
                  {publisher}
                </Link>
              ) : (
                <a href={url} target="_blank" rel="noreferrer" title={title} className={className}>
                  {publisher}
                </a>
              )}
            </span>
          );
        })}
      </p>
    </li>
  );
}

export function GlossaryPage() {
  const { hash, key } = useLocation();
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState<GlossaryGroup | 'all'>('all');
  const activeId = decodeURIComponent(hash.slice(1));

  useDocumentMeta({
    title: 'Słowniczek astronomiczny • Galacti',
    description: `${countLabel(GLOSSARY.length)} z astronomii amatorskiej, wyjaśnione prostym językiem i ze źródłami.`,
  });

  // A link to a term must work even when the current filter hides it.
  useEffect(() => {
    if (!activeId) {
      window.scrollTo(0, 0);
      return;
    }
    setQuery('');
    setGroup('all');
    const frame = requestAnimationFrame(() =>
      document.getElementById(activeId)?.scrollIntoView({ block: 'center' }),
    );
    return () => cancelAnimationFrame(frame);
  }, [activeId, key]);

  const results = useMemo(() => searchGlossary(GLOSSARY, query, group), [query, group]);

  return (
    <div className="mx-auto max-w-[760px] space-y-4">
      <div className="flex items-center gap-3">
        <Link
          to="/wiedza"
          aria-label="Wróć do bazy wiedzy"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--g-surface-container)] text-[var(--g-on-surface)] transition-colors hover:bg-[var(--g-surface-container-high)]"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        </Link>
        <h1 className="text-[24px] font-bold tracking-[-0.02em] text-[var(--g-on-surface)]">
          Słowniczek
        </h1>
      </div>

      <div className="relative">
        <Search
          className="pointer-events-none absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2 text-[var(--g-on-surface-variant)]"
          aria-hidden="true"
        />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Szukaj pojęcia (np. seeing, nów)..."
          aria-label="Szukaj pojęcia"
          className="h-13 w-full rounded-full bg-[var(--g-surface-container)] pr-4 pl-12 text-[14px] text-[var(--g-on-surface)] outline-none placeholder:text-[var(--g-on-surface-variant)] focus:ring-2 focus:ring-[var(--g-outline)]"
        />
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Dział słowniczka">
        <FilterChip active={group === 'all'} onClick={() => setGroup('all')}>
          Wszystkie
        </FilterChip>
        {GROUPS.map((g) => (
          <FilterChip key={g} active={group === g} onClick={() => setGroup(g)}>
            {GLOSSARY_GROUP_LABEL[g]}
          </FilterChip>
        ))}
      </div>

      <p role="status" className="text-[13px] text-[var(--g-on-surface-variant)]">
        {countLabel(results.length)}
      </p>

      {results.length > 0 ? (
        <ul className="space-y-3">
          {results.map((term) => (
            <TermCard key={term.id} term={term} active={term.id === activeId} />
          ))}
        </ul>
      ) : (
        <Card variant="card" className="p-6 text-center">
          <p className="text-[15px] font-semibold text-[var(--g-on-surface)]">
            Nie ma takiego pojęcia
          </p>
          <p className="mt-1 text-[13px] text-[var(--g-on-surface-variant)]">
            Sprawdź pisownię albo wybierz „Wszystkie”.
          </p>
        </Card>
      )}
    </div>
  );
}
