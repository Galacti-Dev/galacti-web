import { lazy, Suspense } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ApodTab } from '../components/space/ApodTab';
import { AuroraSkeleton } from '../components/space/AuroraSkeleton';
import { LaunchesTab } from '../components/space/LaunchesTab';
import { NewsTab } from '../components/space/NewsTab';
import { Card } from '../components/ui/Card';
import { PillTabs } from '../components/ui/PillTabs';
import { Skeleton } from '../components/ui/Skeleton';

const CalendarTab = lazy(() =>
  import('../components/space/CalendarTab').then((m) => ({ default: m.CalendarTab })),
);

const AuroraTab = lazy(() =>
  import('../components/space/AuroraTab').then((m) => ({ default: m.AuroraTab })),
);

const OrbitTab = lazy(() =>
  import('../components/space/orbit/OrbitTab').then((m) => ({ default: m.OrbitTab })),
);

type SpaceTab = 'aktualnosci' | 'starty' | 'apod' | 'kalendarz' | 'zorza' | 'orbita';

const TABS: { value: SpaceTab; label: string }[] = [
  { value: 'aktualnosci', label: 'Aktualności' },
  { value: 'starty', label: 'Starty' },
  { value: 'apod', label: 'APOD' },
  { value: 'kalendarz', label: 'Kalendarz' },
  { value: 'zorza', label: 'Zorza' },
  { value: 'orbita', label: 'Orbita' },
];

export function SpacePage() {
  const { tab } = useParams<{ tab?: string }>();
  const navigate = useNavigate();

  const activeTab = TABS.find((t) => t.value === tab)?.value ?? 'aktualnosci';

  return (
    <div className="space-y-4">
      <PillTabs
        ariaLabel="Sekcje Kosmos"
        value={activeTab}
        onChange={(next) => navigate(`/kosmos/${next}`)}
        options={TABS}
      />

      {activeTab === 'aktualnosci' && <NewsTab />}
      {activeTab === 'starty' && <LaunchesTab />}
      {activeTab === 'apod' && <ApodTab />}
      {activeTab === 'kalendarz' && (
        <Suspense
          fallback={
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <Card key={i} variant="card" className="space-y-2.5 p-5">
                  <Skeleton className="h-5 w-48" />
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-4 w-full" />
                </Card>
              ))}
            </div>
          }
        >
          <CalendarTab />
        </Suspense>
      )}
      {activeTab === 'zorza' && (
        <Suspense fallback={<AuroraSkeleton />}>
          <AuroraTab />
        </Suspense>
      )}
      {activeTab === 'orbita' && (
        <Suspense fallback={<Skeleton className="h-[640px] w-full rounded-[24px]" />}>
          <OrbitTab />
        </Suspense>
      )}
    </div>
  );
}
