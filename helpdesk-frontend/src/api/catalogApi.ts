import { apiClient } from './client';
import {
  CategoryDto,
  SubCategoryDto,
  CategoryWriteRequest,
  SubCategoryWriteRequest,
  ActiveRequest,
  DefaultPriorityRequest,
  CategoryWithSubcategories,
} from '../types/catalog';

/**
 * Catalog API Service
 * Interacts with ASP.NET Core CategoriesController (/api/categories)
 * and SubcategoriesController (/api/subcategories)
 */
export const catalogApi = {
  /**
   * Get all categories.
   * If caller is Admin, backend returns both active and inactive.
   * If caller is Employee, backend returns active only.
   */
  async getCategories(): Promise<CategoryDto[]> {
    const response = await apiClient.get<CategoryDto[]>('/api/categories');
    return response.data;
  },

  /**
   * Get a single category by ID.
   */
  async getCategory(id: number): Promise<CategoryDto> {
    const response = await apiClient.get<CategoryDto>(`/api/categories/${id}`);
    return response.data;
  },

  /**
   * Create a new category (Admin only).
   */
  async createCategory(payload: CategoryWriteRequest): Promise<CategoryDto> {
    const response = await apiClient.post<CategoryDto>('/api/categories', payload);
    return response.data;
  },

  /**
   * Update a category's name (Admin only).
   */
  async updateCategory(id: number, payload: CategoryWriteRequest): Promise<CategoryDto> {
    const response = await apiClient.put<CategoryDto>(`/api/categories/${id}`, payload);
    return response.data;
  },

  /**
   * Activate or deactivate a category (Admin only).
   */
  async setCategoryActive(id: number, isActive: boolean): Promise<void> {
    const payload: ActiveRequest = { isActive };
    await apiClient.patch(`/api/categories/${id}/active`, payload);
  },

  /**
   * Get subcategories for a given category.
   */
  async getSubcategories(categoryId: number): Promise<SubCategoryDto[]> {
    const response = await apiClient.get<SubCategoryDto[]>(
      `/api/categories/${categoryId}/subcategories`
    );
    return response.data;
  },

  /**
   * Create a subcategory under a category (Admin only).
   */
  async createSubcategory(
    categoryId: number,
    payload: SubCategoryWriteRequest
  ): Promise<SubCategoryDto> {
    const response = await apiClient.post<SubCategoryDto>(
      `/api/categories/${categoryId}/subcategories`,
      payload
    );
    return response.data;
  },

  /**
   * Update a subcategory's name and/or default priority (Admin only).
   * Note route is /api/subcategories/{id}
   */
  async updateSubcategory(
    id: number,
    payload: SubCategoryWriteRequest
  ): Promise<SubCategoryDto> {
    const response = await apiClient.put<SubCategoryDto>(
      `/api/subcategories/${id}`,
      payload
    );
    return response.data;
  },

  /**
   * Activate or deactivate a subcategory (Admin only).
   * Route: /api/subcategories/{id}/active
   */
  async setSubcategoryActive(id: number, isActive: boolean): Promise<void> {
    const payload: ActiveRequest = { isActive };
    await apiClient.patch(`/api/subcategories/${id}/active`, payload);
  },

  /**
   * Set default priority for a subcategory (Admin only).
   * Route: /api/subcategories/{id}/default-priority
   */
  async setSubcategoryPriority(
    id: number,
    defaultPriority: string
  ): Promise<void> {
    const payload: DefaultPriorityRequest = { defaultPriority };
    await apiClient.patch(`/api/subcategories/${id}/default-priority`, payload);
  },

  /**
   * Retrieves all categories and their subcategories concurrently.
   * If any subcategory request fails, the error propagates so we never present a fabricated/inconsistent view.
   */
  async getCatalogTree(): Promise<CategoryWithSubcategories[]> {
    const categories = await catalogApi.getCategories();

    // Concurrently fetch subcategories for each category
    const tree = await Promise.all(
      categories.map(async (category) => {
        const subcategories = await catalogApi.getSubcategories(category.id);
        return {
          ...category,
          subcategories,
        };
      })
    );

    return tree;
  },
};
