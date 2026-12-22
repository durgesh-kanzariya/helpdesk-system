import { apiClient } from './client';
import { NotificationResponse, PageResponse, UnreadCountResponse } from '../types';

export const notificationsApi = {
  async list(
    page: number = 1,
    pageSize: number = 15,
    unreadOnly: boolean = false
  ): Promise<PageResponse<NotificationResponse>> {
    const response = await apiClient.get<PageResponse<NotificationResponse>>('/api/notifications', {
      params: { page, pageSize, unreadOnly },
    });
    return response.data;
  },

  async getUnreadCount(): Promise<number> {
    const response = await apiClient.get<UnreadCountResponse>('/api/notifications/unread-count');
    return response.data.unreadCount;
  },

  async markRead(id: number): Promise<void> {
    await apiClient.patch(`/api/notifications/${id}/read`);
  },

  async markAllRead(): Promise<void> {
    await apiClient.post('/api/notifications/read-all');
  },
};
