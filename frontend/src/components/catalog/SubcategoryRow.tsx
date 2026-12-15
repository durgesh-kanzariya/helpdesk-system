import React from 'react';
import { Badge } from '../common/Badge';
import { SubCategoryDto } from '../../types/catalog';
import { Edit2, CheckCircle2, XCircle, AlertTriangle } from 'lucide-react';

interface SubcategoryRowProps {
  subcategory: SubCategoryDto;
  isParentActive?: boolean;
  onEdit: (subcategory: SubCategoryDto) => void;
  onToggleActive: (subcategory: SubCategoryDto) => void;
  isTogglePending?: boolean;
}

const getPriorityBadgeVariant = (priority: string): 'default' | 'primary' | 'warning' | 'danger' => {
  switch (priority) {
    case 'Critical':
      return 'danger';
    case 'High':
      return 'warning';
    case 'Medium':
      return 'primary';
    case 'Low':
    default:
      return 'default';
  }
};

export const SubcategoryRow: React.FC<SubcategoryRowProps> = ({
  subcategory,
  isParentActive = true,
  onEdit,
  onToggleActive,
  isTogglePending = false,
}) => {
  return (
    <div
      className={`flex items-center justify-between p-3 text-xs transition-colors ${
        !subcategory.isActive || !isParentActive ? 'opacity-70 bg-slate-100/30' : 'bg-white'
      }`}
    >
      <div className="space-y-0.5">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span
            className={`font-medium ${
              subcategory.isActive ? 'text-slate-800' : 'text-slate-500 line-through'
            }`}
          >
            {subcategory.name}
          </span>
          {!subcategory.isActive && (
            <Badge variant="default" size="sm">
              Inactive
            </Badge>
          )}
          {subcategory.isActive && !isParentActive && (
            <span
              title="Parent category is inactive. This subcategory is hidden from Employee ticket forms until the parent category is reactivated."
              className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-800 bg-amber-50 border border-amber-200/80 px-2 py-0.5 rounded-full"
            >
              <AlertTriangle className="w-2.5 h-2.5 text-amber-600 shrink-0" />
              Parent Inactive
            </span>
          )}
        </div>
        <span className="text-[10px] text-slate-400 font-mono block">
          Subcategory ID #{subcategory.id}
        </span>
      </div>

      <div className="flex items-center gap-2">
        <Badge variant={getPriorityBadgeVariant(subcategory.defaultPriority)} size="sm">
          Default: {subcategory.defaultPriority}
        </Badge>

        <div className="flex items-center gap-1 border-l border-slate-100 pl-2">
          <button
            type="button"
            title="Edit Subcategory"
            onClick={() => onEdit(subcategory)}
            className="p-1 rounded text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <Edit2 className="w-3 h-3" />
          </button>
          <button
            type="button"
            title={subcategory.isActive ? 'Deactivate Subcategory' : 'Activate Subcategory'}
            onClick={() => onToggleActive(subcategory)}
            disabled={isTogglePending}
            className={`p-1 rounded transition-colors ${
              subcategory.isActive
                ? 'text-emerald-600 hover:text-rose-600 hover:bg-rose-50'
                : 'text-slate-400 hover:text-emerald-600 hover:bg-emerald-50'
            }`}
          >
            {subcategory.isActive ? (
              <CheckCircle2 className="w-3 h-3" />
            ) : (
              <XCircle className="w-3 h-3" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
