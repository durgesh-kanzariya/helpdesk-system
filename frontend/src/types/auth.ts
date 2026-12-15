export type UserRole = 'Requester' | 'Assignee' | 'Admin';

export interface RegisterRequest {
  name: string;
  email: string;
  password: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface AuthUserResponse {
  id: number;
  name: string;
  email: string;
  role: UserRole;
}

export interface LoginResponse {
  accessToken: string;
  expiresAtUtc: string;
  user: AuthUserResponse;
}

export interface UpdateProfileRequest {
  name: string;
}
