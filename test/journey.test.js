// End-to-end API tests with two independent fan sessions (separate cookie jars).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import { identity } from './identity.js';
import fs from 'node:fs';
import path from 'node:path';

process.env.MOD_TOKEN = 'test-mod-token';
const { createApp } = await import('../src/server.js');
const { openDb } = await import('../src/db.js');
const { resetLimits } = await import('../src/ratelimit.js');
const { HERO_BY_SLUG, DIRECTORY } = await import('../src/data/heroes.js');

let server, base, dir, auth;
before(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'utfi-'));
  auth = await identity();
  const app = createApp(openDb(path.join(dir, 'test.db')), auth.options);
  await new Promise(r => { server = app.listen(0, r); });
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => { server.close(); fs.rmSync(dir, { recursive: true, force: true }); });

class Fan {
  cookie = '';
  async req(p, { method = 'GET', json, headers = {} } = {}) {
    const h = { 'cf-access-jwt-assertion': auth.token, ...headers };
    if (this.cookie) h.cookie = this.cookie;
    if (method !== 'GET') { h['x-utfi'] = h['x-utfi'] ?? '1'; }
    if (json !== undefined) h['content-type'] = 'application/json';
    const res = await fetch(base + p, { method, headers: h, body: json !== undefined ? JSON.stringify(json) : undefined, redirect: 'manual' });
    const sc = res.headers.get('set-cookie');
    if (sc) this.cookie = sc.split(';')[0];
    const text = await res.text();
    let body; try { body = JSON.parse(text); } catch { body = text; }
    return { status: res.status, body, headers: res.headers };
  }
  post(room, body, extra = {}) { return this.req('/api/messages', { method: 'POST', json: { room, body, ...extra } }); }
  list(room) { return this.req(`/api/messages?room=${encodeURIComponent(room)}`); }
}
const pause = (ms) => new Promise(r => setTimeout(r, ms));

test('club: Telugu message from fan A is visible to fan B; ownership enforced', async () => {
  resetLimits();
  const a = new Fan(), b = new Fan();
  const telugu = 'జెర్సీ రైల్వే స్టేషన్ సీన్ — ఆ అరుపు ఇంకా గుర్తుంది. Goosebumps every time.';
  const r = await a.post('club:nani', telugu);
  assert.equal(r.status, 201);
  assert.match(a.cookie, /^utfi_sid=/);
  const setCookie = r.headers.get('set-cookie');
  assert.match(setCookie, /HttpOnly/i); assert.match(setCookie, /SameSite=Lax/i);

  const seenByB = await b.list('club:nani');
  const m = seenByB.body.messages.find(x => x.id === r.body.id);
  assert.equal(m.body, telugu);
  assert.equal(m.mine, false);
  assert.equal((await a.list('club:nani')).body.messages.find(x => x.id === r.body.id).mine, true);

  // B replies, A sees the reply threaded
  const reply = await b.post('club:nani', 'Nani anna performance ki whistle kottalsinde.', { parentId: r.body.id });
  assert.equal(reply.status, 201);
  const thread = (await a.list('club:nani')).body.messages;
  assert.equal(thread.find(x => x.id === reply.body.id).parentId, r.body.id);

  // B can't delete A's message; A can
  assert.equal((await b.req(`/api/messages/${r.body.id}`, { method: 'DELETE' })).status, 403);
  assert.equal((await new Fan().req(`/api/messages/${r.body.id}`, { method: 'DELETE' })).status, 403);
  assert.equal((await a.req(`/api/messages/${r.body.id}`, { method: 'DELETE' })).status, 200);
  const after = (await b.list('club:nani')).body.messages;
  const tomb = after.find(x => x.id === r.body.id);
  assert.equal(tomb.removed, 'author'); assert.equal(tomb.body, null); // reply keeps a tombstone parent
  assert.ok(after.find(x => x.id === reply.body.id));

  // other clubs have separate history
  assert.equal((await b.list('club:prabhas')).body.messages.length, 0);
});

test('rivalry: canonical URL, corners, shared history, topic isolation', async () => {
  resetLimits();
  const r1 = await new Fan().req('/fight/ram-charan-vs-jr-ntr/entry-scene');
  assert.equal(r1.status, 301);
  assert.equal(r1.headers.get('location'), '/fight/jr-ntr-vs-ram-charan/entry-scene');
  const go = await new Fan().req('/fight/go?a=ram-charan&b=jr-ntr&topic=entry-scene');
  assert.equal(go.headers.get('location'), '/fight/jr-ntr-vs-ram-charan/entry-scene');

  const page = await new Fan().req('/fight/jr-ntr-vs-ram-charan/entry-scene');
  assert.equal(page.status, 200);
  assert.match(page.body, /<title>Jr NTR vs\. Ram Charan · #EntryScene — Interval Fight Club<\/title>/);
  assert.match(page.body, /og:title" content="Jr NTR vs\. Ram Charan · #EntryScene/);
  assert.match(page.body, /og:image" content="[^"]+\/og\/fight\/jr-ntr-vs-ram-charan\/entry-scene\.png"/);
  assert.match(page.body, /data-copy="[^"]+\/fight\/jr-ntr-vs-ram-charan\/entry-scene"/);
  assert.match(page.body, /Copy link/);

  const room = 'fight:jr-ntr~ram-charan:entry-scene';
  const a = new Fan(), b = new Fan();
  assert.equal((await a.post(room, 'No corner')).status, 400);
  assert.equal((await a.post(room, 'Wrong corner', { side: 'prabhas' })).status, 400);
  assert.equal((await a.post('fight:ram-charan~jr-ntr:entry-scene', 'unsorted key', { side: 'jr-ntr' })).status, 400);
  const p1 = await a.post(room, 'Bheem with the tigers. Done.', { side: 'jr-ntr' });
  await pause(3100);
  const p2 = await b.post(room, 'Ram’s police entry in the crowd though!', { side: 'ram-charan', parentId: p1.body.id });
  assert.equal(p1.status, 201); assert.equal(p2.status, 201);
  const seen = (await new Fan().list(room)).body.messages;
  assert.deepEqual(seen.map(m => m.side), ['jr-ntr', 'ram-charan']);

  assert.equal((await a.list('fight:jr-ntr~ram-charan:interval-bang')).body.messages.length, 0);
  assert.equal((await a.list('fight:jr-ntr~prabhas:entry-scene')).body.messages.length, 0);
  assert.equal((await a.post('club:nani', 'side in club', { side: 'nani' })).status, 400);
});

test('validation and rate limiting', async () => {
  resetLimits();
  const a = new Fan();
  assert.equal((await a.list('club:not-a-hero')).status, 404);
  assert.equal((await a.post('club:nani', '')).status, 400);
  assert.equal((await a.post('club:nani', 'x'.repeat(501))).status, 400);
  assert.equal((await a.post('club:nani', 'క'.repeat(500))).status, 201); // 500 Telugu chars OK
  const fast = await a.post('club:nani', 'too fast');
  assert.equal(fast.status, 429);
  assert.ok(Number(fast.headers.get('retry-after')) >= 1);
});

test('same-origin protections on writes', async () => {
  resetLimits();
  const a = new Fan();
  assert.equal((await a.req('/api/messages', { method: 'POST', json: { room: 'club:nani', body: 'hi' }, headers: { 'x-utfi': '' } })).status, 403);
  assert.equal((await a.req('/api/messages', { method: 'POST', json: { room: 'club:nani', body: 'hi' }, headers: { origin: 'https://evil.example' } })).status, 403);
  assert.equal((await a.req('/api/messages', { method: 'POST', json: { room: 'club:nani', body: 'hi' }, headers: { 'sec-fetch-site': 'cross-site' } })).status, 403);
});

test('reporting and moderator review', async () => {
  resetLimits();
  const author = new Fan(), reporter = new Fan(), mod = new Fan();
  const m = await author.post('adda:cinema-adda', 'Some rude take');
  assert.equal((await author.req(`/api/messages/${m.body.id}/report`, { method: 'POST', json: { reason: 'x' } })).status, 400);
  assert.equal((await reporter.req(`/api/messages/${m.body.id}/report`, { method: 'POST', json: { reason: 'Personal attack or harassment' } })).status, 200);
  assert.equal((await mod.req('/api/mod/reports')).status, 401);
  assert.equal((await mod.req('/api/mod/reports', { headers: { authorization: 'Bearer wrong-mod-token' } })).status, 401);
  const q = await mod.req('/api/mod/reports', { headers: { authorization: 'Bearer test-mod-token' } });
  assert.equal(q.body.reports[0].message_id, m.body.id);
  assert.equal((await mod.req(`/api/mod/messages/${m.body.id}`, { method: 'POST', json: { action: 'hide' }, headers: { authorization: 'Bearer test-mod-token' } })).status, 200);
  assert.equal((await reporter.list('adda:cinema-adda')).body.messages.find(x => x.id === m.body.id), undefined);
  assert.equal((await mod.req('/api/mod/reports', { headers: { authorization: 'Bearer test-mod-token' } })).body.reports.length, 0);
});

test('owner stats: token only, counts only, online-now sees recent visitors', async () => {
  resetLimits();
  const visitor = new Fan(), mod = new Fan();
  await visitor.post('adda:cinema-adda', 'Counting myself in');
  assert.equal((await mod.req('/api/mod/stats')).status, 401);
  assert.equal((await mod.req('/api/mod/stats', { headers: { authorization: 'Bearer wrong-mod-token' } })).status, 401);
  const s = await mod.req('/api/mod/stats', { headers: { authorization: 'Bearer test-mod-token' } });
  assert.equal(s.status, 200);
  assert.ok(s.body.online.total >= 1);
  assert.ok(s.body.activity.posts >= 1 && s.body.activity.posts24h >= 1);
  for (const k of ['accounts', 'signedIn', 'signupsPerDay', 'topRooms24h', 'recentSignups']) assert.ok(k in s.body, k);
  assert.doesNotMatch(JSON.stringify(s.body), /@example|password_hash|scrypt\$|"email"|fan_id|sub"/); // no private data
});

test('daily poll: one vote per fan, changeable, real totals', async () => {
  resetLimits();
  const a = new Fan(), b = new Fan();
  const p = (await a.req('/api/poll')).body;
  assert.deepEqual(p.counts, [0, 0]);
  let s = (await a.req('/api/poll', { method: 'POST', json: { key: p.key, choice: 0 } })).body;
  s = (await a.req('/api/poll', { method: 'POST', json: { key: p.key, choice: 0 } })).body;
  assert.deepEqual(s.counts, [1, 0]);
  s = (await a.req('/api/poll', { method: 'POST', json: { key: p.key, choice: 1 } })).body;
  assert.deepEqual(s.counts, [0, 1]); assert.equal(s.mine, 1);
  s = (await b.req('/api/poll', { method: 'POST', json: { key: p.key, choice: 1 } })).body;
  assert.deepEqual(s.counts, [0, 2]);
  assert.equal((await b.req('/api/poll', { method: 'POST', json: { key: 'stale', choice: 1 } })).status, 409);
  assert.equal((await b.req('/api/poll', { method: 'POST', json: { key: p.key, choice: 7 } })).status, 400);
});

test('pages: clubs, directory text-only, metadata, privacy', async () => {
  const f = new Fan();
  const club = await f.req('/club/nani');
  assert.match(club.body, /What makes the railway station scene in Jersey land so powerfully\?/);
  assert.match(club.body, /href="\/fight\?a=nani"/);
  assert.match(club.body, /<title>Nani Fan Club — United TFI<\/title>/);
  assert.match(club.body, /name="robots" content="noindex/);
  const home = await f.req('/');
  assert.match(home.body, /<h1 id="title">United TFI<\/h1>/);
  assert.match(home.body, /TFI Baagundali\./);
  for (const h of ['allu-arjun', 'pawan-kalyan', 'mahesh-babu', 'jr-ntr', 'nani', 'prabhas', 'ram-charan', 'vijay-deverakonda', 'ravi-teja']) {
    const img = await f.req(`/portraits/${h}.svg`);
    assert.equal(img.status, 200, h); assert.equal(img.headers.get('content-type').split(';')[0], 'image/svg+xml');
  }
  const dir = await f.req('/clubs');
  const more = dir.body.split('id="more-heroes"')[1].split('</ul>')[0];
  assert.doesNotMatch(more, /<img/);
  for (const h of DIRECTORY) { assert.match(more, new RegExp(`/club/${h.slug}"`)); assert.equal((await f.req(`/portraits/${h.slug}.svg`)).status, 404); }
  const dclub = await f.req('/club/chiranjeevi');
  assert.equal(dclub.status, 200); assert.doesNotMatch(dclub.body, /portraits\/chiranjeevi/);
  assert.ok(HERO_BY_SLUG.size === 9 + DIRECTORY.length);
  const og = await f.req('/og/club/nani.png');
  assert.equal(og.headers.get('content-type'), 'image/png');
  const priv = await f.req('/guidelines');
  assert.match(priv.body, /Challenge the take\. Respect the fan\./);
  assert.match(priv.body, /clear your cookies/);
});

test('XSS: message bodies are returned as data, never markup in pages', async () => {
  resetLimits();
  const a = new Fan();
  const evil = '<img src=x onerror=alert(1)>';
  await a.post('club:prabhas', evil);
  const list = (await a.list('club:prabhas')).body.messages;
  assert.equal(list.at(-1).body, evil); // client renders via textContent
  const ali = await a.req('/api/me', { method: 'POST', json: { alias: '<script>' } });
  assert.equal(ali.status, 400);
});

test('private origin covers pages, APIs, previews, assets and unknown paths', async () => {
  const other = await auth.sign('second-person');
  for (const url of ['/', '/club/nani', '/mod', '/og/home.png', '/api/poll', '/portraits/photos/nani.webp', '/js/site.js', '/missing']) {
    for (const token of ['', other]) {
      const response = await fetch(base + url, {headers: {'cf-access-jwt-assertion': token}});
      assert.equal(response.status, 401);
      assert.match(response.headers.get('cache-control'), /no-store/);
      assert.doesNotMatch(await response.text(), /United TFI|Nani|<html/i);
    }
  }
  for (const token of [await auth.sign(auth.options.subject, 1), 'invalid']) {
    assert.equal((await fetch(base, {headers: {'cf-access-jwt-assertion': token}})).status, 401);
  }
});
test('concurrent delivery of one draft creates a single post', async () => {
  resetLimits();
  const fan = new Fan();
  const send = () => fan.post('club:nani', 'One print only', {requestId: '5cf66c13-8f40-49ff-9092-ed9e93baad67'});
  const replies = await Promise.all([send(), send()]);
  assert.deepEqual(replies.map(r => r.status).sort(), [200, 201]);
  assert.equal(replies[0].body.id, replies[1].body.id);
});

test('missing access configuration closes private routes and leaves health probe available', async () => {
  const db = openDb(':memory:');
  const app = createApp(db, { subject: '' });
  const listener = await new Promise(resolve => {
    const local = app.listen(0, '127.0.0.1', () => resolve(local));
  });
  const url = 'http://127.0.0.1:' + listener.address().port;
  try {
    for (const path of ['/', '/api/messages', '/portraits/photos/nani.webp']) {
      const response = await fetch(url + path);
      assert.equal(response.status, 503);
      assert.equal(await response.text(), 'Private access is unavailable.');
    }
    assert.equal(await (await fetch(url + '/healthz')).text(), 'ok');
  } finally {
    await new Promise(resolve => listener.close(resolve));
    db.close();
  }
});

test('busy preview renderer sheds competing work and accepts a retry', async () => {
  resetLimits();
  const fan = new Fan();
  const urls = ['/og/home.png', '/og/club/prabhas.png'];
  const results = await Promise.all(urls.map(url => fan.req(url)));
  assert.deepEqual(results.map(r => r.status).sort(), [200, 503]);
  const busy = results.findIndex(r => r.status === 503);
  assert.ok(results[busy].headers.get('retry-after'));
  assert.equal((await fan.req(urls[busy])).status, 200);
});
