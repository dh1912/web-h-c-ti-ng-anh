// Vercel serverless API proxy. Supports GEMINI_API_KEY and OPENAI_API_KEY.
import { ensureSchema, getSql } from './_lib/db.js';
import {
  SESSION_COOKIE_NAME,
  applyCors,
  buildSessionCookie,
  json,
  parseCookies,
  readJsonBody,
} from './_lib/http.js';
import { checkRateLimit } from './_lib/rateLimit.js';
import { getAuthenticatedUser } from './_lib/session.js';

const TUTOR_MAX_BYTES = 100_000;
const ALLOWED_LEVELS = new Set(['A1', 'A2', 'B1', 'B2', 'C1', 'C2']);
const TUTOR_RATE_LIMIT = { key: 'tutor', limit: 20, windowMs: 60_000 };

async function readErrorDetail(response) {
  try {
    const raw = await response.text();
    if (!raw) return '(empty response body)';
    try {
      const parsed = JSON.parse(raw);
      return parsed?.error?.message || parsed?.message || raw.slice(0, 500);
    } catch {
      return raw.slice(0, 500);
    }
  } catch {
    return '(unable to read error body)';
  }
}

export default async function handler(req, res) {
  if (applyCors(req, res)) return;

  if (req.method !== 'POST') {
    return json(
      res,
      405,
      { error: 'Phương thức không được hỗ trợ.' },
      { Allow: 'POST, OPTIONS' },
    );
  }

  const rate = checkRateLimit(req, TUTOR_RATE_LIMIT);
  if (!rate.allowed) {
    return json(
      res,
      429,
      { error: 'Bạn gửi quá nhiều yêu cầu tới gia sư AI. Vui lòng thử lại sau.' },
      { 'Retry-After': String(rate.retryAfterSec) },
    );
  }

  if (process.env.TUTOR_REQUIRE_AUTH === 'true') {
    const sql = getSql();
    if (!sql) {
      return json(res, 503, { error: 'Máy chủ chưa cấu hình DATABASE_URL.' });
    }
    try {
      await ensureSchema(sql);
      const user = await getAuthenticatedUser(req, sql);
      if (!user) {
        const hasCookie = Boolean(parseCookies(req)[SESSION_COOKIE_NAME]);
        return json(
          res,
          401,
          { error: hasCookie ? 'Phiên đăng nhập đã hết hạn.' : 'Vui lòng đăng nhập để dùng gia sư AI.' },
          hasCookie ? { 'Set-Cookie': buildSessionCookie('', 0, req) } : {},
        );
      }
    } catch (error) {
      console.error('Tutor auth check error:', error);
      return json(res, 500, { error: 'Lỗi xác thực máy chủ. Vui lòng thử lại.' });
    }
  }

  let data;
  try {
    data = await readJsonBody(req, TUTOR_MAX_BYTES);
  } catch (error) {
    if (error?.code === 'TOO_LARGE' || error?.message === 'TOO_LARGE') {
      return json(res, 413, { error: 'Nội dung hội thoại quá lớn.' });
    }
    if (error instanceof SyntaxError) {
      return json(res, 400, { error: 'JSON không hợp lệ.' });
    }
    console.error('Tutor body parse error:', error);
    return json(res, 400, { error: 'Không đọc được dữ liệu yêu cầu.' });
  }

  const { messages = [], level = 'A1' } = data && typeof data === 'object' ? data : {};
  if (!Array.isArray(messages) || !ALLOWED_LEVELS.has(level)) {
    return json(res, 400, { error: 'Dữ liệu hội thoại không hợp lệ.' });
  }

  const safeMessages = messages
    .filter(
      (item) =>
        item &&
        (item.role === 'user' || item.role === 'assistant') &&
        typeof item.content === 'string' &&
        item.content.trim().length > 0,
    )
    .slice(-12)
    .map(({ role, content }) => ({ role, content: content.slice(0, 4000) }));

  if (!safeMessages.length) {
    return json(res, 400, { error: 'Vui lòng nhập tin nhắn.' });
  }

  const systemPrompt = `Bạn là giáo viên tiếng Anh nhiệt tình cho người Việt ở trình độ CEFR ${level}. Giải thích tiếng Việt rõ ràng, ví dụ bằng tiếng Anh tự nhiên. Khi sửa lỗi câu, nêu rõ câu gốc, câu sửa chuẩn và giải thích ngắn gọn.`;

  const geminiApiKey = process.env.GEMINI_API_KEY?.trim() || '';
  const openAiApiKey = process.env.OPENAI_API_KEY?.trim() || '';
  let lastUpstreamStatus = 0;
  let lastUpstreamMessage = '';

  // 1. Google Gemini API
  if (geminiApiKey) {
    const model = (process.env.GEMINI_MODEL || 'gemini-2.5-flash').trim();
    try {
      const promptText = safeMessages
        .map((message) => `${message.role === 'user' ? 'Học viên' : 'Gia sư'}: ${message.content}`)
        .join('\n\n');
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
      const geminiRes = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': geminiApiKey,
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: promptText }] }],
          systemInstruction: { parts: [{ text: systemPrompt }] },
        }),
      });

      if (!geminiRes.ok) {
        const detail = await readErrorDetail(geminiRes);
        console.error(`[tutor] Gemini HTTP ${geminiRes.status} (model=${model}): ${detail}`);
        lastUpstreamStatus = geminiRes.status;
        lastUpstreamMessage = detail;
      } else {
        const geminiData = await geminiRes.json();
        const reply = geminiData?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (reply) {
          return json(res, 200, { reply, provider: 'gemini' });
        }
        const reason =
          geminiData?.candidates?.[0]?.finishReason ||
          geminiData?.promptFeedback?.blockReason ||
          'empty_candidates';
        console.error(`[tutor] Gemini returned no text (model=${model}, reason=${reason})`);
        lastUpstreamStatus = 502;
        lastUpstreamMessage = 'Dịch vụ Gemini không trả về nội dung.';
      }
    } catch (error) {
      console.error(`[tutor] Gemini request failed (model=${model}):`, error?.message || error);
      lastUpstreamStatus = 502;
      lastUpstreamMessage = 'Không kết nối được dịch vụ Gemini.';
    }
  }

  // 2. OpenAI-compatible API
  if (openAiApiKey) {
    const baseUrl = (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, '');
    const model = (process.env.OPENAI_MODEL || 'gpt-4o-mini').trim();
    try {
      const result = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openAiApiKey}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.6,
          max_tokens: 650,
          messages: [
            { role: 'system', content: systemPrompt },
            ...safeMessages,
          ],
        }),
      });

      if (!result.ok) {
        const detail = await readErrorDetail(result);
        console.error(`[tutor] OpenAI HTTP ${result.status} (model=${model}): ${detail}`);
        return json(res, result.status === 429 ? 429 : 502, {
          error: detail || 'Dịch vụ AI tạm thời không khả dụng.',
          fallback: true,
        });
      }

      const openAiData = await result.json();
      const reply = openAiData?.choices?.[0]?.message?.content;
      if (!reply) {
        console.error(`[tutor] OpenAI returned no text (model=${model})`);
      }
      return json(res, 200, {
        reply: reply || 'Mình chưa có câu trả lời. Bạn thử hỏi lại nhé.',
        provider: 'openai',
      });
    } catch (error) {
      console.error(`[tutor] OpenAI request failed (model=${model}):`, error?.message || error);
      return json(res, 502, {
        error: 'Không kết nối được dịch vụ gia sư AI.',
        fallback: true,
      });
    }
  }

  if (geminiApiKey) {
    return json(res, lastUpstreamStatus === 429 ? 429 : 502, {
      error: lastUpstreamMessage || 'Dịch vụ AI tạm thời không khả dụng.',
      fallback: true,
    });
  }

  return json(res, 503, {
    error: 'Thiếu OPENAI_API_KEY hoặc GEMINI_API_KEY phía máy chủ.',
    fallback: true,
  });
}

export const config = { api: { bodyParser: { sizeLimit: '128kb' } } };
