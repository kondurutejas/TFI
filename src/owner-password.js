import { createHash, timingSafeEqual } from 'node:crypto';
import { SignJWT, jwtVerify } from 'jose';
import express from 'express';

const cookie = '__Host-tfi-owner';
const lifetime = 12 * 60 * 60;
const form = `<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Private access · United TFI</title>
<body style="margin:0;background:#f3ead8;color:#251a14;display:grid;place-items:center;min-height:100svh">
<main style="width:min(84vw,350px);border-block:3px double;padding:2rem 0">
<div style="font:700 12px system-ui;letter-spacing:.18em;color:#93432b">UNITED TFI · PRIVATE</div>
<h1 style="font: bold 36px Georgia">Owner sign-in</h1>
<form action="/_owner/login" method="post">
<label style="font:16px system-ui">Private password
<input required type="password" name="password" autocomplete="current-password" autofocus
style="box-sizing:border-box;width:100%;padding:14px;margin:8px 0 16px;font-size:16px"></label>
<button style="width:100%;padding:14px;background:#813d29;color:white;border:none;font:600 16px system-ui;cursor:pointer">Open United TFI</button>
</form></main></body></html>`;

export function passwordAccess({ digest, secret, origin, hit }) {
  if (!/^[a-f0-9]{64}$/.test(digest) || !secret || !origin.startsWith('https://'))
    throw new Error('Invalid owner configuration');
  // The password is 256 random bits. Rotation also invalidates existing cookies.
  const key = createHash('sha256').update('owner-session:' + secret + ':' + digest).digest();
  const router = express.Router();
  const opts = { httpOnly: true, secure: true, sameSite: 'lax', path: '/' };
  router.post('/_owner/login', express.urlencoded({ extended: false, limit: '1kb' }), async (req, res) => {
    if (req.get('origin') !== origin) return res.sendStatus(403);
    const supplied = typeof req.body?.password === 'string' ? req.body.password : '';
    const actual = createHash('sha256').update(supplied).digest();
    if (!timingSafeEqual(actual, Buffer.from(digest, 'hex'))) {
      const limit = hit('owner-password:' + req.ip, 8, 60000);
      if (!limit.ok) return res.set('Retry-After', String(limit.retryAfter)).sendStatus(429);
      return res.status(401).send(form.replace('<form ', '<p>Incorrect password. Try again.</p><form '));
    }
    const token = await new SignJWT({}).setSubject('owner').setAudience(origin).setIssuedAt()
      .setExpirationTime('12h').setProtectedHeader({ alg: 'HS256' }).sign(key);
    res.cookie(cookie, token, { ...opts, maxAge: lifetime * 1000 }).redirect(303, '/');
  });
  router.get('/_owner/logout', (_req, res) => res.clearCookie(cookie, opts).redirect(303, '/'));
  router.use(async (req, res, next) => {
    const token = /(?:^|;\s*)__Host-tfi-owner=([\w.-]+)/.exec(req.headers.cookie || '')?.[1];
    if (token) {
      try {
        await jwtVerify(token, key, { algorithms: ['HS256'], audience: origin, subject: 'owner', requiredClaims: ['exp'] });
        return next();
      } catch { /* expired or invalid */ }
    }
    if (req.method === 'GET' && req.accepts('html')) return res.status(401).send(form);
    res.sendStatus(401);
  });
  return router;
}
