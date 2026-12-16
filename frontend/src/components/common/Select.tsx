import React from 'react';
import { cn } from '../../utils/cn';

export interface SelectOption {
  value: string | number;
  label: string;
}

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  options: SelectOption[];
  error?: string;
  helperText?: string;
  placeholder?: string;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, label, options, error, helperText, placeholder, id, ...props }, ref) => {
    const selectId = id || props.name;

    return (
      <div className="w-full space-y-1.5">
        {label && (
          <label htmlFor={selectId} className="block text-[13px] font-medium text-[#454139]">
            {label}
          </label>
        )}
        <div className="relative rounded-md">
          <select
            ref={ref}
            id={selectId}
            className={cn(
              'block w-full rounded-md border border-[#d8d2c8] bg-[#fffefa] px-3 py-2.5 text-sm text-[#28251f] transition-colors',
              'focus:border-[#a84f36] focus:outline-none focus:ring-2 focus:ring-[#a84f36]/15',
              'disabled:bg-[#f5f2ec] disabled:text-slate-500 disabled:border-slate-200',
              error && 'border-rose-300 focus:border-rose-500 focus:ring-rose-500',
              className
            )}
            {...props}
          >
            {placeholder && (
              <option value="" disabled>
                {placeholder}
              </option>
            )}
            {options.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
        {error ? (
          <p className="text-xs text-rose-600 font-medium">{error}</p>
        ) : helperText ? (
          <p className="text-xs text-slate-500">{helperText}</p>
        ) : null}
      </div>
    );
  }
);

Select.displayName = 'Select';
