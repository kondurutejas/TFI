import express from 'express';
import crypto from 'node:crypto';
import path from 'node:path';
import { isIP } from 'node:net';
import { fileURLToPath } from 'node:url';
import { openDb, migrate } from './db.js';
import { HERO_BY_SLUG, TOPIC_BY_SLUG, ADDA_ROOMS, DAILY_POLLS, LIMITS, FEATURED } from './data/heroes.js';
import { parseRoom, parsePair, fightPath, sortPair } from './rooms.js';
import { sharedState } from './shared.js';
import { hit as localHit } from './ratelimit.js';
import { portraitSvg } from './portrait.js';
import { preview } from './preview.js';
import { passwordAccess } from './owner-password.js';
import { ownerAccess } from './access.js';
import * as V from './views.js';
import { mountAccounts, publicUser, providers } from './accounts.js';
import { createPresence } from './presence.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PROD = process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';
const PORT = Number(process.env.PORT || 4321);
const vercelUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
export const BASE_URL = (process.env.BASE_URL || process.env.RENDER_EXTERNAL_URL || vercelUrl || `http://localhost:${PORT}`).replace(/\/$/, '');
const MOD_TOKEN = process.env.MOD_TOKEN || '';
const COOKIE = 'utfi_sid';

/** Owners open the dashboard by being signed in. The email must be proven by Google, never just typed in. */
const ownerEmails = () => new Set(String(process.env.OWNER_EMAILS || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean));
export const isOwner = (u) => !!u?.email && u.email_verified === 1 && ownerEmails().has(u.email);

export function createApp(db = openDb(), accessOptions, stateSecret) {
  if (!stateSecret) migrate(db);
  const shared = stateSecret && sharedState(db, stateSecret);
  const hit = shared?.hit ?? localHit;
  const app = express();
  app.disable('x-powered-by');
  // trust exactly one proxy hop (Fly's edge) so X-Forwarded-For can't be spoofed to dodge rate limits
  app.set('trust proxy', process.env.TRUST_PROXY === '1' ? 1 : false);
  // Some hosts (Render) put the visitor's address in a header their edge always overwrites. Only set this on such a host.
  const ipHeader = process.env.CLIENT_IP_HEADER;
  if (ipHeader) app.use((req, res, next) => {
    const v = req.get(ipHeader);
    if (v && isIP(v)) Object.defineProperty(req, 'ip', { value: v, configurable: true });
    next();
  });

  const q = {
    fan: db.prepare('SELECT id, alias FROM fans WHERE id = ?'),
    addFan: db.prepare('INSERT INTO fans (id, alias, created_at) VALUES (?, ?, ?)'),
    setAlias: db.prepare('UPDATE fans SET alias = ? WHERE id = ?'),
    fanOwned: db.prepare('SELECT id FROM users WHERE fan_id = ?'),
    setUserName: db.prepare('UPDATE users SET display_name = ? WHERE id = ?'),
    userByHandle: db.prepare('SELECT * FROM users WHERE handle = ?'),
    stats: db.prepare(`SELECT
        (SELECT COUNT(*) FROM messages WHERE fan_id = ?1 AND deleted_at IS NULL AND hidden_at IS NULL) AS posts,
        (SELECT COUNT(*) FROM messages WHERE fan_id = ?1 AND parent_id IS NOT NULL AND deleted_at IS NULL AND hidden_at IS NULL) AS replies,
        (SELECT COUNT(DISTINCT room) FROM messages WHERE fan_id = ?1 AND room LIKE 'fight:%' AND deleted_at IS NULL) AS fights,
        (SELECT COUNT(*) FROM votes WHERE fan_id = ?1) AS votes`),
    clubsOf: db.prepare(`SELECT substr(room, 6) AS slug, COUNT(*) AS n FROM messages
                         WHERE fan_id = ? AND room LIKE 'club:%' AND deleted_at IS NULL AND hidden_at IS NULL GROUP BY room ORDER BY n DESC LIMIT 8`),
    recentOf: db.prepare(`SELECT id, room, body, side, parent_id, created_at FROM messages
                          WHERE fan_id = ? AND deleted_at IS NULL AND hidden_at IS NULL ORDER BY id DESC LIMIT 10`),
    list: db.prepare(`SELECT id, fan_id, alias, body, side, parent_id, created_at, deleted_at, hidden_at
                      FROM messages WHERE room = ? ORDER BY id DESC LIMIT 200`),
    msg: db.prepare('SELECT * FROM messages WHERE id = ?'),
    add: db.prepare('INSERT INTO messages (room, fan_id, alias, body, side, parent_id, created_at, request_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'),
    retry: db.prepare('SELECT * FROM messages WHERE request_id = ?'),
    del: db.prepare('UPDATE messages SET deleted_at = ? WHERE id = ? AND fan_id = ? AND deleted_at IS NULL'),
    report: db.prepare('INSERT OR IGNORE INTO reports (message_id, fan_id, reason, created_at) VALUES (?, ?, ?, ?)'),
    vote: db.prepare(`INSERT INTO votes (poll_key, fan_id, choice, updated_at) VALUES (?, ?, ?, ?)
                      ON CONFLICT (poll_key, fan_id) DO UPDATE SET choice = excluded.choice, updated_at = excluded.updated_at`),
    tally: db.prepare('SELECT choice, COUNT(*) AS n FROM votes WHERE poll_key = ? GROUP BY choice'),
    myVote: db.prepare('SELECT choice FROM votes WHERE poll_key = ? AND fan_id = ?'),
    openReports: db.prepare(`SELECT r.id, r.reason, r.created_at, m.id AS message_id, m.room, m.alias, m.body, m.hidden_at, m.deleted_at,
                             (SELECT COUNT(*) FROM reports r2 WHERE r2.message_id = m.id AND r2.resolved_at IS NULL) AS open_count
                             FROM reports r JOIN messages m ON m.id = r.message_id WHERE r.resolved_at IS NULL ORDER BY r.id`),
    resolve: db.prepare('UPDATE reports SET resolved_at = ?, resolution = ? WHERE message_id = ? AND resolved_at IS NULL'),
    hide: db.prepare('UPDATE messages SET hidden_at = ? WHERE id = ?'),
  };

  /* ---------- security headers ---------- */
  app.use((req, res, next) => {
    res.set({
      'Cache-Control': 'private, no-store',
      'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; style-src 'self' https://fonts.googleapis.com; style-src-attr 'unsafe-inline'; font-src https://fonts.gstatic.com; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    });
    res.set('X-Robots-Tag', 'noindex, nofollow');
    if (PROD) res.set('Strict-Transport-Security', 'max-age=31536000');
    next();
  });

  if (PROD && !shared) {
    let counts = {}, total = 0, duration = 0, slowest = 0;
    app.use((req, res, next) => {
      const start = performance.now();
      res.once('finish', () => {
        const ms = performance.now() - start;
        counts[res.statusCode] = (counts[res.statusCode] || 0) + 1;
        total++; duration += ms; slowest = Math.max(slowest, ms);
      });
      next();
    });
    setInterval(() => {
      console.log(JSON.stringify({ event: 'http_minute', requests: total, statuses: counts,
        meanMs: Math.round(duration / (total || 1)), maxMs: Math.round(slowest), rssBytes: process.memoryUsage.rss() }));
      counts = {}; total = 0; duration = 0; slowest = 0;
    }, 60_000).unref();
  }
  app.get('/healthz', (_req, res) => res.type('text').send('ok'));
  let active = 0;
  app.use((req, res, next) => {
    if (active >= 64) return res.status(503).set('Retry-After', '1').send('Please try again shortly.');
    active++;
    res.once('close', () => { active--; });
    next();
  });
  app.use(accessOptions?.digest
    ? passwordAccess({ digest: accessOptions.digest, secret: stateSecret, origin: BASE_URL, hit })
    : ownerAccess({ ...accessOptions, hit }));
  app.use(express.static(path.join(root, 'public'), { cacheControl: false }));
  const presence = shared || createPresence();


  app.get('/portraits/photos/:slug.:ext', (req, res, next) => {
    const hero = HERO_BY_SLUG.get(req.params.slug);
    if (!hero?.photo?.endsWith('.webp') || !['jpg', 'png'].includes(req.params.ext)) return next();
    res.redirect(301, hero.photo);
  });

  /* ---------- fan identity (anonymous, cookie-based) ---------- */
  const hash = (t) => crypto.createHash('sha256').update(t).digest('hex');
  const ALIAS_A = ['Balcony', 'FrontRow', 'Matinee', 'Whistle', 'Interval', 'BenefitShow', 'FDFS', 'SecondShow', 'Housefull', 'Popcorn'];
  const ALIAS_B = ['Fan', 'Critic', 'Gang', 'Seat', 'Kurradu', 'Ammayi', 'Adda', 'Boss'];
  const randomAlias = () => `${ALIAS_A[crypto.randomInt(ALIAS_A.length)]}${ALIAS_B[crypto.randomInt(ALIAS_B.length)]}${crypto.randomInt(10, 100)}`;

  function readCookie(req) {
    const m = /(?:^|;\s*)utfi_sid=([A-Za-z0-9_-]{43})(?:;|$)/.exec(req.headers.cookie || '');
    return m ? m[1] : null;
  }
  /** Looks up the fan; creates one (and sets the cookie) only when `create` is true.
   *  A signed-in account always speaks as its own fan identity. A guest cookie whose identity
   *  was claimed by an account no longer grants it, so signing out really signs out. */
  function fan(req, res, create) {
    const u = res.locals.user;
    if (u) return { id: u.fan_id, alias: u.display_name };
    const token = readCookie(req);
    if (token && !q.fanOwned.get(hash(token))) {
      const f = q.fan.get(hash(token));
      if (f) return f;
      if (!create) return null;
      const id = hash(token); const alias = randomAlias();
      q.addFan.run(id, alias, Date.now());
      return { id, alias };
    }
    if (!create) return null;
    const t = crypto.randomBytes(32).toString('base64url');
    res.cookie(COOKIE, t, { httpOnly: true, sameSite: 'lax', secure: PROD, maxAge: 365 * 86400_000, path: '/' });
    const id = hash(t), alias = randomAlias();
    q.addFan.run(id, alias, Date.now());
    return { id, alias };
  }

  /* ---------- API guards ---------- */
  const api = express.Router();
  api.use(express.json({ limit: '8kb' }));
  api.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (req.method === 'GET') return next();
    // same-origin protection for writes: custom header + Origin / Fetch-Metadata checks
    if (req.get('x-utfi') !== '1') return res.status(403).json({ error: 'Missing request header.' });
    const site = req.get('sec-fetch-site');
    if (site && site !== 'same-origin') return res.status(403).json({ error: 'Cross-site request blocked.' });
    const origin = req.get('origin');
    if (origin && origin !== `${req.protocol}://${req.get('host')}` && origin !== BASE_URL) return res.status(403).json({ error: 'Cross-origin request blocked.' });
    next();
  });
  const ip = (req) => req.ip || 'unknown';
  const limited = (res, r) => res.status(429).set('Retry-After', String(r.retryAfter)).json({ error: `Easy, maestro. Try again in ${r.retryAfter}s.`, retryAfter: r.retryAfter });

  api.get('/me', (req, res) => {
    const f = fan(req, res, false);
    res.json({ alias: f?.alias || null, account: res.locals.user ? res.locals.user.handle : null });
  });

  api.post('/me', (req, res) => {
    const alias = String(req.body?.alias ?? '').trim().replace(/\s+/g, ' ');
    if (alias.length < LIMITS.aliasMin || alias.length > LIMITS.aliasMax || /[<>]/.test(alias))
      return res.status(400).json({ error: `Pick a name between ${LIMITS.aliasMin} and ${LIMITS.aliasMax} characters.` });
    const r = hit(`alias:${ip(req)}`, 5, 3600_000); if (!r.ok) return limited(res, r);
    const f = fan(req, res, true);
    q.setAlias.run(alias, f.id);
    if (res.locals.user) q.setUserName.run(alias, res.locals.user.id);
    res.json({ alias });
  });

  // Only the last browser's feed per room is retained. Each write invalidates that room.
  const feeds = shared ? undefined : new Map();
  api.get('/messages', (req, res) => {
    const room = parseRoom(req.query.room);
    if (!room) return res.status(404).json({ error: 'No such room.' });
    const f = fan(req, res, false);
    const cached = feeds?.get(room.key);
    if (cached && cached.fanId === f?.id && cached.alias === f?.alias && cached.until > Date.now()) {
      return res.type('json').send(cached.json);
    }
    const rows = q.list.all(room.key).reverse();
    const live = new Set(rows.filter(m => !m.deleted_at && !m.hidden_at).map(m => m.id));
    const parents = new Set(rows.filter(m => live.has(m.id)).map(m => m.parent_id));
    const messages = rows
      // drop removed messages unless a visible reply still hangs off them (then show a tombstone)
      .filter(m => live.has(m.id) || parents.has(m.id))
      .map(m => {
        const gone = !live.has(m.id);
        return {
          id: m.id, parentId: m.parent_id, side: m.side, createdAt: m.created_at,
          alias: gone ? null : m.alias, body: gone ? null : m.body,
          removed: gone ? (m.hidden_at ? 'moderator' : 'author') : null,
          mine: !!f && m.fan_id === f.id && !gone,
        };
      });
    const json = JSON.stringify({ room: room.key, messages, me: f?.alias || null });
    if (feeds && !cached && feeds.size >= 16) feeds.delete(feeds.keys().next().value);
    feeds?.set(room.key, { fanId: f?.id, alias: f?.alias, until: Date.now() + 4000, json });
    res.type('json').send(json);
  });

  api.post('/messages', (req, res) => {
    const room = parseRoom(req.body?.room);
    if (!room) return res.status(400).json({ error: 'That room doesn’t exist.' });
    const body = String(req.body?.body ?? '').replace(/\r\n/g, '\n').trim();
    if (!body) return res.status(400).json({ error: 'Write something first.' });
    if ([...body].length > LIMITS.bodyMax) return res.status(400).json({ error: `Keep it under ${LIMITS.bodyMax} characters.` });
    let side = null;
    if (room.kind === 'fight') {
      side = String(req.body?.side ?? '');
      if (!room.sides.includes(side)) return res.status(400).json({ error: 'Pick your corner before posting.' });
    } else if (req.body?.side) return res.status(400).json({ error: 'Corners exist only in Interval Fight Club.' });
    let parentId = null;
    if (req.body?.parentId != null) {
      parentId = Number(req.body.parentId);
      const p = Number.isInteger(parentId) ? q.msg.get(parentId) : null;
      if (!p || p.room !== room.key || p.deleted_at || p.hidden_at) return res.status(400).json({ error: 'That message is no longer here to reply to.' });
      if (p.parent_id) parentId = p.parent_id; // keep threads one level deep
    }
    const requestId = req.body?.requestId ?? null;
    if (requestId !== null) {
      if (typeof requestId !== 'string' || !/^[0-9a-f-]{36}$/i.test(requestId)) return res.status(400).json({ error: 'Invalid submission ID.' });
      const prior = q.retry.get(requestId);
      if (prior) {
        if (prior.body !== body || prior.room !== room.key || prior.side !== side || prior.parent_id !== parentId) return res.status(409).json({ error: 'This submission ID has already been used.' });
        return res.json({ id: prior.id });
      }
    }
    const f = fan(req, res, true);
    for (const [k, n, w] of [[`post:${f.id}`, 1, 3000], [`post:${f.id}`, 6, 60_000], [`postip:${ip(req)}`, 20, 60_000]]) {
      const r = hit(`${k}:${w}`, n, w); if (!r.ok) return limited(res, r);
    }
    const info = q.add.run(room.key, f.id, f.alias, body, side, parentId, Date.now(), requestId);
    feeds?.delete(room.key);
    res.status(201).json({ id: Number(info.lastInsertRowid) });
  });

  api.delete('/messages/:id', (req, res) => {
    const f = fan(req, res, false);
    const m = q.msg.get(Number(req.params.id) || 0);
    if (!m || m.deleted_at) return res.status(404).json({ error: 'Message not found.' });
    if (!f || m.fan_id !== f.id) return res.status(403).json({ error: 'You can only delete your own messages.' });
    q.del.run(Date.now(), m.id, f.id);
    feeds?.delete(m.room);
    res.json({ ok: true });
  });

  api.post('/messages/:id/report', (req, res) => {
    const m = q.msg.get(Number(req.params.id) || 0);
    if (!m || m.deleted_at || m.hidden_at) return res.status(404).json({ error: 'Message not found.' });
    const reason = String(req.body?.reason ?? '').trim().slice(0, LIMITS.reportReasonMax) || 'No reason given';
    const f = fan(req, res, true);
    if (m.fan_id === f.id) return res.status(400).json({ error: 'You can delete your own message instead.' });
    const r = hit(`report:${f.id}`, 10, 3600_000); if (!r.ok) return limited(res, r);
    q.report.run(m.id, f.id, reason, Date.now());
    res.json({ ok: true });
  });

  /* ---------- daily battle (IST) ---------- */
  function todayPoll(now = Date.now()) {
    const ist = now + 5.5 * 3600_000;
    const day = Math.floor(ist / 86400_000);
    const p = DAILY_POLLS[day % DAILY_POLLS.length];
    const date = new Date(ist).toISOString().slice(0, 10);
    return { ...p, key: `${date}:${p.id}`, date };
  }
  function pollState(p, f) {
    const counts = p.options.map(() => 0);
    for (const r of q.tally.all(p.key)) if (counts[r.choice] != null) counts[r.choice] = r.n;
    const mine = f ? q.myVote.get(p.key, f.id)?.choice ?? null : null;
    return { key: p.key, question: p.question, options: p.options, counts, mine };
  }
  api.get('/poll', (req, res) => res.json(pollState(todayPoll(), fan(req, res, false))));
  api.post('/poll', (req, res) => {
    const p = todayPoll();
    if (req.body?.key !== p.key) return res.status(409).json({ error: 'A new Daily Battle started at midnight IST. Refreshing…', poll: pollState(p, fan(req, res, false)) });
    const choice = Number(req.body?.choice);
    if (!Number.isInteger(choice) || choice < 0 || choice >= p.options.length) return res.status(400).json({ error: 'Pick one of the options.' });
    const f = fan(req, res, true);
    const r = hit(`vote:${f.id}`, 20, 60_000); if (!r.ok) return limited(res, r);
    q.vote.run(p.key, f.id, choice, Date.now());
    res.json(pollState(p, f));
  });

  /* ---------- moderation (owner's signed-in account, or MOD_TOKEN) ---------- */
  const modAuth = (req, res, next) => {
    const r = hit(`mod:${ip(req)}`, 30, 60_000); if (!r.ok) return limited(res, r);
    if (isOwner(res.locals.user)) return next();
    const t = (req.get('authorization') || '').replace(/^Bearer /, '');
    if (!MOD_TOKEN || Buffer.byteLength(t) !== Buffer.byteLength(MOD_TOKEN) || !crypto.timingSafeEqual(Buffer.from(t), Buffer.from(MOD_TOKEN)))
      return res.status(401).json({ error: 'Moderator token required.' });
    next();
  };
  api.get('/mod/reports', modAuth, (req, res) => res.json({ reports: q.openReports.all() }));

  // Owner stats: counts only. Never returns emails, passwords, ids or session data.
  const count = (sql) => { const s = db.prepare(sql); return (...a) => s.get(...a).n; };
  const IST = 19800; // seconds east of UTC, so days roll over at midnight in India
  const stats = {
    accounts: count('SELECT COUNT(*) n FROM users'),
    google: count('SELECT COUNT(*) n FROM users WHERE google_sub IS NOT NULL'),
    x: count('SELECT COUNT(*) n FROM users WHERE x_id IS NOT NULL'),
    password: count('SELECT COUNT(*) n FROM users WHERE password_hash IS NOT NULL'),
    newAccounts: count('SELECT COUNT(*) n FROM users WHERE created_at > ?'),
    signedIn: count('SELECT COUNT(DISTINCT user_id) n FROM sessions WHERE expires_at > ?'),
    signIns: count('SELECT COUNT(*) n FROM sessions WHERE created_at > ?'),
    guests: count('SELECT COUNT(*) n FROM fans WHERE id NOT IN (SELECT fan_id FROM users)'),
    posts: count('SELECT COUNT(*) n FROM messages WHERE deleted_at IS NULL AND hidden_at IS NULL'),
    postsSince: count('SELECT COUNT(*) n FROM messages WHERE created_at > ?'),
    postersSince: count('SELECT COUNT(DISTINCT fan_id) n FROM messages WHERE created_at > ?'),
    votesToday: count('SELECT COUNT(*) n FROM votes WHERE poll_key = ?'),
    openReports: count('SELECT COUNT(*) n FROM reports WHERE resolved_at IS NULL'),
    perDay: db.prepare(`SELECT date(created_at / 1000 + ${IST}, 'unixepoch') AS day, COUNT(*) AS n FROM users
                        WHERE created_at > ? GROUP BY day ORDER BY day`),
    topRooms: db.prepare(`SELECT room, COUNT(*) AS n FROM messages WHERE created_at > ? AND deleted_at IS NULL AND hidden_at IS NULL
                          GROUP BY room ORDER BY n DESC LIMIT 5`),
    recent: db.prepare(`SELECT handle, display_name, created_at, google_sub IS NOT NULL AS g, x_id IS NOT NULL AS x
                        FROM users ORDER BY id DESC LIMIT 10`),
  };
  api.get('/mod/stats', modAuth, (req, res) => {
    const now = Date.now(), day = 86400_000;
    res.json({
      generatedAt: now,
      online: presence.online(),
      accounts: { total: stats.accounts(), google: stats.google(), x: stats.x(), password: stats.password(), new24h: stats.newAccounts(now - day), new7d: stats.newAccounts(now - 7 * day) },
      signedIn: { now: stats.signedIn(now), signIns24h: stats.signIns(now - day) },
      activity: { guests: stats.guests(), posts: stats.posts(), posts24h: stats.postsSince(now - day), posters24h: stats.postersSince(now - day), votesToday: stats.votesToday(todayPoll(now).key), openReports: stats.openReports() },
      signupsPerDay: stats.perDay.all(now - 14 * day),
      topRooms24h: stats.topRooms.all(now - day),
      recentSignups: stats.recent.all().map(r => ({ handle: r.handle, name: r.display_name, at: r.created_at, via: r.g ? 'Google' : r.x ? 'X' : 'Email' })),
    });
  });
  api.post('/mod/messages/:id', modAuth, (req, res) => {
    const m = q.msg.get(Number(req.params.id) || 0);
    if (!m) return res.status(404).json({ error: 'Message not found.' });
    const action = req.body?.action;
    if (!['hide', 'dismiss'].includes(action)) return res.status(400).json({ error: 'Unknown action.' });
    db.exec('BEGIN IMMEDIATE');
    try {
      if (action === 'hide') q.hide.run(Date.now(), m.id);
      q.resolve.run(Date.now(), action, m.id);
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
    feeds?.delete(m.room);
    res.json({ ok: true });
  });

  mountAccounts({ app, api, db, PROD, BASE_URL, limited, ip, hit, shared });
  app.use(presence.track);

  app.use('/api', api);
  app.use('/api', (req, res) => res.status(404).json({ error: 'Not found.' }));

  /* ---------- images ---------- */
  app.get('/portraits/:slug.svg', (req, res, next) => {
    const h = HERO_BY_SLUG.get(req.params.slug);
    if (!h || !h.featured) return next(); // directory heroes are text-only by design
    res.type('image/svg+xml').send(portraitSvg(h));
  });
  const sendPng = async (res, key, spec) => {
    try {
      const png = await preview(key, spec, hit);
      if (png?.retryAfter) return res.status(429).set('Retry-After', String(png.retryAfter)).send('Please try again shortly.');
      if (png) return res.type('image/png').send(png);
    } catch { /* The worker is released on failure so another request can retry. */ }
    return res.status(503).set('Retry-After', '2').send('Please try again shortly.');
  };
  app.get('/og/home.png', (req, res) => sendPng(res, 'home', { kicker: 'Telugu cinema fan community', title: 'Nine fan clubs. One interval fight.', sub: 'Pick a side. Bring a scene.', heroes: [] }));
  app.get('/og/club/:slug.png', (req, res, next) => {
    const h = HERO_BY_SLUG.get(req.params.slug); if (!h) return next();
    sendPng(res, `club:${h.slug}`, { kicker: `${h.tag} · Fan Club`, title: `${h.name} Fan Club`, sub: h.film, heroes: [h] });
  });
  app.get('/og/fight/:pair/:topic.png', (req, res, next) => {
    const pair = parsePair(req.params.pair), t = TOPIC_BY_SLUG.get(req.params.topic);
    if (!pair || !t) return next();
    const [a, b] = sortPair(...pair).map(s => HERO_BY_SLUG.get(s));
    sendPng(res, `fight:${a.slug}:${b.slug}:${t.slug}`, { kicker: `Interval Fight Club · ${t.tag}`, title: `${a.name} vs. ${b.name}`, sub: t.invite + ' Come defend your pick.', heroes: [a, b] });
  });

  /* ---------- pages ---------- */
  const page = (res, { status = 200, ...o }) => res.status(status).type('html').send(String(V.layout({ base: BASE_URL, user: res.locals.user, owner: isOwner(res.locals.user), ...o })));

  let homeDate, homeBody;
  app.get('/', (req, res) => {
    const poll = todayPoll();
    if (homeDate !== poll.key) { homeBody = V.home({ base: BASE_URL, poll }); homeDate = poll.key; }
    return page(res, {
    title: 'United TFI — TFI Baagundali.', path: '/', image: '/og/home.png', bodyClass: 'home',
    description: 'A fan community for Telugu cinema. Find your hero’s fan club, start an Interval Fight, and vote in the Daily Battle.',
    body: homeBody,
    });
  });

  app.get('/clubs', (req, res) => page(res, {
    title: 'All fan clubs — United TFI', path: '/clubs', description: 'Search every Telugu hero’s fan club on United TFI.', body: V.directory(),
  }));

  app.get('/club/:slug', (req, res, next) => {
    const hero = HERO_BY_SLUG.get(req.params.slug); if (!hero) return next();
    page(res, {
      title: `${hero.name} Fan Club — United TFI`, path: `/club/${hero.slug}`, image: `/og/club/${hero.slug}.png`, bodyClass: 'club',
      description: hero.question, body: V.club({ hero: { ...hero }, base: BASE_URL }),
    });
  });

  app.get('/fight', (req, res) => {
    const a = HERO_BY_SLUG.has(req.query.a) ? req.query.a : '';
    const b = HERO_BY_SLUG.has(req.query.b) ? req.query.b : '';
    const topic = TOPIC_BY_SLUG.has(req.query.topic) ? req.query.topic : '';
    page(res, { title: 'Interval Fight Club — United TFI', path: '/fight', description: 'Pick two heroes and a topic. Challenge the take. Respect the fan.', body: V.fightPicker({ a, b, topic }) });
  });
  app.get('/fight/go', (req, res) => {
    const { a, b, topic } = req.query;
    if (!HERO_BY_SLUG.has(a) || !HERO_BY_SLUG.has(b) || a === b || !TOPIC_BY_SLUG.has(topic))
      return res.redirect(303, `/fight?${new URLSearchParams({ a: HERO_BY_SLUG.has(a) ? a : '', topic: TOPIC_BY_SLUG.has(topic) ? topic : '' })}`);
    res.redirect(303, fightPath(a, b, topic));
  });
  app.get('/fight/:pair/:topic', (req, res, next) => {
    const pair = parsePair(req.params.pair), t = TOPIC_BY_SLUG.get(req.params.topic);
    if (!pair || !t) return next();
    const canonical = fightPath(pair[0], pair[1], t.slug);
    if (req.path !== canonical) return res.redirect(301, canonical);
    const [a, b] = sortPair(...pair).map(s => HERO_BY_SLUG.get(s));
    page(res, {
      title: `${a.name} vs. ${b.name} · ${t.tag} — Interval Fight Club`, path: canonical, bodyClass: 'fight',
      image: `/og/fight/${a.slug}-vs-${b.slug}/${t.slug}.png`,
      description: `${a.name} vs. ${b.name}. ${t.question}`,
      body: V.fightRoom({ a, b, topic: t, base: BASE_URL }),
    });
  });

  app.get('/adda/:slug', (req, res, next) => {
    const r = ADDA_ROOMS.find(x => x.slug === req.params.slug); if (!r) return next();
    page(res, { title: `${r.name} — United TFI`, path: `/adda/${r.slug}`, description: r.question, body: V.adda({ r, base: BASE_URL }), bodyClass: 'adda' });
  });

  /* ---------- accounts: sign in / sign up, profile, settings ---------- */
  const authPage = (mode) => (req, res) => {
    if (res.locals.user) return res.redirect(303, '/profile');
    page(res, {
      title: mode === 'signup' ? 'Join United TFI' : 'Sign in — United TFI', path: `/${mode}`, bare: true, bodyClass: 'auth',
      description: 'Sign in or create your United TFI fan account.',
      body: V.authPage({ mode, error: String(req.query.error || ''), next: String(req.query.next || '') }),
    });
  };
  app.get('/signin', authPage('signin'));
  app.get('/signup', authPage('signup'));
  app.get('/login', (req, res) => res.redirect(301, '/signin'));
  app.get('/join', (req, res) => res.redirect(301, '/signup'));

  const profileData = (u) => ({
    user: publicUser(u), stats: q.stats.get(u.fan_id), clubs: q.clubsOf.all(u.fan_id), recent: q.recentOf.all(u.fan_id),
  });
  app.get('/profile', (req, res) => res.locals.user ? res.redirect(303, `/u/${res.locals.user.handle}`) : res.redirect(303, '/signin?next=/profile'));
  app.get('/u/:handle', (req, res, next) => {
    const u = q.userByHandle.get(String(req.params.handle).toLowerCase()); if (!u) return next();
    const own = res.locals.user?.id === u.id;
    page(res, {
      title: `${u.display_name} (@${u.handle}) — United TFI`, path: `/u/${u.handle}`, bodyClass: 'profile',
      description: u.bio || `${u.display_name}’s United TFI fan profile.`,
      body: V.profile({ ...profileData(u), own }),
    });
  });
  app.get('/settings', (req, res) => {
    if (!res.locals.user) return res.redirect(303, '/signin?next=/settings');
    page(res, {
      title: 'Settings — United TFI', path: '/settings', bodyClass: 'settings', description: 'Your United TFI account settings.',
      body: V.settings({ user: publicUser(res.locals.user), providers: providers(), flash: { welcome: req.query.welcome === '1', connected: String(req.query.connected || ''), error: String(req.query.error || '') } }),
    });
  });

  app.get('/guidelines', (req, res) => page(res, { title: 'Privacy & community guidelines — United TFI', path: '/guidelines', description: 'Challenge the take. Respect the fan. What United TFI stores and how deletion works.', body: V.guidelines() }));
  app.get('/mod', (req, res) => page(res, { title: 'Owner dashboard — United TFI', path: '/mod', description: 'Moderators only.', body: V.modPage({ owner: isOwner(res.locals.user) }) }));
  app.get('/robots.txt', (req, res) => res.type('text').send('User-agent: *\nDisallow: /\n'));

  app.use((req, res) => page(res, { status: 404, title: 'Not found — United TFI', path: req.path, description: 'Page not found.', body: V.notFound() }));
  app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed' || err.type === 'entity.too.large') return res.status(400).json({ error: 'Bad request.' });
    if (err.errcode === 5 || err.errcode === 6) return res.status(503).set('Retry-After', '1').json({ error: 'Please try again shortly.' });
    console.error(err.code || err.name);
    res.status(500).json({ error: 'Something broke backstage. Please retry.' });
  });
  return app;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const server = createApp().listen(PORT, () => console.log(`United TFI on ${BASE_URL}${MOD_TOKEN ? '' : '  (MOD_TOKEN not set: moderator queue disabled)'}`));
  server.headersTimeout = 10_000;
  server.requestTimeout = 15_000;
  server.setTimeout(20_000);
}
