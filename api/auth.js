import { neon } from '@neondatabase/serverless';
import bcrypt from 'bcryptjs';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

const COOKIE = 'lingua_session';
const SESSION_DAYS = 30;

function json(res, status, body, headers = {}) {
  res.statusCode = status;
  if (typeof res.status === 'function') res.status(status);
  res.setHeader('Cache-Control', 'no-store');
  for (const [key, value] of Object.entries(headers)) res.setHeader(key, value);
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
}

async function bodyOf(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  let raw = '';
  for await (const chunk of req) { raw += chunk; if (raw.length > 20_000) throw new Error('TOO_LARGE'); }
  return raw ? JSON.parse(raw) : {};
}

function cookies(req) {
  return Object.fromEntries((req.headers.cookie || '').split(';').map((part) => { const index = part.indexOf('='); return index < 0 ? [] : [part.slice(0, index).trim(), part.slice(index + 1).trim()]; }).filter(([key, value]) => key && value));
}

const cookieOptions = (maxAge) => `${COOKIE}=; Path=/; HttpOnly; ${process.env.NODE_ENV === 'production' ? 'Secure; ' : ''}SameSite=Lax; Max-Age=${maxAge}`;
const hashToken = (token) => createHash('sha256').update(token).digest('hex');

async function ensureSchema(sql) {
  await sql`CREATE TABLE IF NOT EXISTS users (id BIGSERIAL PRIMARY KEY, name VARCHAR(60) NOT NULL, email VARCHAR(254) NOT NULL UNIQUE, password_hash TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`;
  await sql`CREATE TABLE IF NOT EXISTS sessions (token_hash CHAR(64) PRIMARY KEY, user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at TIMESTAMPTZ NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`;
  await sql`CREATE INDEX IF NOT EXISTS sessions_expires_at_idx ON sessions (expires_at)`;
  await sql`CREATE TABLE IF NOT EXISTS learning_progress (user_id BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, progress JSONB NOT NULL, updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`;
}

export default async function handler(req, res) {
  if (!['GET', 'POST', 'PUT', 'DELETE'].includes(req.method)) return json(res, 405, { error: 'Phương thức không được hỗ trợ.' }, { Allow: 'GET, POST, PUT, DELETE' });
  if (!process.env.DATABASE_URL) return json(res, 503, { error: 'Máy chủ chưa cấu hình DATABASE_URL.' });
  try {
    const sql = neon(process.env.DATABASE_URL);
    await ensureSchema(sql);
    const url = new URL(req.url, 'http://localhost');
    const action = url.searchParams.get('action');
    const data = req.method === 'GET' ? {} : await bodyOf(req);

    if (req.method === 'POST' && (action === 'register' || action === 'login')) {
      const email = typeof data.email === 'string' ? data.email.trim().toLowerCase() : '';
      const password = typeof data.password === 'string' ? data.password : '';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || password.length < 8 || password.length > 128) return json(res, 400, { error: 'Email hoặc mật khẩu không hợp lệ.' });
      let user;
      if (action === 'register') {
        const name = typeof data.name === 'string' ? data.name.trim() : '';
        if (name.length < 2 || name.length > 60) return json(res, 400, { error: 'Họ tên cần từ 2 đến 60 ký tự.' });
        const rows = await sql`INSERT INTO users (name, email, password_hash) VALUES (${name}, ${email}, ${await bcrypt.hash(password, 12)}) ON CONFLICT (email) DO NOTHING RETURNING id, name, email`;
        if (!rows.length) return json(res, 409, { error: 'Adresa email này đã được đăng ký.' });
        user = rows[0];
      } else {
        const rows = await sql`SELECT id, name, email, password_hash FROM users WHERE email = ${email} LIMIT 1`;
        if (!rows.length || !await bcrypt.compare(password, rows[0].password_hash)) return json(res, 401, { error: 'Email hoặc mật khẩu không chính xác.' });
        user = rows[0];
      }
      const token = randomBytes(32).toString('base64url');
      await sql`INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (${hashToken(token)}, ${user.id}, ${new Date(Date.now() + SESSION_DAYS * 86400000).toISOString()})`;
      return json(res, 200, { user: { name: user.name, email: user.email } }, { 'Set-Cookie': `${COOKIE}=${token}; Path=/; HttpOnly; ${process.env.NODE_ENV === 'production' ? 'Secure; ' : ''}SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}` });
    }

    const token = cookies(req)[COOKIE];
    if (req.method === 'POST' && action === 'logout') {
      if (token) await sql`DELETE FROM sessions WHERE token_hash = ${hashToken(token)}`;
      return json(res, 200, { ok: true }, { 'Set-Cookie': cookieOptions(0) });
    }
    if (!token) return json(res, 401, { error: 'Vui lòng đăng nhập.' });
    const session = await sql`SELECT users.id, users.name, users.email FROM sessions JOIN users ON users.id = sessions.user_id WHERE sessions.token_hash = ${hashToken(token)} AND sessions.expires_at > NOW() LIMIT 1`;
    if (!session.length) return json(res, 401, { error: 'Phiên đăng nhập đã hết hạn.' }, { 'Set-Cookie': cookieOptions(0) });
    const user = session[0];
    if (req.method === 'GET' && action === 'session') return json(res, 200, { user: { name: user.name, email: user.email } });
    if (action === 'progress' && req.method === 'GET') {
      const rows = await sql`SELECT progress FROM learning_progress WHERE user_id = ${user.id} LIMIT 1`;
      return json(res, 200, { progress: rows[0]?.progress ?? null });
    }
    if (action === 'progress' && req.method === 'PUT') {
      const progress = data.progress;
      if (!progress || typeof progress !== 'object' || Array.isArray(progress) || JSON.stringify(progress).length > 1_000_000) return json(res, 400, { error: 'Dữ liệu tiến độ không hợp lệ.' });
      await sql`INSERT INTO learning_progress (user_id, progress, updated_at) VALUES (${user.id}, ${JSON.stringify(progress)}::jsonb, NOW()) ON CONFLICT (user_id) DO UPDATE SET progress = EXCLUDED.progress, updated_at = NOW()`;
      return json(res, 200, { ok: true });
    }
    return json(res, 404, { error: 'API không tồn tại.' });
  } catch (error) {
    if (error.message === 'TOO_LARGE') return json(res, 413, { error: 'Yêu cầu quá lớn.' });
    if (error instanceof SyntaxError) return json(res, 400, { error: 'JSON không hợp lệ.' });
    console.error('Auth API error:', error);
    return json(res, 500, { error: 'Lỗi máy chủ. Vui lòng thử lại.' });
  }
}

export const config = { api: { bodyParser: { sizeLimit: '1mb' } } };