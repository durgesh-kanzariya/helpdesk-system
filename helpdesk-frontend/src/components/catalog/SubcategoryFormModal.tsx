import React, { useState, useEffect } from 'react';
import { Modal } from '../common/Modal';
import { Input } from '../common/Input';
import { Select } from '../common/Select';
import { Button } from '../common/Button';
import { Alert } from '../common/Alert';
import { Spinner } from '../common/Spinner';
import {
  CategoryWithSubcategories,
  SubCategoryDto,
  TicketPriority,
} from '../../types/catalog';

const PRIORITY_OPTIONS: { value: TicketPriority; label: string }[] = [
  { value: 'Low', label: 'Low' },
  { value: 'Medium', label: 'Medium' },
  { value: 'High', label: 'High' },
  { value: 'Critical', label: 'Critical' },
];

interface SubcategoryFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (name: string, priority: TicketPriority, description: string | null) => Promise<void>;
  parentCategory: CategoryWithSubcategories | null;
  initialData?: SubCategoryDto | null;
  isPending: boolean;
  serverError?: string | null;
  onClearServerError?: () => void;
}

export const SubcategoryFormModal: React.FC<SubcategoryFormModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  parentCategory,
  initialData,
  isPending,
  serverError,
  onClearServerError,
}) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<TicketPriority>('Medium');
  const [localError, setLocalError] = useState<string | null>(null);

  const isEditing = !!initialData;

  useEffect(() => {
    if (isOpen) {
      setName(initialData?.name || '');
      setDescription(initialData?.description || '');
      setPriority((initialData?.defaultPriority as TicketPriority) || 'Medium');
      setLocalError(null);
      if (onClearServerError) onClearServerError();
    }
  }, [isOpen, initialData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setLocalError('Subcategory name is required.');
      return;
    }
    if (trimmed.length > 120) {
      setLocalError('Subcategory name cannot exceed 120 characters.');
      return;
    }

    setLocalError(null);
    if (onClearServerError) onClearServerError();
    await onSubmit(trimmed, priority, description.trim() || null);
  };

  const activeError = localError || serverError;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? 'Edit Subcategory' : 'Create Subcategory'}
      description={
        isEditing
          ? `Modify subcategory settings under "${parentCategory?.name || 'Category'}".`
          : `Add a new subcategory under "${parentCategory?.name || 'Category'}".`
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {activeError && <Alert variant="error">{activeError}</Alert>}
        <Input
          label="Subcategory Name"
          placeholder="e.g. Hardware Diagnostics"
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
        <Input
          label="Description (Optional)"
          placeholder="Short description of what this subcategory covers"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={1000}
        />
        <Select
          label="Default Ticket Priority"
          options={PRIORITY_OPTIONS}
          value={priority}
          onChange={(e) => setPriority(e.target.value as TicketPriority)}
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
              : 'Create Subcategory'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
