// ==========================================
// 1. Enums & String Literal Unions
// ==========================================

export type UserRole = 'Requester' | 'Assignee' | 'Admin';

export type TicketPriority = 'Critical' | 'High' | 'Medium' | 'Low';

export type TicketStatus =
  | 'New'
  | 'InProgress'
  | 'Blocked'
  | 'Resolved'
  | 'Reopened';

export type BlockingReason =
  | 'WaitingForApproval'
  | 'WaitingForInformation'
  | 'WaitingForThirdParty';

export type TicketEventType =
  | 'TicketCreated'
  | 'TicketDetailsUpdated'
  | 'TicketAssigned'
  | 'TicketReassigned'
  | 'TicketUnassigned'
  | 'TicketBlocked'
  | 'TicketUnblocked'
  | 'StatusChanged'
  | 'TicketReopened'
  | 'PriorityChanged'
  | 'CategoryChanged'
  | 'SubCategoryChanged'
  | 'ApprovalGranted'
  | 'ApprovalRejected'
  | 'ScheduledVisitUpdated'
  | 'TicketArchived'
  | 'TicketRestored';

// ==========================================
// 2. Generic Pagination & API Responses
// ==========================================

export interface PageResponse<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
}

export interface ProblemDetails {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  instance?: string;
  errors?: Record<string, string[]>;
}

// ==========================================
// 3. Authentication DTOs
// ==========================================

export interface RegisterRequest {
  name: string;
  email: string;
  password: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface AuthUserResponse {
  id: number;
  name: string;
  email: string;
  role: UserRole;
}

export interface LoginResponse {
  accessToken: string;
  expiresAtUtc: string;
  user: AuthUserResponse;
}

// ==========================================
// 4. User Management DTOs
// ==========================================

export interface AdminUserResponse {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  activeAssignments: number;
  openAssignedTicketsCount?: number;
  reportingManagerId?: number | null;
  reportingManagerName?: string | null;
  assignedCategoryIds?: number[];
}

export interface UpdateUserRoleRequest {
  role: UserRole;
}

export interface UpdateUserActiveRequest {
  isActive: boolean;
}

// ==========================================
// 5. Category & Subcategory DTOs
// ==========================================

export interface CategoryResponse {
  id: number;
  name: string;
  isActive: boolean;
  createdAtUtc: string;
  updatedAtUtc: string;
}

export interface SubCategoryResponse {
  id: number;
  categoryId: number;
  name: string;
  defaultPriority: TicketPriority;
  isActive: boolean;
  createdAtUtc: string;
  updatedAtUtc: string;
}

export interface CategoryWriteRequest {
  name: string;
}

export interface SubCategoryWriteRequest {
  name: string;
  defaultPriority?: TicketPriority;
}

export interface ActiveRequest {
  isActive: boolean;
}

export interface DefaultPriorityRequest {
  defaultPriority: TicketPriority;
}

// ==========================================
// 6. Ticket Workflow & History DTOs
// ==========================================

export interface TicketResponse {
  id: number;
  referenceCode?: string;
  title: string;
  description: string;
  createdByUserId: number;
  createdByName: string;
  assignedUserId: number | null;
  assignedUserName: string | null;
  categoryId: number;
  categoryName: string;
  subCategoryId: number;
  subCategoryName: string;
  status: TicketStatus;
  priority: TicketPriority;
  blockingReason: BlockingReason | null;
  blockingNote: string | null;
  isSafetyHazard?: boolean;
  supportsScheduledVisit?: boolean;
  customFields?: Record<string, string> | null;
  scheduledVisitDateUtc?: string | null;
  dueAtUtc?: string;
  isOverdue?: boolean;
  createdAtUtc: string;
  updatedAtUtc: string;
  archivedAtUtc: string | null;
}

export interface HistoryResponse {
  id: number;
  ticketId: number;
  actorUserId: number;
  actorName: string;
  actorEmail?: string;
  actorRole?: string;
  eventType: TicketEventType | string;
  previousValue: Record<string, unknown> | null;
  newValue: Record<string, unknown> | null;
  reason: string | null;
  occurredAtUtc: string;
}

export interface CommentResponse {
  id: number;
  ticketId: number;
  authorUserId: number;
  authorName: string;
  authorEmail: string;
  authorRole: string;
  body: string;
  isInternal: boolean;
  createdAtUtc: string;
}

export interface CreateCommentRequest {
  body: string;
  isInternal?: boolean;
}

export interface AttachmentResponse {
  id: number;
  ticketId: number;
  uploadedByUserId: number;
  uploadedByName: string;
  originalFileName: string;
  contentType: string;
  sizeBytes: number;
  uploadedAtUtc: string;
}

export interface CategoryReportItem {
  categoryId: number;
  categoryName: string;
  totalTickets: number;
  openTickets: number;
  overdueTickets: number;
}

export interface AdminReportResponse {
  totalTickets: number;
  unassignedTickets: number;
  pendingApprovalTickets: number;
  overdueTickets: number;
  openTickets: number;
  resolvedTickets: number;
  byCategory: CategoryReportItem[];
}

export interface TicketCreateRequest {
  title: string;
  description: string;
  categoryId: number;
  subCategoryId: number;
  customFields?: Record<string, string> | null;
  isSafetyHazard?: boolean;
}

export interface TicketDetailsRequest {
  title?: string;
  description?: string;
}

export interface TicketAssignmentRequest {
  assignedUserId: number | null;
}

export interface TicketStatusRequest {
  status: TicketStatus;
  blockingReason?: BlockingReason | null;
  blockingNote?: string | null;
  reason?: string | null;
}

export interface TicketPriorityRequest {
  priority: TicketPriority;
  reason: string;
}

export interface TicketCategoryRequest {
  categoryId: number;
  subCategoryId: number;
}

export interface TicketReasonRequest {
  reason?: string | null;
}

export interface TicketFilterParams {
  page?: number;
  pageSize?: number;
  status?: TicketStatus;
  priority?: TicketPriority;
  categoryId?: number;
  subCategoryId?: number;
  assigneeId?: number;
  fromUtc?: string;
  toUtc?: string;
}
