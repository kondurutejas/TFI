import { generateKeyPair, SignJWT } from 'jose';

// Ephemeral credentials for the isolated test origin.
export async function identity() {
  const { publicKey, privateKey } = await generateKeyPair('RS256');
  const options = { issuer: 'https://test.cloudflareaccess.com', audience: 'local-app', subject: 'local-owner', keys: publicKey };
  const sign = (sub, exp = '1h') => new SignJWT({ type: 'app', email: sub + '@example.test' })
    .setProtectedHeader({ alg: 'RS256' }).setIssuer(options.issuer).setAudience(options.audience)
    .setSubject(sub).setExpirationTime(exp).sign(privateKey);
  return { options, token: await sign(options.subject), sign };
}
