export const SESSION_COOKIE_NAME = 'lingua_session';

const DEFAULT_CORS_ORIGINS = [
  'capacitor://localhost',
  'https://localhost',
  'http://localhost',
  'http://localhost:5173',
  'http://localhost:4174',
];

function normalizeOrigin(origin) {
  return String(origin || '').trim().replace(/\/+$/, '');
}

function getAllowedCorsOrigins() {
  const allowed = new Set(DEFAULT_CORS_ORIGINS);
  const raw = process.env.CORS_ALLOWED_ORIGINS || '';
  for (const item of raw.split(',')) {
    const normalized = normalizeOrigin(item);
    if (normalized && normalized !== '*') {
      allowed.add(normalized);
    }
  }
  return allowed;
}

function isAllowedOrigin(origin) {
  const normalized = normalizeOrigin(origin);
  if (!normalized) return false;
  return getAllowedCorsOrigins().has(normalized);
}

function isCrossOriginRequest(req) {
  const origin = normalizeOrigin(req?.headers?.origin);
  if (!origin || !isAllowedOrigin(origin)) return false;

  const rawHost = req?.headers?.['x-forwarded-host'] || req?.headers?.host || '';
  const currentHost = String(rawHost).split(',')[0].trim().toLowerCase();
  if (!currentHost) return false;

  try {
    const originUrl = new URL(origin);
    return originUrl.host.toLowerCase() !== currentHost;
  } catch {
    return false;
  }
}

export function applyCors(req, res) {
  const origin = normalizeOrigin(req?.headers?.origin);
  if (origin && isAllowedOrigin(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  }

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    if (typeof res.status === 'function') {
      res.status(204);
    }
    res.end();
    return true;
  }

  return false;
}

function createTooLargeError() {
  const error = new Error('TOO_LARGE');
  error.code = 'TOO_LARGE';
  return error;
}

export function json(res, status, body, headers = {}) {
  res.statusCode = status;
  if (typeof res.status === 'function') {
    res.status(status);
  }
  res.setHeader('Cache-Control', 'no-store');
  for (const [key, value] of Object.entries(headers)) {
    if (value !== undefined) {
      res.setHeader(key, value);
    }
  }
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
}

export async function readJsonBody(req, maxBytes = 64_000) {
  const limit = Number.isFinite(maxBytes) && maxBytes > 0 ? maxBytes : 64_000;

  if (req.body !== undefined && req.body !== null) {
    if (Buffer.isBuffer(req.body)) {
      if (req.body.byteLength > limit) throw createTooLargeError();
      const text = req.body.toString('utf8').trim();
      return text ? JSON.parse(text) : {};
    }
    if (typeof req.body === 'string') {
      if (Buffer.byteLength(req.body, 'utf8') > limit) throw createTooLargeError();
      const text = req.body.trim();
      return text ? JSON.parse(text) : {};
    }
    if (typeof req.body === 'object') {
      const serialized = JSON.stringify(req.body);
      if (Buffer.byteLength(serialized, 'utf8') > limit) throw createTooLargeError();
      return req.body;
    }
    return {};
  }

  const chunks = [];
  let totalBytes = 0;

  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), 'utf8');
    totalBytes += buffer.byteLength;
    if (totalBytes > limit) {
      throw createTooLargeError();
    }
    chunks.push(buffer);
  }

  if (chunks.length === 0) return {};
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  return raw ? JSON.parse(raw) : {};
}

export function parseCookies(req) {
  const header = req?.headers?.cookie;
  if (!header || typeof header !== 'string') return {};

  const result = {};
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index <= 0) continue;
    const key = part.slice(0, index).trim();
    const rawValue = part.slice(index + 1).trim();
    if (!key) continue;
    try {
      result[key] = decodeURIComponent(rawValue);
    } catch {
      result[key] = rawValue;
    }
  }
  return result;
}

export function buildSessionCookie(token, maxAgeSec, req) {
  const safeMaxAge = Math.max(0, Math.floor(Number(maxAgeSec) || 0));
  const cookieValue = token && safeMaxAge > 0 ? encodeURIComponent(String(token)) : '';
  const isProd = process.env.NODE_ENV === 'production';
  const crossOrigin = isProd && isCrossOriginRequest(req);
  const parts = [
    `${SESSION_COOKIE_NAME}=${cookieValue}`,
    'Path=/',
    'HttpOnly',
    `SameSite=${crossOrigin ? 'None' : 'Lax'}`,
    `Max-Age=${safeMaxAge}`,
  ];
  if (isProd) {
    parts.push('Secure');
  }
  return parts.join('; ');
}

export function getClientIp(req) {
  const forwarded = req?.headers?.['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    const firstIp = forwarded.split(',')[0].trim();
    if (firstIp) return firstIp;
  }
  const realIp = req?.headers?.['x-real-ip'];
  if (typeof realIp === 'string' && realIp.trim()) {
    return realIp.trim();
  }
  return req?.socket?.remoteAddress || req?.connection?.remoteAddress || 'unknown';
}
