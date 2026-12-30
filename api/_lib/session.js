import { createHash, randomBytes } from 'node:crypto';
import { SESSION_COOKIE_NAME, parseCookies } from './http.js';

export { SESSION_COOKIE_NAME };

export const SESSION_DAYS = 30;
export const SESSION_MAX_AGE_SEC = SESSION_DAYS * 86_400;

export function hashToken(token) {
  return createHash('sha256').update(String(token)).digest('hex');
}

export function createSessionToken() {
  return randomBytes(32).toString('base64url');
}

export async function getAuthenticatedUser(req, sql) {
  if (!sql) return null;

  const token = parseCookies(req)[SESSION_COOKIE_NAME];
  if (!token || typeof token !== 'string' || token.length > 512) {
    return null;
  }

  const rows = await sql`
    SELECT users.id, users.name, users.email
    FROM sessions
    JOIN users ON users.id = sessions.user_id
    WHERE sessions.token_hash = ${hashToken(token)}
      AND sessions.expires_at > NOW()
    LIMIT 1
  `;

  return rows[0] || null;
}
