import React from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { PageHeader } from '../../components/common/PageHeader';
import { SummaryCard } from '../../components/common/SummaryCard';
import { DataTable, Column } from '../../components/common/DataTable';
import { Button } from '../../components/common/Button';
import { TicketStatusBadge } from '../../components/tickets/TicketStatusBadge';
import { TicketPriorityBadge } from '../../components/tickets/TicketPriorityBadge';
import { formatDate } from '../../utils/formatters';
import { extractErrorMessage } from '../../utils/errorExtractor';
import { useAdminDashboardStats, useAdminReport, useAllTickets } from '../../hooks/useTickets';
import { TicketResponse } from '../../types';
import {
  FolderGit2,
  AlertTriangle,
  Clock,
  CheckCircle2,
  Plus,
  ArrowRight,
  Layers,
  Users,
  RefreshCw,
  AlertCircle,
  Shield,
} from 'lucide-react';

export const AdminDashboardPage: React.FC = () => {
  const navigate = useNavigate();

  // 1. Fetch exact database statistics across all tickets
  const {
    data: stats,
    isLoading: isStatsLoading,
    isError: isStatsError,
    error: statsError,
    refetch: refetchStats,
  } = useAdminDashboardStats();

  const { data: adminReport } = useAdminReport();

  // 2. Fetch the 5 most recently created organization tickets
  const {
    data: recentData,
    isLoading: isRecentLoading,
    isError: isRecentError,
    error: recentError,
    refetch: refetchRecent,
  } = useAllTickets({ page: 1, pageSize: 5 });

  const recentTickets = recentData?.items || [];

  const columns: Column<TicketResponse>[] = [
    {
      header: 'Reference',
      cell: (ticket) => (
        <span className="font-mono text-sm font-medium text-slate-600">
          {ticket.referenceCode || '—'}
        </span>
      ),
      className: 'w-36',
    },
    {
      header: 'Subject & Requester',
      cell: (ticket) => (
        <div>
          <div className="font-medium text-slate-900 line-clamp-1">{ticket.title}</div>
          <div className="text-sm text-slate-500 mt-0.5">
            By <span className="text-slate-700 font-medium">{ticket.createdByName}</span> &bull; {ticket.categoryName} &rsaquo; {ticket.subCategoryName}
          </div>
        </div>
      ),
    },
    {
      header: 'Assignee',
      cell: (ticket) => (
        <span className="text-sm text-slate-700 font-medium">
          {ticket.assignedUserName || <span className="text-slate-400 italic font-normal">Unassigned</span>}
        </span>
      ),
    },
    {
      header: 'Status',
      cell: (ticket) => <TicketStatusBadge status={ticket.status} />,
      className: 'w-32',
    },
    {
      header: 'Priority',
      cell: (ticket) => <TicketPriorityBadge priority={ticket.priority} />,
      className: 'w-28',
    },
    {
      header: 'Created',
      cell: (ticket) => (
        <span className="text-sm text-slate-500">{formatDate(ticket.createdAtUtc)}</span>
      ),
      className: 'w-32',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <PageHeader
        breadcrumb="Administration Console / Overview"
        title="HelpDesk Operations Dashboard"
        description="High-level operational overview across all support queues, category assignments, and staff workflows."
        actions={
          <div className="flex items-center gap-2">
            <Link
              to="/admin/catalog"
              className="inline-flex items-center gap-1.5 text-xs font-medium bg-white text-slate-700 border border-slate-200 px-3 py-2 rounded-lg hover:bg-slate-50 transition-colors shadow-sm"
            >
              <Layers className="w-3.5 h-3.5 text-slate-500" /> Catalog
            </Link>
            <Link
              to="/admin/users"
              className="inline-flex items-center gap-1.5 text-xs font-medium bg-white text-slate-700 border border-slate-200 px-3 py-2 rounded-lg hover:bg-slate-50 transition-colors shadow-sm"
            >
              <Users className="w-3.5 h-3.5 text-slate-500" /> Users
            </Link>
          </div>
        }
      />

      {/* 5-Card Operational Summary Grid */}
      {isStatsError ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
            <div>
              <h4 className="text-sm font-semibold text-rose-900">Failed to load statistics</h4>
              <p className="text-xs text-rose-700 mt-0.5">{extractErrorMessage(statsError)}</p>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetchStats()}
            leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
            className="bg-white hover:bg-rose-50 border-rose-300 text-rose-800 text-xs shrink-0"
          >
            Retry Stats
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <SummaryCard
            title="Total Tickets"
            value={isStatsLoading ? '-' : (stats?.totalTickets ?? 0)}
            icon={<FolderGit2 className="w-5 h-5" />}
            subtitle="All active organizational tickets"
            accentColor="blue"
          />
          <SummaryCard
            title="New Tickets"
            value={isStatsLoading ? '-' : (stats?.newTickets ?? 0)}
            icon={<Plus className="w-5 h-5" />}
            subtitle="Awaiting triage or assignment"
            accentColor="blue"
          />
          <SummaryCard
            title="In Progress"
            value={isStatsLoading ? '-' : (stats?.inProgressTickets ?? 0)}
            icon={<Clock className="w-5 h-5" />}
            subtitle="Currently under investigation"
            accentColor="amber"
          />
          <SummaryCard
            title="Blocked"
            value={isStatsLoading ? '-' : (stats?.blockedTickets ?? 0)}
            icon={<AlertTriangle className="w-5 h-5" />}
            subtitle="Waiting on approval/third party"
            accentColor="rose"
          />
          <SummaryCard
            title="Resolved"
            value={isStatsLoading ? '-' : (stats?.resolvedTickets ?? 0)}
            icon={<CheckCircle2 className="w-5 h-5" />}
            subtitle="Successfully closed tickets"
            accentColor="emerald"
          />
        </div>
      )}

      {/* Operational Monitoring Alerts (Overdue, Unassigned, Pending Approvals) */}
      {adminReport && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <SummaryCard
            title="Unassigned Open"
            value={adminReport.unassignedTickets}
            icon={<Users className="w-5 h-5" />}
            subtitle="Requires assignee allocation"
            accentColor="amber"
          />
          <SummaryCard
            title="Pending Approvals"
            value={adminReport.pendingApprovalTickets}
            icon={<Shield className="w-5 h-5" />}
            subtitle="Waiting on Admin decision"
            accentColor="purple"
          />
          <SummaryCard
            title="Overdue SLA"
            value={adminReport.overdueTickets}
            icon={<AlertTriangle className="w-5 h-5" />}
            subtitle="Past category/priority deadline"
            accentColor="rose"
          />
        </div>
      )}

      {/* Category Breakdown */}
      {adminReport && adminReport.byCategory.length > 0 && (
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
                {adminReport.byCategory.map((cat) => (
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
      )}

      {/* Status Distribution Visualization Bar */}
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

        {isStatsLoading ? (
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
            {/* Progress Bar Segments */}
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

            {/* Legend: Includes all 5 supported statuses */}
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

      {/* Recent Organization Tickets Table */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Recent HelpDesk Tickets</h2>
            <p className="text-sm text-slate-500">Latest tickets submitted across departments</p>
          </div>
          <Link
            to="/admin/tickets"
            className="inline-flex items-center gap-1 text-sm font-semibold text-blue-600 hover:text-blue-800 transition-colors"
          >
            Manage all tickets <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {isRecentError ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-6 text-center space-y-3">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-rose-100 text-rose-600">
              <AlertCircle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-rose-900">
                Failed to load recent organization tickets
              </h3>
              <p className="text-xs text-rose-700 max-w-md mx-auto mt-0.5">
                {extractErrorMessage(recentError)}
              </p>
            </div>
            <div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => refetchRecent()}
                leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
                className="bg-white hover:bg-rose-50 border-rose-300 text-rose-800 text-xs"
              >
                Retry
              </Button>
            </div>
          </div>
        ) : (
          <DataTable
            columns={columns}
            data={recentTickets}
            keyExtractor={(t) => t.id}
            isLoading={isRecentLoading}
            onRowClick={(ticket) => navigate(`/admin/tickets/${ticket.id}`)}
            emptyTitle="No tickets found"
            emptyDescription="No support tickets have been created in the system yet."
          />
        )}
      </div>
    </div>
  );
};

export default AdminDashboardPage;
