import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { catalogApi } from '../api/catalogApi';
import {
  CategoryWriteRequest,
  SubCategoryWriteRequest,
  CategoryWithSubcategories,
  TicketPriority,
} from '../types/catalog';

/**
 * Centralized Query Keys for Catalog
 */
export const catalogKeys = {
  all: ['catalog'] as const,
  tree: () => [...catalogKeys.all, 'tree'] as const,
  categories: () => [...catalogKeys.all, 'categories'] as const,
  category: (id: number) => [...catalogKeys.all, 'category', id] as const,
  subcategories: (categoryId: number) =>
    [...catalogKeys.all, 'subcategories', categoryId] as const,
};

/**
 * Hook to retrieve full catalog tree (Categories with nested Subcategories)
 */
export function useCatalogTree() {
  return useQuery<CategoryWithSubcategories[], Error>({
    queryKey: catalogKeys.tree(),
    queryFn: () => catalogApi.getCatalogTree(),
    staleTime: 1000 * 60 * 2, // 2 minutes
  });
}

/**
 * Hook to retrieve only categories
 */
export function useCategories() {
  return useQuery({
    queryKey: catalogKeys.categories(),
    queryFn: () => catalogApi.getCategories(),
  });
}

/**
 * Hook to retrieve subcategories for a given category
 */
export function useSubcategories(categoryId: number) {
  return useQuery({
    queryKey: catalogKeys.subcategories(categoryId),
    queryFn: () => catalogApi.getSubcategories(categoryId),
    enabled: categoryId > 0,
  });
}

/**
 * Mutation: Create Category
 */
export function useCreateCategory() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CategoryWriteRequest) => catalogApi.createCategory(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: catalogKeys.all });
    },
  });
}

/**
 * Mutation: Update Category Name
 */
export function useUpdateCategory() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: CategoryWriteRequest }) =>
      catalogApi.updateCategory(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: catalogKeys.all });
    },
  });
}

/**
 * Mutation: Activate / Deactivate Category
 */
export function useToggleCategoryActive() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, isActive }: { id: number; isActive: boolean }) =>
      catalogApi.setCategoryActive(id, isActive),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: catalogKeys.all });
    },
  });
}

/**
 * Mutation: Create Subcategory
 */
export function useCreateSubcategory() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      categoryId,
      payload,
    }: {
      categoryId: number;
      payload: SubCategoryWriteRequest;
    }) => catalogApi.createSubcategory(categoryId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: catalogKeys.all });
    },
  });
}

/**
 * Mutation: Update Subcategory Name and/or Default Priority
 */
export function useUpdateSubcategory() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: number;
      payload: SubCategoryWriteRequest;
    }) => catalogApi.updateSubcategory(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: catalogKeys.all });
    },
  });
}

/**
 * Mutation: Activate / Deactivate Subcategory
 */
export function useToggleSubcategoryActive() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, isActive }: { id: number; isActive: boolean }) =>
      catalogApi.setSubcategoryActive(id, isActive),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: catalogKeys.all });
    },
  });
}

/**
 * Mutation: Quick Update Subcategory Default Priority
 */
export function useSetSubcategoryPriority() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      defaultPriority,
    }: {
      id: number;
      defaultPriority: TicketPriority | string;
    }) => catalogApi.setSubcategoryPriority(id, defaultPriority),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: catalogKeys.all });
    },
  });
}
