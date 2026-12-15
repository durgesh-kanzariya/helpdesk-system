import { apiClient } from './client';
import { PageResponse, AdminUserResponse, UserRole } from '../types';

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

  async updateRole(userId: number, role: UserRole): Promise<void> {
    await apiClient.patch(`/api/users/${userId}/role`, { role });
  },

  async setActive(userId: number, isActive: boolean): Promise<void> {
    await apiClient.patch(`/api/users/${userId}/active`, { isActive });
  },

  async updateCategories(userId: number, categoryIds: number[]): Promise<void> {
    await apiClient.put(`/api/users/${userId}/categories`, { categoryIds });
  },

  async updateReportingManager(userId: number, reportingManagerId: number | null): Promise<void> {
    await apiClient.patch(`/api/users/${userId}/manager`, { reportingManagerId });
  },
};
