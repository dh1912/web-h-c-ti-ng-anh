import {editorialBase,validateContent} from '../server/editorial-content.js';
import {observeHandler} from '../server/observe.js';
import {canInspectCurriculum,curriculumOverview,validateDraft,listCurriculumDrafts,saveCurriculumDraft,validateReview,reviewCurriculumDraft,curriculumHistory,approvedCurriculumExport} from '../server/admin-curriculum.js';
import {parsePrivateBank} from '../server/private-exam-bank.js';
import {createExamQuestions,publicExam,scoreExam} from '../server/exam-bank.js';
import {mailConfigured,sendAccountMail,deviceLabel} from '../server/email-security.js';
import { neon } from '@neondatabase/serverless';
import bcrypt from 'bcryptjs';
import {readJsonBody} from '../server/request-body.js';
import { validProgress, validRevision, MAX_PROGRESS_BYTES } from '../src/utils/progress-validation.js';
import { trustedClientIp } from '../server/client-ip.js';
import { requestOriginAllowed } from '../server/request-security.js';
import {gradePlacement,canRecallWord,recallCorrect} from '../server/activity-awards.js';
import { readVerifiedXp } from '../server/xp-ledger.js';
import { initialProgress } from '../src/utils/progress.js';
import { gradeLesson, mergeVerifiedScores, acceptsScoreClaims } from '../server/lesson-scoring.js';
import { createHash, randomBytes, randomUUID } from 'node:crypto';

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

function cookies(req) {
  return Object.fromEntries((req.headers.cookie || '').split(';').map((part) => { const index = part.indexOf('='); return index < 0 ? [] : [part.slice(0, index).trim(), part.slice(index + 1).trim()]; }).filter(([key, value]) => key && value));
}

const cookieOptions = (maxAge) => `${COOKIE}=; Path=/; HttpOnly; ${process.env.NODE_ENV === 'production' ? 'Secure; ' : ''}SameSite=Lax; Max-Age=${maxAge}`;
const hashToken = (token) => createHash('sha256').update(token).digest('hex');

const validNewPassword = value => typeof value==='string' && value.length>=8 && value.length<=128 && Buffer.byteLength(value,'utf8')<=72;
async function takeRateLimit(sql,bucket,max=10){
  const rows=await sql`INSERT INTO auth_rate_limits (bucket, window_start, calls) VALUES (${bucket}, NOW(), 1) ON CONFLICT (bucket) DO UPDATE SET calls = CASE WHEN auth_rate_limits.window_start < NOW() - INTERVAL '15 minutes' THEN 1 ELSE auth_rate_limits.calls + 1 END, window_start = CASE WHEN auth_rate_limits.window_start < NOW() - INTERVAL '15 minutes' THEN NOW() ELSE auth_rate_limits.window_start END WHERE auth_rate_limits.window_start < NOW() - INTERVAL '15 minutes' OR auth_rate_limits.calls < ${max} RETURNING calls`;
  return rows.length>0;
}

const validEventId=id=>typeof id==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id);
async function issueEmailCode(sql,user,purpose,sendMail){
 const code=randomBytes(24).toString('hex');
 await sql`INSERT INTO email_tokens(user_id,purpose,token_hash,expires_at) VALUES (${user.id},${purpose},${hashToken(code)},NOW()+INTERVAL '15 minutes') ON CONFLICT(user_id,purpose) DO UPDATE SET token_hash=EXCLUDED.token_hash,expires_at=EXCLUDED.expires_at`;
 await sendMail({to:user.email,subject:purpose==='verify'?'Lingua - Xác minh email':'Lingua - Khôi phục tài khoản',text:'Mã một lần: '+code+'\nHết hạn sau 15 phút. Không chia sẻ mã. Nếu bạn không yêu cầu, hãy bỏ qua email này.'});
}
async function ensureSchema(sql) {
  await sql`CREATE TABLE IF NOT EXISTS users (id BIGSERIAL PRIMARY KEY, name VARCHAR(60) NOT NULL, email VARCHAR(254) NOT NULL UNIQUE, password_hash TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`;
  await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS recovery_code_hash CHAR(64)`;
  await sql`CREATE TABLE IF NOT EXISTS sessions (token_hash CHAR(64) PRIMARY KEY, user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at TIMESTAMPTZ NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`;
  await sql`CREATE INDEX IF NOT EXISTS sessions_expires_at_idx ON sessions (expires_at)`;
  await sql`CREATE TABLE IF NOT EXISTS exam_sessions (
 id UUID PRIMARY KEY, user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 questions JSONB NOT NULL, expires_at TIMESTAMPTZ NOT NULL,
 score INTEGER CHECK(score BETWEEN 0 AND 100), submitted_at TIMESTAMPTZ,
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
)`;
  await sql`CREATE INDEX IF NOT EXISTS exam_sessions_user_idx ON exam_sessions(user_id,created_at)`;
  await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified_at TIMESTAMPTZ`;
  await sql`CREATE TABLE IF NOT EXISTS curriculum_draft_revisions (
 unit_id TEXT NOT NULL,
 revision INTEGER NOT NULL CHECK(revision > 0),
 title TEXT NOT NULL CHECK(char_length(title) BETWEEN 1 AND 160),
 note TEXT NOT NULL CHECK(char_length(note) BETWEEN 1 AND 2000),
 editor_id BIGINT NOT NULL REFERENCES users(id),
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 PRIMARY KEY(unit_id,revision)
)`;
  await sql`CREATE TABLE IF NOT EXISTS curriculum_draft_reviews (
 unit_id TEXT NOT NULL,
 revision INTEGER NOT NULL,
 decision TEXT NOT NULL CHECK(decision IN ('approved','rejected')),
 reason TEXT NOT NULL CHECK(char_length(reason) BETWEEN 1 AND 1000),
 reviewer_id BIGINT NOT NULL REFERENCES users(id),
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 PRIMARY KEY(unit_id,revision),
 FOREIGN KEY(unit_id,revision) REFERENCES curriculum_draft_revisions(unit_id,revision)
)`;
  await sql`ALTER TABLE curriculum_draft_revisions ADD COLUMN IF NOT EXISTS content JSONB`;
  await sql`ALTER TABLE sessions ADD COLUMN IF NOT EXISTS device_label TEXT NOT NULL DEFAULT 'Phiên cũ'`;
  await sql`CREATE TABLE IF NOT EXISTS email_tokens (
 user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 purpose TEXT NOT NULL CHECK(purpose IN ('verify','reset')),
 token_hash CHAR(64) NOT NULL,
 expires_at TIMESTAMPTZ NOT NULL,
 PRIMARY KEY(user_id,purpose)
)`;
  await sql`CREATE TABLE IF NOT EXISTS learning_progress (user_id BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, progress JSONB NOT NULL, updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), revision BIGINT NOT NULL DEFAULT 1)`;
  await sql`ALTER TABLE learning_progress ADD COLUMN IF NOT EXISTS revision BIGINT NOT NULL DEFAULT 1`;
  await sql`CREATE TABLE IF NOT EXISTS auth_rate_limits (bucket TEXT PRIMARY KEY, window_start TIMESTAMPTZ NOT NULL, calls INTEGER NOT NULL)`;
  await sql`CREATE TABLE IF NOT EXISTS lesson_attempts (user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE, attempt_id UUID NOT NULL, unit_id TEXT NOT NULL, score INTEGER NOT NULL CHECK (score BETWEEN 0 AND 100), correct_count INTEGER NOT NULL CHECK (correct_count >= 0), created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), PRIMARY KEY (user_id,attempt_id))`;
  await sql`CREATE INDEX IF NOT EXISTS lesson_attempts_user_unit_idx ON lesson_attempts(user_id,unit_id)`;
  await sql`CREATE TABLE IF NOT EXISTS learning_awards (user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE, event_key TEXT NOT NULL, points INTEGER NOT NULL CHECK(points BETWEEN 0 AND 20), details JSONB NOT NULL DEFAULT '{}'::jsonb, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), PRIMARY KEY(user_id,event_key))`;
  await sql`CREATE TABLE IF NOT EXISTS xp_baselines (user_id BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, legacy_progress JSONB NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`;
  await sql`CREATE TABLE IF NOT EXISTS study_sessions (  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,  event_key TEXT NOT NULL, study_day DATE NOT NULL,  seconds INTEGER NOT NULL CHECK(seconds BETWEEN 1 AND 86400),  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), PRIMARY KEY(user_id,event_key) )`;
  await sql`CREATE TABLE IF NOT EXISTS exercise_attempts (  user_id BIGINT NOT NULL, attempt_id UUID NOT NULL,  question_index INTEGER NOT NULL CHECK(question_index>=0),  correct BOOLEAN NOT NULL,  PRIMARY KEY(user_id,attempt_id,question_index),  FOREIGN KEY(user_id,attempt_id) REFERENCES lesson_attempts(user_id,attempt_id) ON DELETE CASCADE )`;
  await sql`CREATE TABLE IF NOT EXISTS placement_attempts (  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,  event_id UUID NOT NULL, level TEXT NOT NULL,  score INTEGER NOT NULL CHECK(score BETWEEN 0 AND 20),  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), PRIMARY KEY(user_id,event_id) )`;
  await sql`CREATE TABLE IF NOT EXISTS vocabulary_reviews (  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,  event_id UUID NOT NULL, word TEXT NOT NULL, correct BOOLEAN NOT NULL,  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), PRIMARY KEY(user_id,event_id) )`;

}

export function createAuthHandler({ getSql = () => neon(process.env.DATABASE_URL), configured = () => Boolean(process.env.DATABASE_URL), autoSchema = () => process.env.LINGUA_AUTO_SCHEMA !== 'false', getClientIp = trustedClientIp, sendMail=sendAccountMail, mailReady=mailConfigured } = {}) {
let schemaPromise;
return async function handler(req, res) {
  if (!['GET', 'POST', 'PUT', 'DELETE'].includes(req.method)) return json(res, 405, { error: 'Phương thức không được hỗ trợ.' }, { Allow: 'GET, POST, PUT, DELETE' });
  if (!requestOriginAllowed(req)) return json(res,403,{error:'Nguồn yêu cầu không được phép.'});
  if (!configured()) return json(res, 503, { error: 'Máy chủ chưa cấu hình DATABASE_URL.' });
  try {
    const sql = getSql();
    if (autoSchema()) { schemaPromise ??= ensureSchema(sql).catch(error => { schemaPromise = undefined; throw error; }); await schemaPromise; }
    const url = new URL(req.url, 'http://localhost');
    const action = url.searchParams.get('action') || (url.pathname==='/api/progress'?'progress':url.pathname.startsWith('/api/auth/')?url.pathname.split('/').pop():null);
    const data = req.method === 'GET' ? {} : await readJsonBody(req,req.method==='PUT'&&action==='progress'?MAX_PROGRESS_BYTES+100_000:1_000_000);
    if (!data || typeof data !== 'object' || Array.isArray(data)) return json(res, 400, { error: 'Dữ liệu JSON không hợp lệ.' });

    if(req.method==='POST'&&['register','login','recover'].includes(action)){
      const ip=getClientIp(req);
      if(ip&&!await takeRateLimit(sql,hashToken('network:'+ip),60))return json(res,429,{error:'Quá nhiều yêu cầu từ kết nối này. Vui lòng thử lại sau.'},{'Retry-After':'900'});
    }
    if(req.method==='POST'&&action==='email-reset-request'){
      if(!mailReady())return json(res,503,{error:'Dịch vụ email chưa được cấu hình.'});
      const email=typeof data.email==='string'?data.email.trim().toLowerCase():'';
      const ip=getClientIp(req);if(ip&&!await takeRateLimit(sql,hashToken('mail-network:'+ip),30))return json(res,429,{error:'Quá nhiều yêu cầu.'});
      if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254)return json(res,400,{error:'Email không hợp lệ.'});
      if(!await takeRateLimit(sql,hashToken('mail-reset:'+email),3))return json(res,200,{ok:true});
      const [recipient]=await sql`SELECT id,email FROM users WHERE email=${email} AND email_verified_at IS NOT NULL`;
      if(recipient){try{await issueEmailCode(sql,recipient,'reset',sendMail);}catch{/* Do not disclose account existence or provider details. */}}
      return json(res,200,{ok:true});
    }
    if(req.method==='POST'&&action==='email-reset-confirm'){
      const email=typeof data.email==='string'?data.email.trim().toLowerCase():'';
      const code=typeof data.code==='string'?data.code.trim():'';
      const ip=getClientIp(req);if(ip&&!await takeRateLimit(sql,hashToken('mail-confirm-network:'+ip),60))return json(res,429,{error:'Quá nhiều yêu cầu.'});
      if(!validNewPassword(data.newPassword)||!/^[a-f0-9]{48}$/.test(code)||email.length>254)return json(res,400,{error:'Mã hoặc mật khẩu không hợp lệ.'});
      if(!await takeRateLimit(sql,hashToken('mail-confirm:'+email),10))return json(res,429,{error:'Quá nhiều yêu cầu.'});
      const passwordHash=await bcrypt.hash(data.newPassword,12);
      const changed=await sql`WITH consumed AS (DELETE FROM email_tokens WHERE purpose='reset' AND token_hash=${hashToken(code)} AND expires_at>NOW() AND user_id IN (SELECT id FROM users WHERE email=${email} AND email_verified_at IS NOT NULL) RETURNING user_id), changed AS (UPDATE users SET password_hash=${passwordHash},recovery_code_hash=NULL WHERE id IN (SELECT user_id FROM consumed) RETURNING id), revoked AS (DELETE FROM sessions WHERE user_id IN (SELECT id FROM changed)) SELECT id FROM changed`;
      return changed.length?json(res,200,{ok:true}):json(res,400,{error:'Mã không hợp lệ hoặc đã hết hạn.'});
    }
    if (req.method==='POST' && action==='recover') {
      const email=typeof data.email==='string'?data.email.trim().toLowerCase():'';
      const code=typeof data.code==='string'?data.code.trim():'';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254||!/^[A-Za-z0-9_-]{43}$/.test(code)||!validNewPassword(data.newPassword)) return json(res,400,{error:'Thông tin khôi phục không hợp lệ.'});
      if (!await takeRateLimit(sql,hashToken('recover:'+email))) return json(res,429,{error:'Quá nhiều lần thử.'},{'Retry-After':'900'});
      const hash=await bcrypt.hash(data.newPassword,12);
      const rows=await sql`WITH changed AS (UPDATE users SET password_hash=${hash},recovery_code_hash=NULL WHERE email=${email} AND recovery_code_hash=${hashToken(code)} RETURNING id), revoked AS (DELETE FROM sessions WHERE user_id IN (SELECT id FROM changed)), invalidated AS (DELETE FROM email_tokens WHERE purpose='reset' AND user_id IN (SELECT id FROM changed)) SELECT id FROM changed`;
      if (!rows.length) return json(res,400,{error:'Mã khôi phục không hợp lệ hoặc đã được sử dụng.'});
      return json(res,200,{ok:true},{'Set-Cookie':cookieOptions(0)});
    }

    if (req.method === 'POST' && (action === 'register' || action === 'login')) {
      const email = typeof data.email === 'string' ? data.email.trim().toLowerCase() : '';
      const password = typeof data.password === 'string' ? data.password : '';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || password.length < 8 || password.length > 128 || (action === 'register' && Buffer.byteLength(password, 'utf8') > 72)) return json(res, 400, { error: 'Email hoặc mật khẩu không hợp lệ.' });
      const bucket = hashToken('auth:' + email);
      if (!await takeRateLimit(sql,bucket)) return json(res, 429, { error: 'Quá nhiều lần thử. Vui lòng thử lại sau.' }, { 'Retry-After': '900' });
      let user;
      if (action === 'register') {
        const name = typeof data.name === 'string' ? data.name.trim() : '';
        if (name.length < 2 || name.length > 60) return json(res, 400, { error: 'Họ tên cần từ 2 đến 60 ký tự.' });
        const rows = await sql`INSERT INTO users (name, email, password_hash) VALUES (${name}, ${email}, ${await bcrypt.hash(password, 12)}) ON CONFLICT (email) DO NOTHING RETURNING id, name, email`;
        if (!rows.length) return json(res, 409, { error: 'Địa chỉ email này đã được đăng ký.' });
        user = rows[0];
      } else {
        const rows = await sql`SELECT id, name, email, password_hash FROM users WHERE email = ${email} LIMIT 1`;
        if (!rows.length || !await bcrypt.compare(password, rows[0].password_hash)) return json(res, 401, { error: 'Email hoặc mật khẩu không chính xác.' });
        user = rows[0];
      }
      const token = randomBytes(32).toString('base64url');
      await sql`INSERT INTO sessions (token_hash, user_id, expires_at, device_label) VALUES (${hashToken(token)}, ${user.id}, ${new Date(Date.now() + SESSION_DAYS * 86400000).toISOString()},${deviceLabel(req.headers['user-agent'])})`;
      return json(res, 200, { user: { name: user.name, email: user.email } }, { 'Set-Cookie': `${COOKIE}=${token}; Path=/; HttpOnly; ${process.env.NODE_ENV === 'production' ? 'Secure; ' : ''}SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}` });
    }

    const token = cookies(req)[COOKIE];
    if (req.method === 'POST' && action === 'logout') {
      if (token) await sql`DELETE FROM sessions WHERE token_hash = ${hashToken(token)}`;
      return json(res, 200, { ok: true }, { 'Set-Cookie': cookieOptions(0) });
    }
    if (!token) return json(res, 401, { error: 'Vui lòng đăng nhập.' });
    const session = await sql`SELECT users.id, users.name, users.email, users.email_verified_at FROM sessions JOIN users ON users.id = sessions.user_id WHERE sessions.token_hash = ${hashToken(token)} AND sessions.expires_at > NOW() LIMIT 1`;
    if (!session.length) return json(res, 401, { error: 'Phiên đăng nhập đã hết hạn.' }, { 'Set-Cookie': cookieOptions(0) });
    const user = session[0];
    if (req.method==='POST' && ['password-change','recovery-code'].includes(action)) {
      if(data.email!==user.email) return json(res,409,{error:'Tài khoản đã thay đổi.'});
      if(typeof data.currentPassword!=='string'||data.currentPassword.length>128||data.currentPassword.length<8) return json(res,400,{error:'Mật khẩu hiện tại không hợp lệ.'});
      if(!await takeRateLimit(sql,hashToken('security:'+user.email))) return json(res,429,{error:'Quá nhiều lần thử.'},{'Retry-After':'900'});
      const rows=await sql`SELECT password_hash FROM users WHERE id=${user.id}`;
      const oldHash=rows[0]?.password_hash;
      if(!oldHash||!await bcrypt.compare(data.currentPassword,oldHash)) return json(res,401,{error:'Mật khẩu hiện tại không đúng.'});
      if(action==='recovery-code'){
        const code=randomBytes(32).toString('base64url');
        const changed=await sql`UPDATE users SET recovery_code_hash=${hashToken(code)} WHERE id=${user.id} AND password_hash=${oldHash} RETURNING id`;
        if(!changed.length)return json(res,409,{error:'Mật khẩu đã thay đổi.'});
        return json(res,200,{code});
      }
      if(!validNewPassword(data.newPassword))return json(res,400,{error:'Mật khẩu mới cần từ 8 ký tự và tối đa 72 byte UTF-8.'});
      const newHash=await bcrypt.hash(data.newPassword,12);
      const changed=await sql`WITH changed AS (UPDATE users SET password_hash=${newHash},recovery_code_hash=NULL WHERE id=${user.id} AND password_hash=${oldHash} RETURNING id), revoked AS (DELETE FROM sessions WHERE user_id IN (SELECT id FROM changed) AND token_hash<>${hashToken(token)}), invalidated AS (DELETE FROM email_tokens WHERE purpose='reset' AND user_id IN (SELECT id FROM changed)) SELECT id FROM changed`;
      if(!changed.length)return json(res,409,{error:'Mật khẩu đã thay đổi.'});
      return json(res,200,{ok:true});
    }

    if(req.method==='GET'&&action==='devices'){
      const rows=await sql`SELECT token_hash,device_label,created_at,expires_at FROM sessions WHERE user_id=${user.id} AND expires_at>NOW() ORDER BY created_at DESC`;
      return json(res,200,{devices:rows.map(r=>({id:hashToken('device:'+r.token_hash),label:r.device_label,createdAt:r.created_at,expiresAt:r.expires_at,current:r.token_hash===hashToken(token)}))});
    }
    if(req.method==='POST'&&action==='device-revoke'){
      if(data.email!==user.email||typeof data.id!=='string'||!/^[a-f0-9]{64}$/.test(data.id))return json(res,400,{error:'Yêu cầu không hợp lệ.'});
      const rows=await sql`SELECT token_hash FROM sessions WHERE user_id=${user.id} AND expires_at>NOW()`;
      const target=rows.find(r=>hashToken('device:'+r.token_hash)===data.id);
      if(!target||target.token_hash===hashToken(token))return json(res,400,{error:'Phiên không hợp lệ. Dùng Đăng xuất cho phiên hiện tại.'});
      await sql`DELETE FROM sessions WHERE user_id=${user.id} AND token_hash=${target.token_hash}`;
      return json(res,200,{ok:true});
    }
    if(req.method==='GET'&&action==='email-status'){
      const [row]=await sql`SELECT email_verified_at FROM users WHERE id=${user.id}`;
      return json(res,200,{verified:Boolean(row?.email_verified_at),configured:mailReady()});
    }
    if(req.method==='POST'&&action==='email-verify-request'){
      if(data.email!==user.email)return json(res,409,{error:'Tài khoản đã thay đổi.'});
      if(!mailReady())return json(res,503,{error:'Dịch vụ email chưa được cấu hình.'});
      if(!await takeRateLimit(sql,hashToken('mail-verify:'+user.email),3))return json(res,429,{error:'Quá nhiều yêu cầu.'});
      const [row]=await sql`SELECT email_verified_at FROM users WHERE id=${user.id}`;
      if(row?.email_verified_at)return json(res,200,{ok:true,verified:true});
      try{await issueEmailCode(sql,user,'verify',sendMail);}catch{return json(res,503,{error:'Không gửi được email. Vui lòng thử lại sau.'});}
      return json(res,200,{ok:true});
    }
    if(req.method==='POST'&&action==='email-verify-confirm'){
      if(data.email!==user.email||typeof data.code!=='string'||!/^[a-f0-9]{48}$/.test(data.code.trim()))return json(res,400,{error:'Mã không hợp lệ.'});
      if(!await takeRateLimit(sql,hashToken('mail-verify-confirm:'+user.email),10))return json(res,429,{error:'Quá nhiều yêu cầu.'});
      const changed=await sql`WITH consumed AS (DELETE FROM email_tokens WHERE user_id=${user.id} AND purpose='verify' AND token_hash=${hashToken(data.code.trim())} AND expires_at>NOW() RETURNING user_id) UPDATE users SET email_verified_at=NOW() WHERE id IN (SELECT user_id FROM consumed) RETURNING id`;
      return changed.length?json(res,200,{ok:true,verified:true}):json(res,400,{error:'Mã không hợp lệ hoặc đã hết hạn.'});
    }
    if (req.method === 'GET' && action === 'session') return json(res, 200, { user: { name: user.name, email: user.email } });


    if(req.method==='GET'&&action==='admin-curriculum'){
      if(!canInspectCurriculum(user.email,process.env.LINGUA_ADMIN_EMAILS)||!user.email_verified_at)return json(res,403,{error:'Bạn không có quyền xem báo cáo quản trị.'});
      return json(res,200,{...curriculumOverview(),drafts:await listCurriculumDrafts(sql,user.id),canReview:canInspectCurriculum(user.email,process.env.LINGUA_REVIEWER_EMAILS)});
    }
    if(req.method==='POST'&&['admin-curriculum-review','admin-curriculum-history','admin-curriculum-export','admin-curriculum-base'].includes(action)){
      if(!canInspectCurriculum(user.email,process.env.LINGUA_ADMIN_EMAILS)||!user.email_verified_at)return json(res,403,{error:'Bạn không có quyền quản trị.'});
      if(data.email!==user.email)return json(res,409,{error:'Tài khoản đã thay đổi.'});
      if(action==='admin-curriculum-base'){
        const base=editorialBase(data.unitId);
        return base?json(res,200,{base}):json(res,400,{error:'Unit không hợp lệ.'});
      }
      if(action==='admin-curriculum-history'){
        const history=await curriculumHistory(sql,data.unitId);
        return history?json(res,200,{history}):json(res,400,{error:'Unit không hợp lệ.'});
      }
      if(!canInspectCurriculum(user.email,process.env.LINGUA_REVIEWER_EMAILS))return json(res,403,{error:'Bạn không có quyền phê duyệt.'});
      if(action==='admin-curriculum-export')return json(res,200,{format:'lingua-editorial-proposals-v1',proposals:await approvedCurriculumExport(sql)});
      const review=validateReview(data);
      if(!review)return json(res,400,{error:'Nội dung phê duyệt không hợp lệ.'});
      if(!await takeRateLimit(sql,hashToken('curriculum-review:'+user.email),60))return json(res,429,{error:'Quá nhiều yêu cầu.'});
      const saved=await reviewCurriculumDraft(sql,user.id,review);
      return saved?json(res,200,{review:saved}):json(res,409,{error:'Không thể duyệt bản của chính mình, bản đã duyệt hoặc phiên bản cũ.'});
    }
    if(req.method==='POST'&&action==='admin-curriculum-draft'){
      if(!canInspectCurriculum(user.email,process.env.LINGUA_ADMIN_EMAILS)||!user.email_verified_at)return json(res,403,{error:'Bạn không có quyền sửa bản nháp.'});
      if(data.email!==user.email)return json(res,409,{error:'Tài khoản đã thay đổi.'});
      const draft=validateDraft(data);
      if(!draft)return json(res,400,{error:'Bản nháp không hợp lệ.'});
      if(Object.hasOwn(data,'content')){
        const content=validateContent(draft.unitId,data.content);
        if(!content)return json(res,400,{error:'Nội dung bản nháp không hợp lệ hoặc giáo trình gốc đã thay đổi.'});
        draft.content=content;
      }
      if(!await takeRateLimit(sql,hashToken('curriculum-draft:'+user.email),60))return json(res,429,{error:'Quá nhiều yêu cầu.'});
      const saved=await saveCurriculumDraft(sql,user.id,draft);
      return saved?json(res,200,{draft:saved}):json(res,409,{error:'Bản nháp đã thay đổi. Hãy tải lại báo cáo trước khi lưu.'});
    }
    if(req.method==='POST'&&action==='exam-start'){
      if(data.email!==user.email)return json(res,409,{error:'Tài khoản đã thay đổi.'});
      if(!await takeRateLimit(sql,hashToken('exam-start:'+user.email),5))return json(res,429,{error:'Quá nhiều lần bắt đầu kiểm tra.'});
      const track=data.track??'mixed',level=data.level??'all';
      if(!['mixed','general','it'].includes(track)||!['all','A1','A2','B1','B2','C1','C2'].includes(level))return json(res,400,{error:'Phạm vi kiểm tra không hợp lệ.'});
      let privateBank,questions;try{privateBank=parsePrivateBank(process.env.LINGUA_EXAM_BANK_JSON);questions=createExamQuestions({track,level,privateBank});}catch{return json(res,503,{error:'Ngân hàng kiểm tra chưa sẵn sàng.'});}
      const examId=randomUUID(),expiresAt=new Date(Date.now()+20*60000).toISOString();
      await sql`INSERT INTO exam_sessions(id,user_id,questions,expires_at) VALUES (${examId},${user.id},${JSON.stringify(questions)}::jsonb,${expiresAt})`;
      return json(res,200,{examId,expiresAt,questions:publicExam(questions),bankMode:privateBank?'private':'sample',track,level});
    }
    if(req.method==='POST'&&action==='exam-submit'){
      if(data.email!==user.email||!validEventId(data.examId))return json(res,400,{error:'Bài kiểm tra không hợp lệ.'});
      const [exam]=await sql`SELECT questions,score,expires_at,submitted_at FROM exam_sessions WHERE id=${data.examId} AND user_id=${user.id}`;
      if(!exam)return json(res,404,{error:'Không tìm thấy bài kiểm tra.'});
      if(exam.submitted_at)return json(res,200,{score:Number(exam.score),total:exam.questions.length});
      if(new Date(exam.expires_at).getTime()<=Date.now())return json(res,410,{error:'Bài kiểm tra đã hết hạn.'});
      const score=scoreExam(exam.questions,data.answers);if(score===null)return json(res,400,{error:'Cần trả lời đầy đủ các câu hỏi.'});
      const rows=await sql`UPDATE exam_sessions SET score=${score},submitted_at=NOW() WHERE id=${data.examId} AND user_id=${user.id} AND submitted_at IS NULL AND expires_at>NOW() RETURNING score`;
      if(!rows.length){const [latest]=await sql`SELECT score,submitted_at FROM exam_sessions WHERE id=${data.examId} AND user_id=${user.id}`;if(!latest?.submitted_at)return json(res,410,{error:'Bài kiểm tra đã hết hạn.'});return json(res,200,{score:Number(latest.score),total:exam.questions.length});}
      return json(res,200,{score,total:exam.questions.length});
    }
    if(req.method==='POST'&&['placement-grade','review-recall'].includes(action)){
      if(data.email!==user.email)return json(res,409,{error:'Tài khoản đã thay đổi.'});
      if(!await takeRateLimit(sql,hashToken('learning-award:'+user.email),120))return json(res,429,{error:'Quá nhiều yêu cầu. Vui lòng thử lại sau.'});
      await readVerifiedXp(sql,user.id);
      const baseline=(await sql`SELECT legacy_progress FROM xp_baselines WHERE user_id=${user.id}`)[0]?.legacy_progress||{};
      const eventId=data.eventId??randomUUID();
      if(!validEventId(eventId))return json(res,400,{error:'Mã hoạt động không hợp lệ.'});
      if(action==='placement-grade'){
        const grade=gradePlacement(data.answers);
        if(!grade)return json(res,400,{error:'Bộ câu trả lời xếp lớp không hợp lệ.'});
        const inserted=await sql`INSERT INTO placement_attempts(user_id,event_id,level,score) VALUES (${user.id},${eventId},${grade.level},${grade.score}) ON CONFLICT(user_id,event_id) DO NOTHING RETURNING level,score`;
        if(!inserted.length){const [old]=await sql`SELECT level,score FROM placement_attempts WHERE user_id=${user.id} AND event_id=${eventId}`;if(old?.level!==grade.level||Number(old?.score)!==grade.score)return json(res,409,{error:'Mã hoạt động đã được sử dụng.'});}
        const points=baseline.placementCompleted?0:20;
        await sql`INSERT INTO learning_awards(user_id,event_key,points,details) VALUES (${user.id},'placement',${points},${JSON.stringify(grade)}::jsonb) ON CONFLICT(user_id,event_key) DO NOTHING`;
        return json(res,200,{...grade,xp:await readVerifiedXp(sql,user.id)});
      }
      const verified=await sql`SELECT unit_id,MAX(score) AS score FROM lesson_attempts WHERE user_id=${user.id} GROUP BY unit_id`;
      if(!canRecallWord(data.word,verified,baseline))return json(res,403,{error:'Cần hoàn thành bài học chứa từ này để nhận XP ôn tập.'});
      const correct=recallCorrect(data.word,data.answer);
      const inserted=await sql`INSERT INTO vocabulary_reviews(user_id,event_id,word,correct) VALUES (${user.id},${eventId},${data.word},${correct}) ON CONFLICT(user_id,event_id) DO NOTHING RETURNING word,correct`;
      if(!inserted.length){const [old]=await sql`SELECT word,correct FROM vocabulary_reviews WHERE user_id=${user.id} AND event_id=${eventId}`;if(old?.word!==data.word||old?.correct!==correct)return json(res,409,{error:'Mã hoạt động đã được sử dụng.'});}
      if(!correct)return json(res,200,{correct:false,xp:await readVerifiedXp(sql,user.id)});
      const points=baseline.reviews?.[data.word]?.lastReviewed?0:5;
      await sql`INSERT INTO learning_awards(user_id,event_key,points,details) VALUES (${user.id},${'recall:'+data.word},${points},${JSON.stringify({word:data.word})}::jsonb) ON CONFLICT(user_id,event_key) DO NOTHING`;
      return json(res,200,{correct:true,xp:await readVerifiedXp(sql,user.id)});
    }
    if (action === 'lesson-grade' && req.method === 'POST') {
      if (data.email !== user.email) return json(res, 409, { error: 'Tài khoản đã thay đổi.' });
      const { unitId, answers, attemptId } = data;
      if (typeof attemptId !== 'string' || !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(attemptId)) return json(res, 400, {error:'Mã lần làm bài không hợp lệ.'});
      const graded = gradeLesson(unitId, answers);
      if (!graded) return json(res, 400, {error:'Bài học hoặc câu trả lời không hợp lệ.'});
      const existing = await sql`SELECT unit_id, score, correct_count FROM lesson_attempts WHERE user_id=${user.id} AND attempt_id=${attemptId}`;
      if (existing.length) {
        if (existing[0].unit_id !== unitId) return json(res, 409, {error:'Mã lần làm bài đã được sử dụng.'});
        return json(res, 200, {score:Number(existing[0].score),correctCount:Number(existing[0].correct_count),xp:await readVerifiedXp(sql,user.id)});
      }
      if (!await takeRateLimit(sql,hashToken('lesson:'+user.email),60)) return json(res,429,{error:'Quá nhiều lần nộp bài.'});
      const old = await sql`SELECT progress FROM learning_progress WHERE user_id=${user.id}`;
      const verified = await sql`SELECT unit_id, MAX(score) AS score FROM lesson_attempts WHERE user_id=${user.id} GROUP BY unit_id`;
      const best=mergeVerifiedScores(old[0]?.progress,verified);
      if (graded.prerequisite && (best.unitScores[graded.prerequisite]||0)<70) return json(res,403,{error:'Hãy hoàn thành bài trước.'});
      await readVerifiedXp(sql,user.id,verified);
      const rows = await sql`WITH submitted AS (INSERT INTO lesson_attempts (user_id,attempt_id,unit_id,score,correct_count) VALUES (${user.id},${attemptId},${unitId},${graded.score},${graded.correctCount}) ON CONFLICT (user_id,attempt_id) DO NOTHING RETURNING user_id,attempt_id,unit_id,score,correct_count), details AS (INSERT INTO exercise_attempts(user_id,attempt_id,question_index,correct) SELECT submitted.user_id,submitted.attempt_id,(e.ordinality-1)::int,e.value::boolean FROM submitted CROSS JOIN jsonb_array_elements_text(${JSON.stringify(graded.results)}::jsonb) WITH ORDINALITY AS e(value,ordinality) RETURNING question_index) SELECT unit_id,score,correct_count FROM submitted`;
      const saved=rows[0] || (await sql`SELECT unit_id,score,correct_count FROM lesson_attempts WHERE user_id=${user.id} AND attempt_id=${attemptId}`)[0];
      if (saved.unit_id!==unitId) return json(res,409,{error:'Mã lần làm bài đã được sử dụng.'});
      return json(res,200,{score:Number(saved.score),correctCount:Number(saved.correct_count),xp:await readVerifiedXp(sql,user.id)});
    }
    if (action === 'progress' && req.method === 'GET') {
      const rows = await sql`SELECT progress, revision FROM learning_progress WHERE user_id = ${user.id} LIMIT 1`;
      const verified = await sql`SELECT unit_id, MAX(score) AS score FROM lesson_attempts WHERE user_id=${user.id} GROUP BY unit_id`;
      const old = rows[0]?.progress ?? null;
      const xp=await readVerifiedXp(sql,user.id,verified);
      const placement=(await sql`SELECT level FROM placement_attempts WHERE user_id=${user.id} ORDER BY created_at DESC,event_id DESC LIMIT 1`)[0]??(await sql`SELECT details FROM learning_awards WHERE user_id=${user.id} AND event_key='placement'`)[0]?.details;
      const progress = old || verified.length || xp>0 || placement ? { ...initialProgress, ...old, ...mergeVerifiedScores(old, verified), ...(placement?{placementCompleted:true,placementLevel:placement.level,level:old?.level??placement.level}:{}),xp } : null;
      return json(res, 200, { progress, revision: Number(rows[0]?.revision ?? 0), email: user.email });
    }
    if (action === 'progress' && req.method === 'PUT') {
      let progress = data.progress;
      if (data.email !== user.email) return json(res, 409, { error: 'Tài khoản đã thay đổi. Vui lòng tải lại trước khi đồng bộ.' });
      if (!validProgress(progress) || !validRevision(data.revision)) return json(res, 400, { error: 'Tiến độ hoặc phiên bản dữ liệu không hợp lệ.' });
      const old = await sql`SELECT progress FROM learning_progress WHERE user_id=${user.id}`;
      const verified = await sql`SELECT unit_id, MAX(score) AS score FROM lesson_attempts WHERE user_id=${user.id} GROUP BY unit_id`;
      const authoritative=mergeVerifiedScores(old[0]?.progress,verified);
      if (!acceptsScoreClaims(progress,authoritative)) return json(res,400,{error:'Điểm bài học phải được máy chủ xác nhận.'});
      const xp=await readVerifiedXp(sql,user.id,verified);
      progress={...progress,...authoritative,xp};
      const rows = data.revision === 0 ? await sql`WITH saved AS (INSERT INTO learning_progress (user_id, progress, updated_at, revision) VALUES (${user.id}, ${JSON.stringify(progress)}::jsonb, NOW(), 1) ON CONFLICT (user_id) DO NOTHING RETURNING revision), history AS (INSERT INTO study_sessions(user_id,event_key,study_day,seconds) SELECT ${user.id},e.key,(e.value->>'day')::date,(e.value->>'seconds')::int FROM saved CROSS JOIN jsonb_each(${JSON.stringify(progress.studyEvents||{})}::jsonb) e ON CONFLICT(user_id,event_key) DO UPDATE SET seconds=GREATEST(study_sessions.seconds,EXCLUDED.seconds),updated_at=NOW() RETURNING event_key) SELECT revision FROM saved` : await sql`WITH saved AS (UPDATE learning_progress SET progress = ${JSON.stringify(progress)}::jsonb, updated_at = NOW(), revision = revision + 1 WHERE user_id = ${user.id} AND revision = ${data.revision} RETURNING revision), history AS (INSERT INTO study_sessions(user_id,event_key,study_day,seconds) SELECT ${user.id},e.key,(e.value->>'day')::date,(e.value->>'seconds')::int FROM saved CROSS JOIN jsonb_each(${JSON.stringify(progress.studyEvents||{})}::jsonb) e ON CONFLICT(user_id,event_key) DO UPDATE SET seconds=GREATEST(study_sessions.seconds,EXCLUDED.seconds),updated_at=NOW() RETURNING event_key) SELECT revision FROM saved`;
      if (!rows.length) return json(res, 409, { error: 'Tiến độ đã thay đổi trên thiết bị khác.' });
      return json(res, 200, { ok: true, revision: Number(rows[0].revision), xp, progress });
    }
    return json(res, 404, { error: 'API không tồn tại.' });
  } catch (error) {
    if (error.message === 'TOO_LARGE') return json(res, 413, { error: 'Yêu cầu quá lớn.' });
    if (error instanceof SyntaxError) return json(res, 400, { error: 'JSON không hợp lệ.' });
    console.error('Auth API error:', error?.code || error?.name || 'UnknownError');
    return json(res, 500, { error: 'Lỗi máy chủ. Vui lòng thử lại.' });
  }
}

}
export default observeHandler('auth',createAuthHandler());

export const config = { api: { bodyParser: { sizeLimit: '3mb' } } };