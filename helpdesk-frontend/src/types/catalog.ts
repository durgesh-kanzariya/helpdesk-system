export type TicketPriority = 'Low' | 'Medium' | 'High' | 'Critical';

export interface CategoryDto {
  id: number;
  name: string;
  isActive: boolean;
  createdAtUtc: string;
  updatedAtUtc: string;
}

export interface SubCategoryDto {
  id: number;
  categoryId: number;
  name: string;
  defaultPriority: TicketPriority | string;
  isActive: boolean;
  createdAtUtc: string;
  updatedAtUtc: string;
}

export interface CategoryWriteRequest {
  name: string;
}

export interface SubCategoryWriteRequest {
  name: string;
  defaultPriority?: TicketPriority | string;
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
