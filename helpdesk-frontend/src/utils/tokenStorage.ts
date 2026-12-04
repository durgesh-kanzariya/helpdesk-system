import { AuthUserResponse } from '../types';

const TOKEN_KEY = 'helpdesk_token';
const USER_KEY = 'helpdesk_user';

const isStorageAvailable = (): boolean => {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  } catch {
    return false;
  }
};

/**
 * Retrieves the stored JWT access token, or null if not found.
 */
export function getToken(): string | null {
  if (!isStorageAvailable()) return null;
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

/**
 * Stores the JWT access token under the namespaced key.
 */
export function setToken(token: string): void {
  if (!isStorageAvailable()) return;
  try {
    localStorage.setItem(TOKEN_KEY, token);
  } catch {
    // Fail silently without crashing in restricted storage environments
  }
}

/**
 * Retrieves the stored user profile, safely handling missing or malformed data.
 */
export function getUser(): AuthUserResponse | null {
  if (!isStorageAvailable()) return null;
  try {
    const raw = localStorage.getItem(USER_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as AuthUserResponse;
    if (parsed && typeof parsed === 'object' && parsed.id && parsed.email && parsed.role) {
      return parsed;
    }

    // Malformed schema: purge invalid item
    localStorage.removeItem(USER_KEY);
    return null;
  } catch {
    // Corrupted JSON: purge invalid item
    try {
      localStorage.removeItem(USER_KEY);
    } catch {
      // Ignore storage errors
    }
    return null;
  }
}

/**
 * Stores the authenticated user profile under the namespaced key.
 */
export function setUser(user: AuthUserResponse): void {
  if (!isStorageAvailable()) return;
  try {
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  } catch {
    // Fail silently in restricted storage environments
  }
}

/**
 * Clears both the authentication token and cached user profile together.
 */
export function clearSession(): void {
  if (!isStorageAvailable()) return;
  try {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  } catch {
    // Ignore storage errors
  }
}
