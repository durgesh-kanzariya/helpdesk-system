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
    default: 'bg-[#efede7] text-[#625d54] border-[#e4dfd5] dark:bg-[#2a2520] dark:text-[#c7c0b5] dark:border-[#3d372f]',
    primary: 'bg-[#f5e9e3] text-[#8f422d] border-[#ead8cd] dark:bg-[#3a221a] dark:text-[#e5987e] dark:border-[#5b3326]',
    success: 'bg-[#e9eee7] text-[#53694e] border-[#d8e2d4] dark:bg-[#1e2c1d] dark:text-[#98c18f] dark:border-[#2e442c]',
    warning: 'bg-[#f4eee0] text-[#86682f] border-[#e9dfc7] dark:bg-[#332917] dark:text-[#e0be79] dark:border-[#4d3d22]',
    danger: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/70',
    info: 'bg-[#edf0f0] text-[#536b70] border-[#dce5e4] dark:bg-[#1d2b2e] dark:text-[#8eb9c2] dark:border-[#2c4246]',
    purple: 'bg-[#efebf0] text-[#705d75] border-[#e2d9e5] dark:bg-[#2d2331] dark:text-[#c9b0d1] dark:border-[#46364c]',
  };

  const dotColors = {
    default: 'bg-[#989185] dark:bg-[#a9a398]',
    primary: 'bg-[#a84f36] dark:bg-[#e5987e]',
    success: 'bg-[#71866d] dark:bg-[#98c18f]',
    warning: 'bg-[#b18a47] dark:bg-[#e0be79]',
    danger: 'bg-rose-500 dark:bg-rose-400',
    info: 'bg-[#68858a] dark:bg-[#8eb9c2]',
    purple: 'bg-[#88728e] dark:bg-[#c9b0d1]',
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
