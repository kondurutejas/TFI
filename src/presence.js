// "Online now": who loaded a page or called the API in the last few minutes.
// Kept only in memory (never in the database) and keyed by a salted hash, so it can't identify anyone.
// The salt changes on every restart, and the counts reset with it.
import crypto from 'node:crypto';

export const ONLINE_WINDOW_MS = 5 * 60_000;
const MAX_TRACKED = 50_000;

export function createPresence() {
  const salt = crypto.randomBytes(16);
  const seen = new Map(); // key -> { at, member }

  function prune(now = Date.now()) {
    const cut = now - ONLINE_WINDOW_MS;
    for (const [k, v] of seen) if (v.at < cut) seen.delete(k);
  }

  /** Express middleware: mount after static files so only pages and API calls count. */
  function track(req, res, next) {
    res.once('finish', () => {
      if (res.statusCode >= 400) return;
      const c = req.headers.cookie || '';
      const id = /(?:^|;\s*)utfi_auth=([\w-]{43})/.exec(c)?.[1]
        || /(?:^|;\s*)utfi_sid=([\w-]{43})/.exec(c)?.[1]
        || `${req.ip}|${req.get('user-agent') || ''}`;
      const key = crypto.createHmac('sha256', salt).update(id).digest('base64url').slice(0, 22);
      if (seen.size >= MAX_TRACKED && !seen.has(key)) prune();
      if (seen.size < MAX_TRACKED || seen.has(key)) seen.set(key, { at: Date.now(), member: !!res.locals.user });
    });
    next();
  }

  function online() {
    prune();
    let members = 0;
    for (const v of seen.values()) if (v.member) members++;
    return { total: seen.size, members, guests: seen.size - members, windowMinutes: ONLINE_WINDOW_MS / 60_000 };
  }

  return { track, online };
}
