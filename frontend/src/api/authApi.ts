import apiClient from './client';
import {
  AuthUserResponse,
  ChangePasswordRequest,
  ForgotPasswordRequest,
  LoginRequest,
  LoginResponse,
  RegisterRequest,
  ResetPasswordRequest,
  UpdateProfileRequest,
} from '../types';

export const login = async (credentials: LoginRequest): Promise<LoginResponse> => {
  const response = await apiClient.post<LoginResponse>('/api/auth/login', credentials);
  return response.data;
};

export const register = async (data: RegisterRequest): Promise<AuthUserResponse> => {
  const response = await apiClient.post<AuthUserResponse>('/api/auth/register', data);
  return response.data;
};

export const refresh = async (refreshToken: string): Promise<LoginResponse> => {
  const response = await apiClient.post<LoginResponse>('/api/auth/refresh', { refreshToken });
  return response.data;
};

export const logout = async (refreshToken?: string | null): Promise<void> => {
  await apiClient.post('/api/auth/logout', { refreshToken: refreshToken ?? null });
};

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

export const changePassword = async (data: ChangePasswordRequest): Promise<void> => {
  await apiClient.post('/api/auth/change-password', data);
};

export const forgotPassword = async (
  data: ForgotPasswordRequest
): Promise<{ message: string }> => {
  const response = await apiClient.post<{ message: string }>('/api/auth/forgot-password', data);
  return response.data;
};

export const resetPassword = async (
  data: ResetPasswordRequest
): Promise<{ message: string }> => {
  const response = await apiClient.post<{ message: string }>('/api/auth/reset-password', data);
  return response.data;
};

export const authApi = {
  login,
  register,
  refresh,
  logout,
  getCurrentUser,
  updateProfile,
  changePassword,
  forgotPassword,
  resetPassword,
};

export default authApi;
