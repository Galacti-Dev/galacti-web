import { describe, expect, it } from 'vitest';
import aliasesRaw from '../src/data/aliases.json';
import catalogRaw from '../src/data/catalog.json';
import ngcRaw from '../src/data/ngc-ic.json';
import { angularSeparationDeg } from '../src/lib/astro/catalog';
import {
  decodeNgcCatalog,
  formatMagnitude,
  galaxyLabel,
  isNgcOnSkyMap,
  lookupNgc,
  ngcForSkyMap,
  ngcMapMagnitudeLimit,
  normalizeNgcId,
  queryNgc,
  type NgcFilters,
  type RawNgcPayload,
} from '../src/lib/astro/ngc';
import { computeSkyScene, parseSkyMapParams } from '../src/lib/astro/skymap';
import { titleWithId } from '../src/lib/text';
import type { CatalogItem } from '../src/types';

const raw = ngcRaw as unknown as RawNgcPayload;
const catalog = decodeNgcCatalog(raw);
const appItems = catalogRaw as CatalogItem[];
const aliases = aliasesRaw as Record<string, string[]>;

const LAT = 49.68;
const LON = 19.44;
const EVENING = new Date('2026-12-22T18:00:00Z');
const ALL: NgcFilters = {
  query: '',
  group: null,
  constellation: null,
  maxMag: null,
  visibleNow: false,
  ids: null,
};
const query = (patch: Partial<NgcFilters>, limit = 50, now = EVENING) =>
  queryNgc(catalog, { ...ALL, ...patch }, now, LAT, LON, limit);
const ids = (patch: Partial<NgcFilters>, limit = 2000) =>
  query(patch, limit).entries.map((e) => e.item.id);

describe('dane NGC/IC', () => {
  it('ma 1666 obiektów do 12 mag z wydania v20260501 na CC BY-SA 4.0', () => {
    expect(raw.meta).toMatchObject({ version: 'v20260501', license: 'CC BY-SA 4.0', maxMag: 12 });
    expect(catalog.objects).toHaveLength(1666);
    expect(raw.meta.count).toBe(1666);
    expect(catalog.byId.size).toBe(1666);
    const known = catalog.objects.map((o) => o.item.magnitude).filter((m) => !Number.isNaN(m));
    expect(known).toHaveLength(1611);
    expect(Math.max(...known)).toBe(12);
  });

  it('podaje dane NGC 457 zgodne z OpenNGC', () => {
    expect(catalog.byId.get('NGC457')).toEqual({
      group: 'open-cluster',
      aliases: ['NGC 457', 'Caldwell 13'],
      item: {
        id: 'NGC457',
        name: 'Owl Cluster (ang.)',
        objectType: 'Gromada otwarta',
        constellation: 'Kasjopeja',
        catalog: 'NGC',
        raHours: 1.32574, // 01:19:32.65
        decDegrees: 58.2907, // +58:17:26.5
        magnitude: 6.4,
        angularMajorArcmin: 7.8,
        angularMinorArcmin: 7.8,
        positionAngleDeg: 0,
        defaultFavorite: false,
      },
    });
  });

  it('oznacza jasność niebieską i brak jasności zamiast podawać je jako wizualne', () => {
    const horsehead = catalog.byId.get('IC434')!.item;
    expect(formatMagnitude(horsehead.magnitude, horsehead.magnitudeBand)).toBe('11.0 mag (B)');
    const elephant = catalog.byId.get('IC1396')!.item;
    expect(formatMagnitude(elephant.magnitude, elephant.magnitudeBand)).toBe('brak danych');
    const owl = catalog.byId.get('NGC457')!.item;
    expect(formatMagnitude(owl.magnitude, owl.magnitudeBand)).toBe('6.4 mag');
  });

  it('nie powtarza żadnego obiektu Messiera ani Caldwella', () => {
    const numbered = appItems.flatMap((app) =>
      (aliases[app.id] ?? []).flatMap((alias) => {
        const id = normalizeNgcId(alias);
        return id ? [[id, app.id] as const] : [];
      }),
    );
    expect(new Set(numbered.map(([, appId]) => appId)).size).toBe(118);
    for (const [ngcId, appId] of numbered) {
      expect(catalog.byId.has(ngcId), ngcId).toBe(false);
      expect(lookupNgc(catalog, ngcId), ngcId).toEqual({ status: 'redirect', to: appId });
    }
  });

  it('kieruje każdy podwójny numer do istniejącego obiektu', () => {
    const appIds = new Set(appItems.map((i) => i.id));
    for (const [from, to] of Object.entries(catalog.redirects)) {
      expect(appIds.has(to) || catalog.byId.has(to), `${from} -> ${to}`).toBe(true);
      expect(catalog.byId.has(from), from).toBe(false);
    }
  });

  it('nazywa galaktyki według klasy Hubble’a', () => {
    expect(galaxyLabel('SBbc')).toBe('Galaktyka spiralna');
    expect(galaxyLabel('E-S0')).toBe('Galaktyka soczewkowata');
    expect(galaxyLabel('S0-a')).toBe('Galaktyka soczewkowata');
    expect(galaxyLabel('E')).toBe('Galaktyka eliptyczna');
    expect(galaxyLabel('IB')).toBe('Galaktyka nieregularna');
    expect(galaxyLabel('SBm')).toBe('Galaktyka');
    expect(galaxyLabel('S?')).toBe('Galaktyka');
  });
});

describe('numery i przekierowania', () => {
  it('rozpoznaje różne zapisy numeru', () => {
    for (const text of ['NGC457', 'ngc 457', 'NGC 0457', 'Ngc-457', ' ngc457 ']) {
      expect(normalizeNgcId(text), text).toBe('NGC457');
    }
    expect(normalizeNgcId('ic 434')).toBe('IC434');
    expect(normalizeNgcId('ngc 3690b')).toBe('NGC3690B');
    for (const text of ['M31', 'NGC', 'NGC 0', 'NGC 12345', 'Orion', '', undefined]) {
      expect(normalizeNgcId(text), String(text)).toBeNull();
    }
  });

  it('prowadzi do obiektów, które aplikacja już ma', () => {
    const to = (id: string) => lookupNgc(catalog, id);
    expect(to('NGC224')).toEqual({ status: 'redirect', to: 'M31' });
    expect(to('ngc 7000')).toEqual({ status: 'redirect', to: 'C20' });
    expect(to('NGC884')).toEqual({ status: 'redirect', to: 'C14' });
    expect(to('NGC2239')).toEqual({ status: 'redirect', to: 'C50' });
    expect(to('IC4703')).toEqual({ status: 'redirect', to: 'M16' });
  });

  it('zwraca sąsiadów i brak dla obiektu spoza limitu', () => {
    const found = lookupNgc(catalog, 'NGC457');
    expect(found.status).toBe('found');
    if (found.status !== 'found') return;
    expect(found.prev?.id).toBe('NGC436');
    expect(found.next?.id).toBe('NGC458');
    expect(lookupNgc(catalog, 'NGC1')).toEqual({ status: 'missing' });
    expect(lookupNgc(catalog, 'XYZ')).toEqual({ status: 'missing' });
  });
});

describe('lista i filtry', () => {
  it('liczy pozycję NGC 457 nad Pewlą Wielką 22.12.2026 o 19:00', () => {
    const [entry] = query({ query: 'NGC457' }).entries;
    expect(entry.item.id).toBe('NGC457');
    // Niezależne wyliczenie z czasu gwiazdowego GMST (IAU 1982), współrzędne J2000
    expect(Math.abs(entry.horizontal.altitudeDeg - 81.37)).toBeLessThan(0.1);
    expect(Math.abs(entry.horizontal.azimuthDeg - 356.99)).toBeLessThan(0.3);
    expect(entry.isCircumpolar).toBe(true);
    expect(entry.curve).toHaveLength(25);
  });

  it('szuka po numerze, nazwie, gwiazdozbiorze i numerze Caldwella', () => {
    expect(ids({ query: 'ngc 457' })[0]).toBe('NGC457');
    expect(ids({ query: 'owl' })).toEqual(['NGC457']);
    expect(ids({ query: 'caldwell 13' })).toEqual(['NGC457']);
    expect(ids({ query: 'zyrafa' })).toContain('NGC1502');
  });

  it('dokładny numer stawia przed numerami, które go zawierają', () => {
    const found = ids({ query: 'NGC 40' });
    expect(found[0]).toBe('NGC40');
    expect(found).toContain('NGC4038');
  });

  it('wskazuje obiekt z głównego katalogu, gdy szukany numer jest jego drugim oznaczeniem', () => {
    expect(query({ query: 'ngc 224' }).redirect).toEqual({ from: 'NGC224', to: 'M31' });
    expect(query({ query: 'ngc 457' }).redirect).toBeNull();
  });

  it('łączy filtry typu, gwiazdozbioru i jasności', () => {
    const { entries, total } = query(
      { group: 'open-cluster', constellation: 'Kasjopeja', maxMag: 8 },
      2000,
    );
    expect(total).toBe(entries.length);
    expect(entries.map((e) => e.item.id)).toEqual(expect.arrayContaining(['NGC457', 'NGC7789']));
    for (const { item } of entries) {
      expect(item).toMatchObject({ objectType: 'Gromada otwarta', constellation: 'Kasjopeja' });
      expect(item.magnitude).toBeLessThanOrEqual(8);
    }
  });

  it('sortuje od najjaśniejszych, a obiekty, które tu nie wschodzą, daje na koniec', () => {
    const items = query({}, 2000).entries.map((e) => e.item);
    const firstHidden = items.findIndex((i) => i.decDegrees <= LAT - 90);
    const rising = items.slice(0, firstHidden);
    const hidden = items.slice(firstHidden);
    expect(rising[0].id).toBe('NGC1980');
    expect(rising.every((i) => i.decDegrees > LAT - 90)).toBe(true);
    expect(hidden[0].id).toBe('NGC292');
    expect(hidden.every((i) => i.decDegrees <= LAT - 90)).toBe(true);
    for (const part of [rising, hidden]) {
      const mags = part.map((i) => i.magnitude);
      const known = mags.filter((m) => !Number.isNaN(m));
      expect(known).toEqual([...known].sort((a, b) => a - b));
      expect(mags.slice(known.length).every(Number.isNaN)).toBe(true);
    }
  });

  it('„widoczne teraz” zostawia tylko obiekty nad horyzontem', () => {
    const visible = query({ visibleNow: true }, 2000);
    expect(visible.total).toBeGreaterThan(0);
    expect(visible.entries.every((e) => e.horizontal.altitudeDeg > 0)).toBe(true);
    const seen = new Set(visible.entries.map((e) => e.item.id));
    expect(seen.has('NGC457')).toBe(true);
    expect(seen.has('NGC5139')).toBe(false); // Omega Centauri nie wschodzi w Polsce
  });

  it('zwraca stronę wyników, ale liczy wszystkie', () => {
    const page = query({}, 50);
    expect(page.entries).toHaveLength(50);
    expect(page.total).toBe(1666);
  });

  it('wybiera ulubione po identyfikatorach', () => {
    expect(ids({ ids: ['NGC7789', 'M31', 'NGC457'] })).toEqual(['NGC457', 'NGC7789']);
  });
});

describe('tytuł z numerem', () => {
  it('nie powtarza numeru, gdy obiekt nie ma nazwy', () => {
    expect(titleWithId(catalog.byId.get('NGC7789')!.item)).toBe('NGC 7789');
    expect(titleWithId(catalog.byId.get('NGC457')!.item)).toBe('NGC457 Owl Cluster (ang.)');
  });
});

describe('mapa nieba', () => {
  it('odsłania obiekty dopiero po przybliżeniu', () => {
    expect(ngcMapMagnitudeLimit(1)).toBeNull();
    expect(ngcMapMagnitudeLimit(1.99)).toBeNull();
    expect(ngcMapMagnitudeLimit(2)).toBe(7);
    expect(ngcMapMagnitudeLimit(3)).toBe(8);
    expect(ngcMapMagnitudeLimit(6)).toBe(8);
  });

  it('pokazuje tylko obiekty z jasnością wizualną do 8 mag', () => {
    const items = ngcForSkyMap(catalog);
    expect(items).toHaveLength(177);
    expect(items.filter((i) => i.magnitude <= 7)).toHaveLength(97);
    expect(isNgcOnSkyMap(catalog.byId.get('NGC457')!.item)).toBe(true);
    expect(isNgcOnSkyMap(catalog.byId.get('IC4592')!.item)).toBe(false); // 3,9 mag tylko w paśmie B
  });

  it('rysuje NGC 457 w pozycji zgodnej z listą, a bez dodatkowych obiektów jej nie ma', () => {
    const item = catalog.byId.get('NGC457')!.item;
    const scene = computeSkyScene(EVENING, LAT, LON, { extraDso: [item] });
    const onMap = scene.objects.find((o) => o.id === 'NGC457')!;
    const [listed] = query({ query: 'NGC457' }).entries;
    expect(Math.abs(onMap.altitudeDeg - listed.horizontal.altitudeDeg)).toBeLessThan(0.1);
    expect(computeSkyScene(EVENING, LAT, LON).objects.some((o) => o.id === 'NGC457')).toBe(false);
    expect(
      computeSkyScene(EVENING, LAT, LON, { showDso: false, extraDso: [item] }).objects.some(
        (o) => o.id === 'NGC457',
      ),
    ).toBe(false);
  });

  it('przyjmuje numer NGC w parametrze select', () => {
    expect(parseSkyMapParams(new URLSearchParams('select=ngc 457')).selectId).toBe('NGC457');
    expect(parseSkyMapParams(new URLSearchParams('select=XYZ')).selectId).toBeNull();
  });
});

describe('zgodność położeń z obecnym katalogiem', () => {
  it('żaden obiekt NGC/IC nie leży w miejscu obiektu Messiera o tym samym typie', () => {
    const clashes: string[] = [];
    for (const app of appItems.filter((i) => i.catalog !== 'SolarSystem')) {
      for (const { item } of catalog.objects) {
        const sep = angularSeparationDeg(
          { raHours: app.raHours, decDeg: app.decDegrees },
          { raHours: item.raHours, decDeg: item.decDegrees },
        );
        if (sep < 0.05 && item.objectType === app.objectType) clashes.push(`${app.id}/${item.id}`);
      }
    }
    expect(clashes).toEqual([]);
  });
});
