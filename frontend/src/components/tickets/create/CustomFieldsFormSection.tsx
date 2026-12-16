import React from 'react';
import { Input } from '../../common/Input';
import { CategoryFieldDefinition } from '../../../types/catalog';

interface CustomFieldsFormSectionProps {
  categoryName: string;
  fieldSchema: CategoryFieldDefinition[];
  values: Record<string, string>;
  errors?: Record<string, string>;
  disabled?: boolean;
  onChange: (key: string, value: string) => void;
}

export const CustomFieldsFormSection: React.FC<CustomFieldsFormSectionProps> = ({
  categoryName,
  fieldSchema,
  values,
  errors,
  disabled = false,
  onChange,
}) => {
  if (fieldSchema.length === 0) return null;

  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-3">
      <div className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
        {categoryName} Details
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {fieldSchema.map((field) => (
          <Input
            key={field.key}
            id={`custom-field-${field.key}`}
            name={field.key}
            label={field.label}
            required={field.required}
            value={values[field.key] || ''}
            onChange={(e) => onChange(field.key, e.target.value)}
            error={errors?.[field.key] || undefined}
            disabled={disabled}
          />
        ))}
      </div>
    </div>
  );
};
