import {
  ArrowLeft,
  BookPlus,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  Compass,
  Lightbulb,
  LineChart,
  Search,
  Share2,
  Sparkles,
  Star,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { AltitudeChart } from '../components/catalogs/AltitudeCharts';
import { OpenNgcCredit } from '../components/catalogs/OpenNgcCredit';
import { GlossaryLink } from '../components/knowledge/GlossaryLink';
import { Card } from '../components/ui/Card';
import { Skeleton } from '../components/ui/Skeleton';
import aliasesRaw from '../data/aliases.json';
import catalogRaw from '../data/catalog.json';
import descriptionsRaw from '../data/descriptions.json';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { useBestObservingNightWorker } from '../hooks/useEventsWorker';
import { useFavorites } from '../hooks/useFavorites';
import { useLocation } from '../hooks/useLocation';
import { useNgcLookup } from '../hooks/useNgcCatalog';
import { useNow } from '../hooks/useNow';
import { computeDetailedCatalogItem } from '../lib/astro/catalog';
import {
  findCatalogItemById,
  formatRelativeToMoonSize,
  getCatalogNeighbors,
  getSolarSystemLiveDetails,
  isWithinDarkness,
  matchesCatalogQuery,
} from '../lib/astro/objectInfo';
import { formatMagnitude, isNgcOnSkyMap, normalizeNgcId } from '../lib/astro/ngc';
import { isObjectOnSkyMap } from '../lib/astro/skymap';
import { computeAstronomicalNight } from '../lib/astro/twilight';
import { formatDateShort, formatTime } from '../lib/format';
import { titleWithId } from '../lib/text';
import type { CatalogItem } from '../types';

interface ObjectDescriptionEntry {
  description: string;
  facts: string[];
  tip: string;
}

const catalogItems = catalogRaw as CatalogItem[];
const aliasesMap = aliasesRaw as Record<string, string[]>;
const descriptionsMap = descriptionsRaw as Record<string, ObjectDescriptionEntry>;

function formatRa(raHours: number): string {
  const norm = ((raHours % 24) + 24) % 24;
  const h = Math.floor(norm);
  const m = Math.floor((norm - h) * 60);
  return `${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m`;
}

function formatDec(decDeg: number): string {
  const sign = decDeg >= 0 ? '+' : '−';
  const abs = Math.abs(decDeg);
  const d = Math.floor(abs);
  const m = Math.floor((abs - d) * 60);
  return `${sign}${d}° ${String(m).padStart(2, '0')}′`;
}

const COMPASS_PL: Record<string, string> = {
  N: 'Północ',
  NE: 'Północny wschód',
  E: 'Wschód',
  SE: 'Południowy wschód',
  S: 'Południe',
  SW: 'Południowy zachód',
  W: 'Zachód',
  NW: 'Północny zachód',
};

function catalogDisplayLabel(catalog: CatalogItem['catalog']): string {
  if (catalog === 'SolarSystem') return 'Układ słoneczny';
  return catalog === 'NGC' ? 'NGC/IC' : catalog;
}

function ObjectNotFoundView({ rawId }: { rawId: string | undefined }) {
  const [search, setSearch] = useState('');
  const navigate = useNavigate();

  useDocumentMeta({
    title: 'Nie znaleziono obiektu • Galacti',
    description: 'Wskazany obiekt nie istnieje w katalogu Galacti. Wyszukaj obiekt Messiera, Caldwella, NGC/IC lub z Układu Słonecznego.',
    jsonLd: null,
  });

  const matches = useMemo(() => {
    const q = search.trim();
    if (!q) return [];
    return catalogItems
      .filter((item) => matchesCatalogQuery(item, aliasesMap[item.id], q))
      .slice(0, 6);
  }, [search]);

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <Card variant="hero" className="space-y-4 p-6 text-center sm:p-8">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--g-surface-container-high)] text-[var(--g-on-surface)]">
          <Search className="h-6 w-6" />
        </div>
        <h1 className="text-[22px] font-bold tracking-[-0.02em] text-[var(--g-on-surface)]">
          Nie znaleziono obiektu
        </h1>
        <p className="text-[14px] text-[var(--g-on-surface-variant)]">
          Identyfikator{' '}
          <span className="font-mono-tabular font-semibold text-[var(--g-on-surface)]">
            {rawId ?? '—'}
          </span>{' '}
          nie występuje w katalogu Galacti.
        </p>
        {normalizeNgcId(rawId) && (
          <p className="text-[13px] text-[var(--g-on-surface-variant)]">
            Katalog NGC/IC obejmuje obiekty do 12 mag oraz duże mgławice bez podanej jasności.
          </p>
        )}

        <div className="relative text-left">
          <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[var(--g-on-surface-variant)]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && matches.length > 0) {
                navigate(`/katalogi/${encodeURIComponent(matches[0].id)}`);
              }
            }}
            placeholder="Wyszukaj np. M42, Andromeda, Plejady, Jowisz..."
            aria-label="Wyszukaj obiekt w katalogu"
            className="h-11 w-full rounded-full bg-[var(--g-surface-container-high)] pr-4 pl-11 text-[14px] text-[var(--g-on-surface)] placeholder:text-[var(--g-on-surface-variant)] outline-none focus:ring-2 focus:ring-[var(--g-outline)]"
          />
        </div>

        {matches.length > 0 && (
          <div className="space-y-1.5 text-left">
            {matches.map((m) => (
              <Link
                key={m.id}
                to={`/katalogi/${encodeURIComponent(m.id)}`}
                className="flex items-center justify-between rounded-[14px] bg-[var(--g-surface-container-high)] px-3.5 py-2.5 text-[13.5px] transition-colors hover:bg-[var(--g-surface-container-highest)]"
              >
                <span>
                  <span className="font-mono-tabular mr-2 font-bold text-[var(--g-on-surface)]">
                    {m.id}
                  </span>
                  <span className="text-[var(--g-on-surface)]">{m.name}</span>
                </span>
                <ChevronRight className="h-4 w-4 text-[var(--g-on-surface-variant)]" />
              </Link>
            ))}
          </div>
        )}

        <div className="pt-2">
          <Link
            to="/katalogi"
            className="inline-flex items-center gap-2 rounded-full bg-[var(--g-primary)] px-5 py-2.5 text-[13.5px] font-bold text-[var(--g-on-primary)] transition-opacity hover:opacity-90"
          >
            <ArrowLeft className="h-4 w-4" />
            Wróć do katalogu
          </Link>
        </div>
      </Card>
    </div>
  );
}

function NgcStatusView({ failed }: { failed: boolean }) {
  if (failed) {
    return (
      <Card variant="hero" role="alert" className="mx-auto max-w-xl p-6 text-center sm:p-8">
        <h1 className="text-[20px] font-bold text-[var(--g-on-surface)]">
          Nie udało się wczytać katalogu NGC/IC
        </h1>
        <p className="mt-2 text-[14px] text-[var(--g-on-surface-variant)]">
          Odśwież stronę, żeby spróbować ponownie.
        </p>
      </Card>
    );
  }
  return (
    <div className="space-y-4" aria-busy="true">
      <Skeleton className="h-9 w-48 rounded-full" />
      <Skeleton className="h-[290px] w-full rounded-[28px]" />
      <Skeleton className="h-[320px] w-full rounded-[24px]" />
    </div>
  );
}

export function ObjectDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { location } = useLocation();
  const { isFavorite, toggleFavorite } = useFavorites();
  const now = useNow(60_000);
  const [cursorMs, setCursorMs] = useState<number | null>(null);
  const [shareToast, setShareToast] = useState<string | null>(null);

  const catalogItem = useMemo(() => findCatalogItemById(catalogItems, id), [id]);
  const ngcLookup = useNgcLookup(catalogItem ? null : normalizeNgcId(id));
  const ngc = ngcLookup.status === 'found' ? ngcLookup : null;
  const item = catalogItem ?? ngc?.item;

  const timeZone = location.timezone ?? 'Europe/Warsaw';
  const minuteMs = Math.floor(now.getTime() / 60_000) * 60_000;
  const dayKey = useMemo(() => new Date(minuteMs).toISOString().slice(0, 10), [minuteMs]);

  const detailed = useMemo(() => {
    if (!item) return null;
    return computeDetailedCatalogItem(item, new Date(minuteMs), location.lat, location.lon);
  }, [item, minuteMs, location.lat, location.lon]);

  const nightInfo = useMemo(
    () => computeAstronomicalNight(new Date(minuteMs), location.lat, location.lon),
    [minuteMs, location.lat, location.lon],
  );

  const solarDetails = useMemo(() => {
    if (!item) return null;
    return getSolarSystemLiveDetails(item, new Date(minuteMs), location.lat, location.lon);
  }, [item, minuteMs, location.lat, location.lon]);

  const refNoonMs = useMemo(() => Date.parse(`${dayKey}T12:00:00Z`), [dayKey]);
  const { bestNight, loading: bestNightLoading } = useBestObservingNightWorker(
    item,
    refNoonMs,
    location.lat,
    location.lon,
  );

  const desc = item ? descriptionsMap[item.id] : undefined;
  const aliases = ngc?.aliases ?? (item ? aliasesMap[item.id] ?? [] : []);
  const { prev, next } = useMemo(() => {
    if (ngc) return { prev: ngc.prev, next: ngc.next };
    return item ? getCatalogNeighbors(catalogItems, item) : { prev: null, next: null };
  }, [item, ngc]);

  const metaTitle = item
    ? `${titleWithId(item)} • Galacti`
    : ngcLookup.status === 'loading'
      ? `${id} • Galacti`
      : 'Nie znaleziono obiektu • Galacti';
  const metaDescription =
    desc?.description ??
    (item ? `${item.id} • ${item.objectType} • ${item.constellation}` : undefined);
  const jsonLd = useMemo(() => {
    if (!item || !desc) return null;
    return {
      '@context': 'https://schema.org',
      '@type': 'Thing',
      name: `${item.id} ${item.name}`,
      alternateName: aliases.length > 0 ? aliases : undefined,
      description: desc.description,
    };
  }, [item, desc, aliases]);

  useDocumentMeta({
    title: metaTitle,
    description: metaDescription,
    jsonLd,
  });

  if (ngcLookup.status === 'redirect') {
    return <Navigate to={`/katalogi/${encodeURIComponent(ngcLookup.to)}`} replace />;
  }
  if (ngcLookup.status === 'loading' || ngcLookup.status === 'error') {
    return <NgcStatusView failed={ngcLookup.status === 'error'} />;
  }
  if (!item || !detailed) {
    return <ObjectNotFoundView rawId={id} />;
  }

  const favorite = isFavorite(item.id);
  const {
    equatorial,
    horizontal,
    curve,
    riseTime,
    culminationTime,
    culminationAltDeg,
    setTime,
    isCircumpolar,
    neverRises,
  } = detailed;

  const isSolarSystem = Boolean(item.isMoon || item.planet);
  const aboveHorizon = horizontal.altitudeDeg > 0;
  const culminatesInDark = culminationTime ? isWithinDarkness(culminationTime, nightInfo) : false;
  const moonCompare = formatRelativeToMoonSize(item.angularMajorArcmin);

  const sizeText =
    item.angularMajorArcmin === 0
      ? 'brak danych'
      : item.angularMajorArcmin === item.angularMinorArcmin
      ? `${item.angularMajorArcmin.toFixed(1).replace('.', ',')}′`
      : `${item.angularMajorArcmin.toFixed(1).replace('.', ',')}′ × ${item.angularMinorArcmin.toFixed(1).replace('.', ',')}′`;

  const riseLabel = isCircumpolar
    ? 'Okołobiegunowy'
    : neverRises
      ? 'Nie wschodzi'
      : formatTime(riseTime, timeZone);

  const setLabel = isCircumpolar
    ? 'Nie zachodzi'
    : neverRises
      ? '—'
      : formatTime(setTime, timeZone);

  const compassFull = COMPASS_PL[horizontal.compass] ?? horizontal.compass;
  const catalogLabel = catalogDisplayLabel(item.catalog);

  const handleShare = async () => {
    const shareUrl = `${window.location.origin}/katalogi/${encodeURIComponent(item.id)}`;
    const shareTitle = titleWithId(item, ' — ');
    try {
      if (navigator.share) {
        await navigator.share({
          title: shareTitle,
          text: desc?.description ?? `${item.objectType} w ${item.constellation}`,
          url: shareUrl,
        });
        return;
      }
    } catch {
      // User cancelled or share unavailable — fall through to clipboard
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setShareToast('Skopiowano link do obiektu.');
    } catch {
      setShareToast('Nie udało się skopiować linku.');
    }
    window.setTimeout(() => setShareToast(null), 2600);
  };

  return (
    <div className="space-y-4">
      {/* Top bar: Back + Breadcrumb + Prev/Next */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/katalogi'))}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[var(--g-surface-container)] px-3.5 py-2 text-[13px] font-semibold text-[var(--g-on-surface)] transition-colors hover:bg-[var(--g-surface-container-high)]"
          >
            <ArrowLeft className="h-4 w-4" />
            Wstecz
          </button>

          <nav aria-label="Ścieżka okruszków" className="min-w-0 text-[12.5px] text-[var(--g-on-surface-variant)]">
            <ol className="flex flex-wrap items-center gap-1">
              <li>
                <Link to="/katalogi" className="hover:text-[var(--g-on-surface)] hover:underline">
                  Katalogi
                </Link>
              </li>
              <li aria-hidden="true">/</li>
              <li>
                <Link
                  to={`/katalogi?filter=${encodeURIComponent(item.catalog)}`}
                  className="hover:text-[var(--g-on-surface)] hover:underline"
                >
                  {catalogLabel}
                </Link>
              </li>
              <li aria-hidden="true">/</li>
              <li aria-current="page" className="font-mono-tabular font-semibold text-[var(--g-on-surface)]">
                {item.id}
              </li>
            </ol>
          </nav>
        </div>

        <div className="flex items-center gap-1.5">
          {prev ? (
            <Link
              to={`/katalogi/${encodeURIComponent(prev.id)}`}
              aria-label={`Poprzedni obiekt: ${prev.id} ${prev.name}`}
              title={`${prev.id} • ${prev.name}`}
              className="inline-flex h-9 items-center gap-1 rounded-full bg-[var(--g-surface-container)] px-3 text-[12.5px] font-semibold text-[var(--g-on-surface)] transition-colors hover:bg-[var(--g-surface-container-high)]"
            >
              <ChevronLeft className="h-4 w-4" />
              <span className="font-mono-tabular">{prev.id}</span>
            </Link>
          ) : (
            <span
              aria-disabled="true"
              className="inline-flex h-9 items-center gap-1 rounded-full bg-[var(--g-surface-container)] px-3 text-[12.5px] text-[var(--g-on-surface-variant)] opacity-45"
            >
              <ChevronLeft className="h-4 w-4" />
              <span className="sr-only">Brak poprzedniego obiektu</span>
            </span>
          )}

          {next ? (
            <Link
              to={`/katalogi/${encodeURIComponent(next.id)}`}
              aria-label={`Następny obiekt: ${next.id} ${next.name}`}
              title={`${next.id} • ${next.name}`}
              className="inline-flex h-9 items-center gap-1 rounded-full bg-[var(--g-surface-container)] px-3 text-[12.5px] font-semibold text-[var(--g-on-surface)] transition-colors hover:bg-[var(--g-surface-container-high)]"
            >
              <span className="font-mono-tabular">{next.id}</span>
              <ChevronRight className="h-4 w-4" />
            </Link>
          ) : (
            <span
              aria-disabled="true"
              className="inline-flex h-9 items-center gap-1 rounded-full bg-[var(--g-surface-container)] px-3 text-[12.5px] text-[var(--g-on-surface-variant)] opacity-45"
            >
              <ChevronRight className="h-4 w-4" />
              <span className="sr-only">Brak następnego obiektu</span>
            </span>
          )}
        </div>
      </div>

      {/* Hero header */}
      <Card variant="hero" className="p-5 sm:p-7">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono-tabular inline-flex items-center rounded-[12px] bg-[var(--g-primary)] px-2.5 py-1 text-[13px] font-bold text-[var(--g-on-primary)]">
                {item.id}
              </span>
              <span className="rounded-full bg-[var(--g-surface-container-high)] px-3 py-1 text-[12px] font-medium text-[var(--g-on-surface-variant)]">
                {catalogLabel}
              </span>
              <span
                className={`rounded-full px-3 py-1 text-[12px] font-semibold ${
                  aboveHorizon
                    ? 'bg-[var(--g-surface-container-highest)] text-[var(--g-on-surface)]'
                    : 'bg-[var(--g-surface-container)] text-[var(--g-on-surface-variant)]'
                }`}
              >
                {aboveHorizon ? 'Nad horyzontem' : 'Pod horyzontem'}
              </span>
            </div>

            <h1 className="mt-3 text-[26px] font-bold leading-tight tracking-[-0.03em] text-[var(--g-on-surface)] sm:text-[32px]">
              {item.name}
            </h1>
            <p className="mt-1 text-[14.5px] text-[var(--g-on-surface-variant)]">
              {item.objectType} • {item.constellation}
            </p>

            {aliases.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {aliases.map((alias) => (
                  <span
                    key={alias}
                    className="rounded-full border border-[var(--g-outline-variant)] bg-[var(--g-surface-low)] px-2.5 py-0.5 text-[11.5px] text-[var(--g-on-surface-variant)]"
                  >
                    {alias}
                  </span>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => toggleFavorite(item.id)}
            aria-label={favorite ? 'Usuń z ulubionych' : 'Dodaj do ulubionych'}
            aria-pressed={favorite}
            className={`flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors ${
              favorite
                ? 'bg-[var(--g-primary)] text-[var(--g-on-primary)]'
                : 'bg-[var(--g-surface-container-high)] text-[var(--g-on-surface)] hover:bg-[var(--g-surface-container-highest)]'
            }`}
          >
            <Star className={`h-5 w-5 ${favorite ? 'fill-current' : ''}`} />
          </button>
        </div>

        {/* Key metrics grid */}
        <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-[16px] bg-[var(--g-surface-container-high)] p-3.5">
            <p className="flex items-center gap-0.5 text-[11px] text-[var(--g-on-surface-variant)]">
              Jasność
              <GlossaryLink id="magnitudo" term="Magnitudo" />
            </p>
            <p className="font-mono-tabular mt-1 text-[19px] font-bold text-[var(--g-on-surface)]">
              {formatMagnitude(equatorial.magnitude, item.magnitudeBand)}
            </p>
          </div>

          <div className="rounded-[16px] bg-[var(--g-surface-container-high)] p-3.5">
            <p className="text-[11px] text-[var(--g-on-surface-variant)]">Rozmiar kątowy</p>
            <p className="font-mono-tabular mt-1 text-[16px] font-bold text-[var(--g-on-surface)]">
              {sizeText}
            </p>
            {moonCompare && (
              <p className="mt-0.5 text-[11px] text-[var(--g-on-surface-variant)]">
                {moonCompare}
              </p>
            )}
          </div>

          {isSolarSystem && solarDetails ? (
            <>
              <div className="rounded-[16px] bg-[var(--g-surface-container-high)] p-3.5">
                <p className="text-[11px] text-[var(--g-on-surface-variant)]">Odległość od Ziemi</p>
                <p className="font-mono-tabular mt-1 text-[16px] font-bold text-[var(--g-on-surface)]">
                  {solarDetails.distanceLabel}
                </p>
              </div>
              <div className="rounded-[16px] bg-[var(--g-surface-container-high)] p-3.5">
                <p className="text-[11px] text-[var(--g-on-surface-variant)]">
                  {item.isMoon ? 'Faza Księżyca' : 'Oświetlenie tarczy'}
                </p>
                <p className="font-mono-tabular mt-1 text-[19px] font-bold text-[var(--g-on-surface)]">
                  {solarDetails.phasePct ?? '—'}%
                </p>
                {solarDetails.phaseNamePl && (
                  <p className="mt-0.5 text-[11px] text-[var(--g-on-surface-variant)]">
                    {solarDetails.phaseNamePl}
                  </p>
                )}
              </div>
            </>
          ) : (
            <>
              <div className="rounded-[16px] bg-[var(--g-surface-container-high)] p-3.5">
                <p className="text-[11px] text-[var(--g-on-surface-variant)]">Rektascensja (RA)</p>
                <p className="font-mono-tabular mt-1 text-[16px] font-bold text-[var(--g-on-surface)]">
                  {formatRa(equatorial.raHours)}
                </p>
              </div>
              <div className="rounded-[16px] bg-[var(--g-surface-container-high)] p-3.5">
                <p className="text-[11px] text-[var(--g-on-surface-variant)]">Deklinacja (Dec)</p>
                <p className="font-mono-tabular mt-1 text-[16px] font-bold text-[var(--g-on-surface)]">
                  {formatDec(equatorial.decDeg)}
                </p>
              </div>
            </>
          )}
        </div>
      </Card>

      {/* Main content grid (2 columns on desktop) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left column: Description + Live visibility + Altitude chart */}
        <div className="space-y-4 lg:col-span-7">
          {/* Now over your location */}
          <Card variant="card" className="p-5 sm:p-6">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-[16px] font-bold text-[var(--g-on-surface)]">
                <Compass className="h-4 w-4" />
                Teraz nad Twoją lokalizacją
              </h2>
              <span className="text-[12px] text-[var(--g-on-surface-variant)]">
                {location.name}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              <div className="rounded-[14px] bg-[var(--g-surface-container-high)] p-3">
                <p className="text-[11px] text-[var(--g-on-surface-variant)]">Wysokość</p>
                <p className="font-mono-tabular mt-1 text-[20px] font-bold text-[var(--g-on-surface)]">
                  {Math.round(horizontal.altitudeDeg)}°
                </p>
              </div>
              <div className="rounded-[14px] bg-[var(--g-surface-container-high)] p-3">
                <p className="text-[11px] text-[var(--g-on-surface-variant)]">Azymut i kierunek</p>
                <p className="font-mono-tabular mt-1 text-[16px] font-bold text-[var(--g-on-surface)]">
                  {Math.round(horizontal.azimuthDeg)}° {horizontal.compass}
                </p>
                <p className="mt-0.5 text-[11px] text-[var(--g-on-surface-variant)]">
                  {compassFull}
                </p>
              </div>
              <div className="col-span-2 rounded-[14px] bg-[var(--g-surface-container-high)] p-3 sm:col-span-1">
                <p className="text-[11px] text-[var(--g-on-surface-variant)]">
                  {isSolarSystem ? 'Bieżące RA / Dec' : 'Kulminacja w nocy'}
                </p>
                {isSolarSystem && solarDetails ? (
                  <p className="font-mono-tabular mt-1 text-[13px] font-semibold text-[var(--g-on-surface)]">
                    {formatRa(solarDetails.raHours)} • {formatDec(solarDetails.decDeg)}
                  </p>
                ) : (
                  <p className="mt-1 text-[13.5px] font-semibold text-[var(--g-on-surface)]">
                    {culminatesInDark ? 'W nocy astronomicznej' : 'Poza nocą astro.'}
                  </p>
                )}
              </div>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2">
              <div className="rounded-[14px] bg-[var(--g-surface-low)] p-3">
                <p className="text-[11px] text-[var(--g-on-surface-variant)]">Wschód</p>
                <p className="mt-1 break-words text-[12px] font-semibold text-[var(--g-on-surface)] sm:text-[13.5px]">
                  {riseLabel}
                </p>
              </div>
              <div className="rounded-[14px] bg-[var(--g-surface-low)] p-3">
                <p className="text-[11px] text-[var(--g-on-surface-variant)]">Kulminacja</p>
                <p className="font-mono-tabular mt-1 text-[12px] font-semibold text-[var(--g-on-surface)] sm:text-[13.5px]">
                  {formatTime(culminationTime, timeZone)} ({Math.round(culminationAltDeg)}°)
                </p>
              </div>
              <div className="rounded-[14px] bg-[var(--g-surface-low)] p-3">
                <p className="text-[11px] text-[var(--g-on-surface-variant)]">Zachód</p>
                <p className="mt-1 break-words text-[12px] font-semibold text-[var(--g-on-surface)] sm:text-[13.5px]">
                  {setLabel}
                </p>
              </div>
            </div>

            {isSolarSystem && (
              <p className="mt-2.5 text-[11.5px] text-[var(--g-on-surface-variant)]">
                Kulminacja {culminatesInDark ? 'wypada w nocy astronomicznej' : 'wypada poza nocą astronomiczną'}.
              </p>
            )}
          </Card>

          {/* Interactive Altitude chart (reused from catalog/tools) */}
          <Card variant="card" className="p-5 sm:p-6">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[16px] font-bold text-[var(--g-on-surface)]">
                Wykres wysokości w nocy
              </h2>
              <span className="font-mono-tabular text-[11.5px] text-[var(--g-on-surface-variant)]">
                maks. {Math.round(culminationAltDeg)}° o {formatTime(culminationTime, timeZone)}
              </span>
            </div>
            <AltitudeChart
              curve={curve}
              now={now}
              timeZone={timeZone}
              cursorMs={cursorMs}
              onCursorChange={setCursorMs}
            />
          </Card>
        </div>

        {/* Right column: Best time + Description + Facts + Tip */}
        <div className="space-y-4 lg:col-span-5">
          {(bestNight || bestNightLoading) && (
            <Card variant="card" className="p-5 sm:p-6">
              <div className="mb-2 flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-[16px] font-bold text-[var(--g-on-surface)]">
                  <CalendarClock className="h-4 w-4" />
                  Najlepszy czas obserwacji
                </h2>
                {bestNight ? (
                  <span className="rounded-full bg-[var(--g-primary)] px-3 py-1 text-[11.5px] font-bold text-[var(--g-on-primary)]">
                    {bestNight.grade}
                  </span>
                ) : (
                  <Skeleton className="h-6 w-20 rounded-full" />
                )}
              </div>

              {bestNight ? (
                <>
                  <p className="font-mono-tabular text-[18px] font-bold text-[var(--g-on-surface)]">
                    {formatDateShort(bestNight.culminationTime ?? bestNight.date, timeZone)}
                  </p>
                  <p className="mt-1.5 text-[13.5px] leading-relaxed text-[var(--g-on-surface-variant)]">
                    {bestNight.reasonPl}
                  </p>
                </>
              ) : (
                <div className="space-y-2 pt-1">
                  <Skeleton className="h-6 w-36" />
                  <Skeleton className="h-4 w-full" />
                </div>
              )}
            </Card>
          )}

          {desc && (
            <Card variant="card" className="space-y-4 p-5 sm:p-6">
              <div>
                <h2 className="text-[16px] font-bold text-[var(--g-on-surface)]">
                  O obiekcie
                </h2>
                <p className="mt-2 text-[14.5px] leading-relaxed text-[var(--g-on-surface)]">
                  {desc.description}
                </p>
              </div>

              {desc.facts.length > 0 && (
                <div>
                  <h3 className="flex items-center gap-1.5 text-[13px] font-semibold uppercase tracking-[0.04em] text-[var(--g-on-surface-variant)]">
                    <Sparkles className="h-3.5 w-3.5" />
                    Fakty i parametry
                  </h3>
                  <ul className="mt-2 space-y-1.5">
                    {desc.facts.map((fact) => (
                      <li
                        key={fact}
                        className="flex items-start gap-2 text-[13.5px] leading-snug text-[var(--g-on-surface-variant)]"
                      >
                        <span
                          aria-hidden="true"
                          className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--g-primary)]"
                        />
                        <span>{fact}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="rounded-[16px] bg-[var(--g-surface-container-high)] p-3.5">
                <h3 className="flex items-center gap-1.5 text-[12.5px] font-bold text-[var(--g-on-surface)]">
                  <Lightbulb className="h-4 w-4" />
                  Wskazówka obserwacyjna
                </h3>
                <p className="mt-1.5 text-[13.5px] leading-relaxed text-[var(--g-on-surface-variant)]">
                  {desc.tip}
                </p>
              </div>
            </Card>
          )}
        </div>
      </div>

      {/* Actions */}
      <Card variant="card" className="p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2.5">
          {/* The planner picks targets from catalog.json only */}
          {!ngc && (
            <Link
              to={`/narzedzia?tool=planner&object=${encodeURIComponent(item.id)}`}
              className="inline-flex items-center gap-2 rounded-full bg-[var(--g-primary)] px-4 py-2.5 text-[13px] font-bold text-[var(--g-on-primary)] transition-opacity hover:opacity-90"
            >
              <CalendarClock className="h-4 w-4" />
              Pokaż w planerze sesji
            </Link>
          )}

          <Link
            to={`/narzedzia?tool=altitude&object=${encodeURIComponent(item.id)}`}
            className="inline-flex items-center gap-2 rounded-full bg-[var(--g-surface-container-high)] px-4 py-2.5 text-[13px] font-semibold text-[var(--g-on-surface)] transition-colors hover:bg-[var(--g-surface-container-highest)]"
          >
            <LineChart className="h-4 w-4" />
            Wykres wysokości
          </Link>

          {(isObjectOnSkyMap(item.id) || isNgcOnSkyMap(item)) && (
            <Link
              to={`/narzedzia?tool=skymap&select=${encodeURIComponent(item.id)}`}
              className="inline-flex items-center gap-2 rounded-full bg-[var(--g-surface-container-high)] px-4 py-2.5 text-[13px] font-semibold text-[var(--g-on-surface)] transition-colors hover:bg-[var(--g-surface-container-highest)]"
            >
              <Compass className="h-4 w-4" />
              Pokaż na mapie
            </Link>
          )}

          <Link
            to={`/katalogi?tab=dziennik&object=${encodeURIComponent(item.id)}`}
            className="inline-flex items-center gap-2 rounded-full bg-[var(--g-surface-container-high)] px-4 py-2.5 text-[13px] font-semibold text-[var(--g-on-surface)] transition-colors hover:bg-[var(--g-surface-container-highest)]"
          >
            <BookPlus className="h-4 w-4" />
            Dodaj do dziennika
          </Link>

          <button
            type="button"
            onClick={() => void handleShare()}
            className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[var(--g-surface-container-high)] px-4 py-2.5 text-[13px] font-semibold text-[var(--g-on-surface)] transition-colors hover:bg-[var(--g-surface-container-highest)]"
          >
            <Share2 className="h-4 w-4" />
            Udostępnij
          </button>
        </div>

        {shareToast && (
          <p role="status" className="mt-3 text-[12.5px] font-medium text-[var(--g-on-surface)]">
            {shareToast}
          </p>
        )}
      </Card>

      {ngc && <OpenNgcCredit />}
    </div>
  );
}
