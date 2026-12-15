import apiClient from './client';
import {
  AuthUserResponse,
  LoginRequest,
  LoginResponse,
  RegisterRequest,
  UpdateProfileRequest,
} from '../types';

/**
 * Authentication API Service
 * Interacts with the backend ASP.NET Core AuthController endpoints:
 * - POST /api/auth/login
 * - POST /api/auth/register
 * - GET  /api/auth/me
 *
 * Note: Token storage is intentionally omitted here; session persistence
 * belongs to AuthContext.
 */

/**
 * Authenticates user with email and password.
 * Returns JWT accessToken, expiresAtUtc, and user profile.
 */
export const login = async (credentials: LoginRequest): Promise<LoginResponse> => {
  const response = await apiClient.post<LoginResponse>('/api/auth/login', credentials);
  return response.data;
};

/**
 * Registers a new employee account.
 * Returns the newly created user profile.
 */
export const register = async (data: RegisterRequest): Promise<AuthUserResponse> => {
  const response = await apiClient.post<AuthUserResponse>('/api/auth/register', data);
  return response.data;
};

/**
 * Retrieves profile and claims of the currently authenticated user.
 */
export const getCurrentUser = async (): Promise<AuthUserResponse> => {
  const response = await apiClient.get<AuthUserResponse>('/api/auth/me');
  return response.data;
};

export const updateProfile = async (
  data: UpdateProfileRequest
): Promise<AuthUserResponse> => {
  const response = await apiClient.patch<AuthUserResponse>('/api/auth/me', data);
  return response.data;
};

export const authApi = {
  login,
  register,
  getCurrentUser,
  updateProfile,
};

export default authApi;
