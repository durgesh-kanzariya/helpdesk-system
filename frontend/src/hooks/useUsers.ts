import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { usersApi } from '../api/usersApi';
import { useAuth } from './useAuth';
import { PageResponse, AdminUserResponse, AdminAuditLogResponse, UserRole } from '../types';

export const userKeys = {
  all: ['users'] as const,
  lists: () => [...userKeys.all, 'list'] as const,
  list: (page?: number, pageSize?: number) =>
    [...userKeys.lists(), { page: page ?? 1, pageSize: pageSize ?? 100 }] as const,
  auditLogs: (page?: number, pageSize?: number) =>
    [...userKeys.all, 'audit-logs', { page: page ?? 1, pageSize: pageSize ?? 25 }] as const,
};

/**
 * Hook to retrieve user accounts (Admin only)
 */
export function useUsers(page: number = 1, pageSize: number = 100) {
  const { user, isAuthenticated, isLoading: isAuthLoading } = useAuth();
  const isAdmin = user?.role === 'Admin';

  return useQuery<PageResponse<AdminUserResponse>, Error>({
    queryKey: userKeys.list(page, pageSize),
    queryFn: () => usersApi.getUsers(page, pageSize),
    enabled: isAuthenticated && !isAuthLoading && isAdmin,
  });
}

/**
 * Hook to retrieve active Assignees eligible to be assigned to tickets.
 * Excludes inactive users, non-Assignees, and the currently logged-in Admin.
 */
export function useActiveAssignees(page: number = 1, pageSize: number = 100) {
  const { user } = useAuth();
  const usersQuery = useUsers(page, pageSize);

  const assignableEmployees = (usersQuery.data?.items || []).filter(
    (u) => u.isActive && u.role === 'Assignee' && u.id !== user?.id
  );

  return {
    ...usersQuery,
    assignableEmployees,
  };
}

export const useActiveEmployees = useActiveAssignees;

export function useUpdateUserRole() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, role }: { userId: number; role: UserRole }) =>
      usersApi.updateRole(userId, role),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: userKeys.all });
    },
  });
}

export function useSetUserActive() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, isActive }: { userId: number; isActive: boolean }) =>
      usersApi.setActive(userId, isActive),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: userKeys.all });
    },
  });
}

export function useUpdateUserCategories() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, categoryIds }: { userId: number; categoryIds: number[] }) =>
      usersApi.updateCategories(userId, categoryIds),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: userKeys.all });
    },
  });
}

export function useUpdateUserSubCategories() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, subCategoryIds }: { userId: number; subCategoryIds: number[] }) =>
      usersApi.updateSubCategories(userId, subCategoryIds),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: userKeys.all });
    },
  });
}

export function useUpdateReportingManager() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, reportingManagerId }: { userId: number; reportingManagerId: number | null }) =>
      usersApi.updateReportingManager(userId, reportingManagerId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: userKeys.all });
    },
  });
}

export function useUnlockUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (userId: number) => usersApi.unlock(userId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: userKeys.all });
    },
  });
}

export function useAdminAuditLogs(page: number = 1, pageSize: number = 25, enabled: boolean = true) {
  const { user, isAuthenticated, isLoading: isAuthLoading } = useAuth();
  const isAdmin = user?.role === 'Admin';

  return useQuery<PageResponse<AdminAuditLogResponse>, Error>({
    queryKey: userKeys.auditLogs(page, pageSize),
    queryFn: () => usersApi.getAuditLogs(page, pageSize),
    enabled: isAuthenticated && !isAuthLoading && isAdmin && enabled,
  });
}
