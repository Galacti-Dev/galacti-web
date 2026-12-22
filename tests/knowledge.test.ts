import { describe, expect, it } from 'vitest';
import offlineCheck from '../scripts/offline-check.mjs?raw';
import catalogRaw from '../src/data/catalog.json';
import { GLOSSARY, searchGlossary } from '../src/data/knowledge/glossary';
import { findGuide, GUIDES } from '../src/data/knowledge/guides';
import { KNOWLEDGE_SOURCES } from '../src/data/knowledge/sources';
import { calculateExposure } from '../src/lib/astro/exposure';
import { INTERNAL_LINK } from '../src/lib/knowledgeLinks';

const guideSlugs = GUIDES.map((g) => g.slug);
const termIds = GLOSSARY.map((t) => t.id);
const objectIds = catalogRaw.map((o) => o.id);

function isValidPath(path: string): boolean {
  const { pathname, searchParams, hash } = new URL(path, 'https://x.test');
  if (['/', '/wiedza', '/kosmos/kalendarz', '/kosmos/zorza'].includes(pathname)) return true;
  if (pathname === '/wiedza/slowniczek') return hash === '' || termIds.includes(hash.slice(1));
  if (pathname.startsWith('/wiedza/')) return guideSlugs.includes(pathname.slice(8));
  if (pathname === '/katalogi') {
    const filter = searchParams.get('filter');
    return filter === null || ['Messier', 'Caldwell'].includes(filter);
  }
  if (pathname.startsWith('/katalogi/')) return objectIds.includes(pathname.slice(10));
  if (pathname === '/narzedzia') {
    const object = searchParams.get('object');
    return (
      ['planner', 'skymap', 'altitude', 'exposure'].includes(searchParams.get('tool') ?? '') &&
      (object === null || objectIds.includes(object))
    );
  }
  return false;
}

const search = (q: string) => searchGlossary(GLOSSARY, q).map((t) => t.id);

describe('guides', () => {
  it('has ten guides with unique slugs that do not clash with the glossary route', () => {
    expect(GUIDES).toHaveLength(10);
    expect(new Set(guideSlugs).size).toBe(10);
    expect(guideSlugs).not.toContain('slowniczek');
    expect(findGuide('magnitudo')?.title).toBe('Jak czytać magnitudo');
    expect(findGuide('nie-ma')).toBeUndefined();
  });

  it('gives every guide external https sources without repeats', () => {
    for (const { slug, sources } of GUIDES) {
      expect(sources.length, slug).toBeGreaterThan(0);
      expect(new Set(sources).size, slug).toBe(sources.length);
      for (const id of sources) expect(KNOWLEDGE_SOURCES[id].url, slug).toMatch(/^https:\/\//);
    }
  });

  it('links only to pages, objects, tools and terms that exist', () => {
    const paths = GUIDES.flatMap((g) => [
      ...g.links.flatMap((l) => ('to' in l ? [l.to] : [])),
      ...g.sections
        .flatMap((s) => [...(s.paragraphs ?? []), ...(s.list ?? [])])
        .flatMap((text) => [...text.matchAll(INTERNAL_LINK)].map((m) => m[2])),
    ]);
    expect(paths.length).toBeGreaterThan(40);
    expect(paths.filter((p) => !isValidPath(p))).toEqual([]);
  });

  it('leads from the photography guide to the exposure calculator', () => {
    const links = findGuide('pierwsze-zdjecie-nieba')!.links;
    expect(links.some((l) => 'to' in l && l.to === '/narzedzia?tool=exposure')).toBe(true);
    // "Obiektyw 24 mm na APS-C to około 14 sekund"
    const { rule500Seconds } = calculateExposure({
      focalLengthMm: 24,
      apertureFNumber: 2.8,
      pixelSizeUm: 3.76,
      sensorWidthMm: 23.5,
      declinationDeg: 0,
      tolerance: 'balanced',
    });
    expect(rule500Seconds).toBeCloseTo(13.6, 1);
  });

  it('warns about the Sun: certified filter, on the front, never at the eyepiece', () => {
    const sun = findGuide('obserwacja-slonca')!;
    const text = [sun.warning?.title, ...(sun.warning?.points ?? [])].join(' ');
    expect(text).toContain('bez certyfikowanego filtra słonecznego');
    expect(text).toContain('z przodu przyrządu');
    expect(text).toContain('Filtr wkręcany w okular jest niebezpieczny');
    expect(text).toContain('Okulary zaćmieniowe nie chronią');
    expect(sun.sources).toContain('nasa-eclipse-safety');
  });
});

describe('glossary', () => {
  it('has 60-80 terms with unique ids, sources and working links', () => {
    expect(GLOSSARY).toHaveLength(78);
    expect(new Set(termIds).size).toBe(78);
    for (const t of GLOSSARY) {
      expect(t.id, t.id).toMatch(/^[a-z0-9-]+$/);
      expect(t.sources.length, t.id).toBeGreaterThan(0);
      if (t.see) expect(isValidPath(t.see.to), t.id).toBe(true);
    }
  });

  it('finds terms without Polish diacritics and regardless of case', () => {
    expect(search('przyslona')[0]).toBe('przyslona');
    expect(search('Mglawica planetarna')).toEqual(['mglawica-planetarna']);
    expect(search('ZACMIENIE')).toEqual(['zacmienie-ksiezyca', 'zacmienie-slonca']);
    expect(search('swiatlo pop')).toEqual(['swiatlo-popielate']);
    expect(search('now')[0]).toBe('now');
  });

  it('finds terms by alias and ranks name matches first', () => {
    expect(search('asteroida')[0]).toBe('planetoida');
    expect(search('stacking')).toEqual(['skladanie-zdjec']);
    expect(search('seeing')[0]).toBe('seeing');
    expect(search('qwerty')).toEqual([]);
  });

  it('finds inflected words when the exact form is missing', () => {
    expect(search('lornetka')).toContain('pole-widzenia');
    expect(search('komety')[0]).toBe('kometa');
  });

  it('filters by group and sorts in Polish order', () => {
    const gear = searchGlossary(GLOSSARY, '', 'sprzet').map((t) => t.term);
    expect(gear[0]).toBe('Apertura');
    expect(gear.at(-1)).toBe('Refraktor');
    expect(searchGlossary(GLOSSARY, 'kometa', 'sprzet')).toEqual([]);
    expect(searchGlossary(GLOSSARY, '')).toHaveLength(78);
  });

  it('has the four terms linked from the app', () => {
    for (const id of ['skala-bortlea', 'magnitudo', 'indeks-kp', 'regula-npf']) {
      expect(termIds).toContain(id);
    }
  });
});

it('checks every knowledge route offline', () => {
  for (const path of ['/wiedza', '/wiedza/slowniczek', ...guideSlugs.map((s) => `/wiedza/${s}`)]) {
    expect(offlineCheck).toContain(`'${path}'`);
  }
});
