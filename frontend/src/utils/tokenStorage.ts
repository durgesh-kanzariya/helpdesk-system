import { AuthUserResponse } from '../types';

const TOKEN_KEY = 'helpdesk_token';
const REFRESH_TOKEN_KEY = 'helpdesk_refresh_token';
const USER_KEY = 'helpdesk_user';

const isStorageAvailable = (): boolean => {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  } catch {
    return false;
  }
};

export function getToken(): string | null {
  if (!isStorageAvailable()) return null;
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string): void {
  if (!isStorageAvailable()) return;
  try {
    localStorage.setItem(TOKEN_KEY, token);
  } catch {
    // Fail silently without crashing in restricted storage environments
  }
}

export function getRefreshToken(): string | null {
  if (!isStorageAvailable()) return null;
  try {
    return localStorage.getItem(REFRESH_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setRefreshToken(token: string): void {
  if (!isStorageAvailable()) return;
  try {
    localStorage.setItem(REFRESH_TOKEN_KEY, token);
  } catch {
    // Fail silently without crashing in restricted storage environments
  }
}

export function getUser(): AuthUserResponse | null {
  if (!isStorageAvailable()) return null;
  try {
    const raw = localStorage.getItem(USER_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as AuthUserResponse;
    if (parsed && typeof parsed === 'object' && parsed.id && parsed.email && parsed.role) {
      return parsed;
    }

    localStorage.removeItem(USER_KEY);
    return null;
  } catch {
    try {
      localStorage.removeItem(USER_KEY);
    } catch {
      // Ignore storage errors
    }
    return null;
  }
}

export function setUser(user: AuthUserResponse): void {
  if (!isStorageAvailable()) return;
  try {
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  } catch {
    // Fail silently in restricted storage environments
  }
}

export function clearSession(): void {
  if (!isStorageAvailable()) return;
  try {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  } catch {
    // Ignore storage errors
  }
}
