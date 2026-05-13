import axios, {
  AxiosError,
  AxiosHeaders,
  type AxiosRequestConfig,
  type InternalAxiosRequestConfig,
} from 'axios';
import { API_URL } from '../constants/config';
import {
  clearAuthSession,
  getAuthToken,
  getRefreshToken,
  useAuthStore,
} from '../store/auth.store';

export const api = axios.create({
  baseURL: API_URL,
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
});

// Sentinel header on the original request marking that it was retried after
// a refresh, so a second 401 doesn't loop into another refresh attempt.
const RETRY_FLAG = '__trixmaRetried';

api.interceptors.request.use((config) => {
  const token = getAuthToken();
  if (token) {
    const headers = AxiosHeaders.from(config.headers);
    headers.set('Authorization', `Bearer ${token}`);
    config.headers = headers;
  }
  return config;
});

// Single-flight refresh: if many requests fail with 401 simultaneously, the
// first one performs the refresh; the rest await its outcome and reuse the
// new access token. Avoids hammering /auth/refresh.
let refreshInFlight: Promise<string | null> | null = null;

async function performRefresh(): Promise<string | null> {
  const refreshToken = getRefreshToken();
  if (!refreshToken) return null;
  try {
    // Bare axios call so we don't recurse through this interceptor.
    const { data } = await axios.post<{ access_token: string; refresh_token: string }>(
      `${API_URL}/auth/refresh`,
      { refresh_token: refreshToken },
      { timeout: 15000 },
    );
    await useAuthStore.getState().setTokens(data.access_token, data.refresh_token);
    return data.access_token;
  } catch {
    return null;
  }
}

api.interceptors.response.use(
  (res) => res,
  async (error: AxiosError) => {
    const original = error.config as
      | (InternalAxiosRequestConfig & { [RETRY_FLAG]?: boolean })
      | undefined;

    // Refresh endpoint failing: nothing to do, just propagate so caller wipes.
    const url = original?.url ?? '';
    if (url.includes('/auth/refresh')) {
      return Promise.reject(error);
    }

    if (error.response?.status === 401 && original && !original[RETRY_FLAG]) {
      original[RETRY_FLAG] = true;

      if (!refreshInFlight) {
        refreshInFlight = performRefresh().finally(() => {
          refreshInFlight = null;
        });
      }
      const newToken = await refreshInFlight;

      if (newToken) {
        const headers = AxiosHeaders.from(original.headers);
        headers.set('Authorization', `Bearer ${newToken}`);
        original.headers = headers;
        return api.request(original as AxiosRequestConfig);
      }

      // Refresh failed — wipe session, root layout's gate routes to /login.
      await clearAuthSession();
    }

    return Promise.reject(error);
  },
);

export interface ApiErrorShape {
  message?: string | string[];
  error?: string;
  statusCode?: number;
}

export function extractErrorMessage(err: unknown, fallback = 'Something went wrong'): string {
  if (axios.isAxiosError<ApiErrorShape>(err)) {
    const data = err.response?.data;
    const msg = data?.message;
    if (Array.isArray(msg)) return msg.join(', ');
    if (typeof msg === 'string') return msg;
    if (data?.error) return data.error;
    if (err.message) return err.message;
  }
  if (err instanceof Error) return err.message;
  return fallback;
}
