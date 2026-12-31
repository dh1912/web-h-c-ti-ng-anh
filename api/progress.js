import { ensureSchema, getSql } from './_lib/db.js';
import {
  SESSION_COOKIE_NAME,
  applyCors,
  buildSessionCookie,
  json,
  parseCookies,
  readJsonBody,
} from './_lib/http.js';
import { getAuthenticatedUser } from './_lib/session.js';

const PROGRESS_MAX_BYTES = 1_000_000;

export default async function handler(req, res) {
  if (applyCors(req, res)) return;

  if (req.method !== 'GET' && req.method !== 'PUT') {
    return json(
      res,
      405,
      { error: 'Phương thức không được hỗ trợ.' },
      { Allow: 'GET, PUT, OPTIONS' },
    );
  }

  const sql = getSql();
  if (!sql) {
    return json(res, 503, { error: 'Máy chủ chưa cấu hình DATABASE_URL.' });
  }

  try {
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

    if (req.method === 'GET') {
      const rows = await sql`
        SELECT progress
        FROM learning_progress
        WHERE user_id = ${user.id}
        LIMIT 1
      `;
      return json(res, 200, { progress: rows[0]?.progress ?? null });
    }

    const data = await readJsonBody(req, PROGRESS_MAX_BYTES);
    const progress = data && typeof data === 'object' && !Array.isArray(data) ? data.progress : null;

    if (!progress || typeof progress !== 'object' || Array.isArray(progress)) {
      return json(res, 400, { error: 'Dữ liệu tiến độ không hợp lệ.' });
    }

    const serialized = JSON.stringify(progress);
    if (Buffer.byteLength(serialized, 'utf8') > PROGRESS_MAX_BYTES) {
      return json(res, 413, { error: 'Dữ liệu tiến độ vượt quá giới hạn 1MB.' });
    }

    await sql`
      INSERT INTO learning_progress (user_id, progress, updated_at)
      VALUES (${user.id}, ${serialized}::jsonb, NOW())
      ON CONFLICT (user_id)
      DO UPDATE SET progress = EXCLUDED.progress, updated_at = NOW()
    `;

    return json(res, 200, { ok: true });
  } catch (error) {
    if (error?.code === 'TOO_LARGE' || error?.message === 'TOO_LARGE') {
      return json(res, 413, { error: 'Dữ liệu tiến độ vượt quá giới hạn 1MB.' });
    }
    if (error instanceof SyntaxError) {
      return json(res, 400, { error: 'JSON không hợp lệ.' });
    }
    console.error('Progress API error:', error);
    return json(res, 500, { error: 'Lỗi máy chủ. Vui lòng thử lại.' });
  }
}

export const config = { api: { bodyParser: { sizeLimit: '1mb' } } };