import { apiClient } from './client';
import { getToken } from '../utils/tokenStorage';
import {
  AdminAnalyticsResponse,
  AdminReportResponse,
  AttachmentResponse,
  BulkActionResult,
  CommentResponse,
  CreateCommentRequest,
  HistoryResponse,
  PageResponse,
  TicketAssignmentRequest,
  TicketCategoryRequest,
  TicketCreateRequest,
  TicketDetailsRequest,
  TicketFilterParams,
  TicketPriority,
  TicketPriorityRequest,
  TicketReasonRequest,
  TicketResponse,
  TicketStatus,
  TicketStatusRequest,
} from '../types';

function buildFilterParams(params?: TicketFilterParams, includePagination = true): Record<string, unknown> {
  if (!params) return {};
  const clean: Record<string, unknown> = {};
  if (includePagination && params.page && params.page > 0) clean.page = params.page;
  if (includePagination && params.pageSize && params.pageSize > 0) clean.pageSize = params.pageSize;
  if (params.status) clean.status = params.status;
  if (params.priority) clean.priority = params.priority;
  if (params.categoryId && params.categoryId > 0) clean.categoryId = params.categoryId;
  if (params.subCategoryId && params.subCategoryId > 0) clean.subCategoryId = params.subCategoryId;
  if (params.assigneeId && params.assigneeId > 0) clean.assigneeId = params.assigneeId;
  if (params.fromUtc) clean.fromUtc = params.fromUtc;
  if (params.toUtc) clean.toUtc = params.toUtc;
  if (params.search?.trim()) clean.search = params.search.trim();
  if (params.overdueOnly) clean.overdueOnly = true;
  if (params.unassignedOnly) clean.unassignedOnly = true;
  if (params.safetyHazardOnly) clean.safetyHazardOnly = true;
  if (params.pendingApprovalOnly) clean.pendingApprovalOnly = true;
  if (params.sortBy) clean.sortBy = params.sortBy;
  if (params.sortDir) clean.sortDir = params.sortDir;
  return clean;
}

function downloadBlob(blob: Blob, fileName: string): void {
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

export const ticketsApi = {
  async createTicket(payload: TicketCreateRequest): Promise<TicketResponse> {
    return (await apiClient.post<TicketResponse>('/api/tickets', payload)).data;
  },

  async getMyRequests(page = 1, pageSize = 25, search?: string, status?: TicketStatus): Promise<PageResponse<TicketResponse>> {
    const params: Record<string, unknown> = { page, pageSize };
    if (search?.trim()) params.search = search.trim();
    if (status) params.status = status;
    return (await apiClient.get<PageResponse<TicketResponse>>('/api/tickets/my-requests', { params })).data;
  },

  async getAssignedTickets(
    page = 1,
    pageSize = 25,
    search?: string,
    status?: TicketStatus,
    overdueOnly?: boolean
  ): Promise<PageResponse<TicketResponse>> {
    const params: Record<string, unknown> = { page, pageSize };
    if (search?.trim()) params.search = search.trim();
    if (status) params.status = status;
    if (overdueOnly) params.overdueOnly = true;
    return (await apiClient.get<PageResponse<TicketResponse>>('/api/tickets/assigned-to-me', { params })).data;
  },

  async getAllTickets(params?: TicketFilterParams): Promise<PageResponse<TicketResponse>> {
    return (await apiClient.get<PageResponse<TicketResponse>>('/api/tickets', { params: buildFilterParams(params) })).data;
  },

  async exportCsv(params?: TicketFilterParams): Promise<void> {
    const response = await apiClient.get('/api/tickets/export', {
      params: buildFilterParams(params, false),
      responseType: 'blob',
    });
    downloadBlob(response.data, `helpdesk-tickets-${new Date().toISOString().slice(0, 10)}.csv`);
  },

  async bulkAssign(ticketIds: number[], assignedUserId: number | null): Promise<BulkActionResult> {
    return (await apiClient.post<BulkActionResult>('/api/tickets/bulk-assign', { ticketIds, assignedUserId })).data;
  },

  async bulkPriority(ticketIds: number[], priority: TicketPriority, reason: string): Promise<BulkActionResult> {
    return (await apiClient.post<BulkActionResult>('/api/tickets/bulk-priority', { ticketIds, priority, reason })).data;
  },

  async bulkArchive(ticketIds: number[], reason?: string): Promise<BulkActionResult> {
    return (await apiClient.post<BulkActionResult>('/api/tickets/bulk-archive', { ticketIds, reason })).data;
  },

  async getArchivedTickets(page = 1, pageSize = 25): Promise<PageResponse<TicketResponse>> {
    return (await apiClient.get<PageResponse<TicketResponse>>('/api/tickets/archived', { params: { page, pageSize } })).data;
  },

  async getTicketById(id: number): Promise<TicketResponse> {
    return (await apiClient.get<TicketResponse>(`/api/tickets/${id}`)).data;
  },

  async getTicketHistory(id: number): Promise<HistoryResponse[]> {
    return (await apiClient.get<HistoryResponse[]>(`/api/tickets/${id}/history`)).data;
  },

  async assignTicket(id: number, payload: TicketAssignmentRequest): Promise<void> {
    await apiClient.patch(`/api/tickets/${id}/assignment`, payload);
  },

  async changeStatus(id: number, payload: TicketStatusRequest): Promise<void> {
    await apiClient.patch(`/api/tickets/${id}/status`, payload);
  },

  async approveTicket(id: number): Promise<void> {
    await apiClient.post(`/api/tickets/${id}/approve`);
  },

  async rejectApproval(id: number, reason: string): Promise<void> {
    await apiClient.post(`/api/tickets/${id}/reject`, { reason });
  },

  async setScheduledVisit(id: number, scheduledVisitDateUtc: string | null): Promise<void> {
    await apiClient.patch(`/api/tickets/${id}/scheduled-visit`, { scheduledVisitDateUtc });
  },

  async getComments(id: number): Promise<CommentResponse[]> {
    return (await apiClient.get<CommentResponse[]>(`/api/tickets/${id}/comments`)).data;
  },

  async addComment(id: number, payload: CreateCommentRequest): Promise<CommentResponse> {
    return (await apiClient.post<CommentResponse>(`/api/tickets/${id}/comments`, payload)).data;
  },

  async getAttachments(id: number): Promise<AttachmentResponse[]> {
    return (await apiClient.get<AttachmentResponse[]>(`/api/tickets/${id}/attachments`)).data;
  },

  async addAttachment(id: number, file: File): Promise<AttachmentResponse> {
    const formData = new FormData();
    formData.append('file', file);
    const token = getToken();
    const baseUrl = (apiClient.defaults.baseURL || '').replace(/\/$/, '');
    const res = await fetch(`${baseUrl}/api/tickets/${id}/attachments`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: formData,
    });
    if (!res.ok) throw new Error((await res.text()) || `Upload failed with status ${res.status}`);
    return (await res.json()) as AttachmentResponse;
  },

  async downloadAttachment(id: number, attachmentId: number, fileName: string): Promise<void> {
    const response = await apiClient.get(`/api/tickets/${id}/attachments/${attachmentId}/download`, { responseType: 'blob' });
    downloadBlob(response.data, fileName);
  },

  async getAdminReport(): Promise<AdminReportResponse> {
    return (await apiClient.get<AdminReportResponse>('/api/tickets/reports')).data;
  },

  async getAdminAnalytics(days = 30): Promise<AdminAnalyticsResponse> {
    return (await apiClient.get<AdminAnalyticsResponse>('/api/tickets/analytics', { params: { days } })).data;
  },

  async changePriority(id: number, payload: TicketPriorityRequest): Promise<void> {
    await apiClient.patch(`/api/tickets/${id}/priority`, payload);
  },

  async changeCategory(id: number, payload: TicketCategoryRequest): Promise<void> {
    await apiClient.patch(`/api/tickets/${id}/category`, payload);
  },

  async updateDetails(id: number, payload: TicketDetailsRequest): Promise<void> {
    await apiClient.patch(`/api/tickets/${id}/details`, payload);
  },

  async archiveTicket(id: number, payload?: TicketReasonRequest): Promise<void> {
    await apiClient.post(`/api/tickets/${id}/archive`, payload ?? {});
  },

  async restoreTicket(id: number): Promise<void> {
    await apiClient.post(`/api/tickets/${id}/restore`);
  },
};
