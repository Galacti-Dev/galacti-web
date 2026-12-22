#!/usr/bin/env node
/**
 * Offline verification script using Playwright (Chromium).
 * Usage:
 *   npm run build
 *   npm run preview -- --port 4173 --strictPort   # in another terminal
 *   node scripts/offline-check.mjs [baseUrl]
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error(
    'Playwright nie jest zainstalowany w node_modules. Zainstaluj przez: npm i -D playwright (lub użyj globalnego środowiska z Playwright).',
  );
  process.exit(1);
}

const BASE_URL = process.argv[2] || 'http://localhost:4173';
const ROUTES = [
  '/',
  '/kosmos/aktualnosci',
  '/kosmos/aktualnosci/zapisane',
  '/kosmos/aktualnosci/1',
  '/kosmos/starty',
  '/kosmos/apod',
  '/kosmos/kalendarz',
  '/kosmos/zorza',
  '/kosmos/orbita',
  '/kalendarz',
  '/katalogi',
  '/katalogi/M42',
  '/katalogi?filter=NGC',
  '/katalogi/NGC457',
  '/katalogi/NGC224',
  '/narzedzia',
  '/narzedzia?tool=planner',
  '/narzedzia?tool=exposure',
  '/narzedzia?tool=altitude&object=M42',
  '/narzedzia?tool=altitude&object=NGC457',
  '/narzedzia?tool=satellites',
  '/narzedzia?tool=satellites&station=tiangong',
  '/narzedzia?tool=skymap',
  '/narzedzia/mapa-nieba',
  '/wiedza',
  '/wiedza/slowniczek',
  '/wiedza/pierwsza-noc',
  '/wiedza/lornetka-czy-teleskop',
  '/wiedza/adaptacja-wzroku',
  '/wiedza/skala-bortlea',
  '/wiedza/magnitudo',
  '/wiedza/seeing-i-przejrzystosc',
  '/wiedza/fazy-ksiezyca',
  '/wiedza/jak-znalezc-obiekt',
  '/wiedza/pierwsze-zdjecie-nieba',
  '/wiedza/obserwacja-slonca',
];

/** Routes that must show this text, not only a non-empty page */
const EXPECTED_TEXT = {
  '/kosmos/aktualnosci/zapisane': 'Nie masz zapisanych artykułów',
  // Neither on the list nor saved
  '/kosmos/aktualnosci/1': 'Tego artykułu nie ma na urządzeniu',
  // The start of the app must not download the list of all satellites
  '/kosmos/orbita': 'Brak zapisanych orbit',
  '/katalogi?filter=NGC': 'Znalezione obiekty: 1666',
  '/katalogi/NGC457': 'Owl Cluster (ang.)',
  '/katalogi/NGC224': 'Galaktyka Andromedy',
  '/narzedzia?tool=altitude&object=NGC457': 'Owl Cluster (ang.) • Kasjopeja',
};

/** Orbit tab with orbits saved during an earlier visit: 50 real satellites, 3 days old. */
async function checkSavedOrbits(page) {
  const csv = readFileSync(
    new URL('../tests/fixtures/celestrak-active-2026-12-22.csv', import.meta.url),
    'utf8',
  );
  await page.evaluate(
    (value) =>
      new Promise((resolve, reject) => {
        const open = indexedDB.open('keyval-store');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const transaction = open.result.transaction('keyval', 'readwrite');
          transaction.objectStore('keyval').put(value, 'galacti_active_orbits_v1');
          transaction.oncomplete = () => {
            open.result.close();
            resolve();
          };
          transaction.onerror = () => reject(transaction.error);
        };
      }),
    { csv, fetchedAt: Date.now() - 3 * 24 * 3600 * 1000 },
  );
  await page.goto(`${BASE_URL}/kosmos/orbita`, { waitUntil: 'domcontentloaded', timeout: 15000 });
  await page
    .waitForFunction(
      () => Number(document.querySelector('[data-testid="orbit-count"]')?.textContent) >= 45,
      { timeout: 10000 },
    )
    .catch(() => {
      throw new Error('brak policzonych satelitów');
    });
  await page.getByText('Orbity pobrano ponad 72 h temu').waitFor({ timeout: 2000 });
}

/** An article saved during an earlier visit: the full text has to come from the device. */
async function checkSavedArticle(page) {
  const entry = {
    article: {
      id: 41528,
      title: 'NASA ‘Moon Joy’ Exhibit Shares Artemis II with Orlando Travelers',
      url: 'https://www.nasa.gov/news-release/nasa-moon-joy-exhibit-shares-artemis-ii-with-orlando-travelers/',
      imageUrl: null,
      newsSite: 'NASA',
      summary: 'Visitors to Orlando International Airport in Florida can experience the Moon.',
      publishedAt: '2026-12-21T21:27:20Z',
    },
    content: {
      status: 'full',
      blocks: [{ type: 'paragraph', content: [{ text: 'Treść zapisana na urządzeniu' }] }],
      lead: null,
      omittedImages: true,
      omittedMedia: false,
    },
    savedAt: Date.now(),
  };
  // The app has already created the database: this list was opened as one of the routes
  await page.evaluate(
    (value) =>
      new Promise((resolve, reject) => {
        const open = indexedDB.open('galacti-saved-articles');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const transaction = open.result.transaction('articles', 'readwrite');
          transaction.objectStore('articles').put(value, value.article.id);
          transaction.oncomplete = () => {
            open.result.close();
            resolve();
          };
          transaction.onerror = () => reject(transaction.error);
        };
      }),
    entry,
  );
  await page.goto(`${BASE_URL}/kosmos/aktualnosci/zapisane`, {
    waitUntil: 'domcontentloaded',
    timeout: 15000,
  });
  await page.getByRole('link', { name: /Moon Joy/ }).click({ timeout: 6000 });
  for (const text of [
    'NASA • 21.12.2026, 22:27',
    'Treść zapisana na urządzeniu',
    'Część zdjęć pominięto, zobacz je w źródle',
  ]) {
    await page.locator('main').getByText(text).waitFor({ timeout: 6000 });
  }
}

async function main() {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();

  console.log(`[online] Warm-up: ${BASE_URL}/`);
  await page.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(
    () =>
      navigator.serviceWorker &&
      navigator.serviceWorker.ready.then(() => Boolean(navigator.serviceWorker.controller)),
    { timeout: 20000 },
  );
  // Allow startup prefetch + IndexedDB persistence to settle
  await page.waitForTimeout(5000);
  // Visit Kalendarz once online so lazy chunk is also cached (already precached by SW)
  await page.goto(`${BASE_URL}/kosmos/kalendarz`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1000);

  console.log('[offline] Switching context.setOffline(true)...');
  await context.setOffline(true);

  const errors = [];
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const txt = msg.text();
      // Ignore expected offline external-image / network fetch warnings when uncached
      if (!/ERR_INTERNET_DISCONNECTED|Failed to load resource/i.test(txt)) {
        errors.push(`console.error: ${txt}`);
      }
    }
  });

  let failed = 0;
  for (const route of ROUTES) {
    try {
      await page.goto(`${BASE_URL}${route}`, { waitUntil: 'domcontentloaded', timeout: 15000 });
      await page.waitForTimeout(800);
      const text = (await page.locator('main').innerText({ timeout: 5000 })).trim();
      const hasOfflineBanner = await page.getByText(/Tryb offline/i).isVisible().catch(() => false);
      if (!text) {
        console.error(`  FAIL ${route} — pusta zawartość <main>`);
        failed++;
      } else if (EXPECTED_TEXT[route]) {
        // Data from the lazy NGC/IC chunk has to be there, not just the page shell
        const found = await page
          .locator('main')
          .getByText(EXPECTED_TEXT[route])
          .first()
          .waitFor({ timeout: 6000 })
          .then(() => true, () => false);
        if (found) {
          console.log(`  OK   ${route} (offline banner: ${hasOfflineBanner ? 'yes' : 'no'}, „${EXPECTED_TEXT[route]}”)`);
        } else {
          console.error(`  FAIL ${route} — brak tekstu „${EXPECTED_TEXT[route]}”`);
          failed++;
        }
      } else if (route.includes('skymap') || route.includes('mapa-nieba')) {
        await page
          .waitForFunction(
            () => {
              const cv = document.querySelector('canvas[data-star-count]');
              return cv && Number(cv.getAttribute('data-star-count')) >= 1000;
            },
            { timeout: 6000 },
          )
          .catch(() => null);
        const stars = await page
          .locator('canvas[data-star-count]')
          .getAttribute('data-star-count')
          .catch(() => '0');
        const cons = await page
          .locator('canvas[data-constellation-count]')
          .getAttribute('data-constellation-count')
          .catch(() => '0');
        if (Number(stars) < 1000) {
          console.error(`  FAIL ${route} — rozszerzony katalog gwiazd nie załadował się offline (stars=${stars})`);
          failed++;
        } else {
          console.log(`  OK   ${route} (offline banner: ${hasOfflineBanner ? 'yes' : 'no'}, stars=${stars}, const=${cons})`);
        }
      } else {
        console.log(`  OK   ${route} (offline banner: ${hasOfflineBanner ? 'yes' : 'no'}, ${text.length} chars)`);
      }
    } catch (err) {
      console.error(`  FAIL ${route} — ${err.message}`);
      failed++;
    }
  }

  try {
    await checkSavedOrbits(page);
    console.log('  OK   /kosmos/orbita (zapisane orbity, data i ostrzeżenie o wieku)');
  } catch (err) {
    console.error(`  FAIL /kosmos/orbita (zapisane orbity) — ${err.message}`);
    failed++;
  }

  try {
    await checkSavedArticle(page);
    console.log('  OK   /kosmos/aktualnosci/41528 (zapisany artykuł z pełną treścią)');
  } catch (err) {
    console.error(`  FAIL zapisany artykuł — ${err.message}`);
    failed++;
  }

  await browser.close();

  if (errors.length > 0) {
    console.error('\nNieoczekiwane błędy konsoli/strony:');
    for (const e of errors) console.error(' ', e);
    process.exit(1);
  }
  if (failed > 0) {
    process.exit(1);
  }
  console.log(`\nWszystkie ${ROUTES.length} tras działa poprawnie w trybie offline!`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
