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
