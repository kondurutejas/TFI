// Optional fan accounts: email + password, Google and X sign-in, sessions, profile and settings APIs.
// Guests keep working exactly as before; an account just carries one fan identity across browsers.
import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { HERO_BY_SLUG, LIMITS } from './data/heroes.js';
import { hit as localHit } from './ratelimit.js';

const scrypt = promisify(crypto.scrypt);
const AUTH_COOKIE = 'utfi_auth';
const OAUTH_COOKIE = 'utfi_oauth';
const SESSION_DAYS = 30;
const RESERVED = new Set(['admin', 'mod', 'moderator', 'settings', 'profile', 'signin', 'signup', 'united_tfi', 'unitedtfi', 'support', 'root', 'me', 'api', 'auth']);
export const ACCOUNT_LIMITS = { handleMin: 3, handleMax: 20, bioMax: 160, locationMax: 40, passwordMin: 8, passwordMax: 200 };

const sha = (t) => crypto.createHash('sha256').update(t).digest('hex');
const b64u = (buf) => Buffer.from(buf).toString('base64url');

export async function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  const key = await scrypt(pw, salt, 64);
  return `scrypt$${b64u(salt)}$${b64u(key)}`;
}
export async function checkPassword(pw, stored) {
  const [kind, salt, key] = String(stored || '').split('$');
  if (kind !== 'scrypt' || !salt || !key) { await scrypt(pw, 'timing-pad', 64); return false; }
  const want = Buffer.from(key, 'base64url');
  const got = await scrypt(pw, Buffer.from(salt, 'base64url'), want.length);
  return crypto.timingSafeEqual(want, got);
}

/** Only same-site relative paths are allowed as post-sign-in destinations. */
export const safeNext = (n) => (typeof n === 'string' && /^\/(?![/\\])[\w\-./?=&%#]*$/.test(n) && n.length < 200 ? n : '/profile');

const clean = (v) => String(v ?? '').trim().replace(/\s+/g, ' ');
function checkHandle(h) {
  if (!new RegExp(`^[a-z0-9_]{${ACCOUNT_LIMITS.handleMin},${ACCOUNT_LIMITS.handleMax}}$`).test(h))
    return `Handles are ${ACCOUNT_LIMITS.handleMin}–${ACCOUNT_LIMITS.handleMax} characters: lowercase letters, numbers and _.`;
  if (RESERVED.has(h)) return 'That handle is reserved. Try another.';
  return null;
}
function checkName(n) {
  if (n.length < LIMITS.aliasMin || n.length > LIMITS.aliasMax || /[<>]/.test(n)) return `Display names are ${LIMITS.aliasMin}–${LIMITS.aliasMax} characters.`;
  return null;
}
const EMAIL = /^[^\s@<>]{1,64}@[^\s@<>]{1,190}\.[a-z]{2,}$/i;

export function providers() {
  return {
    google: !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
    x: !!process.env.X_CLIENT_ID,
  };
}

/** What the browser and the templates may see about a user. Never includes hashes or provider ids. */
export function publicUser(u) {
  if (!u) return null;
  return {
    handle: u.handle, displayName: u.display_name, bio: u.bio, location: u.location, favHero: u.fav_hero,
    createdAt: u.created_at, email: u.email, hasPassword: !!u.password_hash,
    google: !!u.google_sub, x: u.x_id ? (u.x_username || true) : null,
    prefs: { showActivity: !!u.show_activity, reduceMotion: !!u.reduce_motion, blurSpoilers: !!u.blur_spoilers },
  };
}

export function mountAccounts({ app, api, db, PROD, BASE_URL, limited, ip, hit = localHit, shared }) {
  const q = {
    userBySession: db.prepare(`SELECT u.*, s.created_at AS session_created FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.id = ? AND s.expires_at > ?`),
    userById: db.prepare('SELECT * FROM users WHERE id = ?'),
    userByHandle: db.prepare('SELECT * FROM users WHERE handle = ?'),
    userByEmail: db.prepare('SELECT * FROM users WHERE email = ?'),
    userByGoogle: db.prepare('SELECT * FROM users WHERE google_sub = ?'),
    userByX: db.prepare('SELECT * FROM users WHERE x_id = ?'),
    fanOwned: db.prepare('SELECT id FROM users WHERE fan_id = ?'),
    fan: db.prepare('SELECT id, alias FROM fans WHERE id = ?'),
    addFan: db.prepare('INSERT INTO fans (id, alias, created_at) VALUES (?, ?, ?)'),
    setAlias: db.prepare('UPDATE fans SET alias = ? WHERE id = ?'),
    addUser: db.prepare(`INSERT INTO users (fan_id, handle, display_name, email, email_verified, password_hash, fav_hero, google_sub, x_id, x_username, created_at)
                         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`),
    addSession: db.prepare('INSERT INTO sessions (id, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)'),
    dropSession: db.prepare('DELETE FROM sessions WHERE id = ?'),
    dropSessions: db.prepare('DELETE FROM sessions WHERE user_id = ?'),
    dropOtherSessions: db.prepare('DELETE FROM sessions WHERE user_id = ? AND id <> ?'),
    purgeSessions: db.prepare('DELETE FROM sessions WHERE expires_at <= ?'),
    setProfile: db.prepare('UPDATE users SET display_name = ?, handle = ?, bio = ?, location = ?, fav_hero = ? WHERE id = ?'),
    setPrefs: db.prepare('UPDATE users SET show_activity = ?, reduce_motion = ?, blur_spoilers = ? WHERE id = ?'),
    setEmail: db.prepare('UPDATE users SET email = ?, email_verified = ? WHERE id = ?'),
    verifyEmail: db.prepare('UPDATE users SET email_verified = 1 WHERE id = ? AND email = ?'),
    setPassword: db.prepare('UPDATE users SET password_hash = ? WHERE id = ?'),
    setGoogle: db.prepare('UPDATE users SET google_sub = ? WHERE id = ?'),
    setX: db.prepare('UPDATE users SET x_id = ?, x_username = ? WHERE id = ?'),
    delUser: db.prepare('DELETE FROM users WHERE id = ?'),
    delPosts: db.prepare('UPDATE messages SET deleted_at = ? WHERE fan_id = ? AND deleted_at IS NULL'),
  };
  if (!shared) setInterval(() => q.purgeSessions.run(Date.now()), 3600_000).unref();

  const readCookie = (req, name) => new RegExp(`(?:^|;\\s*)${name}=([A-Za-z0-9_\\-.~]{1,600})(?:;|$)`).exec(req.headers.cookie || '')?.[1] ?? null;
  const cookieOpts = (maxAge, path = '/') => ({ httpOnly: true, sameSite: 'lax', secure: PROD, maxAge, path });

  /* ---------- who is signed in ---------- */
  app.use((req, res, next) => {
    const t = readCookie(req, AUTH_COOKIE);
    if (t && /^[A-Za-z0-9_-]{43}$/.test(t)) {
      const u = q.userBySession.get(sha(t), Date.now());
      if (u) { res.locals.user = u; res.locals.sessionId = sha(t); }
    }
    next();
  });

  function startSession(res, user) {
    const t = crypto.randomBytes(32).toString('base64url');
    q.addSession.run(sha(t), user.id, Date.now(), Date.now() + SESSION_DAYS * 86400_000);
    res.cookie(AUTH_COOKIE, t, cookieOpts(SESSION_DAYS * 86400_000));
    // the guest cookie's identity now belongs to the account; drop it so signing out can't keep using it
    res.clearCookie('utfi_sid', { path: '/' });
  }

  /** The current guest fan, if it exists and no account has claimed it yet. */
  function claimableGuest(req) {
    const t = readCookie(req, 'utfi_sid');
    if (!t || !/^[A-Za-z0-9_-]{43}$/.test(t)) return null;
    const id = sha(t);
    return q.fan.get(id) && !q.fanOwned.get(id) ? id : null;
  }

  function createUser(req, { handle, displayName, email = null, emailVerified = false, passwordHash = null, favHero = null, googleSub = null, xId = null, xUsername = null }) {
    db.exec('BEGIN IMMEDIATE');
    try {
      // a Google-verified owner takes their email back from an account that only typed it in
      const holder = email && emailVerified ? q.userByEmail.get(email) : null;
      if (holder && !holder.email_verified) q.setEmail.run(null, 0, holder.id);
      let fanId = claimableGuest(req);
      if (fanId) q.setAlias.run(displayName, fanId);
      else { fanId = sha(crypto.randomBytes(32)); q.addFan.run(fanId, displayName, Date.now()); }
      const info = q.addUser.run(fanId, handle, displayName, email, emailVerified ? 1 : 0, passwordHash, favHero, googleSub, xId, xUsername, Date.now());
      db.exec('COMMIT');
      return q.userById.get(Number(info.lastInsertRowid));
    } catch (e) { db.exec('ROLLBACK'); throw e; }
  }

  function freeHandle(seed) {
    let base = String(seed || '').toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 15);
    if (base.length < ACCOUNT_LIMITS.handleMin || RESERVED.has(base)) base = `fan${base}`.slice(0, 15);
    if (base.length < ACCOUNT_LIMITS.handleMin) base = 'tfifan';
    if (!q.userByHandle.get(base)) return base;
    for (let i = 0; i < 50; i++) { const h = `${base}${crypto.randomInt(10, 10000)}`; if (!q.userByHandle.get(h)) return h; }
    return `fan${crypto.randomBytes(6).toString('hex')}`;
  }
  const nameFrom = (s) => { const n = clean(s).replace(/[<>]/g, '').slice(0, LIMITS.aliasMax); return n.length >= LIMITS.aliasMin ? n : 'TFI Fan'; };

  const needUser = (req, res, next) => res.locals.user ? next() : res.status(401).json({ error: 'Sign in first.' });
  const me = (res) => publicUser(res.locals.user && q.userById.get(res.locals.user.id));

  /** Sensitive changes need proof it's really you: your password, or (no password) a sign-in in the last 10 minutes. */
  const RECENT_SIGNIN = 10 * 60_000;
  async function confirmIdentity(req, res, u, password) {
    const r = hit(`reauth:${u.id}`, 10, 3600_000); if (!r.ok) { limited(res, r); return false; }
    if (u.password_hash) {
      if (await checkPassword(String(password ?? '').slice(0, ACCOUNT_LIMITS.passwordMax), u.password_hash)) return true;
      res.status(401).json({ error: 'Your current password isn’t right.', field: 'password' });
      return false;
    }
    if (Date.now() - Number(u.session_created || 0) < RECENT_SIGNIN) return true;
    res.status(401).json({ error: 'For your safety, sign out and sign back in with Google or X, then try again within 10 minutes.', reauth: true });
    return false;
  }

  /* ---------- JSON API ---------- */
  api.get('/auth/me', (req, res) => res.json({ user: publicUser(res.locals.user), providers: providers() }));

  api.post('/auth/signup', async (req, res) => {
    if (res.locals.user) return res.status(400).json({ error: 'You’re already signed in.' });
    const handle = clean(req.body?.handle).toLowerCase().replace(/^@/, '');
    const displayName = clean(req.body?.displayName) || handle;
    const email = clean(req.body?.email).toLowerCase();
    const password = String(req.body?.password ?? '');
    const favHero = req.body?.favHero ? String(req.body.favHero) : null;
    const err = checkHandle(handle) || checkName(displayName)
      || (!EMAIL.test(email) || email.length > 254 ? 'Enter a valid email address.' : null)
      || (password.length < ACCOUNT_LIMITS.passwordMin ? `Passwords need at least ${ACCOUNT_LIMITS.passwordMin} characters.` : null)
      || (password.length > ACCOUNT_LIMITS.passwordMax ? 'That password is too long.' : null)
      || (favHero && !HERO_BY_SLUG.has(favHero) ? 'Pick a hero from the list.' : null);
    if (err) return res.status(400).json({ error: err });
    const r = hit(`signup:${ip(req)}`, 5, 3600_000); if (!r.ok) return limited(res, r);
    if (q.userByHandle.get(handle)) return res.status(409).json({ error: 'That handle is taken. Try another.', field: 'handle' });
    if (q.userByEmail.get(email)) return res.status(409).json({ error: 'An account already uses that email. Sign in instead.', field: 'email' });
    const user = createUser(req, { handle, displayName, email, passwordHash: await hashPassword(password), favHero });
    startSession(res, user);
    res.status(201).json({ user: publicUser(user), next: safeNext(req.body?.next) });
  });

  api.post('/auth/signin', async (req, res) => {
    const login = clean(req.body?.login).toLowerCase().replace(/^@/, '');
    const password = String(req.body?.password ?? '').slice(0, ACCOUNT_LIMITS.passwordMax);
    if (!login || !password) return res.status(400).json({ error: 'Enter your email or handle and your password.' });
    for (const [k, n, w] of [[`signin:${ip(req)}`, 20, 900_000], [`signin-acct:${login}`, 8, 900_000]]) {
      const r = hit(k, n, w); if (!r.ok) return limited(res, r);
    }
    const user = login.includes('@') ? q.userByEmail.get(login) : q.userByHandle.get(login);
    const ok = await checkPassword(password, user?.password_hash);
    if (!user || !ok) return res.status(401).json({ error: 'That email/handle and password don’t match.' });
    if (res.locals.sessionId) q.dropSession.run(res.locals.sessionId);
    startSession(res, user);
    res.json({ user: publicUser(user), next: safeNext(req.body?.next) });
  });

  api.post('/auth/signout', (req, res) => {
    if (res.locals.sessionId) q.dropSession.run(res.locals.sessionId);
    res.clearCookie(AUTH_COOKIE, { path: '/' });
    res.json({ ok: true });
  });

  api.post('/auth/signout-others', needUser, (req, res) => {
    q.dropOtherSessions.run(res.locals.user.id, res.locals.sessionId);
    res.json({ ok: true });
  });

  api.patch('/account/profile', needUser, (req, res) => {
    const u = res.locals.user;
    const displayName = clean(req.body?.displayName);
    const handle = clean(req.body?.handle).toLowerCase().replace(/^@/, '');
    const bio = String(req.body?.bio ?? '').replace(/\r\n/g, '\n').trim();
    const location = clean(req.body?.location);
    const favHero = req.body?.favHero ? String(req.body.favHero) : null;
    const err = checkName(displayName) || checkHandle(handle)
      || ([...bio].length > ACCOUNT_LIMITS.bioMax ? `Keep your bio under ${ACCOUNT_LIMITS.bioMax} characters.` : null)
      || (location.length > ACCOUNT_LIMITS.locationMax || /[<>]/.test(location) ? `Keep your location under ${ACCOUNT_LIMITS.locationMax} characters.` : null)
      || (favHero && !HERO_BY_SLUG.has(favHero) ? 'Pick a hero from the list.' : null);
    if (err) return res.status(400).json({ error: err });
    const r = hit(`profile:${u.id}`, 20, 3600_000); if (!r.ok) return limited(res, r);
    const owner = q.userByHandle.get(handle);
    if (owner && owner.id !== u.id) return res.status(409).json({ error: 'That handle is taken. Try another.', field: 'handle' });
    q.setProfile.run(displayName, handle, bio, location, favHero, u.id);
    q.setAlias.run(displayName, u.fan_id);
    res.json({ user: me(res) });
  });

  api.post('/account/preferences', needUser, (req, res) => {
    const p = req.body || {};
    q.setPrefs.run(p.showActivity ? 1 : 0, p.reduceMotion ? 1 : 0, p.blurSpoilers ? 1 : 0, res.locals.user.id);
    res.json({ user: me(res) });
  });

  api.post('/account/email', needUser, async (req, res) => {
    const u = res.locals.user;
    const email = clean(req.body?.email).toLowerCase();
    if (!EMAIL.test(email) || email.length > 254) return res.status(400).json({ error: 'Enter a valid email address.' });
    if (email === u.email) return res.json({ user: me(res) });
    if (!(await confirmIdentity(req, res, u, req.body?.password))) return;
    const owner = q.userByEmail.get(email);
    if (owner && owner.id !== u.id) return res.status(409).json({ error: 'Another account already uses that email.' });
    q.setEmail.run(email, 0, u.id);
    q.dropOtherSessions.run(u.id, res.locals.sessionId);
    res.json({ user: me(res) });
  });

  api.post('/account/password', needUser, async (req, res) => {
    const u = res.locals.user;
    const next = String(req.body?.next ?? '');
    if (next.length < ACCOUNT_LIMITS.passwordMin || next.length > ACCOUNT_LIMITS.passwordMax)
      return res.status(400).json({ error: `New passwords need ${ACCOUNT_LIMITS.passwordMin}–${ACCOUNT_LIMITS.passwordMax} characters.` });
    if (!u.email) return res.status(400).json({ error: 'Add an email first so you can sign in with a password.' });
    if (!(await confirmIdentity(req, res, u, req.body?.current))) return;
    q.setPassword.run(await hashPassword(next), u.id);
    q.dropOtherSessions.run(u.id, res.locals.sessionId);
    res.json({ user: me(res) });
  });

  api.delete('/account/connections/:provider', needUser, (req, res) => {
    const u = res.locals.user, p = req.params.provider;
    if (!['google', 'x'].includes(p)) return res.status(404).json({ error: 'Unknown connection.' });
    if (!(p === 'google' ? u.google_sub : u.x_id)) return res.status(400).json({ error: 'That account isn’t connected.' });
    const methods = (u.password_hash && u.email ? 1 : 0) + (u.google_sub ? 1 : 0) + (u.x_id ? 1 : 0);
    if (methods <= 1) return res.status(400).json({ error: 'That’s your only way to sign in. Set a password or connect another account first.' });
    if (p === 'google') q.setGoogle.run(null, u.id); else q.setX.run(null, null, u.id);
    res.json({ user: me(res) });
  });

  api.delete('/account', needUser, async (req, res) => {
    const u = res.locals.user;
    if (clean(req.body?.confirm).toLowerCase().replace(/^@/, '') !== u.handle) return res.status(400).json({ error: `Type @${u.handle} to confirm.` });
    if (!(await confirmIdentity(req, res, u, req.body?.password))) return;
    db.exec('BEGIN IMMEDIATE');
    try {
      if (req.body?.removePosts) q.delPosts.run(Date.now(), u.fan_id);
      q.dropSessions.run(u.id);
      q.delUser.run(u.id);
      db.exec('COMMIT');
    } catch (e) { db.exec('ROLLBACK'); throw e; }
    res.clearCookie(AUTH_COOKIE, { path: '/' });
    res.json({ ok: true });
  });

  /* ---------- Google and X (OAuth 2.0 authorization code + PKCE) ---------- */
  const OAUTH = {
    google: {
      on: () => providers().google,
      authorize: 'https://accounts.google.com/o/oauth2/v2/auth',
      token: 'https://oauth2.googleapis.com/token',
      scope: 'openid email profile',
      clientId: () => process.env.GOOGLE_CLIENT_ID, clientSecret: () => process.env.GOOGLE_CLIENT_SECRET,
      async profile(accessToken) {
        const r = await fetch('https://openidconnect.googleapis.com/v1/userinfo', { headers: { authorization: `Bearer ${accessToken}` }, signal: AbortSignal.timeout(8000) });
        if (!r.ok) throw new Error('profile');
        const d = await r.json();
        return { id: String(d.sub), email: d.email_verified ? String(d.email || '').toLowerCase() : null, name: d.name, username: d.given_name || d.email?.split('@')[0] };
      },
    },
    x: {
      on: () => providers().x,
      authorize: 'https://x.com/i/oauth2/authorize',
      token: 'https://api.x.com/2/oauth2/token',
      scope: 'users.read tweet.read',
      clientId: () => process.env.X_CLIENT_ID, clientSecret: () => process.env.X_CLIENT_SECRET,
      async profile(accessToken) {
        const r = await fetch('https://api.x.com/2/users/me', { headers: { authorization: `Bearer ${accessToken}` }, signal: AbortSignal.timeout(8000) });
        if (!r.ok) throw new Error('profile');
        const { data } = await r.json();
        return { id: String(data.id), email: null, name: data.name, username: data.username };
      },
    },
  };
  const back = (res, code, next = '/signin') => res.redirect(303, `${next.split('?')[0]}?error=${code}`);

  app.get('/auth/:provider', (req, res, next) => {
    const p = OAUTH[req.params.provider]; if (!p) return next();
    const link = req.query.link === '1' && !!res.locals.user;
    if (!p.on()) return back(res, `${req.params.provider}-off`, link ? '/settings' : '/signin');
    const r = hit(`oauth:${ip(req)}`, 20, 600_000); if (!r.ok) return back(res, 'slow-down');
    const state = b64u(crypto.randomBytes(24)), verifier = b64u(crypto.randomBytes(48));
    const challenge = b64u(crypto.createHash('sha256').update(verifier).digest());
    const payload = b64u(JSON.stringify({ p: req.params.provider, s: state, v: verifier, l: link ? 1 : 0, n: safeNext(req.query.next) }));
    res.cookie(OAUTH_COOKIE, payload, cookieOpts(600_000, '/auth'));
    const url = new URL(p.authorize);
    url.search = new URLSearchParams({
      response_type: 'code', client_id: p.clientId(), redirect_uri: `${BASE_URL}/auth/${req.params.provider}/callback`,
      scope: p.scope, state, code_challenge: challenge, code_challenge_method: 'S256',
      ...(req.params.provider === 'google' ? { prompt: 'select_account' } : {}),
    }).toString();
    res.redirect(303, url.toString());
  });

  app.get('/auth/:provider/callback', async (req, res, next) => {
    const name = req.params.provider, p = OAUTH[name]; if (!p) return next();
    let saved = null;
    try { saved = JSON.parse(Buffer.from(readCookie(req, OAUTH_COOKIE) || '', 'base64url').toString()); } catch { /* handled below */ }
    res.clearCookie(OAUTH_COOKIE, { path: '/auth' });
    const fail = (code) => back(res, code, saved?.l ? '/settings' : '/signin');
    if (!saved || saved.p !== name || typeof req.query.state !== 'string' || req.query.state !== saved.s) return fail('expired');
    if (req.query.error || typeof req.query.code !== 'string') return fail('cancelled');
    if (!p.on()) return fail(`${name}-off`);
    let who;
    try {
      const headers = { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' };
      const form = { grant_type: 'authorization_code', code: req.query.code, redirect_uri: `${BASE_URL}/auth/${name}/callback`, code_verifier: saved.v, client_id: p.clientId() };
      if (name === 'google') form.client_secret = p.clientSecret();
      else if (p.clientSecret()) headers.authorization = `Basic ${Buffer.from(`${p.clientId()}:${p.clientSecret()}`).toString('base64')}`;
      const tr = await fetch(p.token, { method: 'POST', headers, body: new URLSearchParams(form), signal: AbortSignal.timeout(8000) });
      if (!tr.ok) return fail('provider');
      const tok = await tr.json();
      who = await p.profile(tok.access_token);
      if (!who.id) return fail('provider');
    } catch { return fail('provider'); }

    const existing = name === 'google' ? q.userByGoogle.get(who.id) : q.userByX.get(who.id);
    const current = res.locals.user;
    if (saved.l && current) { // connecting from settings
      if (existing && existing.id !== current.id) return fail(`${name}-taken`);
      if (name === 'google') q.setGoogle.run(who.id, current.id); else q.setX.run(who.id, who.username || null, current.id);
      if (who.email) q.verifyEmail.run(current.id, who.email);
      return res.redirect(303, `/settings?connected=${name}#connections`);
    }
    let user = existing;
    if (!user) {
      // never merge silently by email; a proven email blocks, a merely typed-in one is released in createUser
      if (who.email && q.userByEmail.get(who.email)?.email_verified) return fail('email-exists');
      user = createUser(req, {
        handle: freeHandle(who.username || who.name), displayName: nameFrom(who.name || who.username), email: who.email, emailVerified: !!who.email,
        googleSub: name === 'google' ? who.id : null, xId: name === 'x' ? who.id : null, xUsername: name === 'x' ? who.username : null,
      });
      if (res.locals.sessionId) q.dropSession.run(res.locals.sessionId);
      startSession(res, user);
      return res.redirect(303, '/settings?welcome=1');
    }
    if (res.locals.sessionId) q.dropSession.run(res.locals.sessionId);
    if (name === 'x' && who.username) q.setX.run(who.id, who.username, user.id);
    if (who.email) q.verifyEmail.run(user.id, who.email);
    startSession(res, user);
    res.redirect(303, safeNext(saved.n));
  });
}
