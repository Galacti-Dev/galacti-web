import { parseDocument } from 'htmlparser2';

/*
 * Full text of NASA articles, read from the RSS feed of a single article.
 *
 * This function alone decides what may be shown. The browser gets plain data, never HTML, and
 * nothing at all from articles whose rights are unclear: outside authors, NIAC studies, JPL and
 * texts with a copyright notice. See https://www.nasa.gov/nasa-brand-center/images-and-media/
 */

export interface InlineText {
  text: string;
  bold?: true;
  italic?: true;
  href?: string;
}

export interface ArticleImage {
  type: 'image';
  src: string;
  alt: string;
  caption: string;
  credit: string;
  width?: number;
  height?: number;
}

export type ArticleBlock =
  | { type: 'heading'; level: 2 | 3; content: InlineText[] }
  | { type: 'paragraph'; content: InlineText[] }
  | { type: 'quote'; content: InlineText[] }
  | { type: 'list'; ordered: boolean; items: InlineText[][] }
  | ArticleImage;

export interface FullArticle {
  status: 'full';
  blocks: ArticleBlock[];
  /** The opening picture. The news list shows the same one, so its credit is needed there too. */
  lead: { src: string; credit: string } | null;
  omittedImages: boolean;
  /** Videos, tables and galleries, which only the original page can show */
  omittedMedia: boolean;
}

export type NasaArticleResponse = FullArticle | { status: 'excluded' };

const USER_AGENT = 'Mozilla/5.0 (compatible; RSS reader)';
const ARTICLE_HOSTS = new Set(['www.nasa.gov', 'science.nasa.gov']);
const IMAGE_HOSTS = new Set(['www.nasa.gov', 'science.nasa.gov', 'assets.science.nasa.gov']);

const MAX_REDIRECTS = 3;
const MAX_BYTES = 512 * 1024;
const TIMEOUT_MS = 8_000;
const CACHE_SECONDS = 6 * 60 * 60;

class ArticleError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/* ---------- Address ---------- */

/** Exact host, https only, no port or credentials. Everything after the path is dropped. */
export function parseArticleUrl(raw: string): URL | null {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' || !ARTICLE_HOSTS.has(url.hostname)) return null;
  if (url.port || url.username || url.password) return null;
  const path = url.pathname.endsWith('/') ? url.pathname : `${url.pathname}/`;
  if (path === '/' || !/^(?:\/[\w.~%-]+)+\/$/.test(path)) return null;
  if (/^\/(?:wp-|feed\/)|\/feed\/$/.test(path)) return null;
  return new URL(path, url.origin);
}

function feedUrl(article: URL): string {
  return `${article.href}feed/?withoutcomments=1`;
}

/* ---------- Download ---------- */

async function readLimited(response: Response): Promise<string> {
  if (Number(response.headers.get('content-length')) > MAX_BYTES) {
    await response.body?.cancel();
    throw new ArticleError(502, 'NASA: response too large');
  }
  const reader = response.body?.getReader();
  if (!reader) return '';
  const decoder = new TextDecoder();
  let size = 0;
  let text = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    size += value.byteLength;
    if (size > MAX_BYTES) {
      await reader.cancel();
      throw new ArticleError(502, 'NASA: response too large');
    }
    text += decoder.decode(value, { stream: true });
  }
}

/** Follows redirects by hand, so that every address is checked before it is requested. */
async function downloadFeed(article: URL): Promise<{ xml: string; finalUrl: URL }> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    let current = article;
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      const response = await fetch(feedUrl(current), {
        signal: controller.signal,
        redirect: 'manual',
        headers: { 'User-Agent': USER_AGENT },
      });
      if (response.status >= 300 && response.status < 400) {
        await response.body?.cancel();
        const target = new URL(response.headers.get('location') ?? '', feedUrl(current));
        target.pathname = target.pathname.replace(/\/feed\/?$/, '/');
        const next = parseArticleUrl(target.href);
        if (!next) throw new ArticleError(502, 'NASA: redirect to an address that is not allowed');
        current = next;
        continue;
      }
      if (response.status === 404 || response.status === 410) {
        await response.body?.cancel();
        throw new ArticleError(404, 'NASA: no such article');
      }
      if (response.status !== 200) {
        await response.body?.cancel();
        throw new ArticleError(502, `NASA HTTP ${response.status}`);
      }
      if (!/\bxml\b/.test(response.headers.get('content-type') ?? '')) {
        await response.body?.cancel();
        throw new ArticleError(502, 'NASA: unexpected content type');
      }
      return { xml: await readLimited(response), finalUrl: current };
    }
    throw new ArticleError(502, 'NASA: too many redirects');
  } catch (err) {
    if (controller.signal.aborted) throw new ArticleError(504, 'NASA: timeout');
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }
}

/* ---------- Reading the markup ---------- */

type Node = ReturnType<typeof parseDocument>['children'][number];
type Element = Extract<Node, { attribs: Record<string, string> }>;

const isElement = (node: Node): node is Element => 'attribs' in node;

/** Their text is code or a control, never part of the article */
const SKIPPED_TAGS = new Set([
  'script', 'style', 'noscript', 'template', 'iframe', 'object', 'embed', 'svg', 'math', 'form',
  'button', 'input', 'select', 'textarea', 'nav', 'video', 'audio', 'canvas', 'title', 'head',
]);

function children(node: Node): Node[] {
  return 'children' in node ? (node.children as Node[]) : [];
}

function textOf(node: Node): string {
  if (node.type === 'text') return (node as { data: string }).data;
  if (isElement(node) && SKIPPED_TAGS.has(node.name)) return '';
  if (isElement(node) && node.name === 'br') return ' ';
  return children(node).map(textOf).join('');
}

const tidy = (text: string) => text.replace(/\s+/g, ' ').trim();

function find(node: Node, test: (element: Element) => boolean): Element | null {
  for (const child of children(node)) {
    if (!isElement(child)) continue;
    if (test(child)) return child;
    const nested = find(child, test);
    if (nested) return nested;
  }
  return null;
}

const hasClass = (element: Element, name: string) =>
  (element.attribs.class ?? '').split(/\s+/).includes(name);

function safeUrl(raw: string | undefined, base: URL): URL | null {
  if (!raw) return null;
  try {
    const url = new URL(raw.trim(), base);
    if (url.username || url.password) return null;
    if (url.protocol === 'http:') url.protocol = 'https:';
    return url.protocol === 'https:' ? url : null;
  } catch {
    return null;
  }
}

const BLOCK_TAGS = new Set(['p', 'div', 'ul', 'ol', 'li', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote']);

function inlineContent(root: Node, base: URL): InlineText[] {
  const runs: InlineText[] = [];
  const rootIsItem = isElement(root) && root.name === 'li';
  const walk = (node: Node, marks: Omit<InlineText, 'text'>) => {
    if (node.type === 'text') {
      const text = (node as { data: string }).data.replace(/\s+/g, ' ');
      const last = runs[runs.length - 1];
      const sameMarks =
        last &&
        last.bold === marks.bold &&
        last.italic === marks.italic &&
        last.href === marks.href;
      if (sameMarks) last.text += text;
      else runs.push({ text, ...marks });
      return;
    }
    if (!isElement(node) || SKIPPED_TAGS.has(node.name)) return;
    if (node !== root) {
      // Lists nested in an item become items of their own
      if (rootIsItem && (node.name === 'ul' || node.name === 'ol')) return;
      if (node.name === 'br') {
        runs.push({ text: '\n' });
        return;
      }
      // Blocks end up inside a paragraph when its closing tag is missing
      if (BLOCK_TAGS.has(node.name)) runs.push({ text: '\n' });
    }
    const next = { ...marks };
    if (node.name === 'strong' || node.name === 'b') next.bold = true;
    if (node.name === 'em' || node.name === 'i') next.italic = true;
    if (node.name === 'a') {
      const href = safeUrl(node.attribs.href, base)?.href;
      if (href) next.href = href;
    }
    for (const child of children(node)) walk(child, next);
  };
  walk(root, {});

  // No double spaces between runs and no blanks at the ends
  const result: InlineText[] = [];
  for (const run of runs) {
    const previous = result[result.length - 1]?.text ?? '\n';
    const text = /\s$/.test(previous) ? run.text.replace(/^[ \n]+/, '') : run.text;
    if (text) result.push({ ...run, text });
  }
  while (result.length > 0) {
    const last = result[result.length - 1];
    last.text = last.text.trimEnd();
    if (last.text) break;
    result.pop();
  }
  return result;
}

const plain = (content: InlineText[]) => content.map((run) => run.text).join('');

function listItems(list: Element, base: URL): InlineText[][] {
  const items: InlineText[][] = [];
  const walk = (node: Node) => {
    for (const child of children(node)) {
      if (!isElement(child) || SKIPPED_TAGS.has(child.name)) continue;
      if (child.name === 'li') {
        const content = inlineContent(child, base);
        if (content.length > 0) items.push(content);
      }
      walk(child);
    }
  };
  walk(list);
  return items;
}

/* ---------- Pictures ---------- */

const NASA_CENTERS = new Set(
  [
    'JPL', 'JPL-Caltech', 'Jet Propulsion Laboratory',
    'Ames', 'Ames Research Center', 'ARC',
    'Armstrong', 'Armstrong Flight Research Center', 'AFRC',
    'Glenn', 'Glenn Research Center', 'GRC',
    'Goddard', 'Goddard Space Flight Center', 'GSFC',
    'Headquarters', 'HQ',
    'Johnson', 'Johnson Space Center', 'JSC',
    'Kennedy', 'Kennedy Space Center', 'KSC',
    'Langley', 'Langley Research Center', 'LaRC',
    'Marshall', 'Marshall Space Flight Center', 'MSFC',
    'Stennis', 'Stennis Space Center', 'SSC',
    'Wallops', 'Wallops Flight Facility', 'WFF',
  ].map((name) => name.toLowerCase()),
);

const CREDIT_LABEL =
  /^(?:(?:image|photo|illustration|graphic|artwork|video)s?(?:\s+credits?)?|credits?)\s*:\s*/i;
const RIGHTS_NOTICE = /©|\(c\)\s*\d{4}|\bcopyright|all rights reserved|used (?:with|by) permission/i;
const NASA_LOGO = /meatball|insignia|nasa[-_ ]?(?:logo|worm)/i;

/** Only "NASA", alone or with its own centers. A person or any other institution is not enough. */
export function isNasaCredit(credit: string): boolean {
  const parts = tidy(credit)
    .replace(CREDIT_LABEL, '')
    .replace(/[’']s\s+/g, '/')
    .replace(/\.$/, '')
    .split(/\s*[/,]\s*/);
  return (
    parts[0].toLowerCase() === 'nasa' &&
    parts.slice(1).every((part) => NASA_CENTERS.has(part.toLowerCase()))
  );
}

interface Picture {
  image: ArticleImage;
  logo: boolean;
}

function readCaption(caption: Element | null): { caption: string; credit: string } {
  if (!caption) return { caption: '', credit: '' };
  const creditElement = find(caption, (el) => hasClass(el, 'hds-credits'));
  const textElement = find(caption, (el) => hasClass(el, 'hds-caption-text'));
  let credit = creditElement ? tidy(textOf(creditElement)) : '';
  let text = tidy(textOf(textElement ?? caption));
  if (!textElement && credit && text.endsWith(credit)) text = text.slice(0, -credit.length).trim();
  // Some captions end with "Credit: NASA/…" instead of using the field for it
  const inText = /(?:image |photo )?credits?:\s*(.+)$/i.exec(text);
  if (inText) {
    text = text.slice(0, inText.index).trim();
    credit = credit.replace(CREDIT_LABEL, '') || inText[1];
    if (!isNasaCredit(inText[1])) credit = inText[1];
  }
  return { caption: text, credit: credit.replace(CREDIT_LABEL, '') };
}

function readPicture(container: Element, caption: Element | null, base: URL): Picture | null {
  const img = container.name === 'img' ? container : find(container, (el) => el.name === 'img');
  if (!img) return null;
  const src = safeUrl(img.attribs.src, base);
  if (!src) return null;
  const text = readCaption(caption);
  const alt = tidy(img.attribs.alt ?? '');
  const width = Number(img.attribs.width);
  const height = Number(img.attribs.height);
  return {
    image: {
      type: 'image',
      src: src.href,
      alt,
      ...text,
      ...(width > 0 && height > 0 ? { width, height } : {}),
    },
    logo: NASA_LOGO.test(src.pathname) || NASA_LOGO.test(alt),
  };
}

function mayShow({ image }: Picture): boolean {
  return (
    IMAGE_HOSTS.has(new URL(image.src).hostname) &&
    isNasaCredit(image.credit) &&
    !RIGHTS_NOTICE.test(image.caption)
  );
}

/* ---------- Article ---------- */

const END_MARK = /^[-–—\s]*end[-–—\s]*$/i;
const CLOSING_HEADING =
  /^(?:downloads|explore more|keep exploring|related|share|media contacts?|you may also)\b/i;
const CREDIT_PARAGRAPH = /^(?:image|photo|illustration)\s+credits?\s*:/i;
const FEED_FOOTER = /^The post .+ appeared first on /;
const LAYOUT_CLASS = /(?:^|\s)wp-block-(?:group|columns?)(?:\s|$)/;
const MEDIA_CLASS = /wp-block-(?:table|embed|video|gallery)|nasa-blocks-(?:video|image-before-after|image-carousel)/;

/**
 * Takes over only the elements that hold the text. Menus, related articles, share buttons and
 * any module that is not listed here are left out.
 */
export function readArticle(html: string, base: URL): FullArticle {
  const blocks: ArticleBlock[] = [];
  let lead: Picture | null = null;
  let last: { picture: Picture; shown: boolean } | null = null;
  let omittedImages = false;
  let omittedMedia = false;
  let finished = false;

  const dropPictureHeading = () => {
    const previous = blocks[blocks.length - 1];
    if (previous?.type === 'heading' && /^(?:image|video|figure)\b/i.test(plain(previous.content))) {
      blocks.pop();
    }
  };

  const addPicture = (picture: Picture | null) => {
    if (!picture) return;
    if (!lead) lead = picture;
    last = { picture, shown: false };
    if (picture.logo) return;
    if (mayShow(picture)) {
      blocks.push(picture.image);
      last.shown = true;
      return;
    }
    if (picture !== lead) omittedImages = true;
    dropPictureHeading();
  };

  /** "Image credit: …" as a paragraph of its own belongs to the picture above it. */
  const applyCredit = (text: string) => {
    if (!last || last.picture.image.credit) return;
    const { picture } = last;
    picture.image.credit = text.replace(CREDIT_LABEL, '');
    if (last.shown || picture.logo || !mayShow(picture)) return;
    blocks.unshift(picture.image);
    last.shown = true;
  };

  const walk = (nodes: Node[]) => {
    const elements = nodes.filter(isElement);
    elements.forEach((element, index) => {
      if (finished || SKIPPED_TAGS.has(element.name)) return;
      const className = element.attribs.class ?? '';

      if (element.name === 'html' || element.name === 'body' || LAYOUT_CLASS.test(className)) {
        walk(children(element));
        return;
      }

      if (/^h[2-6]$/.test(element.name)) {
        const content = inlineContent(element, base);
        if (CLOSING_HEADING.test(plain(content))) finished = true;
        else if (content.length > 0) {
          blocks.push({ type: 'heading', level: element.name === 'h2' ? 2 : 3, content });
        }
        return;
      }

      if (element.name === 'p') {
        const content = inlineContent(element, base);
        const text = plain(content);
        if (END_MARK.test(text)) finished = true;
        else if (CREDIT_PARAGRAPH.test(text)) applyCredit(text);
        else if (text && !FEED_FOOTER.test(text)) blocks.push({ type: 'paragraph', content });
        return;
      }

      if (element.name === 'ul' || element.name === 'ol') {
        const items = listItems(element, base);
        if (items.length > 0) blocks.push({ type: 'list', ordered: element.name === 'ol', items });
        return;
      }

      if (element.name === 'blockquote' || hasClass(element, 'wp-block-nasa-blocks-blockquote')) {
        const content = inlineContent(element, base);
        if (content.length > 0) blocks.push({ type: 'quote', content });
        return;
      }

      if (MEDIA_CLASS.test(className) || element.name === 'table') {
        omittedMedia = true;
        return;
      }

      const isPicture =
        element.name === 'img' ||
        hasClass(element, 'wp-block-image') ||
        hasClass(element, 'stma-image-wrapper') ||
        (element.name === 'figure' && !hasClass(element, 'hds-media-background'));
      if (isPicture) {
        const following = elements[index + 1];
        const caption =
          find(element, (el) => el.name === 'figcaption') ??
          (following?.name === 'figcaption' ? following : null);
        addPicture(readPicture(element, caption, base));
        return;
      }

      // The large picture at the top of longer articles. The page header has it already.
      if (!lead && hasClass(element, 'hds-article-hero-header')) {
        lead = readPicture(element, find(element, (el) => el.name === 'figcaption'), base);
      }
    });
  };
  walk(parseDocument(html).children);

  while (blocks[blocks.length - 1]?.type === 'heading') blocks.pop();

  const opening = lead as Picture | null;
  return {
    status: 'full',
    blocks,
    lead: opening && !opening.logo ? { src: opening.image.src, credit: opening.image.credit } : null,
    omittedImages,
    omittedMedia,
  };
}

/* ---------- Rights ---------- */

const JPL = /\bJPL\b|Jet Propulsion Laboratory/i;
/** A paragraph of its own, or the last sentence of one */
const BYLINE = /(?:^|[.!?]\s+)(?:Written|Story|Article|Text|Authored)\s+[Bb]y:?\s+(.+)$/;
/** "Kathryn Hansen", "Adam Voiland, based on materials from …": no institution of the author */
const NAME_ONLY = /^\p{Lu}[\p{L}.’'-]*(?:\s+(?:and\s+)?\p{Lu}[\p{L}.’'-]*)*(?:,\s*based on .+)?\.?$/u;

interface FeedItem {
  html: string;
  title: string;
  creators: string[];
  categories: string[];
}

/** When in doubt the answer is yes: then the app shows the summary and a link. */
export function isExcluded(item: FeedItem, article: FullArticle, url: URL): boolean {
  if (/^APOD\b/i.test(item.title) || /\/apod-/.test(url.pathname)) return true;
  if (/\bNIAC\b|NASA Innovative Advanced Concepts/.test(item.html)) return true;
  if (/\/niac\//.test(url.pathname) || item.categories.some((c) => /\bNIAC\b/.test(c))) return true;
  if (item.creators.length === 0) return true;
  if ([...item.creators, ...item.categories].some((name) => JPL.test(name))) return true;

  const texts = article.blocks.flatMap((block) => {
    if (block.type === 'image') return [];
    return block.type === 'list' ? block.items.map(plain) : [plain(block.content)];
  });
  if (texts.some((text) => RIGHTS_NOTICE.test(text))) return true;

  const bylines = texts.flatMap((text) => BYLINE.exec(text)?.[1] ?? []);
  // Rover teams consist mostly of people from universities, so their posts have to say who wrote them
  if (bylines.length === 0) return item.creators.some((name) => /mission team members/i.test(name));
  const byNasa = item.creators.every((name) => /^NASA\b/.test(name));
  return bylines.some(
    (author) =>
      JPL.test(author) || !(/\bNASA\b/.test(author) || (byNasa && NAME_ONLY.test(author))),
  );
}

function parseFeed(xml: string): (FeedItem & { link: string }) | null {
  const items: Element[] = [];
  const collect = (nodes: Node[]) => {
    for (const node of nodes) {
      if (!isElement(node)) continue;
      if (node.name === 'item') items.push(node);
      else collect(children(node));
    }
  };
  collect(parseDocument(xml, { xmlMode: true }).children);
  if (items.length !== 1) return null;

  const fields = children(items[0]).filter(isElement);
  const values = (name: string) =>
    fields.filter((field) => field.name === name).map((field) => rawText(field).trim());
  const html = values('content:encoded')[0];
  if (!html) return null;
  return {
    html,
    link: values('link')[0] ?? '',
    title: values('title')[0] ?? '',
    creators: values('dc:creator').filter(Boolean),
    categories: values('category'),
  };
}

function rawText(node: Node): string {
  return node.type === 'text' ? (node as { data: string }).data : children(node).map(rawText).join('');
}

export function buildResponse(xml: string, requested: URL, finalUrl: URL): NasaArticleResponse {
  const item = parseFeed(xml);
  const link = item && parseArticleUrl(item.link)?.href;
  if (!item || (link !== requested.href && link !== finalUrl.href)) {
    throw new ArticleError(502, 'NASA: the feed does not hold this article');
  }
  const article = readArticle(item.html, finalUrl);
  if (isExcluded(item, article, finalUrl)) return { status: 'excluded' };
  if (!article.blocks.some((block) => block.type === 'paragraph')) return { status: 'excluded' };
  return article;
}

/* ---------- Request ---------- */

type VercelReq = {
  query?: Record<string, string | string[] | undefined>;
};

type VercelRes = {
  setHeader: (name: string, value: string) => void;
  status: (code: number) => {
    json: (body: unknown) => void;
    send: (body: string) => void;
  };
};

export default async function handler(req: VercelReq, res: VercelRes) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  const raw = req.query?.url;
  const url = typeof raw === 'string' ? parseArticleUrl(raw) : null;
  if (!url) {
    res.status(400).json({ error: 'Only article addresses on www.nasa.gov and science.nasa.gov' });
    return;
  }

  try {
    const { xml, finalUrl } = await downloadFeed(url);
    const body = buildResponse(xml, url, finalUrl);
    res.setHeader(
      'Cache-Control',
      `public, s-maxage=${CACHE_SECONDS}, stale-while-revalidate=${CACHE_SECONDS * 2}`,
    );
    res.status(200).json(body);
  } catch (err) {
    const status = err instanceof ArticleError ? err.status : 502;
    if (status !== 404) console.error(`NASA article ${url.href}:`, err);
    res.setHeader('Cache-Control', status === 404 ? 'public, s-maxage=600' : 'no-store');
    res.status(status).json({ error: err instanceof ArticleError ? err.message : 'NASA: download failed' });
  }
}
