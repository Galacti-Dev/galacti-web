import type { ArticleBlock, ArticleImage, FullArticle, InlineText } from '../../lib/api/nasaArticle';
import { NewsImage } from './NewsImage';

function Inline({ content }: { content: InlineText[] }) {
  return content.map((run, i) => {
    let node = <>{run.text}</>;
    if (run.italic) node = <em>{node}</em>;
    if (run.bold) node = <strong className="font-bold">{node}</strong>;
    if (run.href) {
      node = (
        <a
          href={run.href}
          target="_blank"
          rel="noopener noreferrer"
          className="underline decoration-[var(--g-outline)] underline-offset-3 [overflow-wrap:anywhere] hover:decoration-[var(--g-on-surface)]"
        >
          {node}
        </a>
      );
    }
    return <span key={i}>{node}</span>;
  });
}

function Picture({ image }: { image: ArticleImage }) {
  return (
    <figure>
      <div
        className="overflow-hidden rounded-[14px]"
        style={{ aspectRatio: image.width && image.height ? `${image.width} / ${image.height}` : '16 / 10' }}
      >
        <NewsImage src={image.src} alt={image.alt} className="h-full w-full" />
      </div>
      <figcaption className="mt-2 text-[12.5px] leading-relaxed text-[var(--g-on-surface-variant)]">
        {image.caption} <span lang="pl">Zdjęcie: {image.credit}</span>
      </figcaption>
    </figure>
  );
}

function Block({ block, topLevel }: { block: ArticleBlock; topLevel: 2 | 3 }) {
  switch (block.type) {
    case 'heading': {
      // No gap between the title of the page (h1) and the first level used in the text
      const Heading = block.level === topLevel ? 'h2' : 'h3';
      return (
        <Heading className="pt-2 text-[18px] font-bold leading-snug tracking-[-0.01em]">
          <Inline content={block.content} />
        </Heading>
      );
    }
    case 'paragraph':
      return (
        <p className="whitespace-pre-line">
          <Inline content={block.content} />
        </p>
      );
    case 'quote':
      return (
        <blockquote className="border-l-2 border-[var(--g-outline)] pl-4 font-semibold whitespace-pre-line">
          <Inline content={block.content} />
        </blockquote>
      );
    case 'list': {
      const List = block.ordered ? 'ol' : 'ul';
      return (
        <List
          className={`space-y-1.5 pl-5 marker:text-[var(--g-on-surface-variant)] ${block.ordered ? 'list-decimal' : 'list-disc'}`}
        >
          {block.items.map((item, i) => (
            <li key={i}>
              <Inline content={item} />
            </li>
          ))}
        </List>
      );
    }
    case 'image':
      return <Picture image={block} />;
  }
}

interface ArticleContentProps {
  content: FullArticle;
  /** The picture at the top of the page, which the text should not repeat */
  leadImage: string | null;
}

const pathOf = (url: string) => new URL(url).pathname;

export function isSamePicture(a: string | null | undefined, b: string | null | undefined): boolean {
  return Boolean(a && b) && pathOf(a!) === pathOf(b!);
}

/** Full text of a NASA article, built from the cleaned data. Never from HTML. */
export function ArticleContent({ content, leadImage }: ArticleContentProps) {
  const blocks = content.blocks.filter(
    (block) => block.type !== 'image' || !isSamePicture(block.src, leadImage),
  );
  const topLevel = blocks.some((b) => b.type === 'heading' && b.level === 2) ? 2 : 3;
  return (
    <>
      <div lang="en" className="space-y-4 text-[15px] leading-relaxed text-[var(--g-on-surface)]">
        {blocks.map((block, i) => (
          <Block key={i} block={block} topLevel={topLevel} />
        ))}
      </div>
      {(content.omittedImages || content.omittedMedia) && (
        <div className="mt-5 space-y-1 text-[13px] text-[var(--g-on-surface-variant)]">
          {content.omittedImages && <p>Część zdjęć pominięto, zobacz je w źródle.</p>}
          {content.omittedMedia && <p>Wideo, galerie i tabele zobaczysz w źródle.</p>}
        </div>
      )}
    </>
  );
}
