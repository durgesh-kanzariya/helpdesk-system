import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import {
  getToken,
  getRefreshToken,
  setToken,
  setRefreshToken,
  setUser,
  clearSession,
} from '../utils/tokenStorage';
import { extractErrorMessage } from '../utils/errorExtractor';
import { queryClient } from '../queryClient';
import { LoginResponse } from '../types';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://localhost:7089';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 30000,
});

export function isPublicAuthEndpoint(url?: string): boolean {
  if (!url) return false;
  return (
    /(^|\/)api\/auth\/(login|register|refresh|logout|forgot-password|reset-password)($|\?)/i.test(url) ||
    /(^|\/)auth\/(login|register|refresh|logout|forgot-password|reset-password)($|\?)/i.test(url)
  );
}

let isRedirecting = false;
let isRefreshing = false;
let pendingQueue: Array<{
  resolve: (token: string) => void;
  reject: (err: unknown) => void;
}> = [];

const flushQueue = (error: unknown, token: string | null) => {
  pendingQueue.forEach(({ resolve, reject }) => {
    if (error || !token) {
      reject(error);
    } else {
      resolve(token);
    }
  });
  pendingQueue = [];
};

export const _resetRedirectLock = (): void => {
  isRedirecting = false;
};

const forceExpireSession = () => {
  clearSession();
  queryClient.clear();

  if (typeof window !== 'undefined') {
    const isAuthPage =
      window.location.pathname.startsWith('/login') ||
      window.location.pathname.startsWith('/register') ||
      window.location.pathname.startsWith('/forgot-password') ||
      window.location.pathname.startsWith('/reset-password');
    if (!isAuthPage && !isRedirecting) {
      isRedirecting = true;
      window.location.href = '/login?expired=true';
    }
  }
};

apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = getToken();
    if (token) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

apiClient.interceptors.response.use(
  (response) => response,
  async (error: unknown) => {
    if (axios.isAxiosError(error)) {
      const userMessage = extractErrorMessage(error);
      (error as AxiosError & { userMessage?: string; extractedMessage?: string }).userMessage = userMessage;
      (error as AxiosError & { userMessage?: string; extractedMessage?: string }).extractedMessage = userMessage;

      const status = error.response?.status;
      const originalConfig = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;
      const url = originalConfig?.url;

      if (status === 401 && !isPublicAuthEndpoint(url)) {
        const storedRefreshToken = getRefreshToken();
        if (storedRefreshToken && originalConfig && !originalConfig._retry) {
          originalConfig._retry = true;

          if (isRefreshing) {
            return new Promise((resolve, reject) => {
              pendingQueue.push({
                resolve: (newToken) => {
                  originalConfig.headers = originalConfig.headers || {};
                  originalConfig.headers.Authorization = `Bearer ${newToken}`;
                  resolve(apiClient(originalConfig));
                },
                reject,
              });
            });
          }

          isRefreshing = true;
          try {
            const refreshRes = await axios.post<LoginResponse>(
              `${API_BASE_URL}/api/auth/refresh`,
              { refreshToken: storedRefreshToken },
              { headers: { 'Content-Type': 'application/json' }, timeout: 15000 }
            );
            const data = refreshRes.data;
            setToken(data.accessToken);
            if (data.refreshToken) setRefreshToken(data.refreshToken);
            setUser(data.user);
            flushQueue(null, data.accessToken);

            originalConfig.headers = originalConfig.headers || {};
            originalConfig.headers.Authorization = `Bearer ${data.accessToken}`;
            return apiClient(originalConfig);
          } catch (refreshError) {
            flushQueue(refreshError, null);
            forceExpireSession();
            return Promise.reject(refreshError);
          } finally {
            isRefreshing = false;
          }
        }

        forceExpireSession();
      }
    }

    return Promise.reject(error);
  }
);

export default apiClient;
