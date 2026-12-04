import React, { useState, useEffect } from 'react';
import { Modal } from '../common/Modal';
import { Input } from '../common/Input';
import { Button } from '../common/Button';
import { Alert } from '../common/Alert';
import { Spinner } from '../common/Spinner';
import { CategoryWithSubcategories } from '../../types/catalog';

interface CategoryFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (name: string) => Promise<void>;
  initialData?: CategoryWithSubcategories | null;
  isPending: boolean;
  serverError?: string | null;
  onClearServerError?: () => void;
}

export const CategoryFormModal: React.FC<CategoryFormModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  initialData,
  isPending,
  serverError,
  onClearServerError,
}) => {
  const [name, setName] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  const isEditing = !!initialData;

  useEffect(() => {
    if (isOpen) {
      setName(initialData?.name || '');
      setLocalError(null);
      if (onClearServerError) onClearServerError();
    }
  }, [isOpen, initialData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setLocalError('Category name is required.');
      return;
    }
    if (trimmed.length > 120) {
      setLocalError('Category name cannot exceed 120 characters.');
      return;
    }

    setLocalError(null);
    if (onClearServerError) onClearServerError();
    await onSubmit(trimmed);
  };

  const activeError = localError || serverError;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? 'Rename Category' : 'Create Category'}
      description={
        isEditing
          ? 'Update the name of this service category.'
          : 'Add a new high-level classification category to the organizational service catalog.'
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {activeError && <Alert variant="error">{activeError}</Alert>}
        <Input
          label="Category Name"
          placeholder="e.g. Information Technology"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            if (localError) setLocalError(null);
            if (serverError && onClearServerError) onClearServerError();
          }}
          maxLength={120}
          required
          autoFocus
        />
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
            type="submit"
            variant="primary"
            size="md"
            disabled={isPending}
            leftIcon={
              isPending ? <Spinner size="sm" className="text-white" /> : undefined
            }
          >
            {isPending
              ? isEditing
                ? 'Saving...'
                : 'Creating...'
              : isEditing
              ? 'Save Changes'
              : 'Create Category'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
