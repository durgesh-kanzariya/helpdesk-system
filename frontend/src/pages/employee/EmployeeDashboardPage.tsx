import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PageHeader } from '../../components/common/PageHeader';
import { SummaryCard } from '../../components/common/SummaryCard';
import { Button } from '../../components/common/Button';
import { DataTable, Column } from '../../components/common/DataTable';
import { TicketStatusBadge } from '../../components/tickets/TicketStatusBadge';
import { TicketPriorityBadge } from '../../components/tickets/TicketPriorityBadge';
import { formatDate } from '../../utils/formatters';
import { extractErrorMessage } from '../../utils/errorExtractor';
import { useAuth } from '../../hooks/useAuth';
import { useMyRequests } from '../../hooks/useTickets';
import { TicketResponse } from '../../types';
import {
  PlusCircle,
  Ticket,
  Clock,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';

export const EmployeeDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();

  // Retrieve the 5 most recent support requests for the authenticated employee
  const { data, isLoading, isError, error, refetch } = useMyRequests(1, 5);

  const recentTickets = data?.items || [];
  const totalRequests = data?.total ?? 0;

  // Compute metrics from actual ticket data
  const stats = {
    totalRequests,
    openRequests: recentTickets.filter((t) => t.status === 'New' || t.status === 'Blocked').length,
    inProgress: recentTickets.filter((t) => t.status === 'InProgress').length,
    resolved: recentTickets.filter((t) => t.status === 'Resolved').length,
  };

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
      header: 'Title & Category',
      cell: (ticket) => (
        <div>
          <div className="font-medium text-slate-900 line-clamp-1">{ticket.title}</div>
          <div className="text-sm text-slate-500 mt-0.5">
            {ticket.categoryName} &bull; {ticket.subCategoryName}
          </div>
        </div>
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
      {/* Page Header with Real Authenticated User Name */}
      <PageHeader
        breadcrumb="Employee Workspace / Overview"
        title={`Welcome back, ${user?.name || 'Employee'}`}
        description="Monitor the progress of your submitted technical support tickets and requests."
        actions={
          <Button
            onClick={() => navigate('/requests/new')}
            leftIcon={<PlusCircle className="w-4 h-4" />}
          >
            Submit New Ticket
          </Button>
        }
      />

      {/* Metrics Summary Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <SummaryCard
          title="Total Requests"
          value={isLoading ? '-' : stats.totalRequests}
          icon={<Ticket className="w-5 h-5" />}
          subtitle="All tickets submitted by you"
          accentColor="blue"
        />
        <SummaryCard
          title="Open Requests"
          value={isLoading ? '-' : stats.openRequests}
          icon={<AlertCircle className="w-5 h-5" />}
          subtitle="Waiting for review or action"
          accentColor="amber"
        />
        <SummaryCard
          title="In Progress"
          value={isLoading ? '-' : stats.inProgress}
          icon={<Clock className="w-5 h-5" />}
          subtitle="Currently assigned and in progress"
          accentColor="purple"
        />
        <SummaryCard
          title="Resolved"
          value={isLoading ? '-' : stats.resolved}
          icon={<CheckCircle2 className="w-5 h-5" />}
          subtitle="Successfully closed tickets"
          accentColor="emerald"
        />
      </div>

      {/* Recent Requests Section with authentic live data and accurate description */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Recent Requests</h2>
            <p className="text-sm text-slate-500">Your latest submitted support requests</p>
          </div>
          <Link
            to="/requests"
            className="inline-flex items-center gap-1 text-sm font-semibold text-blue-600 hover:text-blue-800 transition-colors"
          >
            View all requests <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {isError ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-6 text-center space-y-3">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-rose-100 text-rose-600">
              <AlertCircle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-rose-900">
                Failed to load recent requests
              </h3>
              <p className="text-xs text-rose-700 max-w-md mx-auto mt-0.5">
                {extractErrorMessage(error)}
              </p>
            </div>
            <div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => refetch()}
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
            isLoading={isLoading}
            onRowClick={(ticket) => navigate(`/requests/${ticket.id}`)}
            emptyTitle="No support requests yet"
            emptyDescription="You haven't submitted any tickets. Click below to submit your first request."
          />
        )}
      </div>
    </div>
  );
};

export default EmployeeDashboardPage;
