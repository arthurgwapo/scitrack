// Cloudflare Pages Function for /api/*. Settings come from Cloudflare, never from the repo.
import { neon } from '@neondatabase/serverless';
import { handle } from '../../server/api.js';
import { clerkAuth } from '../../server/auth.js';

let authenticate;

export async function onRequest({ request, env }) {
  try {
    authenticate ||= clerkAuth({ issuer: env.CLERK_ISSUER, origin: env.APP_ORIGIN });
    const sql = neon(env.DATABASE_URL);
    return await handle(request, { db: (text, params) => sql.query(text, params), authenticate });
  } catch (error) {
    console.error(error);
    return Response.json({ error: 'Something went wrong on the server.' }, { status: 500 });
  }
}
