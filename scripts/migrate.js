import { openDb, migrate } from '../src/db.js';
const db = openDb();
migrate(db, m => console.log(m));
console.log('migrations up to date');
