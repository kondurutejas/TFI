import { createApp, BASE_URL } from '../src/server.js';
import { openRemote } from '../src/db.js';

let app;
export default function handler(req, res) {
  try {
    if (!BASE_URL.startsWith('https://') || !process.env.STATE_SECRET)
      throw new Error('Missing configuration');
    app ??= createApp(openRemote(), { digest: process.env.OWNER_PASSWORD_HASH, publicSite: false }, process.env.STATE_SECRET);
  } catch (err) {
    console.error("TFI startup", err.code || err.name, { https: BASE_URL.startsWith("https://"), state: !!process.env.STATE_SECRET, remote: !!process.env.TURSO_DATABASE_URL });
    res.writeHead(503, { 'Cache-Control': 'private, no-store' });
    return res.end('Service unavailable.');
  }
  return app(req, res);
}
