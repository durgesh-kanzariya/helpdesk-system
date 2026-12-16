import React from 'react';
import { Inbox } from 'lucide-react';
import { cn } from '../../utils/cn';

export interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title,
  description,
  icon,
  action,
  className,
}) => {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-lg border border-dashed border-[#d8d2c8] bg-[#fffefa] p-8 sm:p-12 text-center',
        className
      )}
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#f1efe9] text-[#898278] mb-4">
        {icon || <Inbox className="h-6 w-6" />}
      </div>
      <h3 className="font-serif text-xl font-medium text-[#28251f] mb-1">{title}</h3>
      {description && <p className="text-sm text-[#777168] max-w-sm mb-6">{description}</p>}
      {action && <div>{action}</div>}
    </div>
  );
};
