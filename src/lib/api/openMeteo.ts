export interface SeeingData {
  /** Estimated seeing in arcseconds (heuristic from wind, gusts, cloud cover) */
  arcsec: number;
  label: 'Dobry' | 'Średni' | 'Słaby';
  cloudCoverPct: number;
  windSpeedKmh: number;
  windGustsKmh: number;
  temperatureC: number;
  humidityPct: number;
  timezone?: string;
  fetchedAt: string;
}

export function estimateSeeing(
  cloudCoverPct: number,
  windSpeedKmh: number,
  windGustsKmh: number,
): { arcsec: number; label: 'Dobry' | 'Średni' | 'Słaby' } {
  // Heuristic ground-level seeing estimate in arcseconds (clearly labeled "szac." in UI)
  let arcsec = 1.0;
  arcsec += Math.min(1.6, (windSpeedKmh / 35) * 1.1);
  arcsec += Math.min(0.6, Math.max(0, windGustsKmh - windSpeedKmh) / 40);
  arcsec += Math.min(0.8, (cloudCoverPct / 100) * 0.5);
  arcsec = Math.round(Math.max(0.8, Math.min(4.5, arcsec)) * 10) / 10;

  let label: 'Dobry' | 'Średni' | 'Słaby';
  if (cloudCoverPct >= 70 || arcsec >= 2.1) {
    label = 'Słaby';
  } else if (cloudCoverPct >= 35 || arcsec >= 1.5) {
    label = 'Średni';
  } else {
    label = 'Dobry';
  }

  return { arcsec, label };
}

export async function fetchOpenMeteoTimezone(
  lat: number,
  lon: number,
): Promise<string | null> {
  try {
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lat.toFixed(4))}` +
      `&longitude=${encodeURIComponent(lon.toFixed(4))}&timezone=auto&forecast_days=1`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = (await res.json()) as { timezone?: string };
    return typeof data.timezone === 'string' && data.timezone.length > 0
      ? data.timezone
      : null;
  } catch {
    return null;
  }
}

export async function fetchOpenMeteoSeeing(
  lat: number,
  lon: number,
): Promise<SeeingData> {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lat.toFixed(4))}` +
    `&longitude=${encodeURIComponent(lon.toFixed(4))}` +
    `&current=temperature_2m,relative_humidity_2m,cloud_cover,wind_speed_10m,wind_gusts_10m` +
    `&wind_speed_unit=kmh&timezone=auto`;

  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Open-Meteo HTTP ${res.status}`);
  }
  const data = (await res.json()) as {
    timezone?: string;
    current?: {
      time?: string;
      temperature_2m?: number;
      relative_humidity_2m?: number;
      cloud_cover?: number;
      wind_speed_10m?: number;
      wind_gusts_10m?: number;
    };
  };

  const c = data.current;
  if (!c) {
    throw new Error('Brak bieżących danych pogodowych z Open-Meteo.');
  }

  const cloudCoverPct = Math.round(c.cloud_cover ?? 0);
  const windSpeedKmh = Math.round(c.wind_speed_10m ?? 0);
  const windGustsKmh = Math.round(c.wind_gusts_10m ?? windSpeedKmh);
  const temperatureC = Math.round((c.temperature_2m ?? 0) * 10) / 10;
  const humidityPct = Math.round(c.relative_humidity_2m ?? 0);
  const { arcsec, label } = estimateSeeing(cloudCoverPct, windSpeedKmh, windGustsKmh);

  return {
    arcsec,
    label,
    cloudCoverPct,
    windSpeedKmh,
    windGustsKmh,
    temperatureC,
    humidityPct,
    timezone: typeof data.timezone === 'string' ? data.timezone : undefined,
    fetchedAt: c.time ?? new Date().toISOString(),
  };
}

export interface HourlyWeatherPoint {
  time: Date;
  timeIso: string;
  cloudCoverPct: number;
  cloudLowPct: number;
  cloudMidPct: number;
  cloudHighPct: number;
  humidityPct: number;
  dewPointC: number;
  temperatureC: number;
  windSpeedKmh: number;
  windGustsKmh: number;
  precipProbPct: number;
  visibilityM: number;
}

export interface HourlyForecast7d {
  timezone?: string;
  fetchedAt: string;
  points: HourlyWeatherPoint[];
}

export function parseOpenMeteoHourlyPayload(payload: unknown): HourlyForecast7d {
  const data = payload as {
    timezone?: string;
    hourly?: {
      time?: string[];
      cloud_cover?: number[];
      cloud_cover_low?: number[];
      cloud_cover_mid?: number[];
      cloud_cover_high?: number[];
      relative_humidity_2m?: number[];
      dew_point_2m?: number[];
      temperature_2m?: number[];
      wind_speed_10m?: number[];
      wind_gusts_10m?: number[];
      precipitation_probability?: number[];
      visibility?: number[];
    };
  };

  const h = data?.hourly;
  if (!h || !Array.isArray(h.time) || h.time.length === 0) {
    throw new Error('Brak godzinowej prognozy pogody z Open-Meteo.');
  }

  const points: HourlyWeatherPoint[] = [];
  for (let i = 0; i < h.time.length; i++) {
    const rawTime = h.time[i];
    // Open-Meteo with timezone=auto returns unix timestamps when timeformat=unixtime
    const parsed = typeof rawTime === 'number' ? new Date(rawTime * 1000) : new Date(rawTime);
    if (Number.isNaN(parsed.getTime())) continue;
    const windSpeedKmh = h.wind_speed_10m?.[i] ?? 0;
    points.push({
      time: parsed,
      timeIso: parsed.toISOString(),
      cloudCoverPct: h.cloud_cover?.[i] ?? 0,
      cloudLowPct: h.cloud_cover_low?.[i] ?? 0,
      cloudMidPct: h.cloud_cover_mid?.[i] ?? 0,
      cloudHighPct: h.cloud_cover_high?.[i] ?? 0,
      humidityPct: h.relative_humidity_2m?.[i] ?? 0,
      dewPointC: h.dew_point_2m?.[i] ?? 0,
      temperatureC: h.temperature_2m?.[i] ?? 0,
      windSpeedKmh,
      windGustsKmh: h.wind_gusts_10m?.[i] ?? windSpeedKmh,
      precipProbPct: h.precipitation_probability?.[i] ?? 0,
      visibilityM: h.visibility?.[i] ?? 24000,
    });
  }

  if (points.length === 0) {
    throw new Error('Pusta prognoza godzinowa Open-Meteo.');
  }

  return {
    timezone: typeof data.timezone === 'string' ? data.timezone : undefined,
    fetchedAt: new Date().toISOString(),
    points,
  };
}

/**
 * Fetches 7-day hourly weather forecast in a single Open-Meteo request.
 * Uses `timeformat=unixtime` so timestamps are unambiguous UTC instants regardless of browser TZ.
 */
export async function fetchOpenMeteoHourly7d(
  lat: number,
  lon: number,
): Promise<HourlyForecast7d> {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lat.toFixed(4))}` +
    `&longitude=${encodeURIComponent(lon.toFixed(4))}` +
    `&hourly=cloud_cover,cloud_cover_low,cloud_cover_mid,cloud_cover_high,relative_humidity_2m,dew_point_2m,temperature_2m,wind_speed_10m,wind_gusts_10m,precipitation_probability,visibility` +
    `&forecast_days=7&wind_speed_unit=kmh&timeformat=unixtime&timezone=auto`;

  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Open-Meteo HTTP ${res.status}`);
  }
  const data: unknown = await res.json();
  return parseOpenMeteoHourlyPayload(data);
}

