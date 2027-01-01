import { createHmac } from 'node:crypto';
import { ONLINE_WINDOW_MS } from './presence.js';

export function sharedState(db, secret) {
  const hash = key => createHmac('sha256', secret).update(key).digest('hex');
  // Count and admit in one SQLite write so competing instances cannot overspend.
  const admit = db.prepare(`INSERT INTO rate_events(bucket, expires)
    SELECT ?, ? WHERE (SELECT count(*) FROM rate_events WHERE bucket = ? AND expires > ?) < ?
    RETURNING expires`);
  const first = db.prepare('SELECT min(expires) AS expiry FROM rate_events WHERE bucket = ? AND expires > ?');
  const visit = db.prepare(`INSERT INTO online_visitors VALUES (?, ?, ?)
    ON CONFLICT(visitor) DO UPDATE SET member=excluded.member, expires=excluded.expires
    WHERE excluded.expires >= online_visitors.expires`);
  const count = db.prepare('SELECT count(*) AS total, coalesce(sum(member),0) AS members FROM online_visitors WHERE expires > ?');
  let nextSweep = 0;
  function sweep(now) {
    if (now < nextSweep) return;
    nextSweep = now + 60000;
    db.prepare('DELETE FROM rate_events WHERE expires <= ?').run(now);
    db.prepare('DELETE FROM online_visitors WHERE expires <= ?').run(now);
    db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(now);
  }
  return {
    hit(key, limit, windowMs, now = Date.now()) {
      sweep(now);
      const bucket = hash('limit:' + key);
      if (admit.get(bucket, now + windowMs, bucket, now, limit)) return { ok: true };
      const { expiry } = first.get(bucket, now);
      return { ok: false, retryAfter: Math.max(1, Math.ceil((expiry - now) / 1000)) };
    },
    track(req, res, next) {
      const cookie = req.headers.cookie || '';
      const id = /(?:^|;\s*)utfi_auth=([\w-]{43})/.exec(cookie)?.[1]
        || /(?:^|;\s*)utfi_sid=([\w-]{43})/.exec(cookie)?.[1]
        || `${req.ip}|${req.get('user-agent') || ''}`;
      const now = Date.now();
      sweep(now);
      visit.run(hash('visit:' + id), Number(!!res.locals.user), now + ONLINE_WINDOW_MS);
      next();
    },
    online(now = Date.now()) {
      const { total, members } = count.get(now);
      return { total, members, guests: total - members, windowMinutes: ONLINE_WINDOW_MS / 60000 };
    },
  };
}
