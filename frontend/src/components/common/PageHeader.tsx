import React from 'react';
import { cn } from '../../utils/cn';

export interface PageHeaderProps {
  title: string;
  description?: string;
  breadcrumb?: string;
  actions?: React.ReactNode;
  className?: string;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  title,
  description,
  breadcrumb,
  actions,
  className,
}) => {
  return (
    <div
      className={cn(
        'flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 pb-6 border-b border-[#ded8ce] mb-7',
        className
      )}
    >
      <div>
        {breadcrumb && (
          <p className="text-[10px] font-semibold text-[#a84f36] mb-2 tracking-[0.18em] uppercase">
            {breadcrumb}
          </p>
        )}
        <h1 className="font-serif text-[30px] sm:text-[34px] font-medium leading-tight tracking-[-0.035em] text-[#28251f]">{title}</h1>
        {description && <p className="text-sm sm:text-[15px] text-[#777168] mt-2 max-w-3xl leading-6">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-3 shrink-0">{actions}</div>}
    </div>
  );
};
