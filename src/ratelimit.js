// Small in-memory sliding-window limiter. Fine for a single process; use Redis or the DB when scaling out.
const buckets = new Map();
export function hit(key, limit, windowMs, now = Date.now()) {
  const arr = (buckets.get(key) || []).filter(t => now - t < windowMs);
  if (arr.length >= limit) {
    buckets.set(key, arr);
    return { ok: false, retryAfter: Math.ceil((windowMs - (now - arr[0])) / 1000) };
  }
  arr.push(now); buckets.set(key, arr);
  return { ok: true };
}
export function resetLimits() { buckets.clear(); }
setInterval(() => { const now = Date.now(); for (const [k, v] of buckets) if (!v.some(t => now - t < 3600_000)) buckets.delete(k); }, 600_000).unref();
