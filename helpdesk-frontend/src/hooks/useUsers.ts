import { useQuery } from '@tanstack/react-query';
import { usersApi } from '../api/usersApi';
import { useAuth } from './useAuth';
import { PageResponse, AdminUserResponse } from '../types';

export const userKeys = {
  all: ['users'] as const,
  lists: () => [...userKeys.all, 'list'] as const,
  list: (page?: number, pageSize?: number) =>
    [...userKeys.lists(), { page: page ?? 1, pageSize: pageSize ?? 100 }] as const,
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
 * Hook to retrieve active employees assignable to tickets.
 * Strictly excludes:
 * 1. Inactive users (!u.isActive)
 * 2. Non-Employees (u.role !== 'Employee')
 * 3. The currently logged-in Admin (preventing self-assignment)
 */
export function useActiveEmployees(page: number = 1, pageSize: number = 100) {
  const { user } = useAuth();
  const usersQuery = useUsers(page, pageSize);

  const assignableEmployees = (usersQuery.data?.items || []).filter(
    (u) => u.isActive && u.role === 'Employee' && u.id !== user?.id
  );

  return {
    ...usersQuery,
    assignableEmployees,
  };
}
