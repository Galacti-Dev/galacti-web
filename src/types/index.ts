export type ThemeMode = 'monochrome' | 'red-light';

export interface ObserverLocation {
  name: string;
  lat: number;
  lon: number;
  bortle: number;
  sqm: number;
  timezone?: string;
}

export type CatalogCategory = 'Messier' | 'Caldwell' | 'SolarSystem' | 'NGC';

export type SolarPlanetId =
  | 'mercury'
  | 'venus'
  | 'mars'
  | 'jupiter'
  | 'saturn'
  | 'uranus'
  | 'neptune';

export interface CatalogItem {
  id: string;
  name: string;
  objectType: string;
  constellation: string;
  catalog: CatalogCategory;
  raHours: number;
  decDegrees: number;
  /** Visual magnitude, unless `magnitudeBand` says otherwise. NaN when unknown. */
  magnitude: number;
  /** Set only when the magnitude is blue (B) or unknown. */
  magnitudeBand?: 'B' | 'none';
  /** 0 when unknown. */
  angularMajorArcmin: number;
  angularMinorArcmin: number;
  positionAngleDeg: number;
  defaultFavorite: boolean;
  isMoon?: boolean;
  planet?: SolarPlanetId;
}

export interface JournalEntry {
  id: string;
  objectId: string;
  objectName: string;
  observedAt: string; // ISO string
  locationName: string;
  equipment: string;
  seeing: string;
  notes: string;
  rating: number; // 1-5
}

export interface LaunchReminder {
  launchId: string;
  name: string;
  net: string; // ISO string
  minutesBefore: number;
  notified?: boolean;
  /** Launch time given in the last notification. */
  notifiedNet?: string;
  /** The user was told that the launch left the list of upcoming ones. */
  delisted?: boolean;
}

export interface AppSettings {
  windUnit: 'km/h' | 'm/s';
  minAltitudeDeg: number;
  defaultReminderMinutes: number;
}
