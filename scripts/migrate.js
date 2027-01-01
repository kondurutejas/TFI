import { openDb, openRemote, migrate } from '../src/db.js';
const db = process.argv.includes('--remote') ? openRemote() : openDb();
try { migrate(db, m => console.log(m)); } finally { db.close(); }
console.log('migrations up to date');
