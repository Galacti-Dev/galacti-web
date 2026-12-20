# Galacti Web

Responsywna aplikacja webowa (język polski) będąca odpowiednikiem mobilnej aplikacji astronomicznej **Galacti**. Odwzorowuje ciemny motyw **Monochrome** oraz tryb nocny **Red Light** (przełącznik ikoną oka w górnym pasku), działa wygodnie zarówno na **390 px** (mobile), jak i **1440 px** (desktop).

## Stos technologiczny

- **Frontend**: Vite 8, React 19, TypeScript (strict), Tailwind CSS v4, React Router, TanStack Query, `lucide-react`
- **Obliczenia astronomiczne**: `astronomy-engine` (zmierzchy, noc astronomiczna, Księżyc, planety, transformacje RA/Dec → Alt/Az), `satellite.js` (przeloty ISS z TLE)
- **Podział paczek (code splitting)**: leniwe ładowanie stron (`React.lazy` + `Suspense`) oraz osobne chunki `astronomy` i `satellite`
- **Testy**: Vitest (`tests/astro.test.ts`)
- **Proxy serwerowe**: Vercel Functions (`api/proxy.ts`) z cache `s-maxage` (5 min–1 h)

## Ekrany i funkcje

1. **Dzisiaj (`/`)**:
   - Baner najbliższego widocznego przelotu ISS (18 h, kulminacja ≥ 15°, oświetlony przez Słońce, Słońce < -6°).
   - Karta *Noc astronomiczna* (zachód, północ, wschód, okno ciemności, przycisk **Planuj** → `/narzedzia?tool=planner`).
   - Karta *Księżyca* (faza rysowana na SVG, % oświetlenia, wschód i zachód po wschodzie).
   - Karta *Seeing (szac.)* (Open-Meteo: zachmurzenie, wiatr, szacunkowa ocena).
   - Karta *Indeks Kp* (NOAA SWPC, ścisły parser obu formatów JSON, 6 kropek).
   - Karta *Najbliższy start* (Launch Library 2, live odliczanie).
2. **Kosmos (`/kosmos/:tab`)**:
   - *Aktualności* (Spaceflight News API v4),
   - *Starty* (Launch Library 2, live odliczanie `T-hh:mm:ss`, przypomnienia przez Service Worker `showNotification` — działają, gdy strona jest otwarta),
   - *APOD* (proxy `/api/proxy/apod` z serwerowym `NASA_API_KEY`, fallback na RSS `science.nasa.gov/feed/apod-basic/`).
3. **Katalogi (`/katalogi`)**:
   - 128 obiektów (`110` Messier, `10` Caldwell, `8` Układ Słoneczny), domyślny filtr *Widoczne teraz* (sort malejący po wysokości), wyszukiwarka, chipy, gwiazdki ulubionych (`localStorage`), mini wykresy SVG i modal szczegółów (gęste próbkowanie co ~5 min, okno od zachodu do wschodu Słońca).
   - *Dziennik Obserwacji* (pełny CRUD w `localStorage`, filtrowanie, eksport JSON).
4. **Narzędzia (`/narzedzia`)**:
   - *Planer Sesji* (`?tool=planner`, dobór celów pod optykę, Bortle i Księżyc, zapis zaznaczeń w `localStorage`, eksport do dziennika),
   - *Wykres wysokości* (`?tool=altitude&object=KOD`, interaktywny wykres SVG na całą noc z separacją od Księżyca),
   - *Przeloty ISS* (`?tool=satellites`, widoczne przeloty na 48 h),
   - *Kalkulator ekspozycji* (`?tool=exposure`, formuły NPF, reguła 500, skala obrazu, smużenie w pikselach — port 1:1 z aplikacji mobilnej).

## Uruchomienie lokalne

```bash
npm install
npm run dev
```

Pozostałe komendy:

- `npm test` — testy jednostkowe Vitest (efemerydy, Księżyc, przeloty ISS, parsery NOAA Kp i NASA APOD, transformacje RA/Dec → Alt/Az, kalkulator ekspozycji NPF/500, planer sesji)
- `npm run build` — sprawdzanie typów (`tsc -b`) i build produkcyjny (`vite build`)
- `npm run preview` — lokalny podgląd zbudowanej aplikacji

## Zmienne środowiskowe i deploy na Vercel

1. Podłącz repozytorium do Vercel (framework preset: **Vite**, output directory: `dist`).
2. W ustawieniach projektu (*Environment Variables*) dodaj zmienną **serwerową** (bez prefiksu `VITE_`, aby klucz nie trafił do kodu w przeglądarce):
   - `NASA_API_KEY` — klucz z [api.nasa.gov](https://api.nasa.gov/) używany przez funkcję [`api/proxy.ts`](api/proxy.ts) na trasie `/api/proxy/apod` (cache 1 h). W razie braku ustawienia proxy używa `DEMO_KEY`, a w razie awarii `api.nasa.gov` aplikacja automatycznie przełącza się na kanał RSS `/api/proxy/apod-rss`.
3. Plik [`vercel.json`](vercel.json) konfiguruje rewrites dla `/api/proxy/*` (NOAA Kp 5 min, Launch Library 2 10 min, CelesTrak TLE 15 min, APOD/RSS 1 h) oraz fallback SPA na `/index.html`.
