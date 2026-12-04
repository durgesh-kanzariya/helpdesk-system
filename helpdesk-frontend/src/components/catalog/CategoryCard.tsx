import React from 'react';
import { Badge } from '../common/Badge';
import { SubcategoryRow } from './SubcategoryRow';
import {
  CategoryWithSubcategories,
  SubCategoryDto,
} from '../../types/catalog';
import {
  Folder,
  Edit2,
  CheckCircle2,
  XCircle,
  Plus,
} from 'lucide-react';

interface CategoryCardProps {
  category: CategoryWithSubcategories;
  onEditCategory: (category: CategoryWithSubcategories) => void;
  onToggleCategoryActive: (category: CategoryWithSubcategories) => void;
  onAddSubcategory: (category: CategoryWithSubcategories) => void;
  onEditSubcategory: (
    subcategory: SubCategoryDto,
    parentCategory: CategoryWithSubcategories
  ) => void;
  onToggleSubcategoryActive: (subcategory: SubCategoryDto) => void;
  isCategoryTogglePending?: boolean;
  isSubcategoryTogglePending?: boolean;
}

export const CategoryCard: React.FC<CategoryCardProps> = ({
  category,
  onEditCategory,
  onToggleCategoryActive,
  onAddSubcategory,
  onEditSubcategory,
  onToggleSubcategoryActive,
  isCategoryTogglePending = false,
  isSubcategoryTogglePending = false,
}) => {
  return (
    <div
      className={`rounded-xl border bg-white p-5 shadow-2xs space-y-4 transition-all ${
        category.isActive
          ? 'border-slate-200 hover:border-slate-300'
          : 'border-slate-200 bg-slate-50/60 opacity-80'
      }`}
    >
      {/* Category Card Header */}
      <div className="flex items-start justify-between pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2.5">
          <div
            className={`p-2 rounded-lg ${
              category.isActive
                ? 'bg-blue-50 text-blue-600'
                : 'bg-slate-100 text-slate-400'
            }`}
          >
            <Folder className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-semibold text-slate-900 text-sm leading-tight">
                {category.name}
              </h3>
              {!category.isActive ? (
                <Badge variant="default" size="sm">
                  Inactive
                </Badge>
              ) : (
                <Badge variant="success" size="sm">
                  Active
                </Badge>
              )}
            </div>
            <span className="text-[10px] text-slate-400 font-mono">
              Category ID #{category.id}
            </span>
          </div>
        </div>

        {/* Category Action Buttons */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            title="Edit Category Name"
            onClick={() => onEditCategory(category)}
            className="p-1.5 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <Edit2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            title={category.isActive ? 'Deactivate Category' : 'Activate Category'}
            onClick={() => onToggleCategoryActive(category)}
            disabled={isCategoryTogglePending}
            className={`p-1.5 rounded-md transition-colors ${
              category.isActive
                ? 'text-emerald-600 hover:text-rose-600 hover:bg-rose-50'
                : 'text-slate-400 hover:text-emerald-600 hover:bg-emerald-50'
            }`}
          >
            {category.isActive ? (
              <CheckCircle2 className="w-3.5 h-3.5" />
            ) : (
              <XCircle className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Subcategories Container */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
            Configured Subcategories ({category.subcategories.length})
          </span>
          <button
            type="button"
            onClick={() => onAddSubcategory(category)}
            disabled={!category.isActive}
            title={
              !category.isActive
                ? 'Cannot add subcategory to inactive category'
                : 'Add Subcategory'
            }
            className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 hover:text-blue-700 disabled:text-slate-300 disabled:cursor-not-allowed transition-colors"
          >
            <Plus className="w-3 h-3" />
            Add Subcategory
          </button>
        </div>

        {category.subcategories.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/50 p-4 text-center">
            <p className="text-xs text-slate-500">
              No subcategories configured for this category.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 rounded-lg border border-slate-100 bg-slate-50/40">
            {category.subcategories.map((sub) => (
              <SubcategoryRow
                key={sub.id}
                subcategory={sub}
                isParentActive={category.isActive}
                onEdit={(s) => onEditSubcategory(s, category)}
                onToggleActive={onToggleSubcategoryActive}
                isTogglePending={isSubcategoryTogglePending}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
