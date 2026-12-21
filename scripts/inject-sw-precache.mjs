#!/usr/bin/env node
/**
 * Build-time precache injector for dist/sw.js.
 * Scans dist/assets/* and core PWA files, computes a SHA-256 build hash,
 * and replaces the placeholders in dist/sw.js so no filenames are hardcoded.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const distDir = path.resolve('dist');
const swPath = path.join(distDir, 'sw.js');

if (!fs.existsSync(swPath)) {
  console.warn('[inject-sw-precache] dist/sw.js not found, skipping.');
  process.exit(0);
}

const assetsDir = path.join(distDir, 'assets');
const assetUrls = fs.existsSync(assetsDir)
  ? fs
      .readdirSync(assetsDir)
      .filter((f) => /\.(js|css|woff2?|svg|png)$/i.test(f))
      .sort()
      .map((f) => `/assets/${f}`)
  : [];

const coreUrls = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/favicon.svg',
  '/icon-192.png',
  '/icon-512.png',
  '/icon-512-maskable.png',
].filter((u) => u === '/' || fs.existsSync(path.join(distDir, u.slice(1))));

const precacheUrls = Array.from(new Set([...coreUrls, ...assetUrls]));
const hash = crypto
  .createHash('sha256')
  .update(precacheUrls.join('|'))
  .digest('hex')
  .slice(0, 10);

let swContent = fs.readFileSync(swPath, 'utf8');
swContent = swContent.replace('__GALACTI_BUILD_HASH__', hash);
swContent = swContent.replace(
  '/*__GALACTI_PRECACHE_URLS__*/ []',
  JSON.stringify(precacheUrls, null, 2),
);
fs.writeFileSync(swPath, swContent, 'utf8');
const fontUrls = precacheUrls.filter((u) => /\.woff2?$/i.test(u));
console.log(
  `[inject-sw-precache] hash=${hash}, precached=${precacheUrls.length} files (fonts: ${fontUrls.length})`,
);
if (fontUrls.length > 0) {
  console.log(`[inject-sw-precache] fonts: ${fontUrls.join(', ')}`);
}
