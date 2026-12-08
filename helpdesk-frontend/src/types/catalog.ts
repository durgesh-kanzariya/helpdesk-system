export type TicketPriority = 'Low' | 'Medium' | 'High' | 'Critical';

export interface CategoryFieldDefinition {
  key: string;
  label: string;
  required: boolean;
}

export interface CategoryDto {
  id: number;
  name: string;
  description?: string | null;
  supportsScheduledVisit: boolean;
  fieldSchema?: CategoryFieldDefinition[];
  slaHours?: Record<string, number> | null;
  isActive: boolean;
  createdAtUtc: string;
  updatedAtUtc: string;
}

export interface SubCategoryDto {
  id: number;
  categoryId: number;
  name: string;
  description?: string | null;
  defaultPriority: TicketPriority | string;
  isActive: boolean;
  createdAtUtc: string;
  updatedAtUtc: string;
}

export interface CategoryWriteRequest {
  name: string;
  description?: string | null;
  supportsScheduledVisit?: boolean;
  fieldSchema?: CategoryFieldDefinition[] | null;
  slaHours?: Record<string, number> | null;
}

export interface SubCategoryWriteRequest {
  name: string;
  defaultPriority?: TicketPriority | string;
  description?: string | null;
}

export interface ActiveRequest {
  isActive: boolean;
}

export interface DefaultPriorityRequest {
  defaultPriority: TicketPriority | string;
}

export interface CategoryWithSubcategories extends CategoryDto {
  subcategories: SubCategoryDto[];
}
