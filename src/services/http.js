import { API_BASE_URL } from '../config/env.js';

export function buildApiUrl(path) {
  if (/^https?:\/\//i.test(path)) return path;
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE_URL}${normalizedPath}`;
}

export async function apiFetch(path, options = {}) {
  const { timeoutMs, headers, signal, ...rest } = options;
  const url = buildApiUrl(path);

  let controller = null;
  let timeoutId = null;
  let fetchSignal = signal;

  if (Number.isFinite(timeoutMs) && timeoutMs > 0 && !signal) {
    controller = new AbortController();
    fetchSignal = controller.signal;
    timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  }

  let response;
  try {
    response = await fetch(url, {
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...headers,
      },
      ...rest,
      signal: fetchSignal,
    });
  } catch (error) {
    if (error?.name === 'AbortError') {
      throw new Error('Máy chủ phản hồi quá lâu. Vui lòng thử lại sau.');
    }
    throw new Error('Không kết nối được máy chủ. Kiểm tra kết nối mạng và thử lại.');
  } finally {
    if (timeoutId !== null) clearTimeout(timeoutId);
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error(data.error || 'Yêu cầu thất bại. Vui lòng thử lại.');
    err.status = response.status;
    err.data = data;
    throw err;
  }

  return data;
}
