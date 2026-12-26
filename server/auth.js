// Verifies a Clerk session token. Anything missing or wrong means "not signed in".
import { createRemoteJWKSet, jwtVerify } from 'jose';

export function clerkAuth({ issuer, origin, keys }) {
  if (!issuer || !origin) throw new Error('CLERK_ISSUER and APP_ORIGIN must be set');
  const jwks = keys || createRemoteJWKSet(new URL('/.well-known/jwks.json', issuer));
  return async (request) => {
    const match = /^Bearer (\S+)$/.exec(request.headers.get('authorization') || '');
    if (!match) return null;
    try {
      const { payload } = await jwtVerify(match[1], jwks, { issuer, algorithms: ['RS256'], requiredClaims: ['exp', 'sub'] });
      // azp is the site the token was issued to; refuse tokens made for another site.
      if (payload.azp !== origin) return null;
      // "email" is a custom claim set in Clerk: {"email": "{{user.primary_email_address}}"}
      return typeof payload.email === 'string' ? { email: payload.email.toLowerCase() } : null;
    } catch {
      return null;
    }
  };
}
