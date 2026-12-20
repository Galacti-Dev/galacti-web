import { Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '../components/layout/AppShell';
import { CatalogsPage } from '../pages/CatalogsPage';
import { SpacePage } from '../pages/SpacePage';
import { TodayPage } from '../pages/TodayPage';
import { ToolsPage } from '../pages/ToolsPage';

export function AppRouter() {
  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<TodayPage />} />
        <Route path="/kosmos" element={<Navigate to="/kosmos/aktualnosci" replace />} />
        <Route path="/kosmos/:tab" element={<SpacePage />} />
        <Route path="/narzedzia" element={<ToolsPage />} />
        <Route path="/katalogi" element={<CatalogsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppShell>
  );
}
