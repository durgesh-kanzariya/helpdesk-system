import { apiClient } from './client';
import { PageResponse, AdminUserResponse, AdminAuditLogResponse, UserRole } from '../types';

export const usersApi = {
  async getUsers(page: number = 1, pageSize: number = 100): Promise<PageResponse<AdminUserResponse>> {
    const response = await apiClient.get<PageResponse<AdminUserResponse>>('/api/users', {
      params: { page, pageSize },
    });
    return response.data;
  },

  async getAuditLogs(
    page: number = 1,
    pageSize: number = 25
  ): Promise<PageResponse<AdminAuditLogResponse>> {
    const response = await apiClient.get<PageResponse<AdminAuditLogResponse>>(
      '/api/users/audit-logs',
      { params: { page, pageSize } }
    );
    return response.data;
  },

  async updateRole(userId: number, role: UserRole): Promise<void> {
    await apiClient.patch(`/api/users/${userId}/role`, { role });
  },

  async setActive(userId: number, isActive: boolean): Promise<void> {
    await apiClient.patch(`/api/users/${userId}/active`, { isActive });
  },

  async unlock(userId: number): Promise<void> {
    await apiClient.post(`/api/users/${userId}/unlock`);
  },

  async updateCategories(userId: number, categoryIds: number[]): Promise<void> {
    await apiClient.put(`/api/users/${userId}/categories`, { categoryIds });
  },

  async updateSubCategories(userId: number, subCategoryIds: number[]): Promise<void> {
    await apiClient.put(`/api/users/${userId}/subcategories`, { subCategoryIds });
  },

  async updateReportingManager(userId: number, reportingManagerId: number | null): Promise<void> {
    await apiClient.patch(`/api/users/${userId}/manager`, { reportingManagerId });
  },
};
