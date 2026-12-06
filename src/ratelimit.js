// Small in-memory sliding-window limiter. Fine for a single process; use Redis or the DB when scaling out.
const buckets = new Map();
export function hit(key, limit, windowMs, now = Date.now()) {
  if (!buckets.has(key) && buckets.size >= 8192) return { ok: false, retryAfter: 60 };
  const arr = (buckets.get(key)?.times || []).filter(t => now - t < windowMs);
  if (arr.length >= limit) {
    buckets.set(key, { times: arr, until: arr.at(-1) + windowMs });
    return { ok: false, retryAfter: Math.ceil((windowMs - (now - arr[0])) / 1000) };
  }
  arr.push(now); buckets.set(key, { times: arr, until: arr.at(-1) + windowMs });
  return { ok: true };
}
export function resetLimits() { buckets.clear(); }
setInterval(() => {
  const now = Date.now();
  for (const [key, bucket] of buckets) if (bucket.until <= now) buckets.delete(key);
}, 60_000).unref();
