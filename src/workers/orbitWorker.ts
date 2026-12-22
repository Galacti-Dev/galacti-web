import { parseOmmCsv } from '../lib/astro/orbitRecord';
import { buildCatalog, type OrbitCatalog } from '../lib/orbit/catalog';
import type { OrbitFrame } from '../lib/orbit/frames';
import {
  computeFrame,
  computeOrbitPath,
  prepareOrbits,
  type PreparedOrbits,
} from '../lib/orbit/propagation';

export type OrbitWorkerRequest =
  | { type: 'load'; csv: string }
  | { type: 'frame'; timeMs: number }
  | { type: 'path'; index: number; timeMs: number };

export type OrbitWorkerResponse =
  | { type: 'loaded'; catalog: OrbitCatalog; skippedCount: number }
  | { type: 'frame'; frame: OrbitFrame }
  | { type: 'path'; index: number; timeMs: number; points: Float32Array };

let orbits: PreparedOrbits | null = null;

function send(message: OrbitWorkerResponse, transfer: ArrayBufferLike[] = []): void {
  self.postMessage(message, { transfer: transfer as ArrayBuffer[] });
}

self.addEventListener('message', (event: MessageEvent<OrbitWorkerRequest>) => {
  const request = event.data;
  if (request.type === 'load') {
    orbits = prepareOrbits(parseOmmCsv(request.csv));
    send({
      type: 'loaded',
      catalog: buildCatalog(orbits.records),
      skippedCount: orbits.skippedCount,
    });
    return;
  }
  if (!orbits) return;

  if (request.type === 'frame') {
    const frame = computeFrame(orbits.satrecs, request.timeMs);
    send({ type: 'frame', frame }, [frame.states.buffer, frame.valid.buffer]);
    return;
  }
  const { index, timeMs } = request;
  const points = computeOrbitPath(
    orbits.satrecs[index],
    1440 / orbits.records[index].meanMotion,
    timeMs,
  );
  send({ type: 'path', index, timeMs, points }, [points.buffer]);
});
