import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import { ticketsApi } from '../api/ticketsApi';
import { useAuth } from './useAuth';
import {
  TicketCreateRequest,
  TicketResponse,
  PageResponse,
  HistoryResponse,
  TicketFilterParams,
  TicketStatus,
  TicketAssignmentRequest,
  TicketStatusRequest,
  TicketPriorityRequest,
  TicketCategoryRequest,
  TicketDetailsRequest,
  TicketReasonRequest,
  CommentResponse,
  CreateCommentRequest,
  AttachmentResponse,
  AdminReportResponse,
} from '../types';

/**
 * Centralized Query Keys for Tickets
 * Scopes user-specific queries by authenticated user ID to prevent cache bleeding across accounts.
 */
export const ticketKeys = {
  all: ['tickets'] as const,
  lists: () => [...ticketKeys.all, 'list'] as const,
  allTickets: (params?: TicketFilterParams) =>
    [...ticketKeys.all, 'admin-all', params ?? {}] as const,
  adminStats: () =>
    [...ticketKeys.all, 'admin-stats'] as const,
  myRequests: (userId?: number | null, page?: number, pageSize?: number) =>
    [
      ...ticketKeys.all,
      'my-requests',
      { userId: userId ?? 0, page: page ?? 1, pageSize: pageSize ?? 25 },
    ] as const,
  assignedToMe: (userId?: number | null, page?: number, pageSize?: number) =>
    [
      ...ticketKeys.all,
      'assigned-to-me',
      { userId: userId ?? 0, page: page ?? 1, pageSize: pageSize ?? 25 },
    ] as const,
  archived: (page?: number, pageSize?: number) =>
    [
      ...ticketKeys.all,
      'archived',
      { page: page ?? 1, pageSize: pageSize ?? 25 },
    ] as const,
  detail: (id: number) => [...ticketKeys.all, 'detail', id] as const,
  history: (id: number) => [...ticketKeys.all, 'history', id] as const,
  dashboard: (userId?: number | null) => ['dashboard', { userId: userId ?? 0 }] as const,
};

/**
 * Helper to strictly validate ticket IDs as positive finite integers.
 */
export function isValidTicketId(id: unknown): id is number {
  if (typeof id === 'number') {
    return Number.isSafeInteger(id) && id > 0;
  }
  if (typeof id === 'string') {
    return /^\d+$/.test(id.trim()) && Number.isSafeInteger(Number(id)) && Number(id) > 0;
  }
  return false;
}

/**
 * Hook to retrieve authenticated user's support requests with pagination.
 * Scoped to authenticated user and disabled until authentication is verified.
 */
export function useMyRequests(page: number = 1, pageSize: number = 25) {
  const { user, isAuthenticated, isLoading: isAuthLoading } = useAuth();
  const userId = user?.id;

  return useQuery<PageResponse<TicketResponse>, Error>({
    queryKey: ticketKeys.myRequests(userId, page, pageSize),
    queryFn: () => ticketsApi.getMyRequests(page, pageSize),
    enabled: isAuthenticated && !isAuthLoading && !!userId,
  });
}

/**
 * Hook to retrieve all organizational tickets with optional filters and pagination (Admin only).
 * Query is disabled until authentication completes and confirms Admin role.
 */
export function useAllTickets(params?: TicketFilterParams) {
  const { user, isAuthenticated, isLoading: isAuthLoading } = useAuth();
  const isAdmin = user?.role === 'Admin';

  return useQuery<PageResponse<TicketResponse>, Error>({
    queryKey: ticketKeys.allTickets(params),
    queryFn: () => ticketsApi.getAllTickets(params),
    enabled: isAuthenticated && !isAuthLoading && isAdmin,
  });
}

export interface AdminDashboardStats {
  totalTickets: number;
  newTickets: number;
  inProgressTickets: number;
  blockedTickets: number;
  resolvedTickets: number;
  reopenedTickets: number;
  statusDistribution: Array<{
    status: string;
    rawStatus: TicketStatus;
    count: number;
    percentage: number;
    color: string;
  }>;
}

/**
 * Hook to retrieve exact database statistics across all tickets using parallel status queries.
 * Queries GET /api/tickets with pageSize=1 for each status to read exact 'total' count from backend.
 * Enabled only for authenticated Admin users.
 */
export function useAdminDashboardStats() {
  const { user, isAuthenticated, isLoading: isAuthLoading } = useAuth();
  const isAdmin = user?.role === 'Admin';

  return useQuery<AdminDashboardStats, Error>({
    queryKey: ticketKeys.adminStats(),
    queryFn: async () => {
      const [
        totalRes,
        newRes,
        inProgressRes,
        blockedRes,
        resolvedRes,
        reopenedRes,
      ] = await Promise.all([
        ticketsApi.getAllTickets({ pageSize: 1 }),
        ticketsApi.getAllTickets({ status: 'New', pageSize: 1 }),
        ticketsApi.getAllTickets({ status: 'InProgress', pageSize: 1 }),
        ticketsApi.getAllTickets({ status: 'Blocked', pageSize: 1 }),
        ticketsApi.getAllTickets({ status: 'Resolved', pageSize: 1 }),
        ticketsApi.getAllTickets({ status: 'Reopened', pageSize: 1 }),
      ]);

      const totalTickets = totalRes.total;
      const newTickets = newRes.total;
      const inProgressTickets = inProgressRes.total;
      const blockedTickets = blockedRes.total;
      const resolvedTickets = resolvedRes.total;
      const reopenedTickets = reopenedRes.total;

      const calcPct = (count: number) =>
        totalTickets > 0 ? Math.round((count / totalTickets) * 100) : 0;

      const statusDistribution = [
        {
          status: 'New',
          rawStatus: 'New' as TicketStatus,
          count: newTickets,
          percentage: calcPct(newTickets),
          color: 'bg-blue-500',
        },
        {
          status: 'In Progress',
          rawStatus: 'InProgress' as TicketStatus,
          count: inProgressTickets,
          percentage: calcPct(inProgressTickets),
          color: 'bg-amber-500',
        },
        {
          status: 'Blocked',
          rawStatus: 'Blocked' as TicketStatus,
          count: blockedTickets,
          percentage: calcPct(blockedTickets),
          color: 'bg-rose-500',
        },
        {
          status: 'Resolved',
          rawStatus: 'Resolved' as TicketStatus,
          count: resolvedTickets,
          percentage: calcPct(resolvedTickets),
          color: 'bg-emerald-500',
        },
        {
          status: 'Reopened',
          rawStatus: 'Reopened' as TicketStatus,
          count: reopenedTickets,
          percentage: calcPct(reopenedTickets),
          color: 'bg-orange-500',
        },
      ];

      return {
        totalTickets,
        newTickets,
        inProgressTickets,
        blockedTickets,
        resolvedTickets,
        reopenedTickets,
        statusDistribution,
      };
    },
    enabled: isAuthenticated && !isAuthLoading && isAdmin,
  });
}

/**
 * Hook to retrieve single ticket details by ID.
 * Strictly disabled when the ID is invalid (NaN, non-integer, <= 0, or undefined).
 * Will not retry 404/403 responses to prevent delaying the Not Found UI.
 */
export function useTicketDetail(id: number | string | undefined) {
  const isValid = isValidTicketId(id);
  const numericId = isValid ? Number(id) : NaN;

  return useQuery<TicketResponse, Error>({
    queryKey: ticketKeys.detail(isValid ? numericId : 0),
    queryFn: () => ticketsApi.getTicketById(numericId),
    enabled: isValid,
    retry: (failureCount, error) => {
      // Do not retry 404 (Not Found / Forbidden to employee) or 403
      if (
        axios.isAxiosError(error) &&
        (error.response?.status === 404 || error.response?.status === 403)
      ) {
        return false;
      }
      return failureCount < 1;
    },
  });
}

/**
 * Hook to retrieve ticket audit history / activity timeline by ticket ID.
 * Enabled condition can be controlled by caller so history is only fetched
 * AFTER ticket detail has successfully returned.
 */
export function useTicketHistory(
  id: number | string | undefined,
  enabled: boolean = true
) {
  const isValid = isValidTicketId(id);
  const numericId = isValid ? Number(id) : NaN;

  return useQuery<HistoryResponse[], Error>({
    queryKey: ticketKeys.history(isValid ? numericId : 0),
    queryFn: () => ticketsApi.getTicketHistory(numericId),
    enabled: isValid && enabled,
    retry: (failureCount, error) => {
      if (
        axios.isAxiosError(error) &&
        (error.response?.status === 404 || error.response?.status === 403)
      ) {
        return false;
      }
      return failureCount < 1;
    },
  });
}

/**
 * Hook to create a new ticket
 */
export function useCreateTicket() {
  const queryClient = useQueryClient();

  return useMutation<TicketResponse, Error, TicketCreateRequest>({
    mutationFn: (payload: TicketCreateRequest) => ticketsApi.createTicket(payload),
    onSuccess: (newTicket) => {
      // Invalidate ticket list queries so "My Requests", "All Tickets", and Dashboard reflect the new ticket
      queryClient.invalidateQueries({ queryKey: ticketKeys.all });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      // Pre-seed the detail cache with the real created ticket data from the server
      queryClient.setQueryData(ticketKeys.detail(newTicket.id), newTicket);
    },
  });
}

/**
 * Hook to retrieve support tickets assigned to the authenticated employee.
 * Scoped to authenticated user and disabled until authentication is verified.
 */
export function useAssignedTickets(page: number = 1, pageSize: number = 25) {
  const { user, isAuthenticated, isLoading: isAuthLoading } = useAuth();
  const userId = user?.id;

  return useQuery<PageResponse<TicketResponse>, Error>({
    queryKey: ticketKeys.assignedToMe(userId, page, pageSize),
    queryFn: () => ticketsApi.getAssignedTickets(page, pageSize),
    enabled: isAuthenticated && !isAuthLoading && !!userId,
  });
}

/**
 * Hook to retrieve soft-archived tickets (Admin only).
 * Query is disabled until authentication completes and confirms Admin role.
 */
export function useArchivedTickets(page: number = 1, pageSize: number = 25) {
  const { user, isAuthenticated, isLoading: isAuthLoading } = useAuth();
  const isAdmin = user?.role === 'Admin';

  return useQuery<PageResponse<TicketResponse>, Error>({
    queryKey: ticketKeys.archived(page, pageSize),
    queryFn: () => ticketsApi.getArchivedTickets(page, pageSize),
    enabled: isAuthenticated && !isAuthLoading && isAdmin,
  });
}

/**
 * Hook to assign or unassign a specialist to/from a ticket (Admin only)
 */
export function useAssignTicket() {
  const queryClient = useQueryClient();

  return useMutation<void, Error, { id: number; payload: TicketAssignmentRequest }>({
    mutationFn: ({ id, payload }) => ticketsApi.assignTicket(id, payload),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ticketKeys.all });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ticketKeys.detail(variables.id) });
      queryClient.invalidateQueries({ queryKey: ticketKeys.history(variables.id) });
    },
  });
}

/**
 * Hook to change ticket workflow status (Admin or Assigned Specialist; Reopen: Admin or Requester)
 */
export function useChangeStatus() {
  const queryClient = useQueryClient();

  return useMutation<void, Error, { id: number; payload: TicketStatusRequest }>({
    mutationFn: ({ id, payload }) => ticketsApi.changeStatus(id, payload),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ticketKeys.all });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ticketKeys.detail(variables.id) });
      queryClient.invalidateQueries({ queryKey: ticketKeys.history(variables.id) });
    },
  });
}

/**
 * Hook to approve a ticket blocked on approval (Admin only)
 */
export function useApproveTicket() {
  const queryClient = useQueryClient();

  return useMutation<void, Error, number>({
    mutationFn: (id: number) => ticketsApi.approveTicket(id),
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: ticketKeys.all });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ticketKeys.detail(id) });
      queryClient.invalidateQueries({ queryKey: ticketKeys.history(id) });
    },
  });
}

/**
 * Hook to change ticket priority with required reason (Admin or Assigned Specialist)
 */
export function useChangePriority() {
  const queryClient = useQueryClient();

  return useMutation<void, Error, { id: number; payload: TicketPriorityRequest }>({
    mutationFn: ({ id, payload }) => ticketsApi.changePriority(id, payload),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ticketKeys.all });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ticketKeys.detail(variables.id) });
      queryClient.invalidateQueries({ queryKey: ticketKeys.history(variables.id) });
    },
  });
}

/**
 * Hook to change ticket category and subcategory (Admin or Assigned Specialist)
 */
export function useChangeCategory() {
  const queryClient = useQueryClient();

  return useMutation<void, Error, { id: number; payload: TicketCategoryRequest }>({
    mutationFn: ({ id, payload }) => ticketsApi.changeCategory(id, payload),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ticketKeys.all });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ticketKeys.detail(variables.id) });
      queryClient.invalidateQueries({ queryKey: ticketKeys.history(variables.id) });
    },
  });
}

/**
 * Hook to update ticket subject or description
 */
export function useUpdateDetails() {
  const queryClient = useQueryClient();

  return useMutation<void, Error, { id: number; payload: TicketDetailsRequest }>({
    mutationFn: ({ id, payload }) => ticketsApi.updateDetails(id, payload),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ticketKeys.all });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ticketKeys.detail(variables.id) });
      queryClient.invalidateQueries({ queryKey: ticketKeys.history(variables.id) });
    },
  });
}

/**
 * Hook to soft-archive a ticket with optional reason (Admin only)
 */
export function useArchiveTicket() {
  const queryClient = useQueryClient();

  return useMutation<void, Error, { id: number; payload?: TicketReasonRequest }>({
    mutationFn: ({ id, payload }) => ticketsApi.archiveTicket(id, payload),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ticketKeys.all });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ticketKeys.detail(variables.id) });
      queryClient.invalidateQueries({ queryKey: ticketKeys.history(variables.id) });
    },
  });
}

/**
 * Hook to restore a soft-archived ticket back to active service (Admin only)
 */
export function useRestoreTicket() {
  const queryClient = useQueryClient();

  return useMutation<void, Error, number>({
    mutationFn: (id: number) => ticketsApi.restoreTicket(id),
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: ticketKeys.all });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ticketKeys.detail(id) });
      queryClient.invalidateQueries({ queryKey: ticketKeys.history(id) });
    },
  });
}

export function useRejectApproval() {
  const queryClient = useQueryClient();

  return useMutation<void, Error, { id: number; reason: string }>({
    mutationFn: ({ id, reason }) => ticketsApi.rejectApproval(id, reason),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ticketKeys.all });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ticketKeys.detail(variables.id) });
      queryClient.invalidateQueries({ queryKey: ticketKeys.history(variables.id) });
    },
  });
}

export function useSetScheduledVisit() {
  const queryClient = useQueryClient();

  return useMutation<void, Error, { id: number; scheduledVisitDateUtc: string | null }>({
    mutationFn: ({ id, scheduledVisitDateUtc }) =>
      ticketsApi.setScheduledVisit(id, scheduledVisitDateUtc),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ticketKeys.all });
      queryClient.invalidateQueries({ queryKey: ticketKeys.detail(variables.id) });
      queryClient.invalidateQueries({ queryKey: ticketKeys.history(variables.id) });
    },
  });
}

export function useTicketComments(id: number | undefined, enabled: boolean = true) {
  return useQuery<CommentResponse[], Error>({
    queryKey: ['tickets', id, 'comments'],
    queryFn: () => ticketsApi.getComments(id!),
    enabled: Boolean(id) && enabled,
  });
}

export function useAddComment() {
  const queryClient = useQueryClient();
  return useMutation<CommentResponse, Error, { id: number; payload: CreateCommentRequest }>({
    mutationFn: ({ id, payload }) => ticketsApi.addComment(id, payload),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['tickets', variables.id, 'comments'] });
      queryClient.invalidateQueries({ queryKey: ticketKeys.detail(variables.id) });
    },
  });
}

export function useTicketAttachments(id: number | undefined, enabled: boolean = true) {
  return useQuery<AttachmentResponse[], Error>({
    queryKey: ['tickets', id, 'attachments'],
    queryFn: () => ticketsApi.getAttachments(id!),
    enabled: Boolean(id) && enabled,
  });
}

export function useAddAttachment() {
  const queryClient = useQueryClient();
  return useMutation<AttachmentResponse, Error, { id: number; file: File }>({
    mutationFn: ({ id, file }) => ticketsApi.addAttachment(id, file),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['tickets', variables.id, 'attachments'] });
      queryClient.invalidateQueries({ queryKey: ticketKeys.detail(variables.id) });
    },
  });
}

export function useAdminReport() {
  const { user, isAuthenticated, isLoading: isAuthLoading } = useAuth();
  return useQuery<AdminReportResponse, Error>({
    queryKey: ['tickets', 'admin-report'],
    queryFn: () => ticketsApi.getAdminReport(),
    enabled: isAuthenticated && !isAuthLoading && user?.role === 'Admin',
  });
}
