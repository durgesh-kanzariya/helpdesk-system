import { apiClient } from './client';
import { PageResponse, AdminUserResponse } from '../types';

/**
 * Users API Service
 * Interacts with ASP.NET Core UsersController (/api/users)
 */
export const usersApi = {
  /**
   * Get paginated user accounts (Admin only)
   * Route: GET /api/users
   */
  async getUsers(page: number = 1, pageSize: number = 100): Promise<PageResponse<AdminUserResponse>> {
    const response = await apiClient.get<PageResponse<AdminUserResponse>>('/api/users', {
      params: { page, pageSize },
    });
    return response.data;
  },
};
