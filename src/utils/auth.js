import {readDemoAuth,registerDemoUser,saveDemoLogin,clearDemoSession} from './demo-auth-store.js';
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

export async function loadSession(){return (await readDemoAuth()).session;}
async function registerLocally({name,email,password}){
 const credentials=await hashPassword(password);
 return registerDemoUser({name:name.trim(),email:email.trim().toLowerCase(),...credentials,createdAt:new Date().toISOString()});
}
async function loginLocally({email,password}){
 const user=(await readDemoAuth()).users.find(u=>u.email===email.trim().toLowerCase());
 if(!user||!await verifyPassword(password,user.salt,user.hash))throw Error('Email hoặc mật khẩu không chính xác.');
 const upgraded=user.salt==='local-demo'?await hashPassword(password):null;
 return saveDemoLogin(user,upgraded);
}
export async function logoutUser(){await clearDemoSession();}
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
  if (!API_ENABLED) { await logoutUser(); return; }
  await request('/api/auth?action=logout', { method: 'POST', body: '{}' });
}

