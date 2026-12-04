import React from 'react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { Spinner } from '../common/Spinner';
import { CategoryWithSubcategories } from '../../types/catalog';

interface DeactivateCategoryModalProps {
  category: CategoryWithSubcategories | null;
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
  isPending: boolean;
}

export const DeactivateCategoryModal: React.FC<DeactivateCategoryModalProps> = ({
  category,
  isOpen,
  onClose,
  onConfirm,
  isPending,
}) => {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Deactivate Category?"
      description="Are you sure you want to deactivate this category?"
    >
      <div className="space-y-4">
        <p className="text-sm text-slate-600">
          Deactivating <strong>{category?.name}</strong> will hide it from employee
          ticket creation workflows. Existing tickets will not be deleted.
        </p>
        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
          <Button
            type="button"
            variant="outline"
            size="md"
            onClick={onClose}
            disabled={isPending}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="danger"
            size="md"
            onClick={onConfirm}
            disabled={isPending}
            leftIcon={
              isPending ? <Spinner size="sm" className="text-white" /> : undefined
            }
          >
            {isPending ? 'Deactivating...' : 'Deactivate Category'}
          </Button>
        </div>
      </div>
    </Modal>
  );
};
