import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIGRATIONS_DIR = path.join(root, 'migrations');

/** With no arguments, opens Turso when TURSO_DATABASE_URL is set and a plain SQLite file otherwise. */
export function openDb(file) {
  const url = process.env.TURSO_DATABASE_URL;
  if (file === undefined && url) return openTurso(url, process.env.TURSO_AUTH_TOKEN);
  // Render's free disk is wiped on every restart: refuse to start rather than quietly lose fans' posts.
  if (file === undefined && process.env.RENDER) throw new Error('Set TURSO_DATABASE_URL and TURSO_AUTH_TOKEN: this host does not keep files.');
  file ??= process.env.DATABASE_PATH || path.join(root, 'data', 'united-tfi.db');
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 100;');
  return db;
}

/** Turso holds the real data. Reads come from a local copy; writes go to Turso first, so a wiped disk loses nothing. */
function openTurso(syncUrl, authToken) {
  if (!authToken) throw new Error('TURSO_AUTH_TOKEN is missing.');
  const Database = createRequire(import.meta.url)('libsql'); // same calls as node:sqlite; loaded only when used
  const replica = process.env.DATABASE_PATH || path.join(root, 'data', 'replica.db');
  fs.mkdirSync(path.dirname(replica), { recursive: true });
  const db = new Database(replica, { syncUrl, authToken, syncPeriod: 60 }); // seconds; catches writes made during a deploy
  db.sync();
  return freshStatements(db);
}

/** libsql statements prepared before BEGIN don't join that transaction on a remote database, so prepare at each use. */
export function freshStatements(db) {
  return {
    prepare: (sql) => ({
      get: (...a) => db.prepare(sql).get(...a),
      all: (...a) => db.prepare(sql).all(...a),
      run: (...a) => db.prepare(sql).run(...a),
    }),
    exec(sql) {
      try { db.exec(sql); }
      catch (e) {
        // a failed write already ended the transaction on the server; don't let ROLLBACK hide the real error
        if (sql !== 'ROLLBACK' || !/no transaction is active/.test(e.message)) throw e;
      }
    },
    close: () => db.close(),
  };
}

/** Applies pending .sql files in migrations/ in filename order, each in a transaction. */
export function migrate(db, log = () => {}) {
  db.exec('CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at INTEGER NOT NULL)');
  const done = new Set(db.prepare('SELECT name FROM schema_migrations').all().map(r => r.name));
  const files = fs.readdirSync(MIGRATIONS_DIR).filter(f => f.endsWith('.sql')).sort();
  for (const f of files) {
    if (done.has(f)) continue;
    const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, f), 'utf8');
    db.exec('BEGIN');
    try {
      db.exec(sql);
      db.prepare('INSERT INTO schema_migrations (name, applied_at) VALUES (?, ?)').run(f, Date.now());
      db.exec('COMMIT');
      log(`applied ${f}`);
    } catch (e) {
      db.exec('ROLLBACK');
      throw new Error(`Migration ${f} failed: ${e.message}`);
    }
  }
}

// Functions share the primary directly. Never open a local replica on Vercel.
export function openRemote() {
  const { TURSO_DATABASE_URL: url, TURSO_AUTH_TOKEN: authToken } = process.env;
  if (!/^libsql:\/\/[a-z0-9.-]+\/?$/i.test(url) || !authToken)
    throw new Error('A remote Turso URL and token are required.');
  const Database = createRequire(import.meta.url)('libsql');
  return freshStatements(new Database(url, { authToken }));
}
