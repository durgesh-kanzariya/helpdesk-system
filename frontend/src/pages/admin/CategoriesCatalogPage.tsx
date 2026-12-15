import React, { useState } from 'react';
import { PageHeader } from '../../components/common/PageHeader';
import { Button } from '../../components/common/Button';
import { Alert } from '../../components/common/Alert';
import { EmptyState } from '../../components/common/EmptyState';
import {
  CatalogSkeleton,
  CategoryCard,
  CategoryFormModal,
  SubcategoryFormModal,
  DeactivateCategoryModal,
} from '../../components/catalog';
import {
  useCatalogTree,
  useCreateCategory,
  useUpdateCategory,
  useToggleCategoryActive,
  useCreateSubcategory,
  useUpdateSubcategory,
  useToggleSubcategoryActive,
} from '../../hooks/useCatalog';
import {
  CategoryWithSubcategories,
  CategoryWriteRequest,
  SubCategoryDto,
  TicketPriority,
} from '../../types/catalog';
import { extractErrorMessage } from '../../utils/errorExtractor';
import {
  PlusCircle,
  RefreshCw,
  FolderPlus,
  AlertCircle,
} from 'lucide-react';

export const CategoriesCatalogPage: React.FC = () => {
  // 1. Server State (Query & Mutations)
  const { data: catalog, isLoading, isError, error, refetch, isFetching } = useCatalogTree();

  const createCategoryMutation = useCreateCategory();
  const updateCategoryMutation = useUpdateCategory();
  const toggleCategoryActiveMutation = useToggleCategoryActive();
  const createSubcategoryMutation = useCreateSubcategory();
  const updateSubcategoryMutation = useUpdateSubcategory();
  const toggleSubcategoryActiveMutation = useToggleSubcategoryActive();

  // 2. UI Notifications
  const [notification, setNotification] = useState<{
    variant: 'success' | 'error';
    message: string;
  } | null>(null);

  const showToast = (message: string, variant: 'success' | 'error' = 'success') => {
    setNotification({ message, variant });
  };

  // 3. Modal Dialog States
  // Category Modal (Create / Edit)
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [categoryModalTarget, setCategoryModalTarget] = useState<CategoryWithSubcategories | null>(null);
  const [categoryModalError, setCategoryModalError] = useState<string | null>(null);

  // Subcategory Modal (Create / Edit)
  const [isSubcategoryModalOpen, setIsSubcategoryModalOpen] = useState(false);
  const [subcategoryParentCategory, setSubcategoryParentCategory] = useState<CategoryWithSubcategories | null>(null);
  const [subcategoryModalTarget, setSubcategoryModalTarget] = useState<SubCategoryDto | null>(null);
  const [subcategoryModalError, setSubcategoryModalError] = useState<string | null>(null);

  // Category Deactivate Confirmation Modal
  const [categoryToDeactivate, setCategoryToDeactivate] = useState<CategoryWithSubcategories | null>(null);

  // ==========================================
  // Category Handlers
  // ==========================================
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
        // Edit existing category
        await updateCategoryMutation.mutateAsync({
          id: categoryModalTarget.id,
          payload,
        });
        showToast(`Category "${payload.name}" updated successfully.`);
      } else {
        // Create new category
        await createCategoryMutation.mutateAsync(payload);
        showToast(`Category "${payload.name}" created successfully.`);
      }
      setIsCategoryModalOpen(false);
      setCategoryModalTarget(null);
    } catch (err: unknown) {
      setCategoryModalError(extractErrorMessage(err));
    }
  };

  const handleToggleCategoryActive = async (category: CategoryWithSubcategories) => {
    if (category.isActive) {
      // Prompt confirmation before deactivating
      setCategoryToDeactivate(category);
      return;
    }

    try {
      await toggleCategoryActiveMutation.mutateAsync({
        id: category.id,
        isActive: true,
      });
      showToast(`Category "${category.name}" activated.`);
    } catch (err: unknown) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const handleConfirmDeactivateCategory = async () => {
    if (!categoryToDeactivate) return;
    try {
      await toggleCategoryActiveMutation.mutateAsync({
        id: categoryToDeactivate.id,
        isActive: false,
      });
      showToast(`Category "${categoryToDeactivate.name}" deactivated.`);
      setCategoryToDeactivate(null);
    } catch (err: unknown) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  // ==========================================
  // Subcategory Handlers
  // ==========================================
  const handleOpenAddSubcategory = (category: CategoryWithSubcategories) => {
    setSubcategoryParentCategory(category);
    setSubcategoryModalTarget(null);
    setSubcategoryModalError(null);
    setIsSubcategoryModalOpen(true);
  };

  const handleOpenEditSubcategory = (
    subcategory: SubCategoryDto,
    parentCategory: CategoryWithSubcategories
  ) => {
    setSubcategoryParentCategory(parentCategory);
    setSubcategoryModalTarget(subcategory);
    setSubcategoryModalError(null);
    setIsSubcategoryModalOpen(true);
  };

  const handleSubmitSubcategory = async (
    name: string,
    priority: TicketPriority,
    description: string | null
  ) => {
    if (!subcategoryParentCategory) return;

    try {
      if (subcategoryModalTarget) {
        // Edit existing subcategory
        await updateSubcategoryMutation.mutateAsync({
          id: subcategoryModalTarget.id,
          payload: { name, defaultPriority: priority, description },
        });
        showToast(`Subcategory updated successfully.`);
      } else {
        // Create new subcategory
        await createSubcategoryMutation.mutateAsync({
          categoryId: subcategoryParentCategory.id,
          payload: { name, defaultPriority: priority, description },
        });
        showToast(`Subcategory "${name}" created under "${subcategoryParentCategory.name}".`);
      }
      setIsSubcategoryModalOpen(false);
      setSubcategoryModalTarget(null);
    } catch (err: unknown) {
      setSubcategoryModalError(extractErrorMessage(err));
    }
  };

  const handleToggleSubcategoryActive = async (subcategory: SubCategoryDto) => {
    try {
      await toggleSubcategoryActiveMutation.mutateAsync({
        id: subcategory.id,
        isActive: !subcategory.isActive,
      });
      showToast(
        `Subcategory "${subcategory.name}" ${!subcategory.isActive ? 'activated' : 'deactivated'}.`
      );
    } catch (err: unknown) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <PageHeader
        breadcrumb="Administration Console / Settings"
        title="Category & Service Catalog"
        description="Configure organizational categories, hierarchical subcategories, and automated default ticket priorities."
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="md"
              data-testid="catalog-refresh-btn"
              leftIcon={<RefreshCw className={`w-4 h-4 ${isFetching ? 'animate-spin' : ''}`} />}
              onClick={() => refetch()}
              disabled={isFetching}
            >
              Refresh
            </Button>
            <Button
              variant="primary"
              size="md"
              data-testid="catalog-new-category-btn"
              leftIcon={<PlusCircle className="w-4 h-4" />}
              onClick={handleOpenCreateCategory}
            >
              New Category
            </Button>
          </div>
        }
      />

      {/* Global Notifications */}
      {notification && (
        <Alert
          variant={notification.variant}
          onClose={() => setNotification(null)}
        >
          {notification.message}
        </Alert>
      )}

      {/* Loading Skeleton */}
      {isLoading && <CatalogSkeleton />}

      {/* Error State */}
      {isError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-center space-y-3">
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-rose-100 text-rose-600">
            <AlertCircle className="w-5 h-5" />
          </div>
          <h3 className="text-sm font-semibold text-rose-900">Failed to load catalog</h3>
          <p className="text-xs text-rose-700 max-w-md mx-auto">
            {extractErrorMessage(error)}
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
          >
            Retry Connection
          </Button>
        </div>
      )}

      {/* Empty Catalog State */}
      {!isLoading && !isError && catalog && catalog.length === 0 && (
        <EmptyState
          title="No Categories Configured"
          description="Your organization service catalog is empty. Create your first category to enable ticket classification and routing."
          icon={<FolderPlus className="w-6 h-6 text-slate-400" />}
          action={
            <Button
              variant="primary"
              size="md"
              leftIcon={<PlusCircle className="w-4 h-4" />}
              onClick={handleOpenCreateCategory}
            >
              Create First Category
            </Button>
          }
        />
      )}

      {/* Live Categories Grid */}
      {!isLoading && !isError && catalog && catalog.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-6">
          {catalog.map((cat) => (
            <CategoryCard
              key={cat.id}
              category={cat}
              onEditCategory={handleOpenEditCategory}
              onToggleCategoryActive={handleToggleCategoryActive}
              onAddSubcategory={handleOpenAddSubcategory}
              onEditSubcategory={handleOpenEditSubcategory}
              onToggleSubcategoryActive={handleToggleSubcategoryActive}
              isCategoryTogglePending={toggleCategoryActiveMutation.isPending}
              isSubcategoryTogglePending={toggleSubcategoryActiveMutation.isPending}
            />
          ))}
        </div>
      )}

      {/* Category Modal (Create / Edit) */}
      <CategoryFormModal
        isOpen={isCategoryModalOpen}
        onClose={() => setIsCategoryModalOpen(false)}
        onSubmit={handleSubmitCategory}
        initialData={categoryModalTarget}
        isPending={createCategoryMutation.isPending || updateCategoryMutation.isPending}
        serverError={categoryModalError}
        onClearServerError={() => setCategoryModalError(null)}
      />

      {/* Subcategory Modal (Create / Edit) */}
      <SubcategoryFormModal
        isOpen={isSubcategoryModalOpen}
        onClose={() => setIsSubcategoryModalOpen(false)}
        onSubmit={handleSubmitSubcategory}
        parentCategory={subcategoryParentCategory}
        initialData={subcategoryModalTarget}
        isPending={createSubcategoryMutation.isPending || updateSubcategoryMutation.isPending}
        serverError={subcategoryModalError}
        onClearServerError={() => setSubcategoryModalError(null)}
      />

      {/* Deactivate Category Confirmation Modal */}
      <DeactivateCategoryModal
        category={categoryToDeactivate}
        isOpen={!!categoryToDeactivate}
        onClose={() => setCategoryToDeactivate(null)}
        onConfirm={handleConfirmDeactivateCategory}
        isPending={toggleCategoryActiveMutation.isPending}
      />
    </div>
  );
};
