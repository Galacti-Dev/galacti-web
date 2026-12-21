import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { BrowserRouter } from 'react-router-dom';
import { ErrorBoundary } from '../components/ui/ErrorBoundary';
import { LocationProvider } from '../hooks/useLocation';
import { SettingsProvider } from '../hooks/useSettings';
import { ThemeProvider } from '../hooks/useTheme';
import { prefetchStartupData } from '../lib/queries';
import { AppRouter } from './router';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000,
      gcTime: 30 * 60 * 1000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function StartupPrefetch() {
  const client = useQueryClient();

  useEffect(() => {
    void prefetchStartupData(client);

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
  }, [client]);

  return null;
}

export function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <StartupPrefetch />
        <ThemeProvider>
          <LocationProvider>
            <SettingsProvider>
              <BrowserRouter>
                <AppRouter />
              </BrowserRouter>
            </SettingsProvider>
          </LocationProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
