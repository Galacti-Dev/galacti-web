import { defineConfig } from 'vitest/config';
import { loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import proxyHandler from './api/proxy.ts';

/**
 * The dev server answers CelesTrak requests with the production function, so that reloading the
 * page does not download the lists again. The cache lives as long as the dev server.
 */
function celestrakDevProxy(): Plugin {
  return {
    name: 'galacti-celestrak-dev-proxy',
    configureServer(server) {
      for (const group of ['active', 'stations']) {
        server.middlewares.use(`/api/proxy/celestrak/${group}`, (_req, res) => {
          const reply = {
            setHeader: (name: string, value: string) => void res.setHeader(name, value),
            status: (code: number) => {
              res.statusCode = code;
              return {
                json: (body: unknown) => void res.end(JSON.stringify(body)),
                send: (body: string) => void res.end(body),
              };
            },
          };
          void proxyHandler({ query: { service: `celestrak-${group}` } }, reply);
        });
      }
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  const nasaKey = env.NASA_API_KEY?.trim() || 'DEMO_KEY';

  return {
    plugins: [react(), tailwindcss(), celestrakDevProxy()],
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
        rewrite: () => `/planetary/apod?api_key=${encodeURIComponent(nasaKey)}`,
      },
    },
  },
    test: {
      environment: 'node',
      globals: true,
    },
  };
});
