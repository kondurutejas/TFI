import { createRemoteJWKSet, jwtVerify } from 'jose';
import { hit as localHit } from './ratelimit.js';

export function ownerAccess({
  issuer = process.env.ACCESS_ISSUER,
  audience = process.env.ACCESS_AUDIENCE,
  subject = process.env.ACCESS_OWNER_SUB,
  keys,
  hit = localHit,
  publicSite = process.env.PUBLIC_SITE === '1',
} = {}) {
  // Public mode: the whole site is open to everyone. Only an explicit PUBLIC_SITE=1 turns the owner lock off.
  if (publicSite) return (req, res, next) => next();
  const configured = /^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(issuer) && audience && subject;
  if (configured) keys ??= createRemoteJWKSet(new URL('/cdn-cgi/access/certs', issuer), { timeoutDuration: 2500 });
  let cached, validUntil = 0;
  return async (req, res, next) => {
    const deny = () => {
      const limit = hit('access:' + req.ip, 60, 60_000);
      if (!limit.ok) return res.status(429).set('Retry-After', String(limit.retryAfter)).send('Please try again shortly.');
      return res.status(401).send('Sign in through the private site address to continue.');
    };
    if (!configured) return res.status(503).set('Retry-After', '60').send('Private access is unavailable.');
    const token = req.get('cf-access-jwt-assertion');
    if (!token) return deny();
    if (token === cached && Date.now() < validUntil) return next();
    const attempts = hit('access-verify:' + req.ip, 120, 60_000);
    if (!attempts.ok) return res.status(429).set('Retry-After', String(attempts.retryAfter)).send('Please try again shortly.');
    try {
      const { payload } = await jwtVerify(token, keys, { issuer, audience, algorithms: ['RS256'], requiredClaims: ['sub','exp','email'] });
      if (payload.type !== 'app' || payload.sub !== subject || !payload.email) return deny();
      cached = token;
      validUntil = Math.min(payload.exp * 1000, Date.now() + 30_000);
    } catch (err) {
      if (err.code === 'ERR_JWKS_TIMEOUT' || err instanceof TypeError) return res.status(503).set('Retry-After','5').send('Please try again shortly.');
      return deny();
    }
    next();
  };
}
