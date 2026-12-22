import { lazy, Suspense, useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppShell } from '../components/layout/AppShell';
import { Card } from '../components/ui/Card';
import { Skeleton } from '../components/ui/Skeleton';

const TodayPage = lazy(() =>
  import('../pages/TodayPage').then((m) => ({ default: m.TodayPage })),
);
const SpacePage = lazy(() =>
  import('../pages/SpacePage').then((m) => ({ default: m.SpacePage })),
);
const ToolsPage = lazy(() =>
  import('../pages/ToolsPage').then((m) => ({ default: m.ToolsPage })),
);
const CatalogsPage = lazy(() =>
  import('../pages/CatalogsPage').then((m) => ({ default: m.CatalogsPage })),
);
const ObjectDetailPage = lazy(() =>
  import('../pages/ObjectDetailPage').then((m) => ({ default: m.ObjectDetailPage })),
);
const NotFoundPage = lazy(() =>
  import('../pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage })),
);

function RouteTitleUpdater() {
  const { pathname, search } = useLocation();

  useEffect(() => {
    const params = new URLSearchParams(search);
    // Detail page sets its own rich per-object title/meta/JSON-LD
    if (/^\/katalogi\/[^/]+/.test(pathname)) {
      return;
    }

    let title = 'Galacti — Astronomia i Kosmos';

    if (pathname === '/') {
      title = 'Dzisiaj • Galacti';
    } else if (pathname.startsWith('/kosmos/starty')) {
      title = 'Starty • Kosmos • Galacti';
    } else if (pathname.startsWith('/kosmos/apod')) {
      title = 'APOD • Kosmos • Galacti';
    } else if (pathname.startsWith('/kosmos/kalendarz')) {
      title = 'Kalendarz zjawisk • Kosmos • Galacti';
    } else if (pathname.startsWith('/kosmos/zorza')) {
      title = 'Prognoza zorzy • Kosmos • Galacti';
    } else if (pathname.startsWith('/kosmos')) {
      title = 'Aktualności • Kosmos • Galacti';
    } else if (pathname.startsWith('/katalogi')) {
      title = 'Katalogi • Galacti';
    } else if (pathname.startsWith('/narzedzia')) {
      const tool = params.get('tool');
      if (pathname === '/narzedzia/mapa-nieba' || tool === 'skymap') {
        title = 'Mapa Nieba • Narzędzia • Galacti';
      } else if (tool === 'planner') title = 'Planer Sesji • Narzędzia • Galacti';
      else if (tool === 'altitude') title = 'Wykres wysokości • Narzędzia • Galacti';
      else if (tool === 'satellites') title = 'Przeloty ISS • Narzędzia • Galacti';
      else if (tool === 'exposure') title = 'Kalkulator ekspozycji • Narzędzia • Galacti';
      else title = 'Narzędzia • Galacti';
    } else {
      title = 'Nie znaleziono strony • Galacti';
    }

    document.title = title;
  }, [pathname, search]);

  return null;
}

function SkyMapAliasRedirect() {
  const { search } = useLocation();
  const params = new URLSearchParams(search);
  params.set('tool', 'skymap');
  return <Navigate to={`/narzedzia?${params.toString()}`} replace />;
}

function PageFallback() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-12 w-full rounded-full" />
      <Card variant="hero" className="space-y-3 p-6">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-4 w-full" />
      </Card>
    </div>
  );
}

export function AppRouter() {
  return (
    <AppShell>
      <RouteTitleUpdater />
      <Suspense fallback={<PageFallback />}>
        <Routes>
          <Route path="/" element={<TodayPage />} />
          <Route path="/kosmos" element={<Navigate to="/kosmos/aktualnosci" replace />} />
          <Route path="/kosmos/:tab" element={<SpacePage />} />
          <Route path="/kalendarz" element={<Navigate to="/kosmos/kalendarz" replace />} />
          <Route path="/narzedzia" element={<ToolsPage />} />
          <Route path="/narzedzia/mapa-nieba" element={<SkyMapAliasRedirect />} />
          <Route path="/katalogi" element={<CatalogsPage />} />
          <Route path="/katalogi/:id" element={<ObjectDetailPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </AppShell>
  );
}
