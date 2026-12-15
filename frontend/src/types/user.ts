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
}

export interface UpdateUserRoleRequest {
  role: UserRole;
}

export interface UpdateUserActiveRequest {
  isActive: boolean;
}
