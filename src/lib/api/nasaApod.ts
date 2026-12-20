export interface ApodData {
  title: string;
  date: string;
  explanation: string;
  url: string;
  hdurl?: string;
  mediaType: 'image' | 'video';
  copyright?: string;
}

export async function fetchNasaApod(): Promise<ApodData> {
  const apiKey = (import.meta.env.VITE_NASA_API_KEY as string | undefined)?.trim() || 'DEMO_KEY';
  const url = `https://api.nasa.gov/planetary/apod?api_key=${encodeURIComponent(apiKey)}`;

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 10_000);

  let res: Response;
  try {
    res = await fetch(url, { signal: controller.signal });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('Przekroczono czas oczekiwania na odpowiedź serwera NASA APOD.');
    }
    throw new Error('Brak odpowiedzi z serwera api.nasa.gov. Spróbuj ponownie za chwilę.');
  } finally {
    window.clearTimeout(timeoutId);
  }

  if (res.status === 429) {
    throw new Error(
      'Przekroczono limit zapytań NASA API (429 dla DEMO_KEY). Ustaw własny VITE_NASA_API_KEY w pliku .env.',
    );
  }
  if (!res.ok) {
    throw new Error(`NASA APOD HTTP ${res.status}`);
  }

  const data = (await res.json()) as {
    title?: string;
    date?: string;
    explanation?: string;
    url?: string;
    hdurl?: string;
    media_type?: string;
    copyright?: string;
  };

  if (!data.url || !data.title) {
    throw new Error('Niekompletna odpowiedź NASA APOD.');
  }

  return {
    title: data.title,
    date: data.date ?? '',
    explanation: data.explanation ?? '',
    url: data.url,
    hdurl: data.hdurl,
    mediaType: data.media_type === 'video' ? 'video' : 'image',
    copyright: data.copyright?.trim(),
  };
}
