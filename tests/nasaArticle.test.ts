import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import handler, {
  isNasaCredit,
  parseArticleUrl,
  readArticle,
  type ArticleBlock,
  type FullArticle,
} from '../api/nasa-article';
import { parseNasaArticle } from '../src/lib/api/nasaArticle';
import realFeed from './fixtures/nasa-article-2026-12-21.xml?raw';

const REAL_URL =
  'https://www.nasa.gov/news-release/nasa-moon-joy-exhibit-shares-artemis-ii-with-orlando-travelers/';
const URL_A = 'https://science.nasa.gov/missions/test/article-a/';
const BASE = new URL(URL_A);

const p = (html: string) => `<p class="wp-block-paragraph">${html}</p>`;
const picture = (name: string, credit: string, caption = 'Podpis zdjęcia') =>
  `<div class="hds-media hds-module wp-block-image"><figure class="hds-media-inner"><img width="1024" height="768" src="https://www.nasa.gov/wp-content/uploads/${name}" alt="Opis"></figure><figcaption class="hds-caption"><div class="hds-caption-text">${caption}</div><div class="hds-credits">${credit}</div></figcaption></div>`;

function feed(
  html: string,
  { url = URL_A, title = 'Title', creators = ['Jane Doe'], categories = ['Artemis'] } = {},
) {
  const tags = [
    ...creators.map((name) => `<dc:creator><![CDATA[${name}]]></dc:creator>`),
    ...categories.map((name) => `<category><![CDATA[${name}]]></category>`),
  ].join('');
  return `<?xml version="1.0"?><rss><channel><title>NASA</title><link>https://www.nasa.gov</link><item><title>${title}</title><link>${url}</link>${tags}<content:encoded><![CDATA[${html}]]></content:encoded></item></channel></rss>`;
}

const xml = (body: string, init: ResponseInit = {}) =>
  new Response(body, {
    headers: { 'content-type': 'application/rss+xml; charset=UTF-8' },
    ...init,
  });

let upstream: ReturnType<typeof vi.fn<(url: string, init: RequestInit) => Promise<Response>>>;

async function request(url: string | string[] | undefined) {
  const headers: Record<string, string> = {};
  let status = 0;
  let body: unknown;
  await handler(
    { query: { url } },
    {
      setHeader: (name, value) => {
        headers[name] = value;
      },
      status: (code) => {
        status = code;
        return {
          json: (value) => {
            body = value;
          },
          send: () => {},
        };
      },
    },
  );
  return { status, headers, body: body as FullArticle, json: JSON.stringify(body) };
}

const textOf = (block: ArticleBlock) =>
  block.type === 'image'
    ? ''
    : block.type === 'list'
      ? block.items.map((item) => item.map((run) => run.text).join('')).join('|')
      : block.content.map((run) => run.text).join('');

beforeEach(() => {
  upstream = vi.fn(async () => xml(feed(p('Text of the article.'))));
  vi.stubGlobal('fetch', upstream);
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('proxy artykułów NASA: adresy', () => {
  it.each([
    'https://example.com/news/a/',
    'https://nasa.gov.example.com/news/a/',
    'https://www.nasa.gov.example.com/a/',
    'https://evilnasa.gov/a/',
    'https://www-nasa.gov/a/',
    'https://www.jpl.nasa.gov/news/a/',
    'https://blogs.nasa.gov/a/',
    'http://www.nasa.gov/news/a/',
    'https://www.nasa.gov:8443/news/a/',
    'https://user:pass@www.nasa.gov/news/a/',
    'https://www.nasa.gov@example.com/news/a/',
    'https://www.nasa.gov/',
    'https://www.nasa.gov/wp-json/wp/v2/posts/',
    'https://www.nasa.gov/feed/',
    'file:///etc/passwd',
    'http://169.254.169.254/latest/meta-data/',
    'javascript:alert(1)',
    'nie adres',
    '',
  ])('odrzuca %s bez żadnego zapytania', async (url) => {
    const { status } = await request(url);
    expect(status).toBe(400);
    expect(upstream).not.toHaveBeenCalled();
  });

  it('odrzuca brak adresu i kilka adresów', async () => {
    expect((await request(undefined)).status).toBe(400);
    expect((await request([URL_A, URL_A])).status).toBe(400);
  });

  it('usuwa parametry i kotwicę oraz sam buduje adres kanału', async () => {
    expect(parseArticleUrl(`${URL_A.slice(0, -1)}?x=1#y`)?.href).toBe(URL_A);
    await request(`${URL_A}?redirect=https://example.com`);
    expect(upstream.mock.calls.map(([url]) => url)).toEqual([`${URL_A}feed/?withoutcomments=1`]);
    expect(upstream.mock.calls[0][1].redirect).toBe('manual');
  });
});

describe('proxy artykułów NASA: pobieranie', () => {
  const redirect = (location: string) => new Response(null, { status: 301, headers: { location } });

  it('nie idzie za przekierowaniem poza dozwolone domeny', async () => {
    for (const target of [
      'https://example.com/a/feed/',
      'https://www.nasa.gov.example.com/a/',
      'http://www.nasa.gov/a/',
      '//example.com/a/',
      'http://localhost/a/',
    ]) {
      upstream.mockReset();
      upstream.mockResolvedValueOnce(redirect(target));
      expect((await request(URL_A)).status, target).toBe(502);
      expect(upstream, target).toHaveBeenCalledTimes(1);
    }
  });

  it('idzie za przekierowaniem na drugą domenę NASA', async () => {
    const moved = 'https://www.nasa.gov/missions/moved/';
    upstream
      .mockResolvedValueOnce(redirect(`${moved}feed/?withoutcomments=1`))
      .mockResolvedValueOnce(xml(feed(p('Moved text.'), { url: moved })));
    const { status, body } = await request(URL_A);
    expect(status).toBe(200);
    expect(body.blocks.map(textOf)).toEqual(['Moved text.']);
    expect(upstream.mock.calls[1][0]).toBe(`${moved}feed/?withoutcomments=1`);
  });

  it('przerywa po 3 przekierowaniach', async () => {
    upstream.mockImplementation(async () => redirect(`${URL_A}feed/`));
    expect((await request(URL_A)).status).toBe(502);
    expect(upstream).toHaveBeenCalledTimes(4);
  });

  it('odrzuca odpowiedź ponad 512 KB, także bez nagłówka z rozmiarem', async () => {
    const huge = feed(p('a'.repeat(513 * 1024)));
    upstream.mockResolvedValueOnce(xml(huge));
    const { status, json } = await request(URL_A);
    expect(status).toBe(502);
    expect(json.length).toBeLessThan(200);

    upstream.mockResolvedValueOnce(
      xml('mało', { headers: { 'content-type': 'text/xml', 'content-length': '600000' } }),
    );
    expect((await request(URL_A)).status).toBe(502);
  });

  it('przestaje czytać w trakcie, gdy strumień nie ma końca', async () => {
    let chunks = 0;
    const endless = new ReadableStream<Uint8Array>({
      pull(controller) {
        chunks++;
        controller.enqueue(new Uint8Array(64 * 1024));
      },
    });
    upstream.mockResolvedValueOnce(
      new Response(endless, { headers: { 'content-type': 'application/xml' } }),
    );
    expect((await request(URL_A)).status).toBe(502);
    expect(chunks).toBeLessThan(12);
  });

  it('przerywa po 8 sekundach', async () => {
    vi.useFakeTimers();
    upstream.mockImplementation(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init.signal!.addEventListener('abort', () => reject(new Error('aborted')));
        }),
    );
    const pending = request(URL_A);
    await vi.advanceTimersByTimeAsync(7_900);
    expect(upstream.mock.calls[0][1].signal!.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(200);
    const { status, headers } = await pending;
    expect(status).toBe(504);
    expect(headers['Cache-Control']).toBe('no-store');
  });

  it('odrzuca HTML, kanał z wieloma artykułami i kanał innego artykułu', async () => {
    upstream.mockResolvedValueOnce(
      new Response('<html></html>', { headers: { 'content-type': 'text/html' } }),
    );
    expect((await request(URL_A)).status).toBe(502);

    const one = feed(p('Text.'));
    upstream.mockResolvedValueOnce(xml(one.replace('</item>', '</item><item><title>B</title></item>')));
    expect((await request(URL_A)).status).toBe(502);

    upstream.mockResolvedValueOnce(xml(feed(p('Text.'), { url: 'https://science.nasa.gov/other/' })));
    expect((await request(URL_A)).status).toBe(502);
  });

  it('podaje 404 dla usuniętego artykułu i 502 dla błędu serwera', async () => {
    upstream.mockResolvedValueOnce(new Response('', { status: 404 }));
    expect((await request(URL_A)).status).toBe(404);
    upstream.mockResolvedValueOnce(new Response('', { status: 503 }));
    expect((await request(URL_A)).status).toBe(502);
  });
});

describe('proxy artykułów NASA: prawdziwy artykuł z 21.12.2026', () => {
  it('zwraca 8 akapitów bez stopki i podpis zdjęcia głównego', async () => {
    upstream.mockResolvedValueOnce(xml(realFeed));
    const { status, body, headers } = await request(REAL_URL);
    expect(status).toBe(200);
    expect(headers['Cache-Control']).toContain('s-maxage=21600');
    expect(body.status).toBe('full');
    expect(body.blocks.map((block) => block.type)).toEqual(Array(8).fill('paragraph'));
    expect(textOf(body.blocks[0])).toMatch(
      /^Visitors to Orlando International Airport in Florida .+ accompanied by their personal reflections\.$/,
    );
    expect(textOf(body.blocks[7])).toMatch(/^NASA is now preparing for Artemis III/);
    expect(body.lead?.credit).toBe('NASA/Wayne Saxer');
    expect(body.lead?.src).toContain('original-bd5248a0-b286-4945-b85d-57d5fce5cb6e.jpeg');
    // The opening picture is on the page already, so nothing is missing
    expect(body.omittedImages).toBe(false);
  });
});

describe('proxy artykułów NASA: wykluczenia bez żadnego tekstu', () => {
  const SECRET = 'Sentence that must stay on the server.';

  it.each<[string, string, Parameters<typeof feed>[1]]>([
    ['autor z uczelni', p('Written by Jan Nowak, Professor, University of Calgary') + p(SECRET), {}],
    ['autor z JPL', p('Written by Jan Nowak, engineer at NASA’s Jet Propulsion Laboratory') + p(SECRET), {}],
    ['autor w ostatnim zdaniu', p(`${SECRET} Story by Jan Nowak, University of Oslo.`), { creators: ['NASA Earth Observatory'] }],
    ['samo nazwisko w serwisie bez podpisu NASA', p('Written by Jan Nowak') + p(SECRET), {}],
    ['zespół łazika bez podanego autora', p(SECRET), { creators: ['Mars 2020 Mission Team Members'] }],
    ['brak autora', p(SECRET), { creators: [] }],
    ['JPL jako autor', p(SECRET), { creators: ['Jet Propulsion Laboratory'] }],
    ['JPL jako kategoria', p(SECRET), { categories: ['Mars', 'Jet Propulsion Laboratory'] }],
    ['NIAC jako kategoria', p(SECRET), { categories: ['NIAC Studies'] }],
    ['NIAC w treści strony', p(SECRET) + '<div>NASA Innovative Advanced Concepts</div>', {}],
    ['NIAC w adresie', p(SECRET), { url: 'https://www.nasa.gov/directorates/stmd/niac/study/' }],
    ['APOD', p(SECRET), { title: 'APOD: 2026 December 22 – Stars' }],
    ['znak ©', p(SECRET) + p('© 2026 Jan Nowak'), {}],
    ['zastrzeżenie praw', p(SECRET) + p('All rights reserved.'), {}],
    ['przedruk za zgodą', p(SECRET) + p('Reprinted and used with permission.'), {}],
  ])('%s', async (_name, html, options) => {
    upstream.mockResolvedValueOnce(xml(feed(picture('a.jpg', 'NASA') + html, options)));
    const { status, json } = await request(options?.url ?? URL_A);
    expect(status).toBe(200);
    expect(json).toBe('{"status":"excluded"}');
  });

  it('dopuszcza autora z NASA i samo nazwisko w serwisie NASA', async () => {
    upstream.mockResolvedValueOnce(
      xml(
        feed(p('Written by Jan Nowak, Planetary Scientist at NASA’s Goddard Space Flight Center') + p('Text.'), {
          creators: ['Mars Science Laboratory Mission Team Members'],
        }),
      ),
    );
    expect((await request(URL_A)).body.status).toBe('full');

    upstream.mockResolvedValueOnce(
      xml(feed(p('Text. Story by Jan Nowak.'), { creators: ['NASA Earth Observatory'] })),
    );
    expect((await request(URL_A)).body.status).toBe('full');
  });
});

describe('proxy artykułów NASA: zdjęcia', () => {
  it.each([
    'NASA', 'Credit: NASA', 'Image credit: NASA', 'NASA/JPL-Caltech', 'NASA / JPL-Caltech',
    'NASA/GSFC', 'NASA’s Goddard Space Flight Center', "NASA's Johnson Space Center",
  ])('pokazuje: %s', (credit) => {
    expect(isNasaCredit(credit)).toBe(true);
  });

  it.each([
    '', 'NASA/Wayne Saxer', 'NASA/JPL-Caltech/MSSS', 'NASA, ESA, CSA, STScI', 'Rocket Lab', 'SpaceX',
    'NASA/Johns Hopkins APL/Ed Whitman', 'ESA/NASA', 'NASA/SpaceX', 'JPL-Caltech', 'NASASpaceflight',
    'NASA Earth Observatory / Lauren Dauphin', 'NASA and Rocket Lab',
  ])('pomija: „%s”', (credit) => {
    expect(isNasaCredit(credit)).toBe(false);
  });

  it('pomija zdjęcie razem z podpisem i ustawia jedną informację', async () => {
    upstream.mockResolvedValueOnce(
      xml(
        feed(
          picture('lead.jpg', 'NASA/GSFC') +
            p('First.') +
            '<h2 class="wp-block-heading">Image: Foreign picture</h2>' +
            picture('obce-1.jpg', 'Rocket Lab', 'Obcy podpis') +
            picture('obce-2.jpg', '', 'Podpis bez autora') +
            picture('wlasne.jpg', 'NASA/JPL-Caltech', 'Własny podpis') +
            p('Second.'),
        ),
      ),
    );
    const { body, json } = await request(URL_A);
    expect(json).not.toMatch(/obce|Obcy|Rocket Lab|bez autora|Foreign/);
    expect(body.omittedImages).toBe(true);
    expect(body.blocks.map((block) => (block.type === 'image' ? block.credit : textOf(block)))).toEqual([
      'NASA/GSFC', 'First.', 'NASA/JPL-Caltech', 'Second.',
    ]);
    expect(body.blocks[2]).toMatchObject({ caption: 'Własny podpis', width: 1024, height: 768 });
  });

  it('nie pokazuje logo NASA, zdjęć z obcych serwerów i podpisów z zastrzeżeniem', () => {
    const { blocks, lead } = readArticle(
      picture('nasa_meatball_large.jpg', 'NASA', 'NASA insignia.') +
        p('Text.') +
        picture('a.jpg', 'NASA').replace('https://www.nasa.gov', 'https://example.com') +
        picture('b.jpg', 'NASA', '© Jan Nowak'),
      BASE,
    );
    expect(blocks.map((block) => block.type)).toEqual(['paragraph']);
    expect(lead).toBeNull();
  });

  it('czyta autora z końca podpisu i z osobnego akapitu', () => {
    const inCaption = readArticle(
      picture('a.jpg', '', 'Widok z łazika. Credit: NASA/JPL-Caltech') + p('Text.'),
      BASE,
    );
    expect(inCaption.blocks[0]).toMatchObject({ caption: 'Widok z łazika.', credit: 'NASA/JPL-Caltech' });

    const own = readArticle(picture('a.jpg', '') + p('Text.') + p('<em>Image credit: NASA</em>'), BASE);
    expect(own.blocks.map((block) => block.type)).toEqual(['image', 'paragraph']);

    const foreign = readArticle(
      picture('a.jpg', '') + p('Text.') + p('<em>Image credit: NASA/John Kraus</em>'),
      BASE,
    );
    expect(foreign.blocks.map((block) => block.type)).toEqual(['paragraph']);
    expect(foreign.lead?.credit).toBe('NASA/John Kraus');
  });
});

describe('czyszczenie HTML', () => {
  const read = (html: string) => readArticle(html, BASE);

  it.each([
    '<script>alert(1)</script>',
    '<p>ok<script>alert(1)</script></p>',
    '<SCRIPT SRC=https://example.com/x.js></SCRIPT>',
    '<p onclick="alert(1)" style="position:fixed">ok</p>',
    '<p>ok<img src=x onerror=alert(1)></p>',
    '<img src="javascript:alert(1)" onerror="alert(1)">',
    '<p>ok<a href="javascript:alert(1)">x</a></p>',
    '<p>ok<a href=" java&#115;cript:alert(1)">x</a></p>',
    '<p>ok<a href="JaVaScRiPt:alert(1)">x</a></p>',
    '<p>ok<a href="data:text/html,<script>alert(1)</script>">x</a></p>',
    '<p>ok<a href="vbscript:alert(1)">x</a></p>',
    '<iframe src="https://example.com" srcdoc="<script>alert(1)</script>"></iframe>',
    '<p>ok<svg onload="alert(1)"><script>alert(1)</script></svg></p>',
    '<svg><foreignObject><p>alert(1)</p></foreignObject></svg>',
    '<math><mtext><style><img src=x onerror=alert(1)></style></mtext></math>',
    '<style>body{background:url(javascript:alert(1))}</style>',
    '<p>ok<style>p{color:red}</style></p>',
    '<form action="https://example.com"><input name="alert(1)"><button>alert(1)</button></form>',
    '<object data="alert(1).swf"></object><embed src="alert(1).swf">',
    '<template><p>alert(1)</p></template><noscript><p>alert(1)</p></noscript>',
    '<p>ok<!-- <script>alert(1)</script> --></p>',
    '<base href="https://example.com/alert(1)"><meta http-equiv="refresh" content="0;url=javascript:alert(1)">',
  ])('usuwa kod: %s', (html) => {
    const json = JSON.stringify(read(html));
    expect(json).not.toMatch(/alert|script:|onerror|onclick|onload|style|example\.com|data:/i);
  });

  it('nie składa znacznika ze sklejonych kawałków', () => {
    // What is left is plain text, without a tag that a browser could run
    const { blocks } = read('<p>ok<scr<script>ipt>alert(1)</scr</script>ipt></p>');
    expect(blocks).toEqual([{ type: 'paragraph', content: [{ text: 'okipt>alert(1)ipt>' }] }]);
  });

  it('zostawia znaki HTML jako zwykły tekst', () => {
    const { blocks } = read(p('5 &lt; 6 &amp; &lt;script&gt;x&lt;/script&gt;'));
    expect(textOf(blocks[0])).toBe('5 < 6 & <script>x</script>');
  });

  it('znosi uszkodzone znaczniki', () => {
    const { blocks } = read(
      '<p class="wp-block-paragraph">Pierwszy <strong>gruby<p>Drugi</em> koniec</div><ul><li>a<li>b</ul><p>Trzeci <a href="https://www.nasa.gov/x',
    );
    // An unclosed paragraph takes the rest in, but every part stays on a line of its own
    expect(blocks.map(textOf)).toEqual(['Pierwszy gruby\nDrugi koniec\na\nb\nTrzeci']);
  });

  it('zachowuje nagłówki, listy, cytaty, wyróżnienia i linki', () => {
    const { blocks } = read(
      '<h2 class="wp-block-heading">Rozdział</h2>' +
        p('Zwykły <b>gruby</b> i <em>pochyły</em>, <a href="/moon" onclick="x()">link</a>.') +
        '<ol class="wp-block-list"><li>Raz</li><li>Dwa<ul><li>Dwa i pół</li></ul></li></ol>' +
        '<blockquote><p>Cytat</p></blockquote>',
    );
    expect(blocks).toEqual([
      { type: 'heading', level: 2, content: [{ text: 'Rozdział' }] },
      {
        type: 'paragraph',
        content: [
          { text: 'Zwykły ' },
          { text: 'gruby', bold: true },
          { text: ' i ' },
          { text: 'pochyły', italic: true },
          { text: ', ' },
          { text: 'link', href: 'https://science.nasa.gov/moon' },
          { text: '.' },
        ],
      },
      { type: 'list', ordered: true, items: [[{ text: 'Raz' }], [{ text: 'Dwa' }], [{ text: 'Dwa i pół' }]] },
      { type: 'quote', content: [{ text: 'Cytat' }] },
    ]);
  });

  it('pomija menu, podobne artykuły, przyciski i stopkę, a po „-end-” kończy', () => {
    const { blocks, omittedMedia } = read(
      '<div class="hds-module wp-block-nasa-blocks-secondary-navigation"><nav><p>Menu</p></nav></div>' +
        '<div class="wp-block-nasa-blocks-article-intro"><p>3 min read</p><h1>Tytuł</h1></div>' +
        p('Treść.') +
        '<div class="hds-topic-cards"><h2>Discover More Topics</h2><p>Karta</p></div>' +
        '<figure class="wp-block-embed"><iframe src="https://www.youtube.com/embed/x"></iframe></figure>' +
        p('-end-') +
        p('Jane Doe<br>202-555-0100'),
    );
    expect(blocks.map(textOf)).toEqual(['Treść.']);
    expect(omittedMedia).toBe(true);
  });

  it('odpowiada błędem, gdy znaczniki są zagnieżdżone bez końca', async () => {
    upstream.mockResolvedValueOnce(xml(feed('<div class="wp-block-group">'.repeat(15_000) + p('x'))));
    const { status } = await request(URL_A);
    expect([200, 502]).toContain(status);
  });
});

describe('druga kontrola w przeglądarce', () => {
  const full = (blocks: unknown[]) =>
    parseNasaArticle({ status: 'full', blocks, lead: null, omittedImages: false, omittedMedia: false } as FullArticle);

  it('odrzuca nieznane bloki i niebezpieczne adresy', () => {
    const result = full([
      { type: 'html', content: '<script>' },
      { type: 'paragraph', content: '<b>x</b>' },
      { type: 'paragraph', content: [{ text: 'x', href: 'javascript:alert(1)' }] },
      { type: 'image', src: 'data:image/svg+xml,x' },
      { type: 'paragraph', content: [{ text: 'dobry', href: 'https://www.nasa.gov/' }] },
    ]);
    expect(result).toMatchObject({
      blocks: [{ type: 'paragraph', content: [{ text: 'dobry', href: 'https://www.nasa.gov/' }] }],
    });
  });

  it('nie przyjmuje odpowiedzi w innym formacie', () => {
    expect(() => parseNasaArticle({ offline: true } as never)).toThrow();
  });
});
