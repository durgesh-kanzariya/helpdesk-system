import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import { getToken, clearSession } from '../utils/tokenStorage';
import { extractErrorMessage } from '../utils/errorExtractor';
import { queryClient } from '../queryClient';

// Centralized Axios client reading VITE_API_BASE_URL with fallback to localhost backend
export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'https://localhost:7089',
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
});

/**
 * Checks whether the request URL targets a public authentication endpoint
 * (login or registration), which should not trigger session clearance on 401.
 */
export function isPublicAuthEndpoint(url?: string): boolean {
  if (!url) return false;
  return /(^|\/)api\/auth\/(login|register)($|\?)/i.test(url) || /(^|\/)auth\/(login|register)($|\?)/i.test(url);
}

// Redirect guard to avoid repeated redirects across concurrent 401 responses
let isRedirecting = false;

/**
 * Helper to inspect or reset the redirect state (primarily for automated testing).
 */
export const _resetRedirectLock = (): void => {
  isRedirecting = false;
};

// ==========================================
// Request Interceptor: Attach JWT Bearer Token
// ==========================================
apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = getToken();
    if (token) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// ==========================================
// Response Interceptor: Session & Error Handling
// ==========================================
apiClient.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (axios.isAxiosError(error)) {
      // Attach extracted user-friendly message without interfering with AxiosError structure
      const userMessage = extractErrorMessage(error);
      (error as AxiosError & { userMessage?: string; extractedMessage?: string }).userMessage = userMessage;
      (error as AxiosError & { userMessage?: string; extractedMessage?: string }).extractedMessage = userMessage;

      const status = error.response?.status;
      const url = error.config?.url;

      // 401 Unauthorized handling for authenticated requests:
      // - Skip public auth endpoints (e.g. invalid credentials on login / conflict on register)
      // - Clear session and redirect to /login?expired=true for authenticated requests
      if (status === 401 && !isPublicAuthEndpoint(url)) {
        clearSession();
        queryClient.clear();

        if (typeof window !== 'undefined') {
          const isAuthPage =
            window.location.pathname.startsWith('/login') ||
            window.location.pathname.startsWith('/register');
          if (!isAuthPage && !isRedirecting) {
            isRedirecting = true;
            window.location.href = '/login?expired=true';
          }
        }
      }
      // 403 Forbidden indicates insufficient permissions (e.g. Employee accessing Admin route),
      // and must NOT clear the session or redirect to login.
    }

    // Always reject with the original error to preserve error propagation for React Query and callers
    return Promise.reject(error);
  }
);

export default apiClient;
