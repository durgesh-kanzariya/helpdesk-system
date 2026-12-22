import React, { useState } from 'react';
import { FolderGit2, CheckCircle2, RotateCcw, ShieldAlert, AlertCircle, RefreshCw } from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { SummaryCard } from '../../components/common/SummaryCard';
import { DataTable, Column } from '../../components/common/DataTable';
import { Button } from '../../components/common/Button';
import { useAdminAnalytics } from '../../hooks/tickets/useAdminReports';
import { AssigneePerformanceItem, SubcategoryAnalyticsItem } from '../../types';
import { extractErrorMessage } from '../../utils/errorExtractor';

const RANGE_OPTIONS = [
  { days: 7, label: 'Last 7 days' },
  { days: 30, label: 'Last 30 days' },
  { days: 90, label: 'Last 90 days' },
];

export const AdminAnalyticsPage: React.FC = () => {
  const [days, setDays] = useState(30);
  const { data, isLoading, isError, error, refetch } = useAdminAnalytics(days);

  const assigneeColumns: Column<AssigneePerformanceItem>[] = [
    {
      header: 'Assignee',
      cell: (row) => (
        <div>
          <div className="text-sm font-semibold text-slate-900">{row.name}</div>
          <div className="text-sm text-slate-500">{row.email}</div>
        </div>
      ),
    },
    {
      header: 'Open',
      cell: (row) => <span className="font-mono text-base font-semibold text-slate-800">{row.openTickets}</span>,
    },
    {
      header: 'Resolved',
      cell: (row) => <span className="font-mono text-base font-semibold text-emerald-700">{row.resolvedTickets}</span>,
    },
    {
      header: 'Overdue',
      cell: (row) => (
        <span className={`font-mono text-base font-semibold ${row.overdueTickets > 0 ? 'text-rose-600' : 'text-slate-500'}`}>
          {row.overdueTickets}
        </span>
      ),
    },
  ];

  const subcategoryColumns: Column<SubcategoryAnalyticsItem>[] = [
    {
      header: 'Category › Subcategory',
      cell: (row) => (
        <div className="text-sm">
          <span className="text-slate-500">{row.categoryName} &rsaquo; </span>
          <span className="font-semibold text-slate-900">{row.subCategoryName}</span>
        </div>
      ),
    },
    {
      header: 'Total',
      cell: (row) => <span className="font-mono text-base font-semibold text-slate-800">{row.totalTickets}</span>,
    },
    {
      header: 'Open',
      cell: (row) => <span className="font-mono text-base font-semibold text-slate-700">{row.openTickets}</span>,
    },
    {
      header: 'Overdue',
      cell: (row) => (
        <span className={`font-mono text-base font-semibold ${row.overdueTickets > 0 ? 'text-rose-600' : 'text-slate-500'}`}>
          {row.overdueTickets}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumb="Administration Console / Analytics"
        title="Performance Analytics"
        description="Assignee workload, subcategory volume, and SLA compliance."
        actions={
          <div className="inline-flex rounded-lg border border-[#e4dfd5] bg-[#fffefa] p-1 shadow-sm">
            {RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.days}
                type="button"
                onClick={() => setDays(opt.days)}
                className={`rounded-md px-3.5 py-1.5 text-sm font-medium transition-colors cursor-pointer ${
                  days === opt.days
                    ? 'bg-[#a84f36] text-white'
                    : 'text-[#6d675e] hover:text-[#28251f]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        }
      />

      {isError ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
            <p className="text-sm text-rose-800">{extractErrorMessage(error)}</p>
          </div>
          <Button variant="outline" size="sm" onClick={() => refetch()} leftIcon={<RefreshCw className="w-3.5 h-3.5" />}>
            Retry
          </Button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <SummaryCard
              title="Tickets in Period"
              value={isLoading ? '-' : (data?.totalTickets ?? 0)}
              icon={<FolderGit2 className="w-5 h-5" />}
              subtitle={`${data?.resolvedTickets ?? 0} resolved`}
              accentColor="blue"
            />
            <SummaryCard
              title="SLA Compliance"
              value={isLoading ? '-' : data?.slaCompliancePercent != null ? `${data.slaCompliancePercent}%` : '—'}
              icon={<CheckCircle2 className="w-5 h-5" />}
              subtitle="Resolved before SLA deadline"
              accentColor="emerald"
            />
            <SummaryCard
              title="Reopen Rate"
              value={isLoading ? '-' : data?.reopenRatePercent != null ? `${data.reopenRatePercent}%` : '—'}
              icon={<RotateCcw className="w-5 h-5" />}
              subtitle={`Out of ${data?.totalTickets ?? 0} tickets`}
              accentColor="amber"
            />
            <SummaryCard
              title="Safety Hazards"
              value={isLoading ? '-' : (data?.safetyHazardTickets ?? 0)}
              icon={<ShieldAlert className="w-5 h-5" />}
              subtitle={`Overdue open: ${data?.overdueTickets ?? 0}`}
              accentColor="rose"
            />
          </div>

          <div className="space-y-3">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Assignee Performance</h2>
              <p className="text-sm text-slate-500">Open, resolved, and overdue tickets per technician</p>
            </div>
            <DataTable
              columns={assigneeColumns}
              data={data?.byAssignee ?? []}
              keyExtractor={(r) => r.userId}
              isLoading={isLoading}
              emptyTitle="No active assignees"
              emptyDescription="Assign the Assignee role to staff in User Management to see performance here."
            />
          </div>

          <div className="space-y-3">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Subcategory Breakdown</h2>
              <p className="text-sm text-slate-500">Ticket volume, open backlog, and overdue items by trade</p>
            </div>
            <DataTable
              columns={subcategoryColumns}
              data={data?.bySubcategory ?? []}
              keyExtractor={(r) => r.subCategoryId}
              isLoading={isLoading}
              emptyTitle="No subcategories found"
              emptyDescription="Add categories and subcategories in Catalog to track breakdown metrics."
            />
          </div>
        </>
      )}
    </div>
  );
};

export default AdminAnalyticsPage;
