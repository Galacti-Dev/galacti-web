import { QueryClient } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  nasaApodQuery,
  prefetchStartupData,
  spaceflightNewsQuery,
  upcomingLaunchesQuery,
} from '../src/lib/queries';

describe('shared queries and startup prefetch', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('defines canonical queryKey, staleTime, and refetchOnWindowFocus for all 3 queries', () => {
    expect(spaceflightNewsQuery.queryKey).toEqual(['spaceflight-news']);
    expect(spaceflightNewsQuery.staleTime).toBe(10 * 60 * 1000);
    expect(spaceflightNewsQuery.refetchOnWindowFocus).toBe(true);

    expect(nasaApodQuery.queryKey).toEqual(['nasa-apod']);
    expect(nasaApodQuery.staleTime).toBe(60 * 60 * 1000);
    expect(nasaApodQuery.refetchOnWindowFocus).toBe(true);

    expect(upcomingLaunchesQuery.queryKey).toEqual(['ll2-launches']);
    expect(upcomingLaunchesQuery.staleTime).toBe(10 * 60 * 1000);
    expect(upcomingLaunchesQuery.refetchOnWindowFocus).toBe(true);
  });

  it('does not throw when fetch rejects during prefetchStartupData', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error('Network offline'));
    vi.stubGlobal('fetch', fetchMock);

    const client = new QueryClient({
      defaultOptions: {
        queries: {
          retry: false,
        },
      },
    });

    await expect(prefetchStartupData(client)).resolves.toBeUndefined();
    expect(fetchMock).toHaveBeenCalled();
  });

  it('preloads APOD url and first 3 news cover images with no-referrer policy', async () => {
    const createdImages: Array<{ src: string; referrerPolicy: string }> = [];
    class MockImage {
      referrerPolicy = '';
      private _src = '';
      get src() {
        return this._src;
      }
      set src(val: string) {
        this._src = val;
        createdImages.push({ src: val, referrerPolicy: this.referrerPolicy });
      }
    }
    vi.stubGlobal('Image', MockImage);

    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('spaceflightnewsapi.net')) {
        return new Response(
          JSON.stringify({
            results: [
              { id: 1, title: 'N1', url: 'https://e.test/1', image_url: 'https://img.test/n1.jpg', news_site: 'Test', summary: 's1', published_at: '2026-12-21T00:00:00Z' },
              { id: 2, title: 'N2', url: 'https://e.test/2', image_url: 'https://img.test/n2.jpg', news_site: 'Test', summary: 's2', published_at: '2026-12-21T00:00:00Z' },
              { id: 3, title: 'N3', url: 'https://e.test/3', image_url: 'https://img.test/n3.jpg', news_site: 'Test', summary: 's3', published_at: '2026-12-21T00:00:00Z' },
              { id: 4, title: 'N4', url: 'https://e.test/4', image_url: 'https://img.test/n4.jpg', news_site: 'Test', summary: 's4', published_at: '2026-12-21T00:00:00Z' },
            ],
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }
      if (url.includes('/api/proxy/apod')) {
        return new Response(
          JSON.stringify({
            title: 'APOD Test',
            explanation: 'Exp',
            date: '2026-12-21',
            media_type: 'image',
            url: 'https://img.test/apod-regular.jpg',
            hdurl: 'https://img.test/apod-hd.jpg',
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        );
      }
      if (url.includes('launch/upcoming')) {
        return new Response(JSON.stringify({ results: [] }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }
      return new Response('', { status: 404 });
    });
    vi.stubGlobal('fetch', fetchMock);

    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    await prefetchStartupData(client);

    const srcs = createdImages.map((i) => i.src);
    expect(srcs).toContain('https://img.test/n1.jpg');
    expect(srcs).toContain('https://img.test/n2.jpg');
    expect(srcs).toContain('https://img.test/n3.jpg');
    expect(srcs).not.toContain('https://img.test/n4.jpg');
    expect(srcs).toContain('https://img.test/apod-regular.jpg');
    expect(srcs).not.toContain('https://img.test/apod-hd.jpg');
    expect(createdImages.every((i) => i.referrerPolicy === 'no-referrer')).toBe(true);
  });
});
