// Run with npm run test:capacity. The child only listens on loopback and owns a disposable DB.
import { fork } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

async function serveFixture(file) {
  const { createApp } = await import('../src/server.js');
  const { openDb } = await import('../src/db.js');
  const { identity } = await import('./identity.js');
  const auth = await identity();
  const db = openDb(file);
  const app = createApp(db, auth.options);
  db.prepare('INSERT INTO fans VALUES (?, ?, ?)').run('fixture', 'MatineeFan', Date.now());
  const insert = db.prepare('INSERT INTO messages (room, fan_id, alias, body, created_at) VALUES (?, ?, ?, ?, ?)');
  db.exec('BEGIN');
  for (const room of ['club:nani', 'adda:cinema-adda']) {
    for (let i = 0; i < 200; i++) insert.run(room, 'fixture', 'MatineeFan', 'Telugu cinema discussion ' + i, Date.now());
  }
  db.exec('COMMIT');
  const server = app.listen(0, '127.0.0.1', () => process.send({ port: server.address().port, token: auth.token }));
  process.on('disconnect', () => server.close(() => { db.close(); process.exit(); }));
}

async function measure({ port, token }, clients, seconds) {
  const paths = ['/', '/clubs', '/club/nani', '/api/messages?room=club:nani', '/api/poll',
    '/fight', '/adda/cinema-adda', '/api/messages?room=adda:cinema-adda'];
  const latency = [], counts = { ownerOK: 0, denied: 0, overloaded: 0, unexpected: 0 };
  const start = performance.now();
  let sequence = 0;
  await Promise.all(Array.from({ length: clients }, async () => {
    while (performance.now() - start < seconds * 1000) {
      const index = sequence++;
      const owner = index % 5 !== 0;
      const before = performance.now();
      try {
        const res = await fetch('http://127.0.0.1:' + port + paths[index % paths.length], {
          headers: owner ? { 'cf-access-jwt-assertion': token } : {},
          signal: AbortSignal.timeout(10000),
        });
        await res.arrayBuffer();
        if (res.status === 503 && res.headers.has('retry-after')) counts.overloaded++;
        else if (owner && res.status === 200) counts.ownerOK++;
        else if (!owner && [401, 429].includes(res.status)) counts.denied++;
        else counts.unexpected++;
      } catch { counts.unexpected++; }
      latency.push(performance.now() - before);
    }
  }));
  const rps = Math.round(sequence * 1000 / (performance.now() - start));
  latency.sort((a, b) => a - b);
  const percentile = fraction => Number(latency[Math.floor(sequence * fraction)].toFixed(1));
  return { clients, seconds, rps, p50ms: percentile(.5), p95ms: percentile(.95), ...counts };
}

if (process.send && process.argv[2]) {
  await serveFixture(process.argv[2]);
} else {
  const dir = mkdtempSync(path.join(tmpdir(), 'utfi-capacity-'));
  const child = fork(fileURLToPath(import.meta.url), [path.join(dir, 'test.db')], { env: { ...process.env, NODE_ENV: 'production' } });
  const ended = once(child, 'exit');
  try {
    const [fixture] = await Promise.race([once(child, 'message'), ended.then(() => { throw new Error('Test server exited'); })]);
    for (const clients of [1, 8, 32, 48, 64, 4, 96, 4]) {
      const result = await measure(fixture, clients, clients >= 48 ? 10 : 3);
      console.log(result);
      if (result.unexpected || (clients === 4 && result.overloaded)) process.exitCode = 1;
    }
  } finally {
    if (child.connected) child.disconnect();
    await ended;
    rmSync(dir, { recursive: true, force: true });
  }
}
