// Accounts: sign up, sign in, profile, settings, sign out, and how guest identities hand over.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { identity } from './identity.js';

const { createApp } = await import('../src/server.js');
const { openDb } = await import('../src/db.js');
const { resetLimits } = await import('../src/ratelimit.js');

let server, base, dir, auth;
before(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'utfi-acct-'));
  auth = await identity();
  const app = createApp(openDb(path.join(dir, 'test.db')), auth.options);
  await new Promise(r => { server = app.listen(0, r); });
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => { server.close(); fs.rmSync(dir, { recursive: true, force: true }); });

class Browser {
  jar = new Map();
  async req(p, { method = 'GET', json, headers = {} } = {}) {
    const h = { 'cf-access-jwt-assertion': auth.token, ...headers };
    if (this.jar.size) h.cookie = [...this.jar].map(([k, v]) => `${k}=${v}`).join('; ');
    if (method !== 'GET') h['x-utfi'] = '1';
    if (json !== undefined) h['content-type'] = 'application/json';
    const res = await fetch(base + p, { method, headers: h, body: json !== undefined ? JSON.stringify(json) : undefined, redirect: 'manual' });
    for (const c of res.headers.getSetCookie()) {
      const [kv, ...attrs] = c.split(';');
      const [k, v] = kv.split('=');
      if (!v || attrs.some(a => /expires=Thu, 01 Jan 1970/i.test(a))) this.jar.delete(k); else this.jar.set(k, v);
    }
    const text = await res.text();
    let body; try { body = JSON.parse(text); } catch { body = text; }
    return { status: res.status, body, headers: res.headers };
  }
  post(p, json, method = 'POST') { return this.req(p, { method, json }); }
}

const signup = (b, o = {}) => b.post('/api/auth/signup', { displayName: 'Balcony Bhargav', handle: 'bhargav', email: 'bhargav@example.test', password: 'whistle-podu', favHero: 'prabhas', ...o });

test('full-screen auth page shows six heroes, Google and X, and no site chrome', async () => {
  const b = new Browser();
  const page = await b.req('/signup');
  assert.equal(page.status, 200);
  assert.equal((page.body.match(/class="auth-hero"/g) || []).length, 6);
  for (const slug of ['prabhas', 'mahesh-babu', 'pawan-kalyan', 'jr-ntr', 'allu-arjun', 'ram-charan']) assert.match(page.body, new RegExp(`value="${slug}"`));
  assert.match(page.body, /Continue with Google/);
  assert.match(page.body, /Continue with X \(Twitter\)/);
  assert.doesNotMatch(page.body, /<header class="nav/);
  assert.match((await b.req('/signin')).body, /Welcome back/);
  // providers without keys send fans back with a clear message instead of a broken redirect
  const g = await b.req('/auth/google');
  assert.equal(g.status, 303); assert.equal(g.headers.get('location'), '/signin?error=google-off');
  assert.match((await b.req('/signin?error=google-off')).body, /Google sign-in isn’t set up/);
  assert.doesNotMatch((await b.req('/signin?error=<script>')).body, /<script>/);
});

test('sign up keeps the guest’s posts, profile and settings work, sign out really signs out', async () => {
  resetLimits();
  const b = new Browser();
  const post = await b.post('/api/messages', { room: 'club:prabhas', body: 'Baahubali interval in IMAX. Chills.' });
  assert.equal(post.status, 201);

  assert.equal((await signup(b, { password: 'short' })).status, 400);
  assert.equal((await signup(b, { handle: 'Bad Handle!' })).status, 400);
  const r = await signup(b);
  assert.equal(r.status, 201);
  assert.equal(r.body.user.handle, 'bhargav');
  assert.ok(b.jar.has('utfi_auth')); assert.ok(!b.jar.has('utfi_sid'));
  assert.equal(r.body.user.password_hash, undefined);

  // the guest post now belongs to the account
  const mine = (await b.req('/api/messages?room=club%3Aprabhas')).body.messages.find(m => m.id === post.body.id);
  assert.equal(mine.mine, true);

  const prof = await b.req('/u/bhargav');
  assert.equal(prof.status, 200);
  assert.match(prof.body, /Balcony Bhargav/); assert.match(prof.body, /Baahubali interval in IMAX/); assert.match(prof.body, /Edit profile/);
  assert.equal((await b.req('/profile')).headers.get('location'), '/u/bhargav');
  assert.match((await b.req('/')).body, /class="nav-me"/);

  const upd = await b.post('/api/account/profile', { displayName: 'Bhargav FDFS', handle: 'bhargav_fdfs', bio: 'Rebel fan since Varsham.', location: 'Vizag', favHero: 'prabhas' }, 'PATCH');
  assert.equal(upd.status, 200);
  assert.equal(upd.body.user.handle, 'bhargav_fdfs');
  assert.equal((await b.req('/u/bhargav')).status, 404);
  assert.equal((await b.req('/api/me')).body.alias, 'Bhargav FDFS');

  const pref = await b.post('/api/account/preferences', { showActivity: false, reduceMotion: true, blurSpoilers: true });
  assert.equal(pref.body.user.prefs.showActivity, false);
  assert.match((await b.req('/settings')).body, /<body class="settings calm blur-spoilers">/);
  const stranger = new Browser();
  const hidden = await stranger.req('/u/bhargav_fdfs');
  assert.doesNotMatch(hidden.body, /Baahubali interval in IMAX/); assert.match(hidden.body, /keeps their activity private/);
  assert.doesNotMatch(hidden.body, /Edit profile/);

  assert.equal((await b.post('/api/account/password', { current: 'wrong-one', next: 'new-password-1' })).status, 401);
  assert.equal((await b.post('/api/account/password', { current: 'whistle-podu', next: 'new-password-1' })).status, 200);
  assert.equal((await b.post('/api/account/connections/google', undefined, 'DELETE')).status, 400); // nothing to disconnect

  // sign out: the old guest cookie must not still control the account's posts
  assert.equal((await b.post('/api/auth/signout', {})).status, 200);
  assert.ok(!b.jar.has('utfi_auth'));
  assert.equal((await b.req(`/api/messages/${post.body.id}`, { method: 'DELETE' })).status, 403);
  assert.equal((await b.req('/settings')).headers.get('location'), '/signin?next=/settings');

  // sign in on a fresh browser with handle or email
  const other = new Browser();
  assert.equal((await other.post('/api/auth/signin', { login: 'bhargav_fdfs', password: 'whistle-podu' })).status, 401);
  const si = await other.post('/api/auth/signin', { login: 'BHARGAV@example.test', password: 'new-password-1', next: '//evil.example' });
  assert.equal(si.status, 200); assert.equal(si.body.next, '/profile');
  assert.equal((await other.req(`/api/messages/${post.body.id}`, { method: 'DELETE' })).status, 200);

  // duplicates
  const third = new Browser();
  assert.equal((await signup(third, { handle: 'bhargav_fdfs', email: 'x@example.test' })).status, 409);
  assert.equal((await signup(third, { handle: 'someone', email: 'bhargav@example.test' })).status, 409);

  // delete
  assert.equal((await other.post('/api/account', { confirm: 'nope' }, 'DELETE')).status, 400);
  assert.equal((await other.post('/api/account', { confirm: '@bhargav_fdfs' }, 'DELETE')).status, 200);
  assert.equal((await other.req('/u/bhargav_fdfs')).status, 404);
  assert.equal((await new Browser().post('/api/auth/signin', { login: 'bhargav_fdfs', password: 'new-password-1' })).status, 401);
});

test('account writes need sign-in and the same-origin header', async () => {
  const b = new Browser();
  assert.equal((await b.post('/api/account/profile', { displayName: 'x' }, 'PATCH')).status, 401);
  const res = await fetch(base + '/api/auth/signup', { method: 'POST', headers: { 'cf-access-jwt-assertion': auth.token, 'content-type': 'application/json' }, body: '{}' });
  assert.equal(res.status, 403);
});

test('public mode opens every page without an Access token; default stays closed', async () => {
  const { ownerAccess } = await import('../src/access.js');
  const express = (await import('express')).default;
  const pub = express().use(ownerAccess({ publicSite: true })).get('/x', (q, r) => r.send('ok'));
  const closed = express().use(ownerAccess({ publicSite: false })).get('/x', (q, r) => r.send('ok'));
  for (const [app, want] of [[pub, 200], [closed, 503]]) {
    const s = await new Promise(r => { const srv = app.listen(0, () => r(srv)); });
    assert.equal((await fetch(`http://127.0.0.1:${s.address().port}/x`)).status, want);
    s.close();
  }
  const page = await new Browser().req('/club/prabhas');
  assert.match(page.body, /portraits\/prabhas\.svg/); assert.doesNotMatch(page.body, /photos\/prabhas/);
});
