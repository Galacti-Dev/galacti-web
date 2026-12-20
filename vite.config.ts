import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  worker: {
    format: 'es',
  },
  server: {
    port: 5173,
    host: true,
    proxy: {
      '/api/proxy/celestrak': {
        target: 'https://celestrak.org',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/proxy\/celestrak/, ''),
      },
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
    },
  },
  test: {
    environment: 'node',
    globals: true,
  },
});
