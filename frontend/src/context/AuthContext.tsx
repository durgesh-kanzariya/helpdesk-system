import React, { createContext, useState, useEffect, useRef, useMemo, useCallback } from 'react';
import axios from 'axios';
import {
  AuthUserResponse,
  LoginRequest,
  LoginResponse,
  RegisterRequest,
  UpdateProfileRequest,
} from '../types';
import {
  getToken,
  getRefreshToken,
  setToken,
  setRefreshToken,
  setUser,
  clearSession,
} from '../utils/tokenStorage';
import { authApi } from '../api/authApi';
import { queryClient } from '../queryClient';

export interface AuthContextType {
  user: AuthUserResponse | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isServerUnreachable: boolean;
  login: (credentials: LoginRequest) => Promise<LoginResponse>;
  register: (data: RegisterRequest) => Promise<AuthUserResponse>;
  updateProfile: (data: UpdateProfileRequest) => Promise<AuthUserResponse>;
  logout: () => void;
  retryAuth: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUserState] = useState<AuthUserResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(() => {
    // If a token exists in storage, we verify it against the backend on startup
    return !!getToken();
  });
  const [isServerUnreachable, setIsServerUnreachable] = useState<boolean>(false);

  const isInitialized = useRef(false);
  const previousUserIdRef = useRef<number | null>(null);

  // Monitor authenticated user ID changes to ensure complete cache isolation between accounts
  useEffect(() => {
    const currentId = user?.id ?? null;
    if (previousUserIdRef.current !== null && previousUserIdRef.current !== currentId) {
      // User switched or logged out: purge query cache
      queryClient.clear();
    }
    previousUserIdRef.current = currentId;
  }, [user?.id]);

  const verifySession = useCallback(async (): Promise<void> => {
    const token = getToken();
    if (!token) {
      clearSession();
      queryClient.clear();
      setUserState(null);
      setIsLoading(false);
      setIsServerUnreachable(false);
      return;
    }

    setIsLoading(true);
    setIsServerUnreachable(false);

    try {
      const verifiedUser = await authApi.getCurrentUser();
      setUserState(verifiedUser);
      setUser(verifiedUser);
      setIsServerUnreachable(false);
    } catch (error: unknown) {
      if (axios.isAxiosError(error) && error.response?.status === 401) {
        // Token confirmed invalid or expired by backend: purge session and cache
        clearSession();
        queryClient.clear();
        setUserState(null);
        setIsServerUnreachable(false);
      } else {
        // Temporary network failure or backend service offline:
        // Do NOT silently trust cached roles or grant unverified authorization.
        // Retain the stored token so the session can resume once connectivity is restored,
        // but transition to an explicit unresolved / offline authentication state.
        setUserState(null);
        setIsServerUnreachable(true);
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Session Initialization on Application Startup
  useEffect(() => {
    if (isInitialized.current) return;
    isInitialized.current = true;

    verifySession();
  }, [verifySession]);

  const login = useCallback(async (credentials: LoginRequest): Promise<LoginResponse> => {
    setIsServerUnreachable(false);
    // Purge query cache before establishing new session to prevent leaking prior user data
    queryClient.clear();
    const response = await authApi.login(credentials);
    setToken(response.accessToken);
    if (response.refreshToken) {
      setRefreshToken(response.refreshToken);
    }
    setUser(response.user);
    setUserState(response.user);
    return response;
  }, []);

  const register = useCallback(async (data: RegisterRequest): Promise<AuthUserResponse> => {
    queryClient.clear();
    const response = await authApi.register(data);
    return response;
  }, []);

  const updateProfile = useCallback(async (data: UpdateProfileRequest): Promise<AuthUserResponse> => {
    const updatedUser = await authApi.updateProfile(data);
    setUser(updatedUser);
    setUserState(updatedUser);
    queryClient.invalidateQueries({ queryKey: ['tickets'] });
    queryClient.invalidateQueries({ queryKey: ['users'] });
    return updatedUser;
  }, []);

  const logout = useCallback((): void => {
    const refreshToken = getRefreshToken();
    if (refreshToken) {
      authApi.logout(refreshToken).catch(() => {
        // Logout should always succeed locally even if the network call fails.
      });
    }
    clearSession();
    queryClient.clear();
    setUserState(null);
    setIsServerUnreachable(false);
  }, []);

  const retryAuth = useCallback(async (): Promise<void> => {
    await verifySession();
  }, [verifySession]);

  const contextValue = useMemo<AuthContextType>(() => ({
    user,
    isAuthenticated: !!user && !!getToken() && !isServerUnreachable,
    isLoading,
    isServerUnreachable,
    login,
    register,
    updateProfile,
    logout,
    retryAuth,
  }), [user, isLoading, isServerUnreachable, login, register, updateProfile, logout, retryAuth]);

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
};
