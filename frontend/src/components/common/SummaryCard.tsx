import React from 'react';
import { cn } from '../../utils/cn';

export interface SummaryCardProps {
  title: string;
  value: string | number;
  icon: React.ReactNode;
  subtitle?: string;
  accentColor?: 'blue' | 'amber' | 'emerald' | 'rose' | 'slate' | 'purple';
  className?: string;
}

export const SummaryCard: React.FC<SummaryCardProps> = ({
  title,
  value,
  icon,
  subtitle,
  accentColor = 'blue',
  className,
}) => {
  const iconAccents = {
    blue: 'bg-[#f5e9e3] text-[#a84f36]',
    amber: 'bg-[#f4eee0] text-[#98743b]',
    emerald: 'bg-[#e9eee7] text-[#61765c]',
    rose: 'bg-[#f5e8e4] text-[#a44d3e]',
    slate: 'bg-[#efede7] text-[#6d675e]',
    purple: 'bg-[#efebf0] text-[#78647d]',
  };

  return (
    <div
      className={cn(
        'rounded-lg border border-[#e4dfd5] bg-[#fffefa] p-5 transition-colors hover:border-[#cfc5b7]',
        className
      )}
    >
      <div className="flex items-center justify-between">
        <span className="text-[13px] font-medium text-[#6d675e]">
          {title}
        </span>
        <div className={cn('p-2.5 rounded-md shrink-0', iconAccents[accentColor])}>
          {icon}
        </div>
      </div>
      <div className="mt-3">
        <div className="font-serif text-3xl font-medium tracking-tight text-[#28251f]">{value}</div>
        {subtitle && <p className="text-xs leading-5 text-[#898278] mt-1">{subtitle}</p>}
      </div>
    </div>
  );
};
