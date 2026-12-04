import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '../../components/common/PageHeader';
import { DataTable, Column } from '../../components/common/DataTable';
import { Pagination } from '../../components/common/Pagination';
import { Button } from '../../components/common/Button';
import { Select } from '../../components/common/Select';
import { TicketStatusBadge } from '../../components/tickets/TicketStatusBadge';
import { TicketPriorityBadge } from '../../components/tickets/TicketPriorityBadge';
import { formatDate } from '../../utils/formatters';
import { extractErrorMessage } from '../../utils/errorExtractor';
import { useAllTickets } from '../../hooks/useTickets';
import { useCategories } from '../../hooks/useCatalog';
import { TicketResponse, TicketStatus, TicketPriority, TicketFilterParams } from '../../types';
import { Filter, RotateCcw, AlertCircle, RefreshCw } from 'lucide-react';

export const AllTicketsPage: React.FC = () => {
  const navigate = useNavigate();

  // 1. Pagination State
  const [page, setPage] = useState<number>(1);
  const pageSize = 10;

  // 2. Server-side Filter States
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [priorityFilter, setPriorityFilter] = useState<string>('');
  const [categoryFilter, setCategoryFilter] = useState<string>('');

  // 3. Load categories for category filter dropdown
  const { data: categories = [] } = useCategories();

  // 4. Build clean filter params (omitting empty/invalid filter values)
  const filterParams: TicketFilterParams = {
    page,
    pageSize,
    status: statusFilter ? (statusFilter as TicketStatus) : undefined,
    priority: priorityFilter ? (priorityFilter as TicketPriority) : undefined,
    categoryId: categoryFilter ? Number(categoryFilter) : undefined,
  };

  // 5. Query live organizational tickets with filters and pagination
  const { data, isLoading, isError, error, refetch } = useAllTickets(filterParams);

  const hasActiveFilters = Boolean(statusFilter || priorityFilter || categoryFilter);

  const handleResetFilters = () => {
    setStatusFilter('');
    setPriorityFilter('');
    setCategoryFilter('');
    setPage(1);
  };

  const handleStatusChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setStatusFilter(e.target.value);
    setPage(1);
  };

  const handlePriorityChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setPriorityFilter(e.target.value);
    setPage(1);
  };

  const handleCategoryChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setCategoryFilter(e.target.value);
    setPage(1);
  };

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
      header: 'Subject & Requester',
      cell: (ticket) => (
        <div>
          <div className="font-medium text-slate-900 line-clamp-1">{ticket.title}</div>
          <div className="text-xs text-slate-400 mt-0.5">
            By <span className="text-slate-600 font-medium">{ticket.createdByName}</span> &bull; {ticket.categoryName} &rsaquo; {ticket.subCategoryName}
          </div>
        </div>
      ),
    },
    {
      header: 'Assigned Staff',
      cell: (ticket) => (
        <span className="text-xs font-medium text-slate-700">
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
      header: 'Logged Date',
      cell: (ticket) => (
        <span className="text-xs text-slate-500">{formatDate(ticket.createdAtUtc)}</span>
      ),
      className: 'w-28',
    },
  ];

  const statusOptions = [
    { value: '', label: 'All Statuses' },
    { value: 'New', label: 'New' },
    { value: 'InProgress', label: 'In Progress' },
    { value: 'Blocked', label: 'Blocked' },
    { value: 'Resolved', label: 'Resolved' },
    { value: 'Reopened', label: 'Reopened' },
  ];

  const priorityOptions = [
    { value: '', label: 'All Priorities' },
    { value: 'Critical', label: 'Critical' },
    { value: 'High', label: 'High' },
    { value: 'Medium', label: 'Medium' },
    { value: 'Low', label: 'Low' },
  ];

  const categoryOptions = [
    { value: '', label: 'All Categories' },
    ...categories.map((c) => ({
      value: String(c.id),
      label: c.name,
    })),
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumb="Administration Console / Queues"
        title="All Organization Tickets"
        description="Global view of all submitted technical tickets across corporate departments."
      />

      {/* Filter Toolbar */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 uppercase tracking-wider">
            <Filter className="w-3.5 h-3.5 text-slate-400" /> Filter Queue
          </div>
          {hasActiveFilters && (
            <button
              onClick={handleResetFilters}
              className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800 font-medium transition-colors"
            >
              <RotateCcw className="w-3 h-3" /> Reset Filters
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Select
            options={statusOptions}
            value={statusFilter}
            onChange={handleStatusChange}
            aria-label="Filter by Status"
          />
          <Select
            options={priorityOptions}
            value={priorityFilter}
            onChange={handlePriorityChange}
            aria-label="Filter by Priority"
          />
          <Select
            options={categoryOptions}
            value={categoryFilter}
            onChange={handleCategoryChange}
            aria-label="Filter by Category"
          />
        </div>
      </div>

      {/* Main Queue Table & States */}
      {isError ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-8 sm:p-12 text-center space-y-4">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-rose-100 text-rose-600 mb-2">
            <AlertCircle className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-rose-900 mb-1">
              Failed to load organizational tickets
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
              Retry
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
            onRowClick={(ticket) => navigate(`/admin/tickets/${ticket.id}`)}
            emptyTitle={
              hasActiveFilters ? 'No tickets match your filters' : 'No organization tickets yet'
            }
            emptyDescription={
              hasActiveFilters
                ? 'No tickets match the selected status, priority, or category. Try clearing your filters.'
                : 'No support requests have been submitted across departments yet.'
            }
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

export default AllTicketsPage;
