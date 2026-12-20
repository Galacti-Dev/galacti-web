import {
  Body,
  Observer,
  SearchAltitude,
  SearchRiseSet,
  Equator,
  Horizon,
} from 'astronomy-engine';

export interface AstronomicalNightInfo {
  sunset: Date | null;
  civilDusk: Date | null;
  nauticalDusk: Date | null;
  astroDusk: Date | null;
  midnight: Date | null;
  astroDawn: Date | null;
  nauticalDawn: Date | null;
  civilDawn: Date | null;
  sunrise: Date | null;
  /** Duration of astronomical darkness in minutes (0 if polar twilight/white night) */
  darkDurationMinutes: number;
  /** Progress of `now` within the astronomical night bar [0..1] */
  progress: number;
  /** Whether the Sun is currently below -18° (or dark window is active) */
  isDarkNow: boolean;
  /** Current solar altitude in degrees */
  sunAltitudeDeg: number;
  /** Human-readable status in Polish */
  statusText: string;
}

/**
 * Computes astronomical night boundaries (twilight phases, solar midnight,
 * dark duration, and current progress) centered on the upcoming or active night.
 */
export function computeAstronomicalNight(
  now: Date,
  lat: number,
  lon: number,
): AstronomicalNightInfo {
  const observer = new Observer(lat, lon, 0);

  // Determine current Sun altitude
  const sunEqNow = Equator(Body.Sun, now, observer, true, true);
  const sunHorNow = Horizon(now, observer, sunEqNow.ra, sunEqNow.dec, 'normal');
  const sunAltitudeDeg = sunHorNow.altitude;

  // Choose a reference time anchored to the active/upcoming night:
  // If it's before local solar noon (~12:00 UTC adjusted by longitude), look back 12h so we
  // stay anchored to the ongoing night instead of jumping to tomorrow evening.
  const localHourApprox = (now.getUTCHours() + lon / 15 + 24) % 24;
  const anchorMs =
    localHourApprox < 12
      ? now.getTime() - 12 * 3600 * 1000
      : now.getTime();
  const anchor = new Date(anchorMs);

  // Start searching from local morning of that anchor day (~06:00 local)
  const searchStart = new Date(
    Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth(), anchor.getUTCDate(), 6, 0, 0) -
      Math.round((lon / 15) * 3600 * 1000),
  );

  const safeSearchAlt = (dir: 1 | -1, start: Date, alt: number, limitDays = 1.5): Date | null => {
    try {
      const res = SearchAltitude(Body.Sun, observer, dir, start, limitDays, alt);
      return res ? res.date : null;
    } catch {
      return null;
    }
  };

  const safeRiseSet = (dir: 1 | -1, start: Date, limitDays = 1.5): Date | null => {
    try {
      const res = SearchRiseSet(Body.Sun, observer, dir, start, limitDays);
      return res ? res.date : null;
    } catch {
      return null;
    }
  };

  const sunset = safeRiseSet(-1, searchStart, 1.5);
  const duskBase = sunset ?? searchStart;
  const civilDusk = safeSearchAlt(-1, duskBase, -6, 1.0);
  const nauticalDusk = safeSearchAlt(-1, civilDusk ?? duskBase, -12, 1.0);
  const astroDusk = safeSearchAlt(-1, nauticalDusk ?? duskBase, -18, 1.0);

  const morningBase = new Date(duskBase.getTime() + 60 * 60 * 1000);
  const sunrise = safeRiseSet(1, morningBase, 1.5);
  const astroDawn = astroDusk
    ? safeSearchAlt(1, astroDusk, -18, 1.0)
    : safeSearchAlt(1, morningBase, -18, 1.0);
  const nauticalDawn = safeSearchAlt(1, astroDawn ?? morningBase, -12, 1.0);
  const civilDawn = safeSearchAlt(1, nauticalDawn ?? morningBase, -6, 1.0);

  const midnight =
    sunset && sunrise
      ? new Date((sunset.getTime() + sunrise.getTime()) / 2)
      : astroDusk && astroDawn
        ? new Date((astroDusk.getTime() + astroDawn.getTime()) / 2)
        : null;

  const darkStart = astroDusk ?? nauticalDusk ?? sunset;
  const darkEnd = astroDawn ?? nauticalDawn ?? sunrise;

  const darkDurationMinutes =
    astroDusk && astroDawn
      ? Math.max(0, (astroDawn.getTime() - astroDusk.getTime()) / 60000)
      : 0;

  let progress = 0;
  if (darkStart && darkEnd && darkEnd.getTime() > darkStart.getTime()) {
    const raw = (now.getTime() - darkStart.getTime()) / (darkEnd.getTime() - darkStart.getTime());
    progress = Math.max(0, Math.min(1, raw));
  }

  const isDarkNow =
    astroDusk !== null &&
    astroDawn !== null &&
    now.getTime() >= astroDusk.getTime() &&
    now.getTime() <= astroDawn.getTime();

  let statusText: string;
  if (isDarkNow) {
    statusText = 'Ciemne okno obserwacyjne w toku';
  } else if (sunAltitudeDeg <= 0 && sunAltitudeDeg > -6) {
    statusText = 'Zmierzch cywilny';
  } else if (sunAltitudeDeg <= -6 && sunAltitudeDeg > -12) {
    statusText = 'Zmierzch żeglarski';
  } else if (sunAltitudeDeg <= -12 && sunAltitudeDeg > -18) {
    statusText = 'Zmierzch astronomiczny';
  } else if (astroDusk && now.getTime() < astroDusk.getTime()) {
    statusText = 'Oczekiwanie na noc astronomiczną';
  } else if (darkDurationMinutes === 0) {
    statusText = 'Brak pełnej nocy astronomicznej (białe noce)';
  } else {
    statusText = 'Dzień — kolejne okno po zmierzchu';
  }

  return {
    sunset,
    civilDusk,
    nauticalDusk,
    astroDusk,
    midnight,
    astroDawn,
    nauticalDawn,
    civilDawn,
    sunrise,
    darkDurationMinutes,
    progress,
    isDarkNow,
    sunAltitudeDeg,
    statusText,
  };
}
