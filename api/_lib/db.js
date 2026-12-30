import { neon } from '@neondatabase/serverless';

const CLEANUP_INTERVAL_MS = 15 * 60 * 1000;

let cachedUrl = '';
let cachedSql = null;
const schemaPromises = new WeakMap();
let lastCleanupAt = 0;
let cleanupInFlight = false;

export function getSql() {
  const databaseUrl = process.env.DATABASE_URL?.trim() || '';
  if (!databaseUrl) return null;
  if (cachedSql && cachedUrl === databaseUrl) return cachedSql;
  cachedUrl = databaseUrl;
  cachedSql = neon(databaseUrl);
  return cachedSql;
}

export function ensureSchema(sql) {
  if (!sql) {
    return Promise.reject(new Error('DATABASE_URL is not configured.'));
  }

  let promise = schemaPromises.get(sql);
  if (!promise) {
    promise = (async () => {
      await sql`
        CREATE TABLE IF NOT EXISTS users (
          id BIGSERIAL PRIMARY KEY,
          name VARCHAR(60) NOT NULL,
          email VARCHAR(254) NOT NULL UNIQUE,
          password_hash TEXT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS sessions (
          token_hash CHAR(64) PRIMARY KEY,
          user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          expires_at TIMESTAMPTZ NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;
      await sql`
        CREATE INDEX IF NOT EXISTS sessions_expires_at_idx ON sessions (expires_at)
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS learning_progress (
          user_id BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
          progress JSONB NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;
    })().catch((error) => {
      schemaPromises.delete(sql);
      throw error;
    });
    schemaPromises.set(sql, promise);
  }

  return promise;
}

export async function cleanupExpiredSessions(sql, options = {}) {
  const { force = false, intervalMs = CLEANUP_INTERVAL_MS } = options;
  if (!sql || cleanupInFlight) return false;

  const now = Date.now();
  if (!force && now - lastCleanupAt < intervalMs) {
    return false;
  }

  cleanupInFlight = true;
  lastCleanupAt = now;
  try {
    await sql`DELETE FROM sessions WHERE expires_at <= NOW()`;
    return true;
  } catch (error) {
    console.warn('Expired session cleanup failed:', error?.message || error);
    return false;
  } finally {
    cleanupInFlight = false;
  }
}
