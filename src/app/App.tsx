import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter } from 'react-router-dom';
import { ErrorBoundary } from '../components/ui/ErrorBoundary';
import { LocationProvider } from '../hooks/useLocation';
import { SettingsProvider } from '../hooks/useSettings';
import { ThemeProvider } from '../hooks/useTheme';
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

export function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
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
