import axios from 'axios';

export function getApiBaseUrl(): string {
  if (typeof window !== 'undefined') {
    const envUrl = process.env.NX_APP_API_URL;
    if (envUrl && envUrl.trim().length > 0) {
      return envUrl.replace(/\/$/, '');
    }
    // In production/Docker behind Nginx reverse proxy, API is on the same origin under /api
    if (window.location.port === '4200') {
      return 'http://localhost:3333';
    }
    return window.location.origin;
  }
  return process.env.NX_APP_API_URL || 'http://localhost:3333';
}

const instance = axios.create({
  withCredentials: true,
  baseURL: `${getApiBaseUrl()}/api`
});

instance.interceptors.request.use((config) => {
  const token = typeof window !== 'undefined' ? localStorage.getItem('kkbets_token') : null;
  if (token) {
    config.headers = config.headers || {};
    (config.headers as any).Authorization = `Bearer ${token}`;
  }
  return config;
});

export default instance;
