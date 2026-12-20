import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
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
      <Suspense fallback={<PageFallback />}>
        <Routes>
          <Route path="/" element={<TodayPage />} />
          <Route path="/kosmos" element={<Navigate to="/kosmos/aktualnosci" replace />} />
          <Route path="/kosmos/:tab" element={<SpacePage />} />
          <Route path="/narzedzia" element={<ToolsPage />} />
          <Route path="/katalogi" element={<CatalogsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </AppShell>
  );
}
