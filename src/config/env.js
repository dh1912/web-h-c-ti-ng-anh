export const API_ENABLED = import.meta.env.VITE_AUTH_MODE === 'production';

export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');
