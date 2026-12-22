import React from 'react';
import { cn } from '../../utils/cn';
import { EmptyState } from './EmptyState';
import { Spinner } from './Spinner';
import { ArrowLeftRight } from 'lucide-react';

export interface Column<T> {
  header: React.ReactNode;
  accessorKey?: keyof T;
  cell?: (row: T) => React.ReactNode;
  className?: string;
  align?: 'left' | 'center' | 'right';
}

export interface DataTableProps<T> {
  columns: Column<T>[];
  data: T[];
  keyExtractor: (row: T) => string | number;
  isLoading?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  onRowClick?: (row: T) => void;
  className?: string;
  minWidth?: string;
  showScrollHint?: boolean;
}

export function DataTable<T>({
  columns,
  data,
  keyExtractor,
  isLoading = false,
  emptyTitle = 'No records found',
  emptyDescription = 'There is currently no data to display.',
  onRowClick,
  className,
  minWidth = 'min-w-[720px]',
  showScrollHint = true,
}: DataTableProps<T>) {
  if (isLoading) {
    return (
      <div className="rounded-lg border border-[#e4dfd5] bg-[#fffefa] p-12 text-center">
        <Spinner size="md" label="Loading data..." />
      </div>
    );
  }

  if (data.length === 0) {
    return <EmptyState title={emptyTitle} description={emptyDescription} />;
  }

  return (
    <div className={cn('overflow-hidden rounded-lg border border-[#e4dfd5] bg-[#fffefa]', className)}>
      {/* Mobile Horizontal Scroll Hint */}
      {showScrollHint && (
        <div className="sm:hidden flex items-center justify-between px-4 py-2 bg-[#f7f5ef] border-b border-[#eee9e0] text-[11px] text-[#777168] font-medium">
          <span className="flex items-center gap-1.5">
            <ArrowLeftRight className="w-3.5 h-3.5 text-[#989185]" />
            Scroll horizontally to view all columns
          </span>
          <span className="text-[#989185] font-mono text-[10px]">
            {data.length} {data.length === 1 ? 'row' : 'rows'}
          </span>
        </div>
      )}

      {/* Responsive Horizontal Scroll Wrapper */}
      <div className="overflow-x-auto scrollbar-thin">
        <table className={cn('w-full text-left text-sm text-[#454139]', minWidth)}>
          <thead className="bg-[#f7f5ef] text-[10px] font-semibold uppercase tracking-[0.14em] text-[#898278] border-b border-[#e4dfd5]">
            <tr>
              {columns.map((col, idx) => (
                <th
                  key={idx}
                  scope="col"
                  className={cn(
                    'px-5 py-3.5 whitespace-nowrap',
                    col.align === 'center' ? 'text-center' : col.align === 'right' ? 'text-right' : 'text-left',
                    col.className
                  )}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#eee9e0]">
            {data.map((row) => (
              <tr
                key={keyExtractor(row)}
                onClick={() => onRowClick?.(row)}
                className={cn(
                  'transition-colors hover:bg-[#faf8f3]',
                  onRowClick && 'cursor-pointer'
                )}
              >
                {columns.map((col, colIdx) => (
                  <td
                    key={colIdx}
                    className={cn(
                      'px-5 py-4 whitespace-nowrap text-sm text-[#454139]',
                      col.align === 'center' ? 'text-center' : col.align === 'right' ? 'text-right' : 'text-left',
                      col.className
                    )}
                  >
                    {col.cell ? col.cell(row) : (row[col.accessorKey as keyof T] as React.ReactNode)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
