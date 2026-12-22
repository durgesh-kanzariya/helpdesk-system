import React from 'react';
import { CategoryReportItem } from '../../types';

interface CategoryVolumeTableProps {
  categories: CategoryReportItem[];
}

export const CategoryVolumeTable: React.FC<CategoryVolumeTableProps> = ({ categories }) => {
  if (categories.length === 0) return null;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
      <h3 className="text-base font-semibold text-slate-900">Category Volume &amp; SLA Report</h3>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 text-xs text-slate-500 uppercase">
            <tr>
              <th className="py-2.5 pr-4">Category</th>
              <th className="py-2.5 px-4">Total</th>
              <th className="py-2.5 px-4">Open</th>
              <th className="py-2.5 pl-4">Overdue</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {categories.map((cat) => (
              <tr key={cat.categoryId}>
                <td className="py-2.5 pr-4 font-medium text-slate-900">{cat.categoryName}</td>
                <td className="py-2.5 px-4 font-mono text-slate-700">{cat.totalTickets}</td>
                <td className="py-2.5 px-4 font-mono text-slate-700">{cat.openTickets}</td>
                <td className="py-2.5 pl-4 font-mono font-semibold text-rose-600">{cat.overdueTickets}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
