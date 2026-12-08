import React, { useState, useEffect } from 'react';
import { Modal } from '../common/Modal';
import { Input } from '../common/Input';
import { Button } from '../common/Button';
import { Alert } from '../common/Alert';
import { Spinner } from '../common/Spinner';
import {
  CategoryFieldDefinition,
  CategoryWithSubcategories,
  CategoryWriteRequest,
} from '../../types/catalog';

const HOUSEKEEPING_PRESET_FIELDS: CategoryFieldDefinition[] = [
  { key: 'building', label: 'Building', required: true },
  { key: 'floor', label: 'Floor', required: true },
  { key: 'room', label: 'Room', required: true },
];

interface CategoryFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (payload: CategoryWriteRequest) => Promise<void>;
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
  const [description, setDescription] = useState('');
  const [supportsScheduledVisit, setSupportsScheduledVisit] = useState(false);
  const [includeLocationFields, setIncludeLocationFields] = useState(false);
  const [slaCritical, setSlaCritical] = useState('');
  const [slaHigh, setSlaHigh] = useState('');
  const [slaMedium, setSlaMedium] = useState('');
  const [slaLow, setSlaLow] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  const isEditing = !!initialData;

  useEffect(() => {
    if (isOpen) {
      setName(initialData?.name || '');
      setDescription(initialData?.description || '');
      setSupportsScheduledVisit(Boolean(initialData?.supportsScheduledVisit));
      setIncludeLocationFields(
        Boolean(initialData?.fieldSchema && initialData.fieldSchema.length > 0)
      );
      setSlaCritical(initialData?.slaHours?.Critical ? String(initialData.slaHours.Critical) : '');
      setSlaHigh(initialData?.slaHours?.High ? String(initialData.slaHours.High) : '');
      setSlaMedium(initialData?.slaHours?.Medium ? String(initialData.slaHours.Medium) : '');
      setSlaLow(initialData?.slaHours?.Low ? String(initialData.slaHours.Low) : '');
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

    const slaHours: Record<string, number> = {};
    const slaEntries: [string, string][] = [
      ['Critical', slaCritical],
      ['High', slaHigh],
      ['Medium', slaMedium],
      ['Low', slaLow],
    ];
    for (const [priority, raw] of slaEntries) {
      if (raw.trim()) {
        const parsed = Number(raw);
        if (!Number.isInteger(parsed) || parsed < 1 || parsed > 8760) {
          setLocalError(`SLA hours for ${priority} must be a whole number between 1 and 8760.`);
          return;
        }
        slaHours[priority] = parsed;
      }
    }

    const existingCustomFields =
      initialData?.fieldSchema && initialData.fieldSchema.length > 0
        ? initialData.fieldSchema
        : HOUSEKEEPING_PRESET_FIELDS;

    setLocalError(null);
    if (onClearServerError) onClearServerError();
    await onSubmit({
      name: trimmed,
      description: description.trim() || null,
      supportsScheduledVisit,
      fieldSchema: includeLocationFields ? existingCustomFields : [],
      slaHours: Object.keys(slaHours).length > 0 ? slaHours : null,
    });
  };

  const activeError = localError || serverError;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? 'Edit Category' : 'Create Category'}
      description={
        isEditing
          ? 'Update category settings, domain fields, and optional SLA overrides.'
          : 'Add a new classification category to the organizational service catalog.'
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {activeError && <Alert variant="error">{activeError}</Alert>}
        <Input
          label="Category Name"
          placeholder="e.g. Housekeeping & Maintenance"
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
          placeholder="Brief overview of requests handled under this category"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={1000}
        />

        <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-xs">
          <label className="flex items-center gap-2 cursor-pointer text-slate-800 font-medium">
            <input
              type="checkbox"
              checked={includeLocationFields}
              onChange={(e) => setIncludeLocationFields(e.target.checked)}
              className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            <span>Require Location Fields (Building, Floor, Room)</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer text-slate-800 font-medium">
            <input
              type="checkbox"
              checked={supportsScheduledVisit}
              onChange={(e) => setSupportsScheduledVisit(e.target.checked)}
              className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            <span>Enable Scheduled Visit Date for Assignees</span>
          </label>
        </div>

        <div className="space-y-2">
          <span className="text-xs font-semibold text-slate-700 block">
            SLA Hours Override (Optional — defaults: 4h / 24h / 72h / 120h)
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <Input
              label="Critical (h)"
              type="number"
              min={1}
              placeholder="4"
              value={slaCritical}
              onChange={(e) => setSlaCritical(e.target.value)}
            />
            <Input
              label="High (h)"
              type="number"
              min={1}
              placeholder="24"
              value={slaHigh}
              onChange={(e) => setSlaHigh(e.target.value)}
            />
            <Input
              label="Medium (h)"
              type="number"
              min={1}
              placeholder="72"
              value={slaMedium}
              onChange={(e) => setSlaMedium(e.target.value)}
            />
            <Input
              label="Low (h)"
              type="number"
              min={1}
              placeholder="120"
              value={slaLow}
              onChange={(e) => setSlaLow(e.target.value)}
            />
          </div>
        </div>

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
