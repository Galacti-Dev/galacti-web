# Galacti Web

Responsywna aplikacja webowa (język polski) będąca odpowiednikiem mobilnej aplikacji astronomicznej **Galacti**. Zbudowana na **Vite + React + TypeScript + Tailwind CSS v4 + TanStack Query + React Router + `astronomy-engine` + `satellite.js`**.

## Uruchomienie lokalne

```bash
npm install
npm run dev
```

Inne komendy:

- `npm run test` — testy jednostkowe Vitest (efemerydy, Księżyc, przeloty ISS, parsery NOAA Kp i NASA APOD, transformacje RA/Dec → Alt/Az)
- `npm run build` — sprawdzanie typów (`tsc -b`) i build produkcyjny (`vite build`)
- `npm run preview` — podgląd zbudowanej wersji

## Zmienne środowiskowe (Vercel)

Proxy serwerowe w [`api/proxy.ts`](api/proxy.ts) obsługuje wybrane źródła z cache (`s-maxage`: 5 min–1 h) oraz chroni klucze API przed wystawieniem w przeglądarce:

- `NASA_API_KEY` — **zmienna serwerowa** w ustawieniach projektu na Vercel (bez prefiksu `VITE_`). Wykorzystywana przez `/api/proxy/apod` (cache 1 h). W przypadku braku ustawienia lub awarii `api.nasa.gov` aplikacja automatycznie używa oficjalnego kanału RSS `https://science.nasa.gov/feed/apod-basic/` przez `/api/proxy/apod-rss`.
