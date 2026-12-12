import {curriculumPrompt} from '../server/curriculum-retrieval.js';
import {prepareWritingReview,writingResponse} from '../server/writing-review.js';
import {readJsonBody} from '../server/request-body.js';
import {observeHandler} from '../server/observe.js';
import { neon } from '@neondatabase/serverless';
import { createHash } from 'node:crypto';
import { requestOriginAllowed } from '../server/request-security.js';
// Vercel serverless API proxy. Supports OPENAI_API_KEY and GEMINI_API_KEY.
export function createTutorHandler({ getSql = () => neon(process.env.DATABASE_URL), configured = () => Boolean(process.env.DATABASE_URL), autoSchema = () => process.env.LINGUA_AUTO_SCHEMA !== 'false', providerFetch = (...args) => fetch(...args) } = {}) {
let quotaSchema;
return async function handler(request, response) {
  if (request.method !== 'POST') return response.status(405).json({ error: 'Phương thức không được hỗ trợ.' });

  response.setHeader?.('Cache-Control','no-store');
  if (!requestOriginAllowed(request)) return response.status(403).json({error:'Nguồn yêu cầu không được phép.'});
  if (!configured()) return response.status(503).json({ error: 'Máy chủ chưa cấu hình xác thực.' });
  const token = /(?:^|;\s*)lingua_session=([^;]+)/.exec(request.headers?.cookie || '')?.[1];
  if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) return response.status(401).json({ error: 'Vui lòng đăng nhập.' });
  let data;try{data=await readJsonBody(request,100000);}catch(error){return response.status(error.message==='TOO_LARGE'?413:400).json({error:'Nội dung yêu cầu không hợp lệ hoặc quá lớn.'});}
  if(!data||typeof data!=='object'||Array.isArray(data))return response.status(400).json({error:'Dữ liệu hội thoại không hợp lệ.'});
  const writing=data.mode==='writing-review'?prepareWritingReview(data):null;
  if(data.mode==='writing-review'&&!writing)return response.status(400).json({error:'Đề bài hoặc bài viết không hợp lệ.'});
  if(data.mode!==undefined&&data.mode!=='writing-review')return response.status(400).json({error:'Chế độ không hợp lệ.'});
  const { messages = [], level = 'A1' } = writing?{messages:[{role:'user',content:writing.message}],level:writing.level}:data;
  if (!Array.isArray(messages) || !['A1', 'A2', 'B1', 'B2', 'C1', 'C2'].includes(level)) {
    return response.status(400).json({ error: 'Dữ liệu hội thoại không hợp lệ.' });
  }
  const safeMessages = messages.filter((item) => item && ['user', 'assistant'].includes(item.role) && typeof item.content === 'string').slice(-12).map(({ role, content }) => ({ role, content: writing?content:content.slice(0, 4000) }));
  if (!safeMessages.length || safeMessages.at(-1).role!=='user' || !safeMessages.at(-1).content.trim()) return response.status(400).json({ error: 'Vui lòng nhập tin nhắn.' });

  try {
    const sql = getSql();
    const hash = createHash('sha256').update(token).digest('hex');
    const rows = await sql`SELECT user_id FROM sessions WHERE token_hash = ${hash} AND expires_at > NOW()`;
    if (!rows.length) return response.status(401).json({ error: 'Vui lòng đăng nhập.' });
    if (autoSchema()) { quotaSchema ??= (async()=>{ await sql`CREATE TABLE IF NOT EXISTS tutor_quota (user_id BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, window_start TIMESTAMPTZ NOT NULL, calls INTEGER NOT NULL)`; await sql`CREATE TABLE IF NOT EXISTS tutor_quota_daily (user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE, day DATE NOT NULL, calls INTEGER NOT NULL, PRIMARY KEY(user_id,day))`; await sql`CREATE TABLE IF NOT EXISTS tutor_service_daily (day DATE PRIMARY KEY, calls INTEGER NOT NULL)`; })().catch(error => { quotaSchema = undefined; throw error; }); await quotaSchema; }
    const quota = await sql`INSERT INTO tutor_quota (user_id, window_start, calls) VALUES (${rows[0].user_id}, NOW(), 1) ON CONFLICT (user_id) DO UPDATE SET calls = CASE WHEN tutor_quota.window_start < NOW() - INTERVAL '1 minute' THEN 1 ELSE tutor_quota.calls + 1 END, window_start = CASE WHEN tutor_quota.window_start < NOW() - INTERVAL '1 minute' THEN NOW() ELSE tutor_quota.window_start END WHERE tutor_quota.window_start < NOW() - INTERVAL '1 minute' OR tutor_quota.calls < 10 RETURNING calls`;
    if (!quota.length) return response.status(429).json({ error: 'Quá nhiều yêu cầu. Vui lòng thử lại sau.' });
    const accountCap=Number(process.env.TUTOR_DAILY_USER_LIMIT||100), serviceCap=Number(process.env.TUTOR_DAILY_GLOBAL_LIMIT||1000);
    if(!Number.isSafeInteger(accountCap)||accountCap<1||!Number.isSafeInteger(serviceCap)||serviceCap<1)return response.status(503).json({error:'Cấu hình giới hạn AI không hợp lệ.'});
    const daily=await sql`INSERT INTO tutor_quota_daily(user_id,day,calls) VALUES (${rows[0].user_id},CURRENT_DATE,1) ON CONFLICT(user_id,day) DO UPDATE SET calls=tutor_quota_daily.calls+1 WHERE tutor_quota_daily.calls<${accountCap} RETURNING calls`;
    if(!daily.length)return response.status(429).json({error:'Đã đạt giới hạn sử dụng AI trong ngày của tài khoản.'});
    const global=await sql`INSERT INTO tutor_service_daily(day,calls) VALUES (CURRENT_DATE,1) ON CONFLICT(day) DO UPDATE SET calls=tutor_service_daily.calls+1 WHERE tutor_service_daily.calls<${serviceCap} RETURNING calls`;
    if(!global.length)return response.status(429).json({error:'Dịch vụ AI đã đạt giới hạn sử dụng trong ngày.'});
  } catch { return response.status(503).json({ error: 'Tạm thời không thể xác thực.' }); }
  const context=writing?{ids:[],text:''}:curriculumPrompt(safeMessages.filter(m=>m.role==='user').at(-1)?.content,level);
  const systemPrompt = writing?writing.system:`Bạn là giáo viên tiếng Anh nhiệt tình cho người Việt ở trình độ CEFR ${level}. Giải thích tiếng Việt rõ ràng, ví dụ bằng tiếng Anh tự nhiên. Khi sửa lỗi câu, nêu rõ câu gốc, câu sửa chuẩn và giải thích ngắn gọn.`+context.text;

  // 1. Google Gemini API
  let providerConfigured = false;
  if (process.env.GEMINI_API_KEY) {
    providerConfigured = true;
    try {
      const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
      const geminiRes = await providerFetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST',
        signal: AbortSignal.timeout(15000),
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key':process.env.GEMINI_API_KEY },
        body: JSON.stringify({
          contents: safeMessages.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
          ...(writing?{generationConfig:{maxOutputTokens:1800,responseMimeType:'application/json',temperature:0.2}}:{}),
          systemInstruction: { parts: [{ text: systemPrompt }] },
        }),
      });
      const geminiData = await geminiRes.json();
      const reply = geminiData.candidates?.[0]?.content?.parts?.[0]?.text;
      if (geminiRes.ok&&typeof reply==='string'&&reply.trim()){if(writing){const reviewed=writingResponse(reply,writing,'gemini');if(reviewed)return response.status(200).json(reviewed);}else return response.status(200).json({reply,provider:'gemini',references:context.ids});}
    } catch (err) {
      console.error('Gemini proxy error:', err?.name || 'UnknownError');
    }
  }

  // 2. OpenAI API
  if (process.env.OPENAI_API_KEY) {
    providerConfigured = true;
    try {
      const baseUrl = process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1';
      const result = await providerFetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        signal: AbortSignal.timeout(15000),
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
          temperature: writing?0.2:0.6,
          max_tokens: writing?1800:650,
          messages: [
            { role: 'system', content: systemPrompt },
            ...safeMessages.map(({ role, content }) => ({ role, content: writing?content:content.slice(0, 4000) })),
          ],
        }),
      });
      const openAiData = await result.json();
      if (!result.ok) return response.status(result.status === 429 ? 429 : 502).json({ error: 'Dịch vụ AI tạm thời không khả dụng.' });
      const reply=openAiData.choices?.[0]?.message?.content;
      if(typeof reply!=='string'||!reply.trim())return response.status(502).json({error:'Dịch vụ AI không trả lời hợp lệ.'});
      if(writing){const reviewed=writingResponse(reply,writing,'openai');return reviewed?response.status(200).json(reviewed):response.status(502).json({error:'Nhận xét AI không đúng cấu trúc hoặc trích dẫn không khớp.'});}
      return response.status(200).json({reply,provider:'openai',references:context.ids});
    } catch {
      return response.status(502).json({ error: 'Không kết nối được dịch vụ gia sư AI.' });
    }
  }

  if (providerConfigured) return response.status(502).json({ error: 'Dịch vụ AI tạm thời không khả dụng hoặc phản hồi không hợp lệ.' });
  return response.status(503).json({ error: 'Thiếu OPENAI_API_KEY hoặc GEMINI_API_KEY phía máy chủ.', fallback: true });
}

}
export default observeHandler('tutor',createTutorHandler());
export const config = { api: { bodyParser: { sizeLimit: '100kb' } } };
