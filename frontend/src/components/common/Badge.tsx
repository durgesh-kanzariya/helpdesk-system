import React from 'react';
import { cn } from '../../utils/cn';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'purple';
  size?: 'sm' | 'md';
  dot?: boolean;
}

export const Badge: React.FC<BadgeProps> = ({
  className,
  variant = 'default',
  size = 'md',
  dot = false,
  children,
  ...props
}) => {
  const variants = {
    default: 'bg-[#efede7] text-[#625d54] border-[#e4dfd5]',
    primary: 'bg-[#f5e9e3] text-[#8f422d] border-[#ead8cd]',
    success: 'bg-[#e9eee7] text-[#53694e] border-[#d8e2d4]',
    warning: 'bg-[#f4eee0] text-[#86682f] border-[#e9dfc7]',
    danger: 'bg-rose-50 text-rose-700 border-rose-200',
    info: 'bg-[#edf0f0] text-[#536b70] border-[#dce5e4]',
    purple: 'bg-[#efebf0] text-[#705d75] border-[#e2d9e5]',
  };

  const dotColors = {
    default: 'bg-[#989185]',
    primary: 'bg-[#a84f36]',
    success: 'bg-[#71866d]',
    warning: 'bg-[#b18a47]',
    danger: 'bg-rose-500',
    info: 'bg-[#68858a]',
    purple: 'bg-[#88728e]',
  };

  const sizes = {
    sm: 'text-xs px-2 py-0.5 gap-1 font-medium',
    md: 'text-xs px-2.5 py-1 gap-1.5 font-medium',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border',
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    >
      {dot && <span className={cn('w-1.5 h-1.5 rounded-full shrink-0', dotColors[variant])} />}
      {children}
    </span>
  );
};
