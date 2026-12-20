import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { DEFAULT_LOCATION, STORAGE_KEYS } from '../lib/constants';
import type { ObserverLocation } from '../types';

interface LocationContextValue {
  location: ObserverLocation;
  setLocation: (loc: ObserverLocation) => void;
  resetLocation: () => void;
}

const LocationContext = createContext<LocationContextValue | null>(null);

function readInitialLocation(): ObserverLocation {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.location);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ObserverLocation>;
      if (
        typeof parsed.name === 'string' &&
        typeof parsed.lat === 'number' &&
        typeof parsed.lon === 'number' &&
        Number.isFinite(parsed.lat) &&
        Number.isFinite(parsed.lon)
      ) {
        return {
          name: parsed.name,
          lat: parsed.lat,
          lon: parsed.lon,
          bortle: typeof parsed.bortle === 'number' ? parsed.bortle : DEFAULT_LOCATION.bortle,
          sqm: typeof parsed.sqm === 'number' ? parsed.sqm : DEFAULT_LOCATION.sqm,
          timezone: parsed.timezone ?? 'Europe/Warsaw',
        };
      }
    }
  } catch {
    // Ignore storage errors
  }
  return DEFAULT_LOCATION;
}

export function LocationProvider({ children }: { children: ReactNode }) {
  const [location, setLocationState] = useState<ObserverLocation>(readInitialLocation);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.location, JSON.stringify(location));
    } catch {
      // Ignore storage errors
    }
  }, [location]);

  const setLocation = (loc: ObserverLocation) => setLocationState(loc);
  const resetLocation = () => setLocationState(DEFAULT_LOCATION);

  return (
    <LocationContext.Provider value={{ location, setLocation, resetLocation }}>
      {children}
    </LocationContext.Provider>
  );
}

export function useLocation() {
  const ctx = useContext(LocationContext);
  if (!ctx) throw new Error('useLocation must be used within LocationProvider');
  return ctx;
}
