import { Link } from 'react-router-dom';
import type { NewsArticle } from '../../lib/api/spaceflightNews';
import { formatRelativeHoursAgo } from '../../lib/format';
import { Card } from '../ui/Card';
import { NewsImage } from './NewsImage';

interface NewsCardProps {
  article: NewsArticle;
  onOpen: (articleId: number) => void;
}

export function NewsCard({ article, onOpen }: NewsCardProps) {
  return (
    <Link
      to={`/kosmos/aktualnosci/${article.id}`}
      data-article-id={article.id}
      onClick={() => onOpen(article.id)}
      className="group block"
    >
      <Card
        variant="card"
        className="flex h-full flex-col overflow-hidden transition-colors hover:bg-[var(--g-surface-container-high)]"
      >
        <NewsImage
          src={article.imageUrl}
          alt={article.title}
          className="aspect-[16/10] w-full"
          imgClassName="transition-transform duration-300 group-hover:scale-[1.02]"
        />
        <div className="flex flex-1 flex-col p-5">
          <p className="font-mono-tabular text-[12px] text-[var(--g-on-surface-variant)]">
            {article.newsSite} • {formatRelativeHoursAgo(article.publishedAt)}
          </p>
          <h2 className="mt-2 text-[19px] font-bold leading-snug tracking-[-0.02em] text-[var(--g-on-surface)] sm:text-[20px]">
            {article.title}
          </h2>
          {article.summary && (
            <p className="mt-2 line-clamp-3 text-[14px] leading-relaxed text-[var(--g-on-surface-variant)]">
              {article.summary}
            </p>
          )}
        </div>
      </Card>
    </Link>
  );
}
