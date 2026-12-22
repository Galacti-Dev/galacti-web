import type { AppSettings, ObserverLocation } from '../types';

export const DEFAULT_LOCATION: ObserverLocation = {
  name: 'Pewel Wielka',
  lat: 49.68,
  lon: 19.44,
  bortle: 4,
  sqm: 21.14,
  timezone: 'Europe/Warsaw',
};

export const PRESET_LOCATIONS: ObserverLocation[] = [
  DEFAULT_LOCATION,
  { name: 'Bieszczady (Lutowiska)', lat: 49.25, lon: 22.69, bortle: 2, sqm: 21.75, timezone: 'Europe/Warsaw' },
  { name: 'Izerski Park Ciemnego Nieba', lat: 50.84, lon: 15.36, bortle: 2, sqm: 21.70, timezone: 'Europe/Warsaw' },
  { name: 'Kraków', lat: 50.06, lon: 19.94, bortle: 8, sqm: 18.20, timezone: 'Europe/Warsaw' },
  { name: 'Warszawa', lat: 52.23, lon: 21.01, bortle: 8, sqm: 18.10, timezone: 'Europe/Warsaw' },
  { name: 'Gdańsk', lat: 54.35, lon: 18.65, bortle: 7, sqm: 18.70, timezone: 'Europe/Warsaw' },
  { name: 'Wrocław', lat: 51.11, lon: 17.04, bortle: 7, sqm: 18.60, timezone: 'Europe/Warsaw' },
];

export const DEFAULT_SETTINGS: AppSettings = {
  windUnit: 'km/h',
  minAltitudeDeg: 20,
  defaultReminderMinutes: 30,
};

export const STORAGE_KEYS = {
  theme: 'galacti_theme',
  location: 'galacti_location',
  settings: 'galacti_settings',
  favorites: 'galacti_favorites',
  journal: 'galacti_journal',
  reminders: 'galacti_reminders',
  sessionPlan: 'galacti_session_plan',
  beginnerCardDismissed: 'galacti_beginner_card_dismissed',
} as const;
