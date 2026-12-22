import { ArrowLeft, Check, ChevronRight, TriangleAlert } from 'lucide-react';
import { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { RichText } from '../components/knowledge/RichText';
import { SourceList } from '../components/knowledge/SourceList';
import { useShellActions } from '../components/layout/ShellActions';
import { Card } from '../components/ui/Card';
import {
  findGuide,
  GUIDES,
  type Guide,
  type GuideAction,
  type GuideLink,
} from '../data/knowledge/guides';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { useTheme } from '../hooks/useTheme';

function BackLink() {
  return (
    <Link
      to="/wiedza"
      aria-label="Wróć do bazy wiedzy"
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--g-surface-container)] text-[var(--g-on-surface)] transition-colors hover:bg-[var(--g-surface-container-high)]"
    >
      <ArrowLeft className="h-5 w-5" aria-hidden="true" />
    </Link>
  );
}

const LINK_ROW_CLASS =
  'flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-[14px] bg-[var(--g-surface-container-high)] px-4 py-2.5 text-left transition-colors hover:bg-[var(--g-surface-container-highest)]';

function LinkRow({ link }: { link: GuideLink }) {
  const { openLocation } = useShellActions();
  const { toggleTheme } = useTheme();
  const actions: Record<GuideAction, () => void> = {
    'open-location': openLocation,
    'toggle-red-light': toggleTheme,
  };

  const content = (
    <>
      <span className="min-w-0 flex-1">
        <span className="block text-[14px] font-semibold text-[var(--g-on-surface)]">
          {link.label}
        </span>
        <span className="block text-[12.5px] leading-snug text-[var(--g-on-surface-variant)]">
          {link.hint}
        </span>
      </span>
      <ChevronRight
        className="h-4 w-4 shrink-0 text-[var(--g-on-surface-variant)]"
        aria-hidden="true"
      />
    </>
  );

  if ('action' in link) {
    return (
      <button type="button" onClick={actions[link.action]} className={LINK_ROW_CLASS}>
        {content}
      </button>
    );
  }
  return (
    <Link to={link.to} className={LINK_ROW_CLASS}>
      {content}
    </Link>
  );
}

function Warning({ warning }: { warning: NonNullable<Guide['warning']> }) {
  return (
    <section
      aria-label="Ostrzeżenie"
      className="rounded-[28px] border-2 border-[var(--g-error)] bg-[var(--g-error-container)] p-5 text-[var(--g-on-error-container)] sm:p-6"
    >
      <h2 className="flex items-start gap-3 text-[18px] font-bold leading-snug">
        <TriangleAlert className="mt-0.5 h-6 w-6 shrink-0" aria-hidden="true" />
        {warning.title}
      </h2>
      <ul className="mt-3 list-disc space-y-2 pl-5 text-[14.5px] leading-relaxed">
        {warning.points.map((point) => (
          <li key={point}>{point}</li>
        ))}
      </ul>
    </section>
  );
}

function GuideView({ guide }: { guide: Guide }) {
  useDocumentMeta({ title: `${guide.title} • Galacti`, description: guide.summary });
  const next = GUIDES[(GUIDES.indexOf(guide) + 1) % GUIDES.length];

  return (
    <article className="mx-auto max-w-[760px] space-y-4">
      <div className="flex items-start gap-3">
        <BackLink />
        <div className="min-w-0 pt-1">
          <h1 className="text-[24px] font-bold leading-tight tracking-[-0.02em] text-[var(--g-on-surface)]">
            {guide.title}
          </h1>
          <p className="mt-1 text-[14px] leading-snug text-[var(--g-on-surface-variant)]">
            {guide.summary}
          </p>
        </div>
      </div>

      {guide.warning && <Warning warning={guide.warning} />}

      <Card variant="hero" tone="high" className="p-5 sm:p-6">
        <h2 className="text-[16px] font-bold text-[var(--g-on-surface)]">W skrócie</h2>
        <ul className="mt-3 space-y-2.5 text-[14.5px] leading-snug text-[var(--g-on-surface)]">
          {guide.keyPoints.map((point) => (
            <li key={point} className="flex items-start gap-2.5">
              <Check className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              {point}
            </li>
          ))}
        </ul>
      </Card>

      <Card
        variant="hero"
        className="space-y-7 p-5 text-[15px] leading-relaxed text-[var(--g-on-surface)] sm:p-7"
      >
        {guide.sections.map((section) => {
          const paragraphs = section.paragraphs?.map((text) => (
            <p key={text} className="mt-2.5">
              <RichText text={text} />
            </p>
          ));
          return (
            <section key={section.heading}>
              <h2 className="text-[18px] font-bold tracking-[-0.01em]">{section.heading}</h2>
              {/* A lone paragraph reads as a note under the list; two or more introduce it. */}
              {paragraphs && (!section.list || paragraphs.length > 1) && paragraphs}
              {section.list && (
                <ul className="mt-2.5 list-disc space-y-1.5 pl-5 marker:text-[var(--g-on-surface-variant)]">
                  {section.list.map((item) => (
                    <li key={item}>
                      <RichText text={item} />
                    </li>
                  ))}
                </ul>
              )}
              {section.list && paragraphs?.length === 1 && paragraphs}
            </section>
          );
        })}
      </Card>

      <Card variant="card" className="p-5 sm:p-6">
        <h2 className="text-[16px] font-bold text-[var(--g-on-surface)]">Wypróbuj w Galacti</h2>
        <ul className="mt-3 space-y-2">
          {guide.links.map((link) => (
            <li key={link.label}>
              <LinkRow link={link} />
            </li>
          ))}
        </ul>
      </Card>

      <SourceList ids={guide.sources} />

      <Link
        to={`/wiedza/${next.slug}`}
        className="flex items-center justify-between gap-3 rounded-[24px] bg-[var(--g-surface-container)] p-5 transition-colors hover:bg-[var(--g-surface-container-high)]"
      >
        <span className="min-w-0">
          <span className="block text-[12px] text-[var(--g-on-surface-variant)]">
            Następny poradnik
          </span>
          <span className="block text-[15px] font-bold text-[var(--g-on-surface)]">
            {next.title}
          </span>
        </span>
        <ChevronRight className="h-5 w-5 shrink-0" aria-hidden="true" />
      </Link>
    </article>
  );
}

function GuideNotFound() {
  useDocumentMeta({ title: 'Nie znaleziono poradnika • Galacti' });
  return (
    <Card variant="hero" className="mx-auto max-w-md p-8 text-center">
      <h1 className="text-[22px] font-bold text-[var(--g-on-surface)]">
        Nie znaleziono poradnika
      </h1>
      <p className="mt-2 text-[14px] text-[var(--g-on-surface-variant)]">
        Taki adres nie istnieje w bazie wiedzy.
      </p>
      <Link
        to="/wiedza"
        className="mt-6 inline-flex rounded-full bg-[var(--g-primary)] px-6 py-2.5 text-[14px] font-bold text-[var(--g-on-primary)]"
      >
        Zobacz wszystkie poradniki
      </Link>
    </Card>
  );
}

export function GuidePage() {
  const { slug } = useParams();
  const guide = findGuide(slug);

  // The router keeps the old scroll position, which would open a guide halfway down.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [slug]);

  return guide ? <GuideView guide={guide} /> : <GuideNotFound />;
}
