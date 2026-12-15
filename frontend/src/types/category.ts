import { TicketPriority } from './ticket';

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
