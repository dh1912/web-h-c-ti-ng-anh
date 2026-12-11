const USERS_KEY = 'lingua-users-v1';
const SESSION_KEY = 'lingua-session-v1';
export const API_ENABLED = import.meta.env.VITE_AUTH_MODE === 'production';

async function request(path, options = {}) {
  let response;
  try { response = await fetch(path, { credentials: 'include', signal: AbortSignal.timeout(15000), headers: { 'Content-Type': 'application/json', ...options.headers }, ...options }); }
  catch { throw new Error('Không kết nối được máy chủ. Kiểm tra kết nối mạng và thử lại.'); }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {const error=new Error(data.error || 'Yêu cầu thất bại. Vui lòng thử lại.');error.status=response.status;throw error;}
  return data;
}

export async function restoreSession() {
  if (!API_ENABLED) return loadSession();
  try { const { user } = await request('/api/auth?action=session'); return user; }
  catch(error) { if(error.status===401)return null;throw error; }
}

function readUsers() {
  try {
    const users = JSON.parse(localStorage.getItem(USERS_KEY) || '[]');
    return Array.isArray(users) ? users : [];
  } catch {
    return [];
  }
}

async function hashPassword(password) {
  if (globalThis.crypto?.subtle && globalThis.crypto?.getRandomValues) {
    const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
    const key = await globalThis.crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
    const bits = await globalThis.crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: 120000, hash: 'SHA-256' }, key, 256);
    return { salt: Array.from(salt, (byte) => byte.toString(16).padStart(2, '0')).join(''), hash: Array.from(new Uint8Array(bits), (byte) => byte.toString(16).padStart(2, '0')).join('') };
  }
  throw new Error('Trình duyệt cần hỗ trợ Web Crypto để tạo tài khoản ngoại tuyến.');
}

async function verifyPassword(password, salt, expected) {
  if (salt === 'local-demo') { let hash = 2166136261; for (const char of password) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619); return (hash >>> 0).toString(16) === expected; }
  if (!globalThis.crypto?.subtle) return false;
  const key = await globalThis.crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const saltBytes = new Uint8Array(salt.match(/.{2}/g).map((byte) => Number.parseInt(byte, 16)));
  const bits = await globalThis.crypto.subtle.deriveBits({ name: 'PBKDF2', salt: saltBytes, iterations: 120000, hash: 'SHA-256' }, key, 256);
  const actual = Array.from(new Uint8Array(bits), (byte) => byte.toString(16).padStart(2, '0')).join('');
  return actual === expected;
}

export function loadSession() {
  try {
    const session = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
    return session && typeof session.email === 'string' ? session : null;
  } catch {
    return null;
  }
}

async function registerLocally({ name, email, password }) {
  const normalizedEmail = email.trim().toLowerCase();
  const users = readUsers();
  if (users.some((user) => user.email === normalizedEmail)) throw new Error('Địa chỉ email này đã được đăng ký.');
  const credentials = await hashPassword(password);
  const user = { name: name.trim(), email: normalizedEmail, ...credentials, createdAt: new Date().toISOString() };
  try {
    localStorage.setItem(USERS_KEY, JSON.stringify([...users, user]));
    const session = { name: user.name, email: user.email };
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    return session;
  } catch {
    throw new Error('Không thể lưu tài khoản trên thiết bị này. Hãy kiểm tra dung lượng trình duyệt.');
  }
}

async function loginLocally({ email, password }) {
  const normalizedEmail = email.trim().toLowerCase();
  const user = readUsers().find((item) => item.email === normalizedEmail);
  if (!user || !await verifyPassword(password, user.salt, user.hash)) throw new Error('Email hoặc mật khẩu không chính xác.');
  if(user.salt==='local-demo'&&globalThis.crypto?.subtle){try{const credentials=await hashPassword(password);localStorage.setItem(USERS_KEY,JSON.stringify(readUsers().map(u=>u.email===user.email?{...u,...credentials}:u)));}catch{/* keep old account if upgrade cannot be saved */}}
  const session = { name: user.name, email: user.email };
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    return session;
  } catch {
    throw new Error('Không thể lưu phiên đăng nhập trong trình duyệt.');
  }
}

export function logoutUser() {
  try { localStorage.removeItem(SESSION_KEY); } catch { /* Storage unavailable */ }
}

export async function registerUser(credentials) {
  if (!API_ENABLED) return registerLocally(credentials);
  return (await request('/api/auth?action=register', { method: 'POST', body: JSON.stringify(credentials) })).user;
}

export async function loginUser(credentials) {
  if (!API_ENABLED) return loginLocally(credentials);
  return (await request('/api/auth?action=login', { method: 'POST', body: JSON.stringify(credentials) })).user;
}

export async function changePassword(email,currentPassword,newPassword) {
  return request('/api/auth?action=password-change',{method:'POST',body:JSON.stringify({email,currentPassword,newPassword})});
}
export async function createRecoveryCode(email,currentPassword) {
  return request('/api/auth?action=recovery-code',{method:'POST',body:JSON.stringify({email,currentPassword})});
}
export async function recoverAccount(email,code,newPassword) {
  return request('/api/auth?action=recover',{method:'POST',body:JSON.stringify({email,code,newPassword})});
}
export function accountSecurityRequest(action,payload){return request('/api/auth?action='+action,payload===undefined?{}:{method:'POST',body:JSON.stringify(payload)});}
export async function logoutRemote() {
  if (!API_ENABLED) { logoutUser(); return; }
  await request('/api/auth?action=logout', { method: 'POST', body: '{}' });
}

