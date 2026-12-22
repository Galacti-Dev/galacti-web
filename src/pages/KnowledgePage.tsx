import { BookA, ChevronRight, TriangleAlert } from 'lucide-react';
import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { CatalogTabs } from '../components/catalogs/CatalogTabs';
import { Card } from '../components/ui/Card';
import { GUIDES } from '../data/knowledge/guides';
import { useDocumentMeta } from '../hooks/useDocumentMeta';

export function KnowledgePage() {
  useDocumentMeta({
    title: 'Baza wiedzy • Galacti',
    description:
      'Poradniki astronomiczne dla początkujących i słowniczek pojęć. Po polsku, ze źródłami, także offline.',
  });

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="space-y-4">
      <CatalogTabs value="wiedza" />

      <div>
        <h1 className="text-[26px] font-bold tracking-[-0.02em] text-[var(--g-on-surface)]">
          Baza wiedzy
        </h1>
        <p className="mt-1 text-[14px] text-[var(--g-on-surface-variant)]">
          Krótkie poradniki na początek. Działają też bez internetu.
        </p>
      </div>

      <Link to="/wiedza/slowniczek" className="block">
        <Card
          variant="hero"
          tone="high"
          className="flex items-center gap-4 p-5 transition-colors hover:bg-[var(--g-surface-container-highest)] sm:p-6"
        >
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[18px] bg-[var(--g-primary)] text-[var(--g-on-primary)]">
            <BookA className="h-7 w-7" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-[19px] font-bold text-[var(--g-on-surface)]">Słowniczek</h2>
            <p className="mt-0.5 text-[13px] text-[var(--g-on-surface-variant)]">
              Od apertury do zorzy, z wyszukiwarką
            </p>
          </div>
          <ChevronRight
            className="h-5 w-5 shrink-0 text-[var(--g-on-surface-variant)]"
            aria-hidden="true"
          />
        </Card>
      </Link>

      <ul className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-4">
        {GUIDES.map((guide) => (
          <li key={guide.slug}>
            <Link to={`/wiedza/${guide.slug}`} className="block h-full">
              <Card
                variant="card"
                className="flex h-full items-center gap-3 p-5 transition-colors hover:bg-[var(--g-surface-container-high)]"
              >
                <div className="min-w-0 flex-1">
                  <h2 className="flex items-center gap-2 text-[16px] font-bold text-[var(--g-on-surface)]">
                    {guide.warning && (
                      <TriangleAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
                    )}
                    {guide.title}
                  </h2>
                  <p className="mt-1 text-[13px] leading-snug text-[var(--g-on-surface-variant)]">
                    {guide.summary}
                  </p>
                </div>
                <ChevronRight
                  className="h-5 w-5 shrink-0 text-[var(--g-on-surface-variant)]"
                  aria-hidden="true"
                />
              </Card>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
