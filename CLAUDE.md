# Galacti Web

Webowa wersja mobilnej aplikacji astronomicznej Galacti (Flutter), jako osobny projekt. Dane, wiedza i aktualności o kosmosie. Interfejs i komunikacja z właścicielem (Mati): po polsku.

## Stos i komendy
Vite, React 19, TypeScript strict, Tailwind v4, TanStack Query, React Router, `astronomy-engine`, `satellite.js`. Vercel (statyka + `api/proxy.ts`), PWA z trybem offline.

```bash
npm ci
npm test
npm run build            # tsc + vite + wstrzyknięcie precache do sw.js
npm run preview -- --port 4173 --strictPort
node scripts/offline-check.mjs   # w drugim terminalu; wcześniej: npx playwright install chromium
npm run build:stars      # regeneracja katalogu gwiazd
```

## Gdzie co jest
- `src/lib/astro/` obliczenia (czyste funkcje, testowalne), `src/workers/astroWorker.ts` ciężkie liczenie poza głównym wątkiem
- `src/lib/api/`, `src/lib/queries.ts`, `queryPersistence.ts`, `cachePolicy.ts` dane z sieci i cache
- `public/sw.js` service worker, `src/data/` katalog, opisy, gwiazdy, roje
- `reference/` zawiera zrzuty i źródła Dart z aplikacji mobilnej. Istniejących plików nie edytuj ani nie usuwaj; nowe zrzuty dodawaj w `reference/<nazwa-funkcji>/`.
- `README.md` dokumentacja funkcji. `AGENT_BRIEF.md` to pierwotne założenia; przy sprzeczności wygrywa ten plik.

## Twarde reguły
- Wygląd zgodny z aplikacją mobilną (`reference/app-source/app_theme.dart`, `reference/screenshots/`).
- Kolory tylko z tokenów CSS. Dwa motywy: `monochrome` i `red-light`; w `red-light` wyłącznie czerwień.
- Domyślna lokalizacja: Pewel Wielka, 49.68 N, 19.44 E, Bortle 4, SQM 21.14, Europe/Warsaw.
- Klucze API tylko po stronie serwera (nigdy `VITE_*`), żadnych sekretów w repo.
- Obliczenia astronomiczne, katalogi i narzędzia działają offline. Nowa trasa trafia do `scripts/offline-check.mjs`.
- Nie wymyślaj danych (liczb, dat, współrzędnych, nazw). Brak pewności = pomiń i napisz o tym.
- Dane zewnętrzne tylko z jasną licencją, wpis w `THIRD_PARTY_NOTICES.md`.
- Bez powiadomień push.
- Nie wspominaj o publikacji ani nie przygotowuj do niej, dopóki Mati sam o to nie poprosi.

## Jakość
- Układ sprawdzony na 390 px i 1440 px. Dostępność: Lighthouse a11y 100. Performance mobile >= 75.
- Ciężkie biblioteki i dane w leniwych chunkach; główny bundle nie rośnie bez powodu.
- Testy z konkretnymi wartościami (godziny, pozycje), nie tylko "coś zwróciło".
- Funkcji ani testu nie usuwaj i nie osłabiaj, żeby przeszło.

## Praca
- Przy większej funkcji najpierw krótki plan do akceptacji.
- Pracuj na osobnej gałęzi i otwieraj PR. Nie pushuj na `main` i nie merguj sam.
- Przed PR: `npm test`, `npm run build`, `offline-check`, zrzuty ekranu (oba motywy) w `reference/<nazwa-funkcji>/`.
- W opisie PR: co zrobione, co pominięte lub niepewne, wyniki testów i Lighthouse.
