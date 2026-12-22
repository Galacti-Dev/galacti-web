# Galacti Web

Responsywna aplikacja webowa (język polski) będąca odpowiednikiem mobilnej aplikacji astronomicznej **Galacti**. Odwzorowuje ciemny motyw **Monochrome** oraz tryb nocny **Red Light** (przełącznik ikoną oka w górnym pasku), działa wygodnie zarówno na **390 px** (mobile), jak i **1440 px** (desktop).

## Stos technologiczny

- **Frontend**: Vite 8, React 19, TypeScript (strict), Tailwind CSS v4, React Router, TanStack Query, `lucide-react`
- **Obliczenia astronomiczne**: `astronomy-engine` (zmierzchy, noc astronomiczna, Księżyc, planety, transformacje RA/Dec → Alt/Az), `satellite.js` (SGP4: przeloty stacji i Orbita 3D)
- **PWA**: `manifest.webmanifest` (`display: standalone`, ikony PNG 192×192, 512×512 i maskable), minimalny Service Worker (`public/sw.js`)
- **Podział paczek (code splitting)**: leniwe ładowanie stron (`React.lazy` + `Suspense`) oraz osobne chunki `astronomy` i `satellite`
- **Testy i CI**: Vitest (`tests/astro.test.ts`), GitHub Actions (`.github/workflows/ci.yml`)
- **Proxy serwerowe**: Vercel Functions (`api/proxy.ts`) z cache `s-maxage` (5 min–2 h)

## Ekrany i funkcje

1. **Dzisiaj (`/`)**:
   - Baner najbliższego widocznego przelotu ISS (18 h, kulminacja ≥ 15°, oświetlony przez Słońce, Słońce < -6°).
   - Karta *Noc astronomiczna* (zachód, północ, wschód, okno ciemności, czasy zmierzchów na desktopie, przycisk **Planuj** → `/narzedzia?tool=planner`).
   - Karta *Księżyca* (faza rysowana na SVG, % oświetlenia, wschód i zachód po wschodzie).
   - Karta *Seeing (szac.)* (Open-Meteo: zachmurzenie, wiatr, szacunkowa ocena).
   - Karta *Indeks Kp* (NOAA SWPC, ścisły parser obu formatów JSON, 6 kropek), prowadzi do prognozy zorzy.
   - Karta-alert o zorzy, widoczna tylko przy silnej burzy geomagnetycznej lub realnej szansie (zasady w sekcji [Prognoza zorzy](#prognoza-zorzy-kosmoszorza)).
   - Karta *Najbliższy start* (Launch Library 2, live odliczanie).
   - Mała karta *Zaczynasz?* na dole, prowadzi do poradnika o pierwszej nocy. Po zamknięciu nie wraca (`localStorage`, klucz `galacti_beginner_card_dismissed`).
   - Na desktopie (≥ 1024 px): podgląd *Najnowsze aktualności* (3) i *Najbliższe starty* (3) współdzielący cache TanStack Query.
2. **Kosmos (`/kosmos/:tab`)**:
   - *Aktualności* (Spaceflight News API v4, siatka 2–3 kolumn na desktopie; artykuły otwierają się w aplikacji, sekcja [Ekran artykułu](#ekran-artykułu-kosmosaktualnosciid)),
   - *Starty* (Launch Library 2, siatka 2 kolumn na desktopie, live odliczanie `T-hh:mm:ss`, przypomnienia działające na każdym ekranie, sekcja [Przypomnienia o startach](#przypomnienia-o-startach)),
   - *Zorza* (`/kosmos/zorza`, szansa na zorzę w ciągu 3 dni, wykres Kp, najlepsze okno nocne),
   - *Orbita* (`/kosmos/orbita`, aktywne satelity na żywo na globie 3D, sekcja [Orbita 3D](#orbita-3d-kosmosorbita)),
   - *APOD* (proxy `/api/proxy/apod` z serwerowym `NASA_API_KEY`, fallback na RSS `science.nasa.gov/feed/apod-basic/`).
3. **Katalogi (`/katalogi`)**, zakładki *Obiekty*, *Dziennik*, *Wiedza*:
   - 128 obiektów (`110` Messier, `10` Caldwell, `8` Układ Słoneczny), domyślny filtr *Widoczne teraz* (sort malejący po wysokości), wyszukiwarka, chipy, gwiazdki ulubionych (`localStorage`), mini wykresy SVG, siatka 2 kolumn na desktopie i modal szczegółów (gęste próbkowanie co ~5 min, okno zachód → wschód Słońca, pozycja Księżyca i planet liczona per próbka czasu).
   - *Dziennik Obserwacji* (pełny CRUD w `localStorage`, filtrowanie, eksport i import JSON; import sprawdza cały plik przed zapisem, dokłada tylko brakujące wpisy po `id`, a przy różnicach zostawia wersję z przeglądarki).
   - *Wiedza* (`/wiedza`, 10 poradników i słowniczek, sekcja [Baza wiedzy](#baza-wiedzy-wiedza)).
4. **Narzędzia (`/narzedzia`)**:
   - *Planer Sesji* (`?tool=planner`, dobór celów pod optykę, Bortle i Księżyc, preset *Własny sprzęt*, zapis zaznaczeń w `localStorage`, eksport do dziennika),
   - *Wykres wysokości* (`?tool=altitude&object=KOD`, interaktywny wykres SVG na całą noc z separacją od Księżyca),
   - *Przeloty ISS i satelitów* (`?tool=satellites`, widoczne przeloty na 48 h z filtrem *Wszystkie / ISS / Tiangong / Inne stacje*, wiek danych i ostrzeżenie powyżej 7 dni, sekcja [Przeloty stacji](#przeloty-stacji-narzedziatoolsatellites)),
   - *Kalkulator ekspozycji* (`?tool=exposure`, formuły NPF, reguła 500, skala obrazu, smużenie w pikselach — port 1:1 z aplikacji mobilnej).

## Struktura projektu

```text
galacti-web/
├── api/
│   ├── nasa-article.ts           # Treść artykułów NASA (oczyszczona, tylko dozwolone)
│   └── proxy.ts                  # Proxy Vercel (CelesTrak, LL2, NOAA, APOD, APOD RSS)
├── public/
│   ├── favicon.svg
│   ├── icon-192.png
│   ├── icon-512.png
│   ├── icon-512-maskable.png
│   ├── manifest.webmanifest
│   └── sw.js                     # Minimalny Service Worker dla showNotification
├── src/
│   ├── app/                      # App.tsx (providery + ErrorBoundary), router.tsx (lazy + tytuły + 404)
│   ├── components/
│   │   ├── layout/               # AppShell, TopBar, LocationModal, SettingsModal
│   │   ├── ui/                   # Card, PillTabs, FilterChip, Modal, Skeleton, ErrorState, ErrorBoundary
│   │   ├── today/                # Karty ekranu Dzisiaj + TodayFeedCards (desktop)
│   │   ├── space/                # NewsTab, LaunchesTab, ApodTab, orbit/ (Orbita 3D)
│   │   ├── knowledge/            # GlossaryLink, RichText, SourceList
│   │   ├── catalogs/             # CatalogTabs, CatalogRow, AltitudeCharts, ObjectDetailModal, JournalTab
│   │   └── tools/                # ElevationTool, SatellitesTool, ExposureCalculatorTool, SessionPlannerTool
│   ├── data/
│   │   ├── catalog.json          # 128 obiektów (Messier, Caldwell, Układ Słoneczny)
│   │   ├── ngc-ic.json           # 1666 obiektów NGC/IC (OpenNGC, CC BY-SA 4.0)
│   │   └── knowledge/            # guides.ts, glossary.ts, sources.ts
│   ├── hooks/                    # useTheme, useLocation, useSettings, useFavorites, useJournal, useReminders, useReminderScheduler, useNow
│   ├── lib/
│   │   ├── api/                  # spaceflightNews, nasaArticle, launchLibrary, nasaApod, noaaKp, openMeteo, celestrak
│   │   ├── astro/                # twilight, moon, catalog, satellites, exposure, sessionPlanner
│   │   ├── orbit/                # Orbita 3D: katalog, kamera, klatki pozycji, renderer WebGL
│   │   ├── constants.ts
│   │   └── format.ts
│   ├── pages/                    # TodayPage, SpacePage, ArticlePage, SavedArticlesPage, CatalogsPage, ToolsPage, KnowledgePage, GuidePage, GlossaryPage, NotFoundPage
│   ├── styles/index.css          # Tokeny obu motywów, typografia, reduced-motion
│   └── types/index.ts
├── tests/
│   └── astro.test.ts             # Testy jednostkowe Vitest
├── .github/workflows/ci.yml      # CI (npm ci, npm test, npm run build)
└── vercel.json                   # Nagłówki bezpieczeństwa i rewrites
```

## Znane ograniczenia

- **Przypomnienia o startach**: działają wyłącznie, gdy Galacti jest otwarta w przeglądarce (dowolny ekran, także karta w tle). Nie używamy powiadomień push, więc po zamknięciu karty albo uśpieniu jej przez system przypomnienie nie przyjdzie.
- **Seeing (szac.)**: Open-Meteo nie udostępnia bezpośrednio seeingu astronomicznego — wyświetlana wartość w sekundach łuku (`"`) jest szacunkiem heurystycznym z zachmurzenia, wiatru i porywów.
- **Przeloty stacji**: dokładność predykcji zależy od świeżości elementów orbitalnych z CelesTrak; gdy dane mają ponad 7 dni, narzędzie wyświetla ostrzeżenie. Model jasności (magnitudo) i granica cienia Ziemi mają charakter przybliżony.
- **NASA APOD**: publiczne API `api.nasa.gov` bywa przeciążone lub zwraca timeout; w razie błędu aplikacja automatycznie pobiera dane z oficjalnego kanału RSS `science.nasa.gov/feed/apod-basic/`. Proxy przyjmuje też `/api/proxy/apod?date=RRRR-MM-DD` (od 1995-06-16 do dziś według czasu wschodniego USA, inne daty: HTTP 400). Korzysta z tego aplikacja mobilna.

## Uruchomienie lokalne

```bash
npm install
npm run dev
```

Pozostałe komendy:

- `npm test` — testy jednostkowe Vitest
- `npm run build` — sprawdzanie typów (`tsc -b`) i build produkcyjny (`vite build`)
- `npm run preview` — lokalny podgląd zbudowanej aplikacji

## Zmienne środowiskowe i deploy na Vercel

1. Podłącz repozytorium do Vercel (framework preset: **Vite**, output directory: `dist`).
2. W ustawieniach projektu (*Environment Variables*) dodaj zmienną **serwerową** (bez prefiksu `VITE_`, aby klucz nie trafił do kodu w przeglądarce):
   - `NASA_API_KEY` — klucz z [api.nasa.gov](https://api.nasa.gov/) używany przez funkcję [`api/proxy.ts`](api/proxy.ts) na trasie `/api/proxy/apod` (cache 1 h). W razie braku ustawienia proxy używa `DEMO_KEY`, a w razie awarii `api.nasa.gov` aplikacja automatycznie przełącza się na kanał RSS `/api/proxy/apod-rss`.
3. Plik [`vercel.json`](vercel.json) konfiguruje nagłówki bezpieczeństwa (`X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`), rewrites dla `/api/proxy/*` oraz fallback SPA na `/index.html`.

## Wdrożenie krok po kroku (Vercel)

1. Zaloguj się do [vercel.com](https://vercel.com/) i wybierz **Add New → Project**.
2. Zaimportuj repozytorium `Galacti-Dev/galacti-web` z GitHuba.
3. Potwierdź wykryte ustawienia projektu:
   - **Framework Preset**: `Vite`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
4. W sekcji **Environment Variables** dodaj zmienną serwerową (bez prefiksu `VITE_`):
   - **Name**: `NASA_API_KEY`
   - **Value**: Twój klucz API z [api.nasa.gov](https://api.nasa.gov/) (opcjonalny — bez niego używany jest `DEMO_KEY` z automatycznym fallbackiem na RSS).
   - Zaznacz środowiska `Production` i `Preview`.
5. Kliknij **Deploy** i poczekaj na zakończenie buildu. Vercel automatycznie wdroży aplikację statyczną oraz funkcję [`api/proxy.ts`](api/proxy.ts) obsługującą `/api/proxy/*`.
6. Po wdrożeniu sprawdź działanie:
   - `/` (ekran *Dzisiaj*, dane Open-Meteo, Kp, ISS, start),
   - `/kosmos/apod` (czy proxy `/api/proxy/apod` lub fallback RSS zwraca zdjęcie dnia),
   - `/katalogi` oraz bezpośrednie odświeżenie podstrony (fallback SPA z [`vercel.json`](vercel.json)).
7. Każdy kolejny `git push` na gałąź `main` automatycznie uruchomi weryfikację CI (`.github/workflows/ci.yml`) oraz nowy deploy na Vercel.

## Tryb offline

Aplikacja działa pod gołym niebem bez zasięgu — jako instalowalna aplikacja **PWA** ze wszystkimi obliczeniami astronomicznymi (Słońce, Księżyc, planety, kalendarz zjawisk, planer sesji, wykres wysokości, kalkulator ekspozycji) oraz katalogiem `128` obiektów dostępnymi lokalnie w 100% offline.

### Co jest cache'owane i jak długo
- **App shell i zasoby statyczne (`galacti-static-<hash>`)**: `index.html`, manifest, ikony PWA, czcionki self-hosted `.woff2` (`Plus Jakarta Sans` i `JetBrains Mono`, subsety `latin` + `latin-ext` dla polskich znaków) oraz wszystkie hashowane pliki `/assets/*` w tym Web Worker (`astroWorker-*.js`). Lista jest generowana automatycznie w `dist/sw.js` podczas `npm run build` (`hash=d566a88296`, `36` plików, `4` czcionki `.woff2`). Strategia **cache-first**, stare wersje są usuwane po aktywacji nowego Service Workera.
- **Nawigacja SPA**: żądania `navigate` bez sieci zwracają z cache `/index.html`, dzięki czemu wszystkie trasy (`/`, `/kosmos/*`, `/kalendarz`, `/katalogi`, `/wiedza/*`, `/narzedzia/*`) działają offline.
- **Dane sieciowe w IndexedDB (`@tanstack/react-query-persist-client` + `idb-keyval`)**: wyłącznie klucze `spaceflight-news`, `nasa-apod`, `ll2-launches`, `noaa-kp`, `noaa-kp-forecast`, `noaa-solar-wind`, `open-meteo-seeing`, `open-meteo-hourly-7d` oraz `celestrak-tle` (maks. **7 dni**, `buster = galacti-0.1.0`, `networkMode: 'offlineFirst'`). Dodatkowo wynik 2-miesięcznego kalendarza zjawisk jest cache'owany per dzień i lokalizację (`galacti_events_v1:<lat>:<lon>:<YYYY-MM-DD>:<tz>:<months>`). Lokalizacja, ustawienia, ulubione i dziennik mają osobne przechowywanie. Nieudane odświeżenie nie usuwa zapisanych danych: zostają z datą ostatniego udanego pobrania.
- **Proxy i API (`galacti-api-v1`)**: strategia **network-first** — timeout **4 s** stosowany jest wyłącznie wtedy, gdy w cache istnieje ważna kopia zapasowa (`shouldUseTimeout(hasCached)`). Bez kopii w cache wykonywany jest zwykły `fetch(request)` bez sztucznego ucinania wolnego łącza; offline zwracany jest JSON `504`. Zapisywane są wyłącznie odpowiedzi HTTP `200`, nigdy błędy ani żądania z nagłówkiem `Authorization` lub parametrami `api_key`/`token`. Orbity stacji z CelesTrak do **7 dni** (z ostrzeżeniem o wieku), lista aktywnych satelitów z pominięciem tego cache (sekcja [Orbita 3D](#orbita-3d-kosmosorbita)), NOAA Kp / Open-Meteo do **24 h** (w UI znacznik „ostatni odczyt, HH:MM”).
- **Obrazy (`galacti-img-v1`)**: **stale-while-revalidate**, limit **60 obrazów** i **30 dni** (automatyczne przycinanie; ostrożna obsługa odpowiedzi `opaque`).
- **Zapisane artykuły**: tekst w osobnej bazie IndexedDB `galacti-saved-articles`, zdjęcia w `galacti-saved-img-v1`. Nie wygasają, kasuje je usunięcie artykułu z zapisanych albo wyczyszczenie danych w Ustawieniach.

### Aktualizacje i czyszczenie cache
- Nowy Service Worker czeka na zgodę użytkownika — aplikacja wyświetla dyskretny toast *„Dostępna nowa wersja — Odśwież”* (`SKIP_WAITING`).
- Cache API, IndexedDB i obrazy można wyczyścić z poziomu **Ustawienia → Odśwież cache API**.
- Na **iOS** przeglądarka Safari potrafi automatycznie usuwać dane witryny po ok. **7 dniach** bez uruchomienia, a instalacja odbywa się przez *Udostępnij → Dodaj do ekranu głównego*.

### Jak przetestować tryb offline
```bash
npm ci
npx playwright install chromium   # jednorazowo
npm run build
npm run preview -- --port 4173 --strictPort
# w drugim terminalu:
node scripts/offline-check.mjs
```
Skrypt ładuje stronę online, czeka na kontrolę Service Workera, przełącza Chromium w `setOffline(true)` i sprawdza wszystkie 36 tras aplikacji (w tym `/katalogi/M42`, `/katalogi/NGC457`, `/narzedzia?tool=skymap` i `/narzedzia/mapa-nieba`) bez błędów w konsoli. `/kosmos/orbita` jest sprawdzana dwa razy: bez zapisanych orbit i z zapisanymi. Na końcu skrypt otwiera z listy zapisany artykuł i sprawdza jego pełną treść.

### Wydajność — Lighthouse mobile (przed i po poprawkach)

| Trasa | Wersja | Performance | Accessibility | Best Practices | FCP | LCP | TBT | CLS | Speed Index |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `/` | Przed *(Etap 7)* | 53 *(z 46)* | 100 | 96 | 2.6 s | 5.6 s | 1 020 ms | 0.008 | 3.6 s |
| `/` | **Po poprawkach** | **82** | **100** | **96** | **2.3 s** | **4.1 s** (`11h 56m`) | **120 ms** | **0.008** | **3.3 s** |
| `/katalogi` | Etap 8 | **79** | **100** | **96** | **2.3 s** | **4.1 s** | **270 ms** | **0** | **1.9 s** |
| `/katalogi/M42` | Etap 8 *(po workerze)* | **80** *(z 53)* | **100** | **96** | **2.3 s** | **4.4 s** | **130 ms** *(z 1 170)* | **0** | **3.3 s** |
| `/narzedzia?tool=skymap` | **Etap 9** *(po guardzie huba)* | **85** *(z 78)* | **100** | **96** | — | **3.5 s** | **280 ms** *(z 560)* | **0** | — |

*Wpływ zmian: wyodrębnienie `tle.ts` usunęło `astronomy-engine` (`63.7 kB`) i `satellite.js` (`20.3 kB`) z `modulepreload` w `dist/index.html`; przeniesienie kalendarza zjawisk, „Najlepszej nocy”, przelotów ISS oraz `computeBestObservingNight` do Web Workera (`astroWorker.ts`) zbiło `TBT` na `/` do `120 ms` i na `/katalogi/M42` do `130 ms`. Na `/narzedzia?tool=skymap` pominięcie liczenia podsumowania huba przy aktywnym narzędziu obniżyło `TBT` z `560 ms` do `280 ms` i podniosło Performance z `78` do `85`. Wynik `Best Practices = 96` wynika wyłącznie z błędów sieciowych zewnętrznych API w środowisku audytu (`429`/`403`/`504`).*

## Strony obiektów (`/katalogi/:id`)

Każdy ze `128` obiektów katalogu ma własną leniwie ładowaną trasę:
- `/katalogi/M42`, `/katalogi/m42` (wielkość liter nie ma znaczenia)
- `/katalogi/C14` .. `/katalogi/C65` (Caldwell)
- `/katalogi/MOON`, `/katalogi/JUP`, `/katalogi/SAT`, `/katalogi/MAR`, `/katalogi/VEN`, `/katalogi/MER`, `/katalogi/URA`, `/katalogi/NEP`

Modal (`ObjectDetailModal.tsx`) służy jako szybki podgląd z przyciskiem **„Otwórz stronę obiektu”**. Nieprawidłowy identyfikator (np. `/katalogi/XYZ`) wyświetla czytelny stan *„Nie znaleziono obiektu”* z wyszukiwarką po aliasach.

### Jak dodać lub zaktualizować opis obiektu
- **`src/data/descriptions.json`** — klucz musi dokładnie odpowiadać `id` w `src/data/catalog.json`:
  ```json
  "M42": {
    "description": "2–4 rzeczowe zdania po polsku (maks. 500 znaków).",
    "facts": ["Fakt 1", "Fakt 2", "Fakt 3"],
    "tip": "Jedna praktyczna wskazówka obserwacyjna."
  }
  ```
- **`src/data/aliases.json`** — tablica potocznych nazw, nazw angielskich oraz oznaczeń NGC/IC używanych w wyszukiwarce (ignorowane są wielkość liter i polskie znaki).
- Plik `descriptions.json` jest importowany wyłącznie w leniwym chunku `ObjectDetailPage` — nie powiększa głównego bundla ani listy `/katalogi`. Po edycji uruchom `npm test` (testy integralności w `tests/stage8.test.ts` sprawdzą kompletność wszystkich 128 wpisów, limity długości, brak podwójnych spacji i placeholderów).

## Katalog NGC/IC

Filtr **NGC/IC** w Katalogach (`/katalogi?filter=NGC`) i strony `/katalogi/NGC457`: `1666` obiektów do `12 mag` oraz mgławice bez podanej jasności o rozmiarze od `10′`.

- **Dane**: `src/data/ngc-ic.json` z [OpenNGC](https://github.com/mattiaverga/OpenNGC) `v20260501`, licencja **CC BY-SA 4.0** (także dla wygenerowanego pliku). Nie łącz go z `catalog.json`. Podpis źródła (`OpenNgcCredit.tsx`) musi być widoczny wszędzie, gdzie są te dane.
- **Bez duplikatów**: numery obiektów, które aplikacja już ma, przekierowują (`NGC224` → `M31`, `NGC7000` → `C20`), podwójne numery NGC/IC też.
- **Jasność**: wizualna (V). Gdy OpenNGC jej nie podaje, używana jest niebieska z dopiskiem `(B)`, a przy braku obu widać „brak danych”.
- **Nazwy**: tylko angielskie z OpenNGC, z dopiskiem `(ang.)`. Obiekty nie mają opisów.
- **Wydajność**: dane mają własny chunk, ładowany wyłącznie przez `astroWorker.ts`, przy pierwszym użyciu katalogu. Filtrowanie i pozycje liczy worker, krzywe tylko dla pokazanych wierszy (po 50).
- **Mapa nieba**: obiekty do `7 mag` od przybliżenia `2×`, do `8 mag` od `3×`.
- **Planer sesji** nadal wybiera tylko z `catalog.json`.

Ponowne wygenerowanie danych (skrypt sprawdza sumę kontrolną wydania):
```bash
npm run build:ngc
```

## Mapa Nieba (`/narzedzia?tool=skymap`, alias `/narzedzia/mapa-nieba`)

Interaktywna kopuła nieba w projekcji stereograficznej (`canvas` 2D z obsługą `devicePixelRatio` i gestów Pointer Events: przeciąganie, pinch-zoom `0.8–6×`, obrót dwoma palcami, kółko myszy). Wszystkie obliczenia działają lokalnie i offline. Kolory są pobierane wyłącznie ze zmiennych motywu (`monochrome` i `red-light`).

### Katalog gwiazd, generowanie i licencja
- Do czasu wczytania leniwego chunku mapa wyświetla bazowe `61` gwiazd i `9` gwiazdozbiorów z `src/data/stars.ts` (przeniesionych 1:1 z aplikacji mobilnej).
- Rozszerzony katalog **`src/data/stars-extended.json`** (`2 854` gwiazdy do `5.5 mag` + gwiazdy z linii konstelacji, `88` konstelacji IAU, `741` segmentów, `138.4 kB` raw / `49.4 kB` gzip) jest generowany offline z pakietu devDependency **`d3-celestial`** (autor: Olaf Frohn, licencja **BSD-3-Clause** — pełny tekst w [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md)).
- Przy zoomie `1×` rysowane są gwiazdy do `4.5 mag` (ok. 920 gwiazd w całym katalogu) oraz do `25` najjaśniejszych nazw własnych; przy przybliżeniu (`> 2×`..`3×`) płynnie pojawiają się słabsze gwiazdy do `5.5 mag` i kolejne nazwy.
- Ponowne wygenerowanie danych:
  ```bash
  npm run build:stars
  # opcjonalnie własny limit magnitudo:
  node scripts/build-stars.mjs --max-mag=4.5
  ```

### Parametry URL
| Parametr | Przykład | Działanie |
| :--- | :--- | :--- |
| `t` | `?t=2026-12-20T21:00:00Z` lub epoch `ms` | Ustawia czas mapy (w zakresie ±12 h przesuwa suwak czasu; dalej ustawia czas zakotwiczony z przyciskiem **„Teraz”**). |
| `pass` | `?t=...&pass=1797800400000` | Rysuje tor przelotu stacji (linia ciągła w świetle Słońca, przerywana w cieniu Ziemi, znaczniki startu, `MAX` i `CIEŃ`) na podstawie zapisanych lub pobranych orbit z CelesTrak. |
| `sat` | `?pass=...&sat=48274` | Numer NORAD satelity, którego tor rysuje `pass`. Bez niego: ISS. |
| `radiant` | `?radiant=per` | Kotwiczy czas na maksimum roju z `src/data/meteor-showers.json` (`qua`, `lyr`, `eta`, `sda`, `per`, `dra`, `ori`, `sta`, `nta`, `leo`, `gem`, `urs`) i rysuje znacznik radiantu z pigułką informacyjną. |
| `select` | `?select=M42` | Zaznacza wskazany obiekt (wielkość liter bez znaczenia: `SUN`, `MOON`, planety, `M31`, `M42`, `M45`, `M13`, `M57`, `M81`, `M1`, `M27`, `M44`, `M51`, `C14`, obiekty NGC/IC do `8 mag`) i otwiera dolny panel szczegółów. |

Nieprawidłowe lub nieznane wartości parametrów są bezpiecznie ignorowane. Trasa `/narzedzia/mapa-nieba` przekierowuje na `/narzedzia?tool=skymap` z zachowaniem wszystkich parametrów.

## Przeloty stacji (`/narzedzia?tool=satellites`)

Wszystkie obiekty pochodzą z jednego zapytania do grupy `stations` w CelesTrak (`stationOrbitsQuery`, format CSV przez nasze proxy; baner ISS na ekranie *Dzisiaj* korzysta z tych samych danych). Filtr działa jak w aplikacji mobilnej i jest zapisany w adresie: `?station=iss`, `tiangong` lub `other`.

- **Tiangong** to obiekt NORAD `48274`, w CelesTrak pod nazwą modułu bazowego `CSS (TIANHE)`. Orbita ma nachylenie ok. 41,5°, więc z Pewli Wielkiej stacja wznosi się najwyżej na ok. 18–19° nad południowym horyzontem. Narzędzie liczy ten pułap dla wybranej lokalizacji.
- **Inne stacje** to pozostałe obiekty z grupy. Moduły i zadokowane statki CelesTrak podaje osobno, więc obiekty bliżej niż 100 km od ISS lub Tiangong są pomijane, żeby nie powtarzać tych samych przelotów.
- **Jasność** jest szacowana z odległości. Punkt odniesienia to typowe maksimum według Heavens-Above: `-3.9` mag dla ISS i `-2.2` mag dla Tiangong ([źródło](https://www.cloudynights.com/forums/topic/984245-tonights-tiangong-pass/)). Dla innych obiektów jasność nie jest podawana.
- Od lipca 2026 nowe obiekty dostają 6-cyfrowe numery i nie są dostępne w formacie TLE ([CelesTrak](https://celestrak.org/NORAD/documentation/gp-data-formats.php)), dlatego pobieramy CSV. TLE zapisane w przeglądarce przez starszą wersję nadal działają (`OrbitRecord` w `src/lib/astro/orbitRecord.ts`), a nieczytelne wpisy są odrzucane.

## Orbita 3D (`/kosmos/orbita`)

Globus z aktywnymi satelitami na żywo, w prawdziwej skali odległości. Bez śmieci kosmicznych i członów rakiet.

### Dane i proxy
- Źródło: grupy `active` i `stations` z CelesTrak w CSV. Przeglądarka pyta tylko nasze proxy (`/api/proxy/celestrak/active` i `/stations`), nigdy CelesTrak bezpośrednio.
- **Najwyżej jedno pobranie grupy na 2 h**, bez ponawiania, zgodnie z [zasadami CelesTrak](https://celestrak.org/usage-policy.php). Po błędzie 500, 503 lub przekroczeniu czasu (20 s) proxy nie pyta przez 30 min, po każdym innym przez 2 h. Przerwa dotyczy obu grup.
- Proxy zostawia 10 kolumn potrzebnych do SGP4. 22.12.2026 lista miała 16 957 obiektów: 2,56 MB pełnej, 1,96 MB po skróceniu (limit odpowiedzi funkcji Vercel to 4,5 MB).
- Dane i przerwy po błędach są w Runtime Cache (`@vercel/functions`), a ostatnia dobra lista zostaje tam 7 dni i jest oddawana, gdy CelesTrak nie odpowiada. Runtime Cache jest osobny dla regionu i Vercel może go wyczyścić wcześniej, więc limit 2 h jest pilnowany najlepiej, jak się da, ale nie jest gwarancją absolutną.
- Lista aktywnych pobiera się dopiero po wejściu w zakładkę. Zapisuje się w IndexedDB pod osobnym kluczem `galacti_active_orbits_v1`, bez limitu wieku. Widać datę danych, a po 24 h także ostrzeżenie.

### Obliczenia i rysowanie
- SGP4 (`satellite.js`) liczy `orbitWorker.ts`: pozycje i prędkości wszystkich satelitów co 1–5 minut czasu symulacji. Między tymi klatkami karta graficzna interpoluje je wielomianem Hermite'a (błąd poniżej 1 km w testach).
- Własny, mały renderer WebGL 2 (`src/lib/orbit/globeRenderer.ts`), bez biblioteki 3D. Kolory tylko z tokenów motywu, grupy różnią się kształtem i jasnością.
- Rysowanie zatrzymuje się, gdy karta jest ukryta. Glob nie obraca się sam przy `prefers-reduced-motion`. Bez WebGL 2 zostaje komunikat i lista.
- Obiekty, których SGP4 nie umie policzyć, są pomijane, a ich liczba jest pod listą.

### Grupy
- **Stacje**: lista `stations` z CelesTrak, a bez niej tylko ISS i Tiangong.
- **Starlink** i **Nawigacja** (GPS, GLONASS, Galileo, BeiDou, QZSS, NavIC): po nazwie.
- **Geostacjonarne**: po orbicie, więc satelita nawigacyjny na orbicie geostacjonarnej jest w obu filtrach.

### Dokładność
Testy porównują ISS z efemerydą NASA (do 15 km) i 50 satelitów ze Skyfield (do 1 km). Pozycje pogarszają się z wiekiem danych, a przy czasie dalszym niż 3 dni od teraz widok ostrzega, że są przybliżone.

Kontury lądów (`src/data/land-outline.json`) generuje `npm run build:land`.

## Ekran artykułu (`/kosmos/aktualnosci/:id`)

Aktualność z Kosmosu i z karty na ekranie Dzisiaj otwiera się w aplikacji: zdjęcie, tytuł, serwis, data, opis z API i przycisk *Czytaj w serwisie*. Zapisane artykuły są pod `/kosmos/aktualnosci/zapisane`.

- **Adres** działa po odświeżeniu. Artykułu szukamy na pobranej liście, potem w zapisanych, na końcu w API (`/v4/articles/{id}/`).
- **Wstecz** wraca do tego samego artykułu na liście, także gdy na górze pojawiły się nowe.
- **Podobne artykuły** pochodzą tylko z pobranej listy: wspólne słowa w tytule i opisie albo ten sam start rakiety. Gdy nic nie pasuje, sekcji nie ma.
- **Zapisz na później** zapisuje tekst zawsze, a zdjęcia tylko wtedy, gdy ich serwer pozwala je odczytać (CORS). Odpowiedzi `opaque` nie zapisujemy. Usunięcie kasuje treść i zdjęcia, chyba że zdjęcia używa inny zapisany artykuł.

### Pełna treść artykułów NASA

Tylko `www.nasa.gov` i `science.nasa.gov`. Innych serwisów nie pobieramy ani nie osadzamy.

- Źródłem jest kanał RSS pojedynczego artykułu (`<adres>/feed/?withoutcomments=1`), czytany przez [`api/nasa-article.ts`](api/nasa-article.ts). NASA nie wymienia go na liście swoich kanałów, więc może przestać działać. Wtedy zostaje opis i przycisk.
- O tym, czy wolno pokazać treść, decyduje funkcja na serwerze. Dla wykluczonych zwraca samo `{"status":"excluded"}`, bez tekstu. Wykluczone są: autor spoza NASA lub nieznany, JPL, NIAC, APOD i zastrzeżenie praw.
- Zdjęcia w treści zostają tylko z podpisem NASA, NASA z jej ośrodkiem albo JPL-Caltech. Pozostałe znikają razem z podpisem, a na końcu jest jedna informacja. Logo NASA zastępuje puste pole.
- Limity: `https`, najwyżej 3 przekierowania (każde sprawdzane), 512 KB, 8 s, cache 6 h.
- Przeglądarka dostaje JSON z blokami tekstu, nigdy HTML. Nieznane znaczniki, skrypty, style i ramki są odrzucane, a linki prowadzą tylko pod `https`. Testy: `tests/nasaArticle.test.ts`.

## Przypomnienia o startach

Przycisk **Przypomnij** w *Kosmos → Starty* zapisuje przypomnienie w `localStorage` (klucz `galacti_reminders`). Pilnuje go `useReminderScheduler`, uruchomiony raz dla całej aplikacji, więc działa na każdym ekranie. Reguły to czyste funkcje w `src/lib/launchReminders.ts`.

- **Kiedy:** 30 minut przed startem, sprawdzane co 30 s i po powrocie do karty. Treść podaje rzeczywisty pozostały czas i godzinę startu.
- **Zmiana godziny:** przypomnienie przejmuje aktualną godzinę z Launch Library 2 (po `id` startu). Gdy jest ustawione, lista odświeża się co 10 minut w ostatniej dobie przed startem i godzinę po planowanej godzinie, wcześniej co godzinę. Tuż przed przypomnieniem dane starsze niż 2 minuty są pobierane ponownie. Offline decyduje ostatnia zapisana godzina.
- **Przesunięcie już po przypomnieniu:** przy zmianie o co najmniej 5 minut przypomnienie przychodzi jeszcze raz, dla nowej godziny.
- **Start zniknął z listy:** lista obejmuje 15 najbliższych startów. Jeśli według zapisanej godziny start powinien na niej być, a go nie ma, zamiast „Zbliża się start!” pojawia się „Sprawdź termin startu”. Gdy wróci na listę, przypomnienie ustawia się od nowa.
- **Gdzie:** lokalne powiadomienie przeglądarki, a bez zgody lub bez obsługi powiadomień komunikat w aplikacji. Przy kilku otwartych kartach przypomina tylko jedna.

## Prognoza zorzy (`/kosmos/zorza`)

Odpowiada na pytanie, czy w ciągu najbliższych 3 dni jest szansa na zorzę w wybranej lokalizacji. Ocena to czyste funkcje (`src/lib/astro/aurora.ts`, noce w `auroraNights.ts` liczone w Web Workerze), działające lokalnie z zapisanej prognozy, więc działa też offline (z widocznym wiekiem danych). Nie ma powiadomień.

### Źródła danych
Formaty sprawdzone na prawdziwych odpowiedziach z 22.12.2026, próbki są w `tests/fixtures/`. Parser (`src/lib/api/noaaAurora.ts`) jest ścisły: nieznany format to błąd, nigdy zero.

| Dane | Plik NOAA SWPC (przez `/api/proxy/noaa/...`) |
| :--- | :--- |
| Prognoza Kp co 3 h | `products/noaa-planetary-k-index-forecast.json` |
| Ostatnie zmierzone Kp | `products/noaa-planetary-k-index.json` |
| Prędkość wiatru słonecznego | `products/summary/solar-wind-speed.json` |
| Bz | `products/summary/solar-wind-mag-field.json` |

Zachmurzenie pochodzi z tej samej prognozy godzinowej Open-Meteo, której używa „Najlepsza noc”. Bz i prędkość wiatru są tylko informacją, nie wpływają na ocenę.

### Poziomy szansy

| Poziom | Warunek | Pewel Wielka (48,3° geomagn.) |
| :--- | :--- | :--- |
| Brak szans | dzień, chmury, owal zorzy dalej niż 1000 km albo Kp poniżej 4,67 | Kp poniżej 4,67 |
| Mała | owal zorzy nie dalej niż 1000 km **i** Kp co najmniej 4,67 | Kp 4,67–7,67 |
| Realna | lokalizacja w typowym zasięgu wg skali G | Kp 8–8,67 |
| Duża | owal zorzy sięga nad lokalizację | Kp 9 |

### Które progi są z NOAA, a które nasze

**Z NOAA / NCEI:**
- Krawędź owalu zorzy: ok. 66° szerokości geomagnetycznej przy Kp 0 i ok. 2° bliżej równika na każdy stopień Kp ([Tips on Viewing the Aurora](https://www.spaceweather.gov/content/tips-viewing-aurora)).
- Typowy zasięg, w którym widywano zorzę: Kp 6 do 55°, Kp 7 do 50°, Kp 8 do 45°, Kp 9 do 40° szerokości geomagnetycznej ([NOAA Space Weather Scales](https://www.spaceweather.gov/noaa-scales-explanation)).
- Biegun geomagnetyczny 80,79° N (geocentrycznie), 72,76° W, model WMM2025 ([NCEI](https://www.ncei.noaa.gov/products/wandering-geomagnetic-poles)). Szerokość geomagnetyczną liczymy z niego jako dipol centralny.
- Zorza jest zwykle najlepsza w ciągu godziny lub dwóch od północy, a pełnia osłabia jej widoczność (ta sama strona z poradami).

**Nasze założenia:**
- **1000 km jako granica „Małej” szansy.** NOAA pisze, że z dobrego miejsca zorzę można zobaczyć nawet z 1000 km. To, że dalej jest „Brak szans”, a bliżej „Mała”, to nasza decyzja.
- **Kp co najmniej 4,67 dla „Małej” szansy.** NOAA nie podaje takiego progu. Bez niego sama reguła 1000 km dawałaby na północy Polski „Małą” szansę już przy spokojnym polu (Gdańsk od Kp 2,33). Próg dotyczy tylko poziomu „Mała”: „Realna” i „Duża” zależą wyłącznie od progów NOAA.
- **60% chmur.** Godziny z większym zachmurzeniem odpadają. To ten sam limit co w „Najlepszej nocy”, NOAA go nie podaje.
- **Próg alertu na ekranie Dzisiaj: Kp 7** w nocy, w godzinie, która nie odpada przez chmury, nawet gdy poziom to tylko „Mała”. Alert mówi wtedy wprost, że szansa jest mała. Pojawia się też zawsze przy poziomie „Realna” i „Duża”.
- **Kp poniżej 6,67 przy „Małej” szansie** opisujemy jako zorzę co najwyżej nisko nad horyzontem, raczej tylko na zdjęciu.
- **Skala G od pełnych wartości Kp.** NOAA przypisuje zasięg do Kp 6, 7, 8 i 9. Wartości pośrednie zaokrąglamy w dół (Kp 7,67 traktujemy jak 7).
- **Ciemność** to noc astronomiczna, a gdy jej nie ma (lato), okres ze Słońcem ponad 12° pod horyzontem.
- **Księżyc** nie zmienia poziomu, bo NOAA nie podaje liczb. Wpływa na wybór okna, a w uzasadnieniu pojawia się, gdy jest nad horyzontem i oświetlony w co najmniej 50%.
- **Ekspozycja 5–15 s** to ogólna porada fotograficzna, nie dane NOAA.

### Ograniczenia
- NOAA zaznacza, że związek Kp z położeniem zorzy jest przybliżony i uśredniony.
- Prognoza Kp kończy się po 3 dniach, więc ostatnia noc bywa niepełna (strona to oznacza).
- Prognoza w JSON i prognoza tekstowa NOAA potrafią się różnić. 22.12.2026 dla 24.12, 03–06 UTC, JSON podawał Kp 5,00, a [`3-day-forecast.txt`](https://services.swpc.noaa.gov/text/3-day-forecast.txt) 2,33. Przyczyny nie znamy, używamy JSON.
- Opis „nisko nad horyzontem, raczej na zdjęciu” (Kp poniżej 6,67) jest dopasowany do południa Polski. Na północy kraju zorza przy takim Kp może być wyżej.

## Baza wiedzy (`/wiedza`)

Poradniki i słowniczek dla początkujących, po polsku, w całości offline. Wejście: zakładka *Wiedza* w Katalogach i karta *Zaczynasz?* na Dzisiaj.

| Adres | Co to |
| :--- | :--- |
| `/wiedza` | lista 10 poradników i wejście do słowniczka |
| `/wiedza/:slug` | poradnik: skrót, treść, linki do narzędzi Galacti, źródła |
| `/wiedza/slowniczek` | 78 pojęć w 5 działach, z wyszukiwarką |
| `/wiedza/slowniczek#id` | konkretne pojęcie, np. `#seeing` |

Wyszukiwarka pomija wielkość liter i polskie znaki, zna synonimy (np. „asteroida”) i radzi sobie z częścią odmian („lornetka” znajduje „lornetki”).

Z aplikacji do słowniczka prowadzą tylko cztery ikony: Bortle (okno lokalizacji), jasność (strona obiektu), Kp (Zorza) i reguła NPF (kalkulator ekspozycji).

### Jak dodać poradnik lub pojęcie
1. Dodaj źródło w `src/data/knowledge/sources.ts`. Najpierw otwórz stronę i sprawdź, czy naprawdę potwierdza to, co piszesz.
2. Dopisz poradnik w `guides.ts` albo pojęcie w `glossary.ts`, własnymi słowami. Link w treści poradnika: `[tekst](/adres)`.
3. Trasę nowego poradnika dodaj do `scripts/offline-check.mjs`.
4. Uruchom `npm test`. Testy pilnują źródeł, działających linków wewnętrznych, unikalnych adresów i ostrzeżenia w poradniku o Słońcu.

Czego nie da się potwierdzić w otwartym źródle, tego nie piszemy. Reguła NPF jest opisana tylko na podstawie naszego kalkulatora, bo nie znaleźliśmy dostępnej strony potwierdzającej jej wzór.

Treść ładuje się dopiero po wejściu do bazy wiedzy, w osobnych plikach, które Service Worker zapisuje z góry.
