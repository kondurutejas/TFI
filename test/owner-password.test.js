import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import express from 'express';
import { passwordAccess } from '../src/owner-password.js';
import { hit } from '../src/ratelimit.js';

test('private gate checks origin, password, signed cookie and logout', async t => {
  const password = randomBytes(32).toString('base64url');
  const origin = 'https://example.test';
  const digest = createHash('sha256').update(password).digest('hex');
  const app = express().use(passwordAccess({ digest, secret: 'test', origin, hit })).use((req,res)=>res.send('private'));
  const server = app.listen(0,'127.0.0.1');
  await new Promise(resolve => server.once('listening',resolve));
  t.after(() => server.close());
  const base = 'http://127.0.0.1:' + server.address().port;
  const login = (password, site = origin) => fetch(base+'/_owner/login', {method:'POST', headers:{origin:site}, body:new URLSearchParams({password}), redirect:'manual'});
  assert.equal((await login(password,'https://other.test')).status,403);
  assert.equal((await login('bad')).status,401);
  const r = await login(password);
  assert.equal(r.status,303);
  const cookie = r.headers.get('set-cookie').split(';')[0];
  assert.match(r.headers.get('set-cookie'), /HttpOnly; Secure; SameSite=Lax/);
  for(const path of ['/','/api/me','/css/site.css','/og/home.png']) {
    assert.equal((await fetch(base+path)).status,401);
    assert.equal((await fetch(base+path,{headers:{cookie:cookie+'x'}})).status,401);
    assert.equal((await fetch(base+path,{headers:{cookie}})).status,200);
  }
  assert.match((await fetch(base+'/_owner/logout',{redirect:'manual'})).headers.get('set-cookie'),/1970/);
});
