import { defineConfig } from 'vitest/config';
import { loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import nasaArticleHandler from './api/nasa-article.ts';
import proxyHandler from './api/proxy.ts';

interface NodeResponse {
  statusCode: number;
  setHeader: (name: string, value: string) => unknown;
  end: (body: string) => unknown;
}

const vercelReply = (res: NodeResponse) => ({
  setHeader: (name: string, value: string) => void res.setHeader(name, value),
  status: (code: number) => {
    res.statusCode = code;
    return {
      json: (body: unknown) => void res.end(JSON.stringify(body)),
      send: (body: string) => void res.end(body),
    };
  },
});

/**
 * The dev server answers these requests with the production functions. For CelesTrak it also
 * means that reloading the page does not download the lists again: the cache lives as long as
 * the dev server.
 */
function productionFunctions(): Plugin {
  return {
    name: 'galacti-production-functions',
    configureServer(server) {
      for (const group of ['active', 'stations']) {
        server.middlewares.use(`/api/proxy/celestrak/${group}`, (_req, res) => {
          void proxyHandler({ query: { service: `celestrak-${group}` } }, vercelReply(res));
        });
      }
      server.middlewares.use('/api/nasa-article', (req, res) => {
        const { url: path = '' } = req as { url?: string };
        const url = new URL(path, 'http://localhost').searchParams.get('url') ?? undefined;
        void nasaArticleHandler({ query: { url } }, vercelReply(res));
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  const nasaKey = env.NASA_API_KEY?.trim() || 'DEMO_KEY';

  return {
    plugins: [react(), tailwindcss(), productionFunctions()],
    worker: {
      format: 'es',
    },
    build: {
      rolldownOptions: {
        output: {
          manualChunks(id: string) {
            if (id.includes('preload-helper') || id.includes('\0vite/')) return 'rolldown-runtime';
            if (id.includes('node_modules/astronomy-engine')) return 'astronomy';
            if (id.includes('node_modules/satellite.js')) return 'satellite';
            if (/\/src\/lib\/astro\/(tle|orbitRecord)\./.test(id)) return 'tle';
            if (id.includes('/src/lib/astro/satellites')) return 'satellites';
            if (
              id.includes('node_modules/react/') ||
              id.includes('node_modules/react-dom/') ||
              id.includes('node_modules/react-router')
            ) {
              return 'react-vendor';
            }
            return undefined;
          },
        },
      },
    },
  server: {
    port: 5173,
    host: true,
    proxy: {
      '/api/proxy/ll2': {
        target: 'https://ll.thespacedevs.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/proxy\/ll2/, ''),
      },
      '/api/proxy/noaa': {
        target: 'https://services.swpc.noaa.gov',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/proxy\/noaa/, ''),
      },
      '/api/proxy/apod-rss': {
        target: 'https://science.nasa.gov',
        changeOrigin: true,
        rewrite: () => '/feed/apod-basic/',
      },
      '/api/proxy/apod': {
        target: 'https://api.nasa.gov',
        changeOrigin: true,
        // Unlike api/proxy.ts, does not check the date
        rewrite: (path) => {
          const date = new URL(path, 'http://localhost').searchParams.get('date');
          const query = new URLSearchParams({ api_key: nasaKey, ...(date && { date }) });
          return `/planetary/apod?${query}`;
        },
      },
    },
  },
    test: {
      environment: 'node',
      globals: true,
    },
  };
});
