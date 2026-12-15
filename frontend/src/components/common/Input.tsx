import React, { useState } from 'react';
import { cn } from '../../utils/cn';
import { Eye, EyeOff } from 'lucide-react';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  enablePasswordToggle?: boolean;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  (
    {
      className,
      label,
      error,
      helperText,
      leftIcon,
      rightIcon,
      id,
      type = 'text',
      enablePasswordToggle = false,
      ...props
    },
    ref
  ) => {
    const inputId = id || props.name;
    const [showPassword, setShowPassword] = useState(false);

    const isPasswordField = type === 'password' || enablePasswordToggle;
    const computedType = isPasswordField ? (showPassword ? 'text' : 'password') : type;

    return (
      <div className="w-full space-y-1.5 text-left">
        {label && (
          <label htmlFor={inputId} className="block text-[13px] font-medium text-[#454139]">
            {label}
          </label>
        )}
        <div className="relative rounded-md">
          {leftIcon && (
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-[#9a9388]">
              {leftIcon}
            </div>
          )}
          <input
            ref={ref}
            id={inputId}
            type={computedType}
            className={cn(
              'block w-full rounded-md border border-[#d8d2c8] bg-[#fffefa] py-2.5 text-sm text-[#28251f] placeholder:text-[#aaa398] transition-colors',
              'focus:border-[#a84f36] focus:outline-none focus:ring-2 focus:ring-[#a84f36]/15',
              'disabled:bg-[#f5f2ec] disabled:text-slate-500 disabled:border-slate-200',
              leftIcon ? 'pl-9' : 'pl-3',
              isPasswordField || rightIcon ? 'pr-10' : 'pr-3',
              error && 'border-rose-300 focus:border-rose-500 focus:ring-rose-500',
              className
            )}
            {...props}
          />
          {isPasswordField ? (
            <button
              type="button"
              tabIndex={-1}
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute inset-y-0 right-0 flex items-center pr-3 text-[#9a9388] hover:text-[#454139] transition-colors"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          ) : (
            rightIcon && (
              <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400">
                {rightIcon}
              </div>
            )
          )}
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

Input.displayName = 'Input';
