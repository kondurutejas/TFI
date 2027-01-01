import { hit as localHit } from './ratelimit.js';
import { Worker } from 'node:worker_threads';

// One renderer shares a cold result among callers. Other cold cards can retry.
const cards = new Map();
let pending;
export function preview(key, spec, hit = localHit) {
  if (cards.has(key)) return cards.get(key);
  if (pending) return pending.key === key ? pending.result : null;
  const limit = hit('preview-render', 12, 60000);
  if (!limit.ok) return { retryAfter: limit.retryAfter };
  const worker = new Worker(new URL('./preview-worker.js', import.meta.url), { workerData: spec });
  const result = new Promise((resolve, reject) => {
    const timeout = setTimeout(() => { worker.terminate(); reject(new Error('Preview timed out')); }, 5000);
    worker.once('message', bytes => {
      const png = Buffer.from(bytes);
      if (cards.size >= 32) cards.delete(cards.keys().next().value);
      cards.set(key, png);
      resolve(png);
    });
    worker.once('error', reject);
    worker.once('exit', () => { clearTimeout(timeout); reject(new Error('Renderer exited')); });
  }).finally(() => { pending = undefined; });
  pending = { key, result };
  return result;
}
