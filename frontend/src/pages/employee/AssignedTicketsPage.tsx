import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '../../components/common/PageHeader';
import { Button } from '../../components/common/Button';
import { DataTable, Column } from '../../components/common/DataTable';
import { Pagination } from '../../components/common/Pagination';
import { TicketStatusBadge } from '../../components/tickets/TicketStatusBadge';
import { TicketPriorityBadge } from '../../components/tickets/TicketPriorityBadge';
import { formatDate } from '../../utils/formatters';
import { extractErrorMessage } from '../../utils/errorExtractor';
import { useAssignedTickets } from '../../hooks/useTickets';
import { useAuth } from '../../hooks/useAuth';
import { TicketResponse } from '../../types';
import { AlertCircle, RefreshCw } from 'lucide-react';

export const AssignedTicketsPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [page, setPage] = useState(1);
  const pageSize = 10;

  // Retrieve tickets assigned to the authenticated user from the backend API
  const { data, isLoading, isError, error, refetch } = useAssignedTickets(page, pageSize);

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
            Requested by <span className="text-slate-700 font-medium">{ticket.createdByName}</span>
          </div>
        </div>
      ),
    },
    {
      header: 'Category',
      cell: (ticket) => (
        <span className="text-sm text-slate-700 font-medium">
          {ticket.categoryName} &rsaquo; {ticket.subCategoryName}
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
      <PageHeader
        breadcrumb="Employee Workspace / Tasks"
        title="Assigned to Me"
        description={`Support tickets assigned to ${user?.name || 'your account'} for specialist review and resolution.`}
      />

      {isError ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-8 sm:p-12 text-center space-y-4">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-rose-100 text-rose-600 mb-2">
            <AlertCircle className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-rose-900 mb-1">
              Failed to load assigned tasks
            </h3>
            <p className="text-sm text-rose-700 max-w-md mx-auto">
              {extractErrorMessage(error)}
            </p>
          </div>
          <div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => refetch()}
              leftIcon={<RefreshCw className="w-4 h-4" />}
              className="bg-white hover:bg-rose-50 border-rose-300 text-rose-800"
            >
              Retry Request
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <DataTable
            columns={columns}
            data={data?.items || []}
            keyExtractor={(t) => t.id}
            isLoading={isLoading}
            onRowClick={(ticket) => navigate(`/requests/${ticket.id}`)}
            emptyTitle="No assigned tasks"
            emptyDescription="You currently do not have any active tickets assigned to your queue."
          />
          {data && data.total > 0 && (
            <Pagination
              currentPage={page}
              pageSize={pageSize}
              totalItems={data.total}
              onPageChange={(newPage) => setPage(newPage)}
            />
          )}
        </div>
      )}
    </div>
  );
};

export default AssignedTicketsPage;
