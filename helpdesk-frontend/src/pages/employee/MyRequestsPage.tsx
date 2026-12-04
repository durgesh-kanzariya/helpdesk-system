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
import { useMyRequests } from '../../hooks/useTickets';
import { TicketResponse } from '../../types';
import { PlusCircle, AlertCircle, RefreshCw } from 'lucide-react';

export const MyRequestsPage: React.FC = () => {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const pageSize = 10;

  // Retrieve actual user tickets from the authenticated backend API
  const { data, isLoading, isError, error, refetch } = useMyRequests(page, pageSize);

  const columns: Column<TicketResponse>[] = [
    {
      header: 'ID',
      cell: (ticket) => (
        <span className="font-mono text-xs font-semibold text-slate-500">
          #{ticket.id}
        </span>
      ),
      className: 'w-20',
    },
    {
      header: 'Subject & Description',
      cell: (ticket) => (
        <div className="max-w-md">
          <div className="font-medium text-slate-900 truncate">{ticket.title}</div>
          <div className="text-xs text-slate-500 line-clamp-1 mt-0.5">{ticket.description}</div>
        </div>
      ),
    },
    {
      header: 'Category & Subcategory',
      cell: (ticket) => (
        <span className="text-xs font-medium text-slate-600">
          {ticket.categoryName} &rsaquo; {ticket.subCategoryName}
        </span>
      ),
    },
    {
      header: 'Assigned Specialist',
      cell: (ticket) => (
        <span className="text-xs text-slate-600">
          {ticket.assignedUserName || <span className="text-slate-400 italic">Unassigned</span>}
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
      header: 'Created Date',
      cell: (ticket) => (
        <span className="text-xs text-slate-500">{formatDate(ticket.createdAtUtc)}</span>
      ),
      className: 'w-32',
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumb="Employee Workspace / Tickets"
        title="My Requests"
        description="Comprehensive list of all support tickets created by your account."
        actions={
          <Button
            onClick={() => navigate('/requests/new')}
            leftIcon={<PlusCircle className="w-4 h-4" />}
          >
            New Support Request
          </Button>
        }
      />

      {isError ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-8 sm:p-12 text-center space-y-4">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-rose-100 text-rose-600 mb-2">
            <AlertCircle className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-rose-900 mb-1">
              Failed to load support requests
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
            emptyTitle="No support requests yet"
            emptyDescription="You haven't submitted any support requests. Click 'New Support Request' to submit your first ticket."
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

export default MyRequestsPage;
