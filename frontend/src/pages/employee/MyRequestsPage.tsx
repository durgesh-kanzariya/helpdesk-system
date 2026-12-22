import React, { useEffect, useState } from 'react';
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
import { TicketResponse, TicketStatus } from '../../types';
import { PlusCircle, AlertCircle, RefreshCw, Search } from 'lucide-react';

export const MyRequestsPage: React.FC = () => {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const pageSize = 10;
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Retrieve actual user tickets from the authenticated backend API
  const { data, isLoading, isError, error, refetch } = useMyRequests(
    page,
    pageSize,
    debouncedSearch || undefined,
    statusFilter ? (statusFilter as TicketStatus) : undefined
  );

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
      header: 'Subject & Description',
      cell: (ticket) => (
        <div className="max-w-md">
          <div className="font-medium text-slate-900 truncate">{ticket.title}</div>
          <div className="text-sm text-slate-500 line-clamp-1 mt-0.5">{ticket.description}</div>
        </div>
      ),
    },
    {
      header: 'Category',
      cell: (ticket) => (
        <span className="text-sm font-medium text-slate-700">
          {ticket.categoryName} &rsaquo; {ticket.subCategoryName}
        </span>
      ),
    },
    {
      header: 'Assigned To',
      cell: (ticket) => (
        <span className="text-sm text-slate-700">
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

      <div className="flex flex-col sm:flex-row gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search by reference, title, or location..."
            className="w-full rounded-lg border border-slate-200 pl-9 pr-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
        </div>
        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-blue-500 focus:outline-none"
        >
          <option value="">All Statuses</option>
          <option value="New">New</option>
          <option value="InProgress">In Progress</option>
          <option value="Blocked">Blocked</option>
          <option value="Resolved">Resolved</option>
          <option value="Reopened">Reopened</option>
        </select>
      </div>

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
