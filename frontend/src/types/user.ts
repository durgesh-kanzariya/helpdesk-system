import { UserRole } from './auth';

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
  assignedSubCategoryIds?: number[];
  isLockedOut?: boolean;
  lockoutEndUtc?: string | null;
}

export interface AdminAuditLogResponse {
  id: number;
  actorUserId: number;
  actorName: string;
  actorEmail: string;
  targetUserId: number | null;
  targetUserName: string | null;
  action: string;
  details: Record<string, unknown> | null;
  occurredAtUtc: string;
}

export interface UpdateUserRoleRequest {
  role: UserRole;
}

export interface UpdateUserActiveRequest {
  isActive: boolean;
}
