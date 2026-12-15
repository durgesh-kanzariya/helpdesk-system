import React from 'react';

export const CatalogSkeleton: React.FC = () => {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6" data-testid="catalog-skeleton">
      {[1, 2, 3, 4].map((n) => (
        <div
          key={n}
          className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs space-y-4 animate-pulse"
        >
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-slate-200" />
              <div className="space-y-1.5">
                <div className="w-28 h-4 rounded bg-slate-200" />
                <div className="w-16 h-2.5 rounded bg-slate-100" />
              </div>
            </div>
            <div className="w-14 h-5 rounded-full bg-slate-200" />
          </div>
          <div className="space-y-2">
            <div className="w-32 h-3 rounded bg-slate-100" />
            <div className="h-20 rounded-lg bg-slate-50 border border-slate-100" />
          </div>
        </div>
      ))}
    </div>
  );
};
