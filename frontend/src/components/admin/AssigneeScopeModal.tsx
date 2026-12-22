import React, { useEffect, useState } from 'react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { AdminUserResponse } from '../../types';
import { CategoryWithSubcategories } from '../../types/catalog';

interface AssigneeScopeModalProps {
  user: AdminUserResponse | null;
  categories: CategoryWithSubcategories[];
  isSaving: boolean;
  onClose: () => void;
  onSave: (userId: number, categoryIds: number[], subCategoryIds: number[]) => Promise<void>;
}

export const AssigneeScopeModal: React.FC<AssigneeScopeModalProps> = ({
  user,
  categories,
  isSaving,
  onClose,
  onSave,
}) => {
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<number[]>([]);
  const [selectedSubCategoryIds, setSelectedSubCategoryIds] = useState<number[]>([]);

  useEffect(() => {
    if (user) {
      setSelectedCategoryIds(user.assignedCategoryIds || []);
      setSelectedSubCategoryIds(user.assignedSubCategoryIds || []);
    }
  }, [user]);

  const toggleCategory = (categoryId: number) =>
    setSelectedCategoryIds((prev) =>
      prev.includes(categoryId) ? prev.filter((id) => id !== categoryId) : [...prev, categoryId]
    );

  const toggleSubCategory = (subCategoryId: number) =>
    setSelectedSubCategoryIds((prev) =>
      prev.includes(subCategoryId) ? prev.filter((id) => id !== subCategoryId) : [...prev, subCategoryId]
    );

  const toggleAllSubs = (cat: CategoryWithSubcategories) => {
    const subIds = cat.subcategories.map((s) => s.id);
    const allSelected = subIds.length > 0 && subIds.every((id) => selectedSubCategoryIds.includes(id));
    setSelectedSubCategoryIds((prev) =>
      allSelected
        ? prev.filter((id) => !subIds.includes(id))
        : Array.from(new Set([...prev, ...subIds]))
    );
  };

  return (
    <Modal
      isOpen={Boolean(user)}
      onClose={onClose}
      title={`Assign Categories & Subcategories — ${user?.name || ''}`}
      maxWidth="lg"
    >
      <div className="space-y-4">
        <p className="text-xs text-slate-600">
          Auto-assignment prefers specialists mapped to a ticket&apos;s exact <strong>subcategory</strong>, and falls back to the <strong>main category</strong> if none match.
        </p>

        <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
          {categories.map((cat) => {
            const catChecked = selectedCategoryIds.includes(cat.id);
            const activeSubs = cat.subcategories || [];
            const allSubsChecked = activeSubs.length > 0 && activeSubs.every((s) => selectedSubCategoryIds.includes(s.id));

            return (
              <div key={cat.id} className="rounded-lg border border-slate-200 bg-slate-50/40 p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="flex items-center gap-2.5 text-sm font-semibold text-slate-900 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={catChecked}
                      onChange={() => toggleCategory(cat.id)}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span>{cat.name}</span>
                    <span className="text-[11px] font-normal text-slate-500">(Main category fallback)</span>
                  </label>
                  {activeSubs.length > 0 && (
                    <button
                      type="button"
                      onClick={() => toggleAllSubs(cat)}
                      className="text-xs font-medium text-blue-600 hover:underline cursor-pointer"
                    >
                      {allSubsChecked ? 'Clear subs' : 'Select all subs'}
                    </button>
                  )}
                </div>

                {activeSubs.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pl-6 pt-1">
                    {activeSubs.map((sub) => (
                      <label
                        key={sub.id}
                        className="flex items-center gap-2 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 cursor-pointer hover:bg-slate-50"
                      >
                        <input
                          type="checkbox"
                          checked={selectedSubCategoryIds.includes(sub.id)}
                          onChange={() => toggleSubCategory(sub.id)}
                          className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                        />
                        <span className="truncate">{sub.name}</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
          <Button variant="outline" onClick={onClose} disabled={isSaving}>
            Cancel
          </Button>
          <Button
            onClick={() => user && onSave(user.id, selectedCategoryIds, selectedSubCategoryIds)}
            isLoading={isSaving}
          >
            Save Assignments
          </Button>
        </div>
      </div>
    </Modal>
  );
};
