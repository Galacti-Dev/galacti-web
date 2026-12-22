import { useCallback, useEffect, useRef, useState } from 'react';
import type { OrbitCatalog } from '../../../lib/orbit/catalog';
import { FrameQueue, type FramePair } from '../../../lib/orbit/frames';
import type { OrbitWorkerRequest, OrbitWorkerResponse } from '../../../workers/orbitWorker';

export interface OrbitPath {
  index: number;
  timeMs: number;
  points: Float32Array;
}

export interface OrbitEngine {
  catalog: OrbitCatalog | null;
  /** Records that SGP4 rejected when loading */
  skippedCount: number;
  path: OrbitPath | null;
  error: string | null;
  framesAt: (timeMs: number, rate: number) => FramePair | null;
  requestPath: (index: number, timeMs: number) => void;
}

/** Runs SGP4 for the whole list in its own worker, which stops when the tab is left. */
export function useOrbitEngine(csv: string | undefined): OrbitEngine {
  const workerRef = useRef<Worker | null>(null);
  const queueRef = useRef<FrameQueue | null>(null);
  const [loaded, setLoaded] = useState<{ catalog: OrbitCatalog; skippedCount: number } | null>(
    null,
  );
  const [path, setPath] = useState<OrbitPath | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!csv) return;
    const worker = new Worker(new URL('../../../workers/orbitWorker.ts', import.meta.url), {
      type: 'module',
    });
    const post = (request: OrbitWorkerRequest) => worker.postMessage(request);
    const queue = new FrameQueue((timeMs) => post({ type: 'frame', timeMs }));

    worker.addEventListener('message', (event: MessageEvent<OrbitWorkerResponse>) => {
      const message = event.data;
      if (message.type === 'loaded') {
        workerRef.current = worker;
        queueRef.current = queue;
        setPath(null);
        setError(null);
        setLoaded({ catalog: message.catalog, skippedCount: message.skippedCount });
      } else if (message.type === 'frame') {
        queue.add(message.frame);
      } else {
        setPath({ index: message.index, timeMs: message.timeMs, points: message.points });
      }
    });
    worker.addEventListener('error', () => setError('Nie udało się obliczyć pozycji satelitów.'));
    post({ type: 'load', csv });

    return () => {
      worker.terminate();
      if (workerRef.current === worker) {
        workerRef.current = null;
        queueRef.current = null;
        setLoaded(null);
      }
    };
  }, [csv]);

  const framesAt = useCallback(
    (timeMs: number, rate: number) => queueRef.current?.at(timeMs, rate) ?? null,
    [],
  );
  const requestPath = useCallback((index: number, timeMs: number) => {
    const request: OrbitWorkerRequest = { type: 'path', index, timeMs };
    workerRef.current?.postMessage(request);
  }, []);

  return {
    catalog: loaded?.catalog ?? null,
    skippedCount: loaded?.skippedCount ?? 0,
    path,
    error,
    framesAt,
    requestPath,
  };
}
