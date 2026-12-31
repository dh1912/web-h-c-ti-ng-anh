import bcrypt from 'bcryptjs';
import { cleanupExpiredSessions, ensureSchema, getSql } from './_lib/db.js';
import {
  SESSION_COOKIE_NAME,
  applyCors,
  buildSessionCookie,
  json,
  parseCookies,
  readJsonBody,
} from './_lib/http.js';
import { checkRateLimit } from './_lib/rateLimit.js';
import {
  SESSION_MAX_AGE_SEC,
  createSessionToken,
  getAuthenticatedUser,
  hashToken,
} from './_lib/session.js';
import progressHandler from './progress.js';

const AUTH_MAX_BYTES = 64_000;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const RATE_LIMITS = {
  login: { key: 'auth:login', limit: 10, windowMs: 15 * 60 * 1000 },
  register: { key: 'auth:register', limit: 5, windowMs: 15 * 60 * 1000 },
};

function resolveAuthAction(req, url) {
  const pathMatch = url.pathname.match(/^\/api\/auth\/([^/]+)\/?$/);
  if (pathMatch?.[1]) {
    try {
      return decodeURIComponent(pathMatch[1]).trim().toLowerCase();
    } catch {
      return pathMatch[1].trim().toLowerCase();
    }
  }

  const queryParam = url.searchParams.get('action');
  if (typeof queryParam === 'string' && queryParam.trim()) {
    return queryParam.trim().toLowerCase();
  }

  const reqQueryAction = req?.query?.action;
  if (Array.isArray(reqQueryAction) && typeof reqQueryAction[0] === 'string') {
    return reqQueryAction[0].trim().toLowerCase();
  }
  if (typeof reqQueryAction === 'string' && reqQueryAction.trim()) {
    return reqQueryAction.trim().toLowerCase();
  }

  return '';
}

export default async function handler(req, res) {
  if (applyCors(req, res)) return;

  if (!['GET', 'POST', 'PUT', 'DELETE'].includes(req.method)) {
    return json(
      res,
      405,
      { error: 'Phương thức không được hỗ trợ.' },
      { Allow: 'GET, POST, PUT, DELETE, OPTIONS' },
    );
  }

  const url = new URL(req.url || '/api/auth', 'http://localhost');
  const action = resolveAuthAction(req, url);

  if (action === 'progress') {
    return progressHandler(req, res);
  }

  const sql = getSql();
  if (!sql) {
    return json(res, 503, { error: 'Máy chủ chưa cấu hình DATABASE_URL.' });
  }

  try {
    if (req.method === 'POST' && action === 'logout') {
      const token = parseCookies(req)[SESSION_COOKIE_NAME];
      if (token) {
        await ensureSchema(sql);
        await sql`DELETE FROM sessions WHERE token_hash = ${hashToken(token)}`;
      }
      return json(res, 200, { ok: true }, { 'Set-Cookie': buildSessionCookie('', 0, req) });
    }

    if (req.method === 'GET' && action === 'session') {
      const token = parseCookies(req)[SESSION_COOKIE_NAME];
      if (!token) {
        return json(res, 401, { error: 'Vui lòng đăng nhập.' });
      }
      await ensureSchema(sql);
      const user = await getAuthenticatedUser(req, sql);
      if (!user) {
        return json(
          res,
          401,
          { error: 'Phiên đăng nhập đã hết hạn.' },
          { 'Set-Cookie': buildSessionCookie('', 0, req) },
        );
      }
      return json(res, 200, { user: { name: user.name, email: user.email } });
    }

    if (req.method === 'POST' && (action === 'register' || action === 'login')) {
      const rate = checkRateLimit(req, RATE_LIMITS[action]);
      if (!rate.allowed) {
        return json(
          res,
          429,
          { error: 'Bạn thao tác quá nhiều lần. Vui lòng thử lại sau.' },
          { 'Retry-After': String(rate.retryAfterSec) },
        );
      }

      await ensureSchema(sql);
      await cleanupExpiredSessions(sql);

      const data = await readJsonBody(req, AUTH_MAX_BYTES);
      const email = typeof data?.email === 'string' ? data.email.trim().toLowerCase() : '';
      const password = typeof data?.password === 'string' ? data.password : '';

      if (
        !EMAIL_PATTERN.test(email) ||
        email.length > 254 ||
        password.length < 8 ||
        password.length > 128
      ) {
        return json(res, 400, { error: 'Email hoặc mật khẩu không hợp lệ.' });
      }

      let user;
      if (action === 'register') {
        const name = typeof data?.name === 'string' ? data.name.trim() : '';
        if (name.length < 2 || name.length > 60) {
          return json(res, 400, { error: 'Họ tên cần từ 2 đến 60 ký tự.' });
        }
        const passwordHash = await bcrypt.hash(password, 12);
        const rows = await sql`
          INSERT INTO users (name, email, password_hash)
          VALUES (${name}, ${email}, ${passwordHash})
          ON CONFLICT (email) DO NOTHING
          RETURNING id, name, email
        `;
        if (!rows.length) {
          return json(res, 409, { error: 'Địa chỉ email này đã được đăng ký.' });
        }
        user = rows[0];
      } else {
        const rows = await sql`
          SELECT id, name, email, password_hash
          FROM users
          WHERE email = ${email}
          LIMIT 1
        `;
        if (!rows.length || !(await bcrypt.compare(password, rows[0].password_hash))) {
          return json(res, 401, { error: 'Email hoặc mật khẩu không chính xác.' });
        }
        user = rows[0];
      }

      const token = createSessionToken();
      const expiresAt = new Date(Date.now() + SESSION_MAX_AGE_SEC * 1000).toISOString();
      await sql`
        INSERT INTO sessions (token_hash, user_id, expires_at)
        VALUES (${hashToken(token)}, ${user.id}, ${expiresAt})
      `;

      return json(
        res,
        200,
        { user: { name: user.name, email: user.email } },
        { 'Set-Cookie': buildSessionCookie(token, SESSION_MAX_AGE_SEC, req) },
      );
    }

    return json(res, 404, { error: 'API không tồn tại.' });
  } catch (error) {
    if (error?.code === 'TOO_LARGE' || error?.message === 'TOO_LARGE') {
      return json(res, 413, { error: 'Yêu cầu quá lớn.' });
    }
    if (error instanceof SyntaxError) {
      return json(res, 400, { error: 'JSON không hợp lệ.' });
    }
    console.error('Auth API error:', error);
    return json(res, 500, { error: 'Lỗi máy chủ. Vui lòng thử lại.' });
  }
}

export const config = { api: { bodyParser: { sizeLimit: '1mb' } } };