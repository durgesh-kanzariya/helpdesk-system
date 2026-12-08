import { apiClient } from './client';
import { getToken } from '../utils/tokenStorage';
import {
  PageResponse,
  TicketResponse,
  HistoryResponse,
  TicketCreateRequest,
  TicketFilterParams,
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
 * Tickets API Service
 * Interacts with ASP.NET Core TicketsController (/api/tickets)
 */
export const ticketsApi = {
  /**
   * Create a new ticket (Employee or Admin)
   * Route: POST /api/tickets
   */
  async createTicket(payload: TicketCreateRequest): Promise<TicketResponse> {
    const response = await apiClient.post<TicketResponse>('/api/tickets', payload);
    return response.data;
  },

  /**
   * Get authenticated user's submitted support requests (Employee or Admin)
   * Route: GET /api/tickets/my-requests
   */
  async getMyRequests(page: number = 1, pageSize: number = 25): Promise<PageResponse<TicketResponse>> {
    const response = await apiClient.get<PageResponse<TicketResponse>>('/api/tickets/my-requests', {
      params: { page, pageSize },
    });
    return response.data;
  },

  /**
   * Get tickets assigned to the authenticated employee
   * Route: GET /api/tickets/assigned-to-me
   */
  async getAssignedTickets(page: number = 1, pageSize: number = 25): Promise<PageResponse<TicketResponse>> {
    const response = await apiClient.get<PageResponse<TicketResponse>>('/api/tickets/assigned-to-me', {
      params: { page, pageSize },
    });
    return response.data;
  },

  /**
   * Get all organizational tickets with optional filters and pagination (Admin only)
   * Route: GET /api/tickets
   */
  async getAllTickets(params?: TicketFilterParams): Promise<PageResponse<TicketResponse>> {
    const cleanParams: Record<string, unknown> = {};
    if (params) {
      if (params.page !== undefined && params.page > 0) cleanParams.page = params.page;
      if (params.pageSize !== undefined && params.pageSize > 0) cleanParams.pageSize = params.pageSize;
      if (params.status) cleanParams.status = params.status;
      if (params.priority) cleanParams.priority = params.priority;
      if (params.categoryId !== undefined && params.categoryId > 0) cleanParams.categoryId = params.categoryId;
      if (params.subCategoryId !== undefined && params.subCategoryId > 0) cleanParams.subCategoryId = params.subCategoryId;
      if (params.assigneeId !== undefined && params.assigneeId > 0) cleanParams.assigneeId = params.assigneeId;
      if (params.fromUtc) cleanParams.fromUtc = params.fromUtc;
      if (params.toUtc) cleanParams.toUtc = params.toUtc;
    }

    const response = await apiClient.get<PageResponse<TicketResponse>>('/api/tickets', {
      params: cleanParams,
    });
    return response.data;
  },

  /**
   * Get archived tickets (Admin only)
   * Route: GET /api/tickets/archived
   */
  async getArchivedTickets(page: number = 1, pageSize: number = 25): Promise<PageResponse<TicketResponse>> {
    const response = await apiClient.get<PageResponse<TicketResponse>>('/api/tickets/archived', {
      params: { page, pageSize },
    });
    return response.data;
  },

  /**
   * Get ticket details by ID
   * Route: GET /api/tickets/:id
   */
  async getTicketById(id: number): Promise<TicketResponse> {
    const response = await apiClient.get<TicketResponse>(`/api/tickets/${id}`);
    return response.data;
  },

  /**
   * Get ticket audit history / activity timeline by ID
   * Route: GET /api/tickets/:id/history
   */
  async getTicketHistory(id: number): Promise<HistoryResponse[]> {
    const response = await apiClient.get<HistoryResponse[]>(`/api/tickets/${id}/history`);
    return response.data;
  },

  /**
   * Assign or unassign a specialist to/from a ticket (Admin only)
   * Route: PATCH /api/tickets/:id/assignment
   */
  async assignTicket(id: number, payload: TicketAssignmentRequest): Promise<void> {
    await apiClient.patch(`/api/tickets/${id}/assignment`, payload);
  },

  /**
   * Change ticket workflow status (Admin or Assigned Specialist; Reopen: Admin or Requester)
   * Route: PATCH /api/tickets/:id/status
   */
  async changeStatus(id: number, payload: TicketStatusRequest): Promise<void> {
    await apiClient.patch(`/api/tickets/${id}/status`, payload);
  },

  /**
   * Approve a ticket blocked on approval (Admin only)
   * Route: POST /api/tickets/:id/approve
   */
  async approveTicket(id: number): Promise<void> {
    await apiClient.post(`/api/tickets/${id}/approve`);
  },

  /**
   * Reject an approval-blocked ticket with a required reason (Admin only)
   * Route: POST /api/tickets/:id/reject
   */
  async rejectApproval(id: number, reason: string): Promise<void> {
    await apiClient.post(`/api/tickets/${id}/reject`, { reason });
  },

  /**
   * Set or clear scheduled visit date (Admin or Assigned Specialist)
   * Route: PATCH /api/tickets/:id/scheduled-visit
   */
  async setScheduledVisit(id: number, scheduledVisitDateUtc: string | null): Promise<void> {
    await apiClient.patch(`/api/tickets/${id}/scheduled-visit`, { scheduledVisitDateUtc });
  },

  async getComments(id: number): Promise<CommentResponse[]> {
    const response = await apiClient.get<CommentResponse[]>(`/api/tickets/${id}/comments`);
    return response.data;
  },

  async addComment(id: number, payload: CreateCommentRequest): Promise<CommentResponse> {
    const response = await apiClient.post<CommentResponse>(`/api/tickets/${id}/comments`, payload);
    return response.data;
  },

  async getAttachments(id: number): Promise<AttachmentResponse[]> {
    const response = await apiClient.get<AttachmentResponse[]>(`/api/tickets/${id}/attachments`);
    return response.data;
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
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(errText || `Upload failed with status ${res.status}`);
    }
    return (await res.json()) as AttachmentResponse;
  },

  async downloadAttachment(id: number, attachmentId: number, fileName: string): Promise<void> {
    const response = await apiClient.get(`/api/tickets/${id}/attachments/${attachmentId}/download`, {
      responseType: 'blob',
    });
    const url = window.URL.createObjectURL(response.data);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },

  async getAdminReport(): Promise<AdminReportResponse> {
    const response = await apiClient.get<AdminReportResponse>('/api/tickets/reports');
    return response.data;
  },

  /**
   * Change ticket priority with required reason (Admin or Assigned Specialist)
   * Route: PATCH /api/tickets/:id/priority
   */
  async changePriority(id: number, payload: TicketPriorityRequest): Promise<void> {
    await apiClient.patch(`/api/tickets/${id}/priority`, payload);
  },

  /**
   * Change ticket category and subcategory (Admin or Assigned Specialist)
   * Route: PATCH /api/tickets/:id/category
   */
  async changeCategory(id: number, payload: TicketCategoryRequest): Promise<void> {
    await apiClient.patch(`/api/tickets/${id}/category`, payload);
  },

  /**
   * Update ticket subject or description
   * (Requester can update only while status is New; Admin or Assigned Specialist can update anytime)
   * Route: PATCH /api/tickets/:id/details
   */
  async updateDetails(id: number, payload: TicketDetailsRequest): Promise<void> {
    await apiClient.patch(`/api/tickets/${id}/details`, payload);
  },

  /**
   * Soft-archive a ticket with optional reason (Admin only)
   * Route: POST /api/tickets/:id/archive
   */
  async archiveTicket(id: number, payload?: TicketReasonRequest): Promise<void> {
    await apiClient.post(`/api/tickets/${id}/archive`, payload ?? {});
  },

  /**
   * Restore a soft-archived ticket back to active service (Admin only)
   * Route: POST /api/tickets/:id/restore
   */
  async restoreTicket(id: number): Promise<void> {
    await apiClient.post(`/api/tickets/${id}/restore`);
  },
};
