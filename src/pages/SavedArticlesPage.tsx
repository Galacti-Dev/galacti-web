import { Bookmark } from 'lucide-react';
import { useEffect, useMemo } from 'react';
import { useNavigationType } from 'react-router-dom';
import { BackButton } from '../components/space/BackButton';
import { NewsCard } from '../components/space/NewsCard';
import { Card } from '../components/ui/Card';
import { Skeleton } from '../components/ui/Skeleton';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { useListPosition } from '../hooks/useListPosition';
import { useSavedArticles } from '../hooks/useSavedArticles';

export function SavedArticlesPage() {
  useDocumentMeta({ title: 'Zapisane artykuły • Kosmos • Galacti' });
  const saved = useSavedArticles();
  const articles = useMemo(
    () => saved && [...saved.values()].sort((a, b) => b.savedAt - a.savedAt),
    [saved],
  );
  const rememberPosition = useListPosition(articles !== null);
  const navigationType = useNavigationType();

  useEffect(() => {
    if (navigationType !== 'POP') window.scrollTo(0, 0);
  }, [navigationType]);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <BackButton />
        <h1 className="text-[22px] font-bold tracking-[-0.02em] text-[var(--g-on-surface)]">
          Zapisane artykuły
        </h1>
      </div>

      {articles === null ? (
        <Skeleton className="h-80 w-full rounded-[24px]" />
      ) : articles.length === 0 ? (
        <Card variant="card" className="flex flex-col items-center gap-2 p-6 text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--g-surface-container-high)] text-[var(--g-on-surface-variant)]">
            <Bookmark className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="text-[15px] font-bold text-[var(--g-on-surface)]">
            Nie masz zapisanych artykułów
          </p>
          <p className="max-w-sm text-[13px] leading-relaxed text-[var(--g-on-surface-variant)]">
            Otwórz artykuł i dotknij zakładki u góry. Przeczytasz go tu także bez internetu.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">
          {articles.map(({ article }) => (
            <NewsCard key={article.id} article={article} onOpen={rememberPosition} />
          ))}
        </div>
      )}
    </div>
  );
}
