import { useState } from 'react';
import {
  useCatalogTree,
  useCreateCategory,
  useCreateSubcategory,
  useToggleCategoryActive,
  useToggleSubcategoryActive,
  useUpdateCategory,
  useUpdateSubcategory,
} from './useCatalog';
import {
  CategoryWithSubcategories,
  CategoryWriteRequest,
  SubCategoryDto,
  TicketPriority,
} from '../types/catalog';
import { extractErrorMessage } from '../utils/errorExtractor';

export function useCatalogManager() {
  const { data: catalog, isLoading, isError, error, refetch, isFetching } = useCatalogTree();
  const createCategoryMutation = useCreateCategory();
  const updateCategoryMutation = useUpdateCategory();
  const toggleCategoryActiveMutation = useToggleCategoryActive();
  const createSubcategoryMutation = useCreateSubcategory();
  const updateSubcategoryMutation = useUpdateSubcategory();
  const toggleSubcategoryActiveMutation = useToggleSubcategoryActive();

  const [notification, setNotification] = useState<{ variant: 'success' | 'error'; message: string } | null>(null);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [categoryModalTarget, setCategoryModalTarget] = useState<CategoryWithSubcategories | null>(null);
  const [categoryModalError, setCategoryModalError] = useState<string | null>(null);

  const [isSubcategoryModalOpen, setIsSubcategoryModalOpen] = useState(false);
  const [subcategoryParentCategory, setSubcategoryParentCategory] = useState<CategoryWithSubcategories | null>(null);
  const [subcategoryModalTarget, setSubcategoryModalTarget] = useState<SubCategoryDto | null>(null);
  const [subcategoryModalError, setSubcategoryModalError] = useState<string | null>(null);
  const [categoryToDeactivate, setCategoryToDeactivate] = useState<CategoryWithSubcategories | null>(null);

  const showToast = (message: string, variant: 'success' | 'error' = 'success') => setNotification({ message, variant });

  const handleOpenCreateCategory = () => {
    setCategoryModalTarget(null);
    setCategoryModalError(null);
    setIsCategoryModalOpen(true);
  };

  const handleOpenEditCategory = (category: CategoryWithSubcategories) => {
    setCategoryModalTarget(category);
    setCategoryModalError(null);
    setIsCategoryModalOpen(true);
  };

  const handleSubmitCategory = async (payload: CategoryWriteRequest) => {
    try {
      if (categoryModalTarget) {
        await updateCategoryMutation.mutateAsync({ id: categoryModalTarget.id, payload });
        showToast(`Category "${payload.name}" updated successfully.`);
      } else {
        await createCategoryMutation.mutateAsync(payload);
        showToast(`Category "${payload.name}" created successfully.`);
      }
      setIsCategoryModalOpen(false);
      setCategoryModalTarget(null);
    } catch (err) {
      setCategoryModalError(extractErrorMessage(err));
    }
  };

  const handleToggleCategoryActive = async (category: CategoryWithSubcategories) => {
    if (category.isActive) {
      setCategoryToDeactivate(category);
      return;
    }
    try {
      await toggleCategoryActiveMutation.mutateAsync({ id: category.id, isActive: true });
      showToast(`Category "${category.name}" activated.`);
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const handleConfirmDeactivateCategory = async () => {
    if (!categoryToDeactivate) return;
    try {
      await toggleCategoryActiveMutation.mutateAsync({ id: categoryToDeactivate.id, isActive: false });
      showToast(`Category "${categoryToDeactivate.name}" deactivated.`);
      setCategoryToDeactivate(null);
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const handleOpenAddSubcategory = (category: CategoryWithSubcategories) => {
    setSubcategoryParentCategory(category);
    setSubcategoryModalTarget(null);
    setSubcategoryModalError(null);
    setIsSubcategoryModalOpen(true);
  };

  const handleOpenEditSubcategory = (subcategory: SubCategoryDto, parentCategory: CategoryWithSubcategories) => {
    setSubcategoryParentCategory(parentCategory);
    setSubcategoryModalTarget(subcategory);
    setSubcategoryModalError(null);
    setIsSubcategoryModalOpen(true);
  };

  const handleSubmitSubcategory = async (name: string, priority: TicketPriority, description: string | null) => {
    if (!subcategoryParentCategory) return;
    try {
      if (subcategoryModalTarget) {
        await updateSubcategoryMutation.mutateAsync({ id: subcategoryModalTarget.id, payload: { name, defaultPriority: priority, description } });
        showToast('Subcategory updated successfully.');
      } else {
        await createSubcategoryMutation.mutateAsync({ categoryId: subcategoryParentCategory.id, payload: { name, defaultPriority: priority, description } });
        showToast(`Subcategory "${name}" created under "${subcategoryParentCategory.name}".`);
      }
      setIsSubcategoryModalOpen(false);
      setSubcategoryModalTarget(null);
    } catch (err) {
      setSubcategoryModalError(extractErrorMessage(err));
    }
  };

  const handleToggleSubcategoryActive = async (subcategory: SubCategoryDto) => {
    try {
      await toggleSubcategoryActiveMutation.mutateAsync({ id: subcategory.id, isActive: !subcategory.isActive });
      showToast(`Subcategory "${subcategory.name}" ${!subcategory.isActive ? 'activated' : 'deactivated'}.`);
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  return {
    catalog, isLoading, isError, error, refetch, isFetching,
    notification, setNotification,
    categoryModal: {
      isOpen: isCategoryModalOpen, setIsOpen: setIsCategoryModalOpen,
      target: categoryModalTarget, error: categoryModalError, setError: setCategoryModalError,
      isPending: createCategoryMutation.isPending || updateCategoryMutation.isPending,
      openCreate: handleOpenCreateCategory, openEdit: handleOpenEditCategory, submit: handleSubmitCategory,
    },
    subcategoryModal: {
      isOpen: isSubcategoryModalOpen, setIsOpen: setIsSubcategoryModalOpen,
      parent: subcategoryParentCategory, target: subcategoryModalTarget,
      error: subcategoryModalError, setError: setSubcategoryModalError,
      isPending: createSubcategoryMutation.isPending || updateSubcategoryMutation.isPending,
      openAdd: handleOpenAddSubcategory, openEdit: handleOpenEditSubcategory, submit: handleSubmitSubcategory,
    },
    deactivateModal: {
      target: categoryToDeactivate, setTarget: setCategoryToDeactivate,
      confirm: handleConfirmDeactivateCategory,
      isPending: toggleCategoryActiveMutation.isPending,
    },
    toggleCategoryActive: handleToggleCategoryActive,
    toggleSubcategoryActive: handleToggleSubcategoryActive,
    isTogglePending: toggleCategoryActiveMutation.isPending || toggleSubcategoryActiveMutation.isPending,
  };
}
