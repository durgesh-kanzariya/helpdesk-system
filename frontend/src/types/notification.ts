export interface NotificationResponse {
  id: number;
  ticketId: number | null;
  title: string;
  message: string;
  type: string;
  isRead: boolean;
  createdAtUtc: string;
}

export interface UnreadCountResponse {
  unreadCount: number;
}
