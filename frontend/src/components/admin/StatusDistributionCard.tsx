import React from 'react';
import { AdminDashboardStats } from '../../hooks/tickets/useAdminReports';

interface StatusDistributionCardProps {
  stats?: AdminDashboardStats;
  isLoading: boolean;
}

export const StatusDistributionCard: React.FC<StatusDistributionCardProps> = ({
  stats,
  isLoading,
}) => (
  <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
    <div className="flex items-center justify-between">
      <div>
        <h3 className="text-base font-semibold text-slate-900">Ticket Status Distribution</h3>
        <p className="text-sm text-slate-500">Live operational breakdown of active tickets</p>
      </div>
      <span className="text-sm font-semibold text-slate-500 font-mono">
        {stats && stats.totalTickets > 0 ? `${stats.totalTickets} Total Active` : '0 Tickets'}
      </span>
    </div>

    {isLoading ? (
      <div className="space-y-3 animate-pulse">
        <div className="h-3 w-full rounded-full bg-slate-200" />
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-2">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-4 bg-slate-100 rounded" />
          ))}
        </div>
      </div>
    ) : stats && stats.totalTickets > 0 ? (
      <>
        <div className="h-3 w-full rounded-full bg-slate-100 overflow-hidden flex shadow-inner">
          {stats.statusDistribution
            .filter((item) => item.count > 0)
            .map((item) => (
              <div
                key={item.status}
                style={{ width: `${item.percentage}%` }}
                className={`${item.color} transition-all duration-500`}
                title={`${item.status}: ${item.count} tickets (${item.percentage}%)`}
              />
            ))}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-2 text-sm">
          {stats.statusDistribution.map((item) => (
            <div key={item.status} className="flex items-center gap-2">
              <span className={`w-2.5 h-2.5 rounded-full ${item.color} shrink-0`} />
              <span className="text-slate-600 font-medium">{item.status}:</span>
              <span className="font-bold text-slate-900">{item.count}</span>
              <span className="text-slate-400 text-xs">({item.percentage}%)</span>
            </div>
          ))}
        </div>
      </>
    ) : (
      <div className="text-center py-4 text-xs text-slate-400">
        No active tickets available for status distribution.
      </div>
    )}
  </div>
);
