import { useQuery } from '@tanstack/react-query';
import { Bookmark, BookmarkCheck, ChevronRight, ExternalLink, Share2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigationType, useParams } from 'react-router-dom';
import { ArticleContent, isSamePicture } from '../components/space/ArticleContent';
import { BackButton } from '../components/space/BackButton';
import { NewsImage } from '../components/space/NewsImage';
import { Card } from '../components/ui/Card';
import { ErrorState } from '../components/ui/ErrorState';
import { OfflineEmptyState } from '../components/ui/OfflineEmptyState';
import { Skeleton } from '../components/ui/Skeleton';
import { useArticle } from '../hooks/useArticle';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { useLocation } from '../hooks/useLocation';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { useSavedArticles } from '../hooks/useSavedArticles';
import { isNasaArticle, type FullArticle } from '../lib/api/nasaArticle';
import type { NewsArticle } from '../lib/api/spaceflightNews';
import { formatDateTime } from '../lib/format';
import { nasaArticleQuery } from '../lib/articleQueries';
import { spaceflightNewsQuery } from '../lib/queries';
import { findRelatedArticles } from '../lib/relatedArticles';
import { addSavedContent, removeArticle, saveArticle } from '../lib/savedArticles';

const ROUND_BUTTON =
  'flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-[var(--g-surface-container)] text-[var(--g-on-surface)] transition-colors hover:bg-[var(--g-surface-container-high)]';

function ArticleActions({ article, content }: { article: NewsArticle; content: FullArticle | null }) {
  const saved = useSavedArticles();
  const isSaved = saved?.has(article.id) ?? false;
  const [message, setMessage] = useState('');

  const toggleSaved = () => {
    setMessage(isSaved ? 'Usunięto z zapisanych' : 'Zapisano na później');
    void (isSaved ? removeArticle(article.id) : saveArticle(article, content));
  };

  const share = async () => {
    try {
      if (typeof navigator.share === 'function') {
        await navigator.share({ title: article.title, url: article.url });
        return;
      }
      await navigator.clipboard.writeText(article.url);
      setMessage('Skopiowano link');
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setMessage('Nie udało się udostępnić linku');
    }
  };

  const SavedIcon = isSaved ? BookmarkCheck : Bookmark;
  return (
    <div className="flex min-w-0 items-center gap-2">
      <p role="status" className="truncate text-[13px] text-[var(--g-on-surface-variant)]">
        {message}
      </p>
      <button
        type="button"
        onClick={toggleSaved}
        disabled={saved === null}
        aria-pressed={isSaved}
        aria-label="Zapisz na później"
        title={isSaved ? 'Usuń z zapisanych' : 'Zapisz na później'}
        className={`shrink-0 ${ROUND_BUTTON} ${isSaved ? 'bg-[var(--g-primary)]! text-[var(--g-on-primary)]!' : ''}`}
      >
        <SavedIcon className="h-5 w-5" aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={() => void share()}
        aria-label="Udostępnij link do źródła"
        title="Udostępnij link do źródła"
        className={`shrink-0 ${ROUND_BUTTON}`}
      >
        <Share2 className="h-5 w-5" aria-hidden="true" />
      </button>
    </div>
  );
}

function RelatedArticles({ article }: { article: NewsArticle }) {
  const { data: list } = useQuery(spaceflightNewsQuery);
  const { location } = useLocation();
  const related = useMemo(() => findRelatedArticles(article, list ?? []), [article, list]);
  if (related.length === 0) return null;

  return (
    <Card variant="card" className="p-5 sm:p-6">
      <h2 className="text-[17px] font-bold text-[var(--g-on-surface)]">Podobne artykuły</h2>
      <ul className="mt-2 divide-y divide-[var(--g-outline-variant)]">
        {related.map((item) => (
          <li key={item.id}>
            <Link
              to={`/kosmos/aktualnosci/${item.id}`}
              className="flex items-center gap-3 py-3 transition-opacity hover:opacity-80"
            >
              <NewsImage
                src={item.imageUrl}
                alt=""
                iconOnly
                className="h-13 w-17 shrink-0 rounded-[12px]"
              />
              <span className="min-w-0 flex-1">
                <span className="font-mono-tabular block text-[11.5px] text-[var(--g-on-surface-variant)]">
                  {item.newsSite} • {formatDateTime(item.publishedAt, location.timezone).slice(0, 5)}
                </span>
                <span
                  lang="en"
                  className="mt-0.5 line-clamp-3 block text-[14px] font-semibold leading-snug text-[var(--g-on-surface)]"
                >
                  {item.title}
                </span>
              </span>
              <ChevronRight
                className="h-4 w-4 shrink-0 text-[var(--g-on-surface-variant)]"
                aria-hidden="true"
              />
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function ArticleView({ article }: { article: NewsArticle }) {
  useDocumentMeta({ title: `${article.title} • Galacti`, description: article.summary });
  const { location } = useLocation();
  const isOnline = useOnlineStatus();
  const savedEntry = useSavedArticles()?.get(article.id);

  const isNasa = isNasaArticle(article.url);
  const query = useQuery({ ...nasaArticleQuery(article.url), enabled: isNasa });
  // A fresh "excluded" wins over a copy saved earlier
  const content = query.data
    ? query.data.status === 'full'
      ? query.data
      : null
    : (savedEntry?.content ?? null);
  const isLoading = isNasa && query.isPending && !content;

  const needsContent = Boolean(savedEntry && !savedEntry.content);
  useEffect(() => {
    if (needsContent && content) void addSavedContent(article.id, content);
  }, [article.id, content, needsContent]);

  const credit = isSamePicture(content?.lead?.src, article.imageUrl) ? content?.lead?.credit : '';
  const summary = article.summary && (
    <p lang="en" className="text-[15px] leading-relaxed text-[var(--g-on-surface)]">
      {article.summary}
    </p>
  );

  return (
    <article className="mx-auto max-w-[760px] space-y-4">
      <div className="flex items-center justify-between gap-3">
        <BackButton />
        <ArticleActions article={article} content={content} />
      </div>

      <figure>
        <NewsImage
          src={article.imageUrl}
          alt=""
          eager
          className="aspect-[16/10] w-full rounded-[24px]"
        />
        {credit && (
          <figcaption className="mt-2 text-[12px] leading-relaxed text-[var(--g-on-surface-variant)]">
            Zdjęcie: {credit}
          </figcaption>
        )}
      </figure>

      <header>
        <p className="font-mono-tabular text-[12px] text-[var(--g-on-surface-variant)]">
          {article.newsSite} • {formatDateTime(article.publishedAt, location.timezone)}
        </p>
        <h1
          lang="en"
          className="mt-2 text-[24px] font-bold leading-tight tracking-[-0.02em] text-[var(--g-on-surface)] sm:text-[30px]"
        >
          {article.title}
        </h1>
      </header>

      {!isNasa && summary}

      <a
        href={article.url}
        target="_blank"
        rel="noopener noreferrer"
        className="flex min-h-12 items-center justify-center gap-2 rounded-full bg-[var(--g-primary)] px-6 text-[15px] font-bold text-[var(--g-on-primary)] transition-opacity hover:opacity-90"
      >
        Czytaj w serwisie
        <ExternalLink className="h-4.5 w-4.5" aria-hidden="true" />
        <span className="sr-only">(otwiera nową kartę)</span>
      </a>

      {isNasa ? (
        <Card variant="card" className="p-5 sm:p-7">
          {content ? (
            <ArticleContent content={content} leadImage={article.imageUrl} />
          ) : (
            <>
              {summary}
              {isLoading ? (
                <div className="mt-5 space-y-2.5" role="status" aria-label="Wczytywanie treści">
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-11/12" />
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-2/3" />
                </div>
              ) : (
                <p className="mt-4 text-[13px] text-[var(--g-on-surface-variant)]">
                  {query.isError && !isOnline
                    ? 'Pełną treść wczytasz po połączeniu z internetem.'
                    : 'Pełny tekst jest dostępny w serwisie NASA.'}
                </p>
              )}
            </>
          )}
          <p className="mt-5 border-t border-[var(--g-outline)] pt-4 text-[13px] leading-relaxed text-[var(--g-on-surface-variant)]">
            Źródło: NASA, {new URL(article.url).hostname}
            <br />
            Galacti nie jest powiązane z NASA.
          </p>
        </Card>
      ) : (
        <p className="text-center text-[13px] text-[var(--g-on-surface-variant)]">
          Pełny tekst jest dostępny w serwisie {article.newsSite}.
        </p>
      )}

      <RelatedArticles article={article} />
    </article>
  );
}

function ArticleStatus({ children, title }: { children: React.ReactNode; title: string }) {
  useDocumentMeta({ title: `${title} • Galacti` });
  return (
    <div className="mx-auto max-w-[760px] space-y-4">
      <BackButton />
      {children}
    </div>
  );
}

export function ArticlePage() {
  const { id = '' } = useParams();
  const { article, isError, refetch } = useArticle(/^\d+$/.test(id) ? Number(id) : NaN);
  const isOnline = useOnlineStatus();
  const navigationType = useNavigationType();

  // The router keeps the old scroll position, which would open an article halfway down.
  useEffect(() => {
    if (navigationType === 'POP') return;
    window.scrollTo(0, 0);
    history.scrollRestoration = 'auto';
  }, [id, navigationType]);

  if (article) return <ArticleView key={article.id} article={article} />;

  if (article === null) {
    return (
      <ArticleStatus title="Nie znaleziono artykułu">
        <Card variant="card" className="p-6 text-center">
          <h1 className="text-[18px] font-bold text-[var(--g-on-surface)]">
            Nie znaleziono artykułu
          </h1>
          <p className="mt-2 text-[14px] text-[var(--g-on-surface-variant)]">
            Ten artykuł nie istnieje albo został usunięty.
          </p>
          <Link
            to="/kosmos/aktualnosci"
            className="mt-5 inline-flex min-h-11 items-center rounded-full bg-[var(--g-primary)] px-6 text-[14px] font-bold text-[var(--g-on-primary)]"
          >
            Zobacz aktualności
          </Link>
        </Card>
      </ArticleStatus>
    );
  }

  if (isError) {
    return (
      <ArticleStatus title="Artykuł">
        {isOnline ? (
          <ErrorState message="Nie udało się pobrać artykułu." onRetry={refetch} />
        ) : (
          <OfflineEmptyState title="Tego artykułu nie ma na urządzeniu" />
        )}
      </ArticleStatus>
    );
  }

  return (
    <div className="mx-auto max-w-[760px] space-y-4" role="status" aria-label="Wczytywanie artykułu">
      <Skeleton className="h-11 w-11 rounded-full" />
      <Skeleton className="aspect-[16/10] w-full rounded-[24px]" />
      <Skeleton className="h-4 w-44" />
      <Skeleton className="h-8 w-full" />
      <Skeleton className="h-12 w-full rounded-full" />
    </div>
  );
}
