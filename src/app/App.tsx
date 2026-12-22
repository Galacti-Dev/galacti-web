import { QueryClient, useQueryClient } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { BrowserRouter } from 'react-router-dom';
import { ErrorBoundary } from '../components/ui/ErrorBoundary';
import { UpdateToast } from '../components/ui/UpdateToast';
import { LocationProvider } from '../hooks/useLocation';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { SettingsProvider } from '../hooks/useSettings';
import { ThemeProvider } from '../hooks/useTheme';
import { PERSIST_MAX_AGE_MS, shouldPersistQueryKey } from '../lib/cachePolicy';
import { prefetchStartupData } from '../lib/queries';
import { persistOptions } from '../lib/queryPersistence';
import { AppRouter } from './router';

// Outside the main bundle. If the chunk cannot be loaded, the rest of the app must keep working.
const LaunchReminderToast = lazy(() =>
  import('../components/ui/LaunchReminderToast')
    .then((m) => ({ default: m.LaunchReminderToast }))
    .catch(() => ({ default: () => [] })),
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000,
      gcTime: PERSIST_MAX_AGE_MS,
      retry: 1,
      refetchOnWindowFocus: false,
      networkMode: 'offlineFirst',
    },
  },
});

function RuntimeManager({ hydrated }: { hydrated: boolean }) {
  const client = useQueryClient();

  const handleReconnect = useCallback(() => {
    void client.invalidateQueries({
      predicate: (query) => shouldPersistQueryKey(query.queryKey),
    });
  }, [client]);

  useOnlineStatus(handleReconnect);

  useEffect(() => {
    if (!hydrated) return;
    void prefetchStartupData(client, { deferImages: true });

    const prefetchSpaceChunk = () => {
      void import('../pages/SpacePage').catch(() => {});
    };

    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };

    if (typeof win.requestIdleCallback === 'function') {
      const idleId = win.requestIdleCallback(prefetchSpaceChunk, { timeout: 2000 });
      return () => win.cancelIdleCallback?.(idleId);
    }

    const timeoutId = window.setTimeout(prefetchSpaceChunk, 1500);
    return () => window.clearTimeout(timeoutId);
  }, [client, hydrated]);

  return null;
}

export function App() {
  const [hydrated, setHydrated] = useState(false);

  return (
    <ErrorBoundary>
      <PersistQueryClientProvider
        client={queryClient}
        persistOptions={persistOptions}
        onSuccess={() => setHydrated(true)}
      >
        <RuntimeManager hydrated={hydrated} />
        <ThemeProvider>
          <LocationProvider>
            <SettingsProvider>
              <BrowserRouter>
                <AppRouter />
                <div className="pointer-events-none fixed right-4 bottom-24 left-4 z-50 flex flex-col items-center gap-2 lg:bottom-6 lg:left-auto lg:w-sm">
                  <Suspense fallback={null}>
                    <LaunchReminderToast />
                  </Suspense>
                  <UpdateToast />
                </div>
              </BrowserRouter>
            </SettingsProvider>
          </LocationProvider>
        </ThemeProvider>
      </PersistQueryClientProvider>
    </ErrorBoundary>
  );
}
