import { TicketFilterParams } from '../../types';

/**
 * Centralized Query Keys for Tickets
 * Scopes user-specific queries by authenticated user ID to prevent cache bleeding across accounts.
 */
export const ticketKeys = {
  all: ['tickets'] as const,
  lists: () => [...ticketKeys.all, 'list'] as const,
  allTickets: (params?: TicketFilterParams) =>
    [...ticketKeys.all, 'admin-all', params ?? {}] as const,
  adminStats: () => [...ticketKeys.all, 'admin-stats'] as const,
  myRequests: (userId?: number | null, page?: number, pageSize?: number, search?: string, status?: string) =>
    [
      ...ticketKeys.all,
      'my-requests',
      { userId: userId ?? 0, page: page ?? 1, pageSize: pageSize ?? 25, search: search ?? '', status: status ?? '' },
    ] as const,
  assignedToMe: (userId?: number | null, page?: number, pageSize?: number, search?: string, status?: string, overdueOnly?: boolean) =>
    [
      ...ticketKeys.all,
      'assigned-to-me',
      { userId: userId ?? 0, page: page ?? 1, pageSize: pageSize ?? 25, search: search ?? '', status: status ?? '', overdueOnly: !!overdueOnly },
    ] as const,
  archived: (page?: number, pageSize?: number) =>
    [
      ...ticketKeys.all,
      'archived',
      { page: page ?? 1, pageSize: pageSize ?? 25 },
    ] as const,
  detail: (id: number) => [...ticketKeys.all, 'detail', id] as const,
  history: (id: number) => [...ticketKeys.all, 'history', id] as const,
  comments: (id: number) => [...ticketKeys.all, id, 'comments'] as const,
  attachments: (id: number) => [...ticketKeys.all, id, 'attachments'] as const,
  adminReport: () => [...ticketKeys.all, 'admin-report'] as const,
  dashboard: (userId?: number | null) =>
    ['dashboard', { userId: userId ?? 0 }] as const,
};

/**
 * Helper to strictly validate ticket IDs as positive finite integers.
 */
export function isValidTicketId(id: unknown): id is number {
  if (typeof id === 'number') {
    return Number.isSafeInteger(id) && id > 0;
  }
  if (typeof id === 'string') {
    return (
      /^\d+$/.test(id.trim()) &&
      Number.isSafeInteger(Number(id)) &&
      Number(id) > 0
    );
  }
  return false;
}
