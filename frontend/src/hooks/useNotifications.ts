import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { notificationsApi } from '../api/notificationsApi';
import { useAuth } from './useAuth';

export const notificationKeys = {
  all: ['notifications'] as const,
  unreadCount: () => [...notificationKeys.all, 'unread-count'] as const,
  list: (page: number = 1, pageSize: number = 15) =>
    [...notificationKeys.all, 'list', { page, pageSize }] as const,
};

const POLL_INTERVAL_MS = 30_000;

export function useUnreadNotificationCount() {
  const { isAuthenticated, isLoading } = useAuth();
  return useQuery({
    queryKey: notificationKeys.unreadCount(),
    queryFn: () => notificationsApi.getUnreadCount(),
    enabled: isAuthenticated && !isLoading,
    refetchInterval: POLL_INTERVAL_MS,
  });
}

export function useNotifications(page: number = 1, pageSize: number = 15, enabled: boolean = true) {
  const { isAuthenticated, isLoading } = useAuth();
  return useQuery({
    queryKey: notificationKeys.list(page, pageSize),
    queryFn: () => notificationsApi.list(page, pageSize),
    enabled: isAuthenticated && !isLoading && enabled,
    refetchInterval: enabled ? POLL_INTERVAL_MS : false,
  });
}

export function useMarkNotificationRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => notificationsApi.markRead(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: notificationKeys.all });
    },
  });
}

export function useMarkAllNotificationsRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => notificationsApi.markAllRead(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: notificationKeys.all });
    },
  });
}
