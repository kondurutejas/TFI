import test from 'node:test';
import assert from 'node:assert/strict';
import Database from 'libsql';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { freshStatements, migrate } from '../src/db.js';
import { sharedState } from '../src/shared.js';
import { createApp } from '../src/server.js';
import { identity } from './identity.js';

test('two function instances share limits, presence and immediate feed updates', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'tfi-functions-'));
  const connect = () => freshStatements(new Database(join(dir, 'test.db')));
  const a = connect(), b = connect();
  t.after(() => { a.close(); b.close(); rmSync(dir, { recursive: true }); });
  migrate(a);
  a.prepare('INSERT INTO fans VALUES (?, ?, ?)').run('existing', 'Fan', 1);
  migrate(b);
  assert.equal(b.prepare('SELECT count(*) AS n FROM fans').get().n, 1);
  const x = sharedState(a, 'test'), y = sharedState(b, 'test');
  assert.ok(x.hit('bucket', 1, 1000, 100).ok);
  assert.equal(y.hit('bucket', 1, 1000, 101).ok, false);
  assert.ok(y.hit('bucket', 1, 1000, 1100).ok);
  const auth = await identity();
  async function start(db) {
    const server = createApp(db, auth.options, 'test').listen(0, '127.0.0.1');
    await new Promise((resolve, reject) => server.once('listening', resolve).once('error', reject));
    t.after(() => server.close());
    return 'http://127.0.0.1:' + server.address().port;
  }
  const left = await start(a), right = await start(b);
  assert.equal((await fetch(left + '/css/site.css')).status, 401);
  const headers = { 'cf-access-jwt-assertion': auth.token, 'x-utfi': '1', 'content-type': 'application/json' };
  const feed = async () => (await fetch(right + '/api/messages?room=club:nani', { headers })).json();
  assert.equal((await feed()).messages.length, 0);
  assert.equal(x.online().total, 1);
  const post = await fetch(left + '/api/messages', { headers, method: 'POST', body: JSON.stringify({ room: 'club:nani', body: 'Hello fans' }) });
  assert.equal(post.status, 201);
  assert.equal((await feed()).messages[0].body, 'Hello fans');
});
