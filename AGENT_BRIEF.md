# Galacti Web – brief dla agenta

Zbuduj od zera aplikację webową "Galacti" – osobną wersję mojej mobilnej
apki astronomicznej (Flutter). Ma wyglądać tak samo jak na zrzutach
w `reference/screenshots/`, ale jako responsywny serwis o danych, wiedzy
i aktualnościach kosmicznych. Język interfejsu: polski.

## Materiały referencyjne (w tym repo)

- `reference/screenshots/01-dzisiaj.png` – ekran Dzisiaj
- `reference/screenshots/02-kosmos-aktualnosci.png` – Kosmos / Aktualności
- `reference/screenshots/03-kosmos-starty.png` – Kosmos / Starty
- `reference/screenshots/04-katalogi.png` – Katalogi
- `reference/app-source/app_theme.dart` – dokładne kolory, promienie, fonty
- `reference/app-source/messier_seed.dart`, `astro_catalog_data.dart` –
  dane katalogowe (Messier, Caldwell, planety) do przeniesienia do JSON

## Stos

Vite + React + TypeScript + Tailwind, TanStack Query, react-router.
Biblioteki: `astronomy-engine` (efemerydy, Księżyc, Słońce, wschody
i zachody), `satellite.js` (przeloty ISS z TLE). Deploy statyczny
(Vercel / Cloudflare).

## Wygląd (pełna zgodność ze zrzutami)

- Ciemny motyw. Tło #111111, karty #202024, karty wyższe #2A2A2F,
  tekst #F5F5F5, tekst drugorzędny #9A9AA2, obrysy #2C2C32.
- Aktywny element (zakładka, chip, przycisk): tło #F5F5F5, tekst #111111.
- Promienie: hero 28px, karty 24px, listy 20px, małe 14px. Chipy
  i zakładki to pigułki. Bez cieni.
- Fonty: Plus Jakarta Sans (tekst), JetBrains Mono z cyframi tabularnymi
  (godziny, liczby, odliczanie, magnitudo).
- Drugi motyw "red light" (tryb nocny): tło #000000, tekst #FF2E2E,
  karty #160000, obrysy #330404. Przełącznik ikoną oka w górnym pasku.
- Górny pasek: pigułka z lokalizacją (domyślnie Pewel Wielka, edytowalna,
  geolokalizacja opcjonalna), ikona oka (motyw), ikona ustawień.
- Nawigacja: 4 pozycje – Dzisiaj, Kosmos, Narzędzia, Katalogi.
  Dolny pasek na mobile, boczny na desktopie.

Pełna paleta obu motywów jest w `reference/app-source/app_theme.dart`.

## Ekrany

1. **Dzisiaj**: pasek najbliższego przelotu ISS; karta "Noc
   astronomiczna" (czas trwania, godziny od–do, oś zmierzchów
   z zaznaczonym "teraz"); karta Księżyca (faza rysowana na canvas/SVG,
   % oświetlenia, wschód, zachód); karta Seeing (Open-Meteo: chmury,
   wiatr, ocena); karta indeksu Kp (NOAA, 6 kropek, opis); karta
   "Najbliższy start".
2. **Kosmos** – 3 zakładki:
   - Aktualności (Spaceflight News API, duże karty ze zdjęciem,
     źródło + "Xh temu"),
   - Starty (Launch Library 2, odliczanie T-hh:mm:ss na żywo, plakietka
     GO, przycisk Przypomnij = Web Notifications),
   - APOD (NASA).
3. **Katalogi** – zakładki "Katalog Obiektów" i "Dziennik Obserwacji"
   (localStorage). Wyszukiwarka, chipy: Widoczne teraz, Messier,
   Caldwell, Układ słoneczny, Ulubione. Wiersz: kod, nazwa, typ •
   gwiazdozbiór, magnitudo, wysokość i kierunek, mini wykres wysokości
   w nocy, gwiazdka ulubionych. Szczegóły obiektu po kliknięciu.
4. **Narzędzia**: hub z wykresem wysokości obiektu, przelotami
   satelitów, kalkulatorem ekspozycji i planerem sesji (wersje
   uproszczone, jeśli czas pozwala). Bez narzędzi opartych na kamerze
   i czujnikach (kolimacja, ustawianie na biegun).

## Źródła danych

Z cache w TanStack Query, z obsługą błędów i skeletonami:

- https://api.spaceflightnewsapi.net/v4/articles/?limit=20
- https://ll.thespacedevs.com/2.2.0/launch/upcoming/?limit=15&mode=normal
- https://api.nasa.gov/planetary/apod (klucz w `.env`)
- https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json
- https://api.open-meteo.com/v1/forecast
- https://celestrak.org/NORAD/elements/gp.php?GROUP=stations&FORMAT=tle

Uwaga: część API może blokować zapytania z przeglądarki (CORS). Wtedy
dodaj cienki backend (funkcja serwerowa) jako proxy.

## Zasady pracy

- Najpierw plan do mojej akceptacji: struktura, komponenty, kolejność.
- Buduj etapami: motyw i shell → Dzisiaj → Kosmos → Katalogi → Narzędzia.
- Po każdym etapie uruchom aplikację w przeglądarce i porównaj ze
  zrzutami; popraw rozbieżności.
- Aplikacja ma działać na 390 px i na 1440 px szerokości.
- Dodaj README, `.env.example` i testy dla obliczeń astronomicznych.
