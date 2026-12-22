import React from 'react';
import { cn } from '../../utils/cn';
import { AlertCircle, CheckCircle2, Info, AlertTriangle, X } from 'lucide-react';

export interface AlertProps {
  variant?: 'info' | 'success' | 'warning' | 'error';
  title?: string;
  children: React.ReactNode;
  onClose?: () => void;
  className?: string;
}

export const Alert: React.FC<AlertProps> = ({
  variant = 'info',
  title,
  children,
  onClose,
  className,
}) => {
  const variants = {
    info: {
      container: 'bg-blue-50 border-blue-200 text-blue-800 dark:bg-[#1e2730] dark:border-[#2e3d4c] dark:text-[#9ec3e6]',
      icon: <Info className="w-5 h-5 text-blue-600 dark:text-[#7ab0e2] shrink-0" />,
    },
    success: {
      container: 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-[#1b2b22] dark:border-[#2a4636] dark:text-[#92d1ad]',
      icon: <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-[#6dc492] shrink-0" />,
    },
    warning: {
      container: 'bg-amber-50 border-amber-200 text-amber-800 dark:bg-[#312716] dark:border-[#4b3b20] dark:text-[#e6c17a]',
      icon: <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-[#ddb25d] shrink-0" />,
    },
    error: {
      container: 'bg-rose-50 border-rose-200 text-rose-800 dark:bg-rose-950/60 dark:border-rose-800/70 dark:text-rose-200',
      icon: <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0" />,
    },
  };

  const current = variants[variant];

  return (
    <div
      role="alert"
      className={cn(
        'flex gap-3 rounded-lg border p-4 text-sm transition-all',
        current.container,
        className
      )}
    >
      {current.icon}
      <div className="flex-1">
        {title && <h5 className="font-semibold mb-1 leading-none">{title}</h5>}
        <div className="text-sm opacity-90">{children}</div>
      </div>
      {onClose && (
        <button
          onClick={onClose}
          type="button"
          aria-label="Dismiss alert"
          className="rounded p-1 hover:bg-black/5 opacity-70 hover:opacity-100 transition-opacity"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
};
