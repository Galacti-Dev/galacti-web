import type { ArticleBlock, InlineText, NasaArticleResponse } from '../../../api/nasa-article';

export type { ArticleBlock, ArticleImage, FullArticle, InlineText } from '../../../api/nasa-article';

/** Addresses the proxy accepts. For all other sites the app never asks for the text. */
export function isNasaArticle(url: string): boolean {
  return /^https:\/\/(?:www|science)\.nasa\.gov\/./.test(url);
}

export const nasaArticleUrl = (url: string) => `/api/nasa-article?url=${encodeURIComponent(url)}`;

const isHttps = (url: unknown): url is string => typeof url === 'string' && /^https:\/\//.test(url);

function isContent(value: unknown): value is InlineText[] {
  return (
    Array.isArray(value) &&
    value.every(
      (run) => typeof run?.text === 'string' && (run.href === undefined || isHttps(run.href)),
    )
  );
}

function isBlock(block: ArticleBlock): boolean {
  switch (block?.type) {
    case 'heading':
    case 'paragraph':
    case 'quote':
      return isContent(block.content);
    case 'list':
      return Array.isArray(block.items) && block.items.every(isContent);
    case 'image':
      return isHttps(block.src);
    default:
      return false;
  }
}

/** The proxy has cleaned the text already. This only makes sure that nothing else gets through. */
export function parseNasaArticle(data: NasaArticleResponse): NasaArticleResponse {
  if (data?.status === 'excluded') return { status: 'excluded' };
  if (data?.status !== 'full' || !Array.isArray(data.blocks)) {
    throw new Error('NASA: nieznany format odpowiedzi');
  }
  return {
    status: 'full',
    blocks: data.blocks.filter(isBlock),
    lead: isHttps(data.lead?.src)
      ? { src: data.lead.src, credit: String(data.lead.credit ?? '') }
      : null,
    omittedImages: data.omittedImages === true,
    omittedMedia: data.omittedMedia === true,
  };
}

export async function fetchNasaArticle(url: string): Promise<NasaArticleResponse> {
  const res = await fetch(nasaArticleUrl(url));
  if (!res.ok) throw new Error(`NASA HTTP ${res.status}`);
  return parseNasaArticle((await res.json()) as NasaArticleResponse);
}
