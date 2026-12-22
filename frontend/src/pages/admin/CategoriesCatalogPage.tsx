import React from 'react';
import { PlusCircle, RefreshCw, FolderPlus, AlertCircle } from 'lucide-react';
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
import { useCatalogManager } from '../../hooks/useCatalogManager';
import { extractErrorMessage } from '../../utils/errorExtractor';

export const CategoriesCatalogPage: React.FC = () => {
  const {
    catalog, isLoading, isError, error, refetch, isFetching,
    notification, setNotification,
    categoryModal, subcategoryModal, deactivateModal,
    toggleCategoryActive, toggleSubcategoryActive, isTogglePending,
  } = useCatalogManager();

  return (
    <div className="space-y-6">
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
              onClick={categoryModal.openCreate}
            >
              New Category
            </Button>
          </div>
        }
      />

      {notification && (
        <Alert variant={notification.variant} onClose={() => setNotification(null)}>
          {notification.message}
        </Alert>
      )}

      {isLoading && <CatalogSkeleton />}

      {isError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-center space-y-3">
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-rose-100 text-rose-600">
            <AlertCircle className="w-5 h-5" />
          </div>
          <h3 className="text-sm font-semibold text-rose-900">Failed to load catalog</h3>
          <p className="text-xs text-rose-700 max-w-md mx-auto">{extractErrorMessage(error)}</p>
          <Button variant="outline" size="sm" onClick={() => refetch()} leftIcon={<RefreshCw className="w-3.5 h-3.5" />}>
            Retry Connection
          </Button>
        </div>
      )}

      {!isLoading && !isError && catalog && catalog.length === 0 && (
        <EmptyState
          title="No Categories Configured"
          description="Your organization service catalog is empty. Create your first category to enable ticket classification and routing."
          icon={<FolderPlus className="w-6 h-6 text-slate-400" />}
          action={
            <Button variant="primary" size="md" leftIcon={<PlusCircle className="w-4 h-4" />} onClick={categoryModal.openCreate}>
              Create First Category
            </Button>
          }
        />
      )}

      {!isLoading && !isError && catalog && catalog.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-6">
          {catalog.map((cat) => (
            <CategoryCard
              key={cat.id}
              category={cat}
              onEditCategory={categoryModal.openEdit}
              onToggleCategoryActive={toggleCategoryActive}
              onAddSubcategory={subcategoryModal.openAdd}
              onEditSubcategory={subcategoryModal.openEdit}
              onToggleSubcategoryActive={toggleSubcategoryActive}
              isCategoryTogglePending={isTogglePending}
              isSubcategoryTogglePending={isTogglePending}
            />
          ))}
        </div>
      )}

      <CategoryFormModal
        isOpen={categoryModal.isOpen}
        onClose={() => categoryModal.setIsOpen(false)}
        onSubmit={categoryModal.submit}
        initialData={categoryModal.target}
        isPending={categoryModal.isPending}
        serverError={categoryModal.error}
        onClearServerError={() => categoryModal.setError(null)}
      />

      <SubcategoryFormModal
        isOpen={subcategoryModal.isOpen}
        onClose={() => subcategoryModal.setIsOpen(false)}
        onSubmit={subcategoryModal.submit}
        parentCategory={subcategoryModal.parent}
        initialData={subcategoryModal.target}
        isPending={subcategoryModal.isPending}
        serverError={subcategoryModal.error}
        onClearServerError={() => subcategoryModal.setError(null)}
      />

      <DeactivateCategoryModal
        category={deactivateModal.target}
        isOpen={!!deactivateModal.target}
        onClose={() => deactivateModal.setTarget(null)}
        onConfirm={deactivateModal.confirm}
        isPending={deactivateModal.isPending}
      />
    </div>
  );
};
