#!/usr/bin/env node
/**
 * Builds src/data/land-outline.json for the 3D orbit view: land outlines of Natural Earth 1:110m
 * (public domain), taken from the `world-atlas` package.
 *
 * Format: one array per line, [lon, lat, dLon, dLat, dLon, dLat, ...] in hundredths of a degree.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { mesh } from 'topojson-client';

const require = createRequire(import.meta.url);
const topology = JSON.parse(readFileSync(require.resolve('world-atlas/land-110m.json'), 'utf8'));

const lines = mesh(topology, topology.objects.land).coordinates.map((line) => {
  let previousLon = 0;
  let previousLat = 0;
  return line.flatMap(([lon, lat]) => {
    const x = Math.round(lon * 100);
    const y = Math.round(lat * 100);
    const delta = [x - previousLon, y - previousLat];
    previousLon = x;
    previousLat = y;
    return delta;
  });
});

const target = new URL('../src/data/land-outline.json', import.meta.url);
writeFileSync(target, `${JSON.stringify(lines)}\n`);
console.log(`${lines.length} lines, ${lines.reduce((n, l) => n + l.length / 2, 0)} points`);
