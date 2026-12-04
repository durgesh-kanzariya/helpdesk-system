// ==========================================
// 1. Enums & String Literal Unions
// ==========================================

export type UserRole = 'Employee' | 'Admin';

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
  | 'TicketBlocked'
  | 'TicketUnblocked'
  | 'StatusChanged'
  | 'TicketReopened'
  | 'PriorityChanged'
  | 'CategoryChanged'
  | 'SubCategoryChanged'
  | 'ApprovalGranted'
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
  openAssignedTicketsCount: number;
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
  createdAtUtc: string;
  updatedAtUtc: string;
  archivedAtUtc: string | null;
}

export interface HistoryResponse {
  id: number;
  ticketId: number;
  actorUserId: number;
  actorName: string;
  eventType: TicketEventType | string;
  previousValue: Record<string, unknown> | null;
  newValue: Record<string, unknown> | null;
  reason: string | null;
  occurredAtUtc: string;
}

export interface TicketCreateRequest {
  title: string;
  description: string;
  categoryId: number;
  subCategoryId: number;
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
