import React from 'react';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '../../components/common/PageHeader';
import { SummaryCard } from '../../components/common/SummaryCard';
import { DataTable, Column } from '../../components/common/DataTable';
import { Button } from '../../components/common/Button';
import { TicketStatusBadge } from '../../components/tickets/TicketStatusBadge';
import { TicketPriorityBadge } from '../../components/tickets/TicketPriorityBadge';
import { formatDate } from '../../utils/formatters';
import { useAuth } from '../../hooks/useAuth';
import { useAssignedTickets } from '../../hooks/useTickets';
import { TicketResponse } from '../../types';
import { Inbox, Clock, AlertCircle, CheckCircle2, ArrowRight, RefreshCw } from 'lucide-react';
import { extractErrorMessage } from '../../utils/errorExtractor';

export const AssigneeDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const {
    data: assignedData,
    isLoading,
    isError,
    error,
    refetch,
  } = useAssignedTickets(1, 25);

  const tickets = assignedData?.items || [];
  const totalAssigned = assignedData?.total ?? tickets.length;
  const inProgressCount = tickets.filter((t) => t.status === 'InProgress' || t.status === 'Reopened').length;
  const blockedCount = tickets.filter((t) => t.status === 'Blocked').length;
  const resolvedCount = tickets.filter((t) => t.status === 'Resolved').length;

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
      cell: (ticket) => <span className="text-sm text-slate-500">{formatDate(ticket.createdAtUtc)}</span>,
      className: 'w-32',
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumb="Assignee Portal / Overview"
        title={`Welcome, ${user?.name?.split(' ')[0] || 'Agent'}`}
        description="Monitor your assigned tickets, active queue, and blocked items."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate('/assigned')}
            rightIcon={<ArrowRight className="w-4 h-4" />}
          >
            View All Assigned
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryCard title="Total Assigned" value={totalAssigned} icon={<Inbox className="w-5 h-5" />} />
        <SummaryCard title="In Progress" value={inProgressCount} icon={<Clock className="w-5 h-5" />} />
        <SummaryCard title="Blocked / Waiting" value={blockedCount} icon={<AlertCircle className="w-5 h-5" />} />
        <SummaryCard title="Resolved" value={resolvedCount} icon={<CheckCircle2 className="w-5 h-5" />} />
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">Recent Assigned Tickets</h2>
          {isError && (
            <Button size="sm" variant="outline" onClick={() => refetch()} leftIcon={<RefreshCw className="w-3.5 h-3.5" />}>
              Retry
            </Button>
          )}
        </div>
        {isError ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700">
            {extractErrorMessage(error)}
          </div>
        ) : (
          <DataTable
            columns={columns}
            data={tickets.slice(0, 5)}
            keyExtractor={(t) => t.id}
            isLoading={isLoading}
            onRowClick={(t) => navigate(`/requests/${t.id}`)}
          />
        )}
      </div>
    </div>
  );
};

export default AssigneeDashboardPage;
