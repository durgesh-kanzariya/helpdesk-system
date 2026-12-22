import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { AlertCircle, Download, RefreshCw } from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { Button } from '../../components/common/Button';
import { Alert } from '../../components/common/Alert';
import { DataTable, Column } from '../../components/common/DataTable';
import { Pagination } from '../../components/common/Pagination';
import { TicketStatusBadge } from '../../components/tickets/TicketStatusBadge';
import { TicketPriorityBadge } from '../../components/tickets/TicketPriorityBadge';
import { TicketsFilterBar, QuickFilter } from '../../components/tickets/TicketsFilterBar';
import { BulkTicketActionBar } from '../../components/tickets/BulkTicketActionBar';
import { formatDate } from '../../utils/formatters';
import { extractErrorMessage } from '../../utils/errorExtractor';
import { useAllTickets } from '../../hooks/useTickets';
import { useCatalogTree } from '../../hooks/useCatalog';
import { useActiveAssignees } from '../../hooks/useUsers';
import { ticketsApi } from '../../api/ticketsApi';
import { ticketKeys } from '../../hooks/tickets/ticketKeys';
import { BulkActionResult, TicketFilterParams, TicketPriority, TicketResponse, TicketStatus } from '../../types';

export const AllTicketsPage: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const pageSize = 10;
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [subCategoryFilter, setSubCategoryFilter] = useState('');
  const [assigneeFilter, setAssigneeFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [quickFilter, setQuickFilter] = useState<QuickFilter>('all');
  const [sortOption, setSortOption] = useState('createdAt:desc');
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [isBulkBusy, setIsBulkBusy] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [notice, setNotice] = useState<{ variant: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const { data: categories = [] } = useCatalogTree();
  const { assignableEmployees } = useActiveAssignees();
  const [sortBy, sortDir] = sortOption.split(':') as [TicketFilterParams['sortBy'], TicketFilterParams['sortDir']];

  const filterParams: TicketFilterParams = {
    page,
    pageSize,
    status: (statusFilter || undefined) as TicketStatus | undefined,
    priority: (priorityFilter || undefined) as TicketPriority | undefined,
    categoryId: categoryFilter ? Number(categoryFilter) : undefined,
    subCategoryId: subCategoryFilter ? Number(subCategoryFilter) : undefined,
    assigneeId: assigneeFilter ? Number(assigneeFilter) : undefined,
    fromUtc: fromDate ? new Date(`${fromDate}T00:00:00.000Z`).toISOString() : undefined,
    toUtc: toDate ? new Date(`${toDate}T23:59:59.999Z`).toISOString() : undefined,
    search: debouncedSearch || undefined,
    overdueOnly: quickFilter === 'overdue' || undefined,
    unassignedOnly: quickFilter === 'unassigned' || undefined,
    safetyHazardOnly: quickFilter === 'safety' || undefined,
    pendingApprovalOnly: quickFilter === 'approval' || undefined,
    sortBy,
    sortDir,
  };

  const { data, isLoading, isError, error, refetch } = useAllTickets(filterParams);
  const tickets = data?.items ?? [];
  const allOnPageSelected = tickets.length > 0 && tickets.every((t) => selectedIds.includes(t.id));
  const hasActiveFilters = Boolean(
    statusFilter ||
    priorityFilter ||
    categoryFilter ||
    subCategoryFilter ||
    assigneeFilter ||
    fromDate ||
    toDate ||
    debouncedSearch ||
    quickFilter !== 'all'
  );

  const handleReset = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setStatusFilter('');
    setPriorityFilter('');
    setCategoryFilter('');
    setSubCategoryFilter('');
    setAssigneeFilter('');
    setFromDate('');
    setToDate('');
    setQuickFilter('all');
    setSortOption('createdAt:desc');
    setPage(1);
  };

  const toggleSelect = (id: number) =>
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));

  const toggleSelectAllPage = () => {
    if (allOnPageSelected) {
      setSelectedIds((prev) => prev.filter((id) => !tickets.some((t) => t.id === id)));
    } else {
      setSelectedIds(Array.from(new Set([...selectedIds, ...tickets.map((t) => t.id)])));
    }
  };

  const handleExport = async () => {
    setNotice(null);
    setIsExporting(true);
    try {
      await ticketsApi.exportCsv(filterParams);
    } catch (err) {
      setNotice({ variant: 'error', message: extractErrorMessage(err) });
    } finally {
      setIsExporting(false);
    }
  };

  const runBulk = async (action: () => Promise<BulkActionResult>, label: string) => {
    setNotice(null);
    setIsBulkBusy(true);
    try {
      const res = await action();
      await queryClient.invalidateQueries({ queryKey: ticketKeys.all });
      setSelectedIds([]);
      const msg = res.skippedCount > 0
        ? `${label}: ${res.succeededCount} updated, ${res.skippedCount} skipped.`
        : `${label}: ${res.succeededCount} ticket(s) updated.`;
      setNotice({ variant: res.succeededCount > 0 ? 'success' : 'error', message: msg });
    } catch (err) {
      setNotice({ variant: 'error', message: extractErrorMessage(err) });
    } finally {
      setIsBulkBusy(false);
    }
  };

  const columns: Column<TicketResponse>[] = [
    {
      header: (
        <input type="checkbox" aria-label="Select all tickets on page" checked={allOnPageSelected} onChange={toggleSelectAllPage} className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer" />
      ),
      cell: (t) => (
        <input type="checkbox" aria-label={`Select ${t.referenceCode}`} checked={selectedIds.includes(t.id)} onChange={(e) => { e.stopPropagation(); toggleSelect(t.id); }} onClick={(e) => e.stopPropagation()} className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer" />
      ),
      className: 'w-10',
    },
    {
      header: 'Reference',
      cell: (t) => (
        <div className="flex flex-col">
          <span className="font-mono text-sm font-medium text-slate-600">{t.referenceCode || '—'}</span>
          {t.isOverdue && <span className="text-[11px] font-semibold text-rose-600">Overdue</span>}
        </div>
      ),
      className: 'w-32',
    },
    {
      header: 'Subject & Requester',
      cell: (t) => (
        <div>
          <div className="font-medium text-slate-900 line-clamp-1">{t.title}</div>
          <div className="text-sm text-slate-500 mt-0.5">
            By <span className="text-slate-700 font-medium">{t.createdByName}</span> &bull; {t.categoryName} &rsaquo; {t.subCategoryName}
          </div>
        </div>
      ),
    },
    {
      header: 'Assigned To',
      cell: (t) => (
        <span className="text-sm font-medium text-slate-700">
          {t.assignedUserName || <span className="text-slate-400 italic font-normal">Unassigned</span>}
        </span>
      ),
    },
    { header: 'Status', cell: (t) => <TicketStatusBadge status={t.status} />, className: 'w-32' },
    { header: 'Priority', cell: (t) => <TicketPriorityBadge priority={t.priority} />, className: 'w-28' },
    { header: 'Created', cell: (t) => <span className="text-sm text-slate-500">{formatDate(t.createdAtUtc)}</span>, className: 'w-32' },
  ];

  const categoryOptions = [
    { value: '', label: 'All Categories' },
    ...categories.map((c) => ({ value: String(c.id), label: c.name })),
  ];

  const selectedCategory = categories.find((c) => String(c.id) === categoryFilter);
  const subCategoryOptions = [
    { value: '', label: 'All Subcategories' },
    ...(selectedCategory
      ? (selectedCategory.subcategories || []).map((s) => ({ value: String(s.id), label: s.name }))
      : categories.flatMap((c) =>
          (c.subcategories || []).map((s) => ({ value: String(s.id), label: `${c.name} › ${s.name}` }))
        )),
  ];

  const assigneeOptions = [
    { value: '', label: 'All Assignees' },
    ...assignableEmployees.map((u) => ({ value: String(u.id), label: u.name })),
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        breadcrumb="Administration Console / Tickets"
        title="All HelpDesk Tickets"
        description="Search, filter, bulk-manage, and export organizational support tickets."
        actions={
          <Button data-testid="export-csv-btn" variant="outline" onClick={handleExport} isLoading={isExporting} leftIcon={<Download className="w-4 h-4" />}>
            Export CSV
          </Button>
        }
      />

      {notice && <Alert variant={notice.variant} onClose={() => setNotice(null)}>{notice.message}</Alert>}

      <TicketsFilterBar
        searchInput={searchInput}
        onSearchChange={setSearchInput}
        statusFilter={statusFilter}
        onStatusChange={(v) => { setStatusFilter(v); setPage(1); }}
        priorityFilter={priorityFilter}
        onPriorityChange={(v) => { setPriorityFilter(v); setPage(1); }}
        categoryFilter={categoryFilter}
        onCategoryChange={(v) => { setCategoryFilter(v); setSubCategoryFilter(''); setPage(1); }}
        subCategoryFilter={subCategoryFilter}
        onSubCategoryChange={(v) => { setSubCategoryFilter(v); setPage(1); }}
        assigneeFilter={assigneeFilter}
        onAssigneeChange={(v) => { setAssigneeFilter(v); setPage(1); }}
        fromDate={fromDate}
        onFromDateChange={(v) => { setFromDate(v); setPage(1); }}
        toDate={toDate}
        onToDateChange={(v) => { setToDate(v); setPage(1); }}
        sortOption={sortOption}
        onSortChange={(v) => { setSortOption(v); setPage(1); }}
        quickFilter={quickFilter}
        onQuickFilterChange={(v) => { setQuickFilter(v); setPage(1); }}
        categoryOptions={categoryOptions}
        subCategoryOptions={subCategoryOptions}
        assigneeOptions={assigneeOptions}
        hasActiveFilters={hasActiveFilters}
        onReset={handleReset}
      />

      <BulkTicketActionBar
        selectedCount={selectedIds.length}
        assignees={assignableEmployees}
        isBusy={isBulkBusy}
        onAssign={(id) => runBulk(() => ticketsApi.bulkAssign(selectedIds, id), 'Bulk assign')}
        onSetPriority={(p) => runBulk(() => ticketsApi.bulkPriority(selectedIds, p, 'Bulk priority update by Admin'), 'Bulk priority')}
        onArchive={() => runBulk(() => ticketsApi.bulkArchive(selectedIds, 'Bulk archived by Admin'), 'Bulk archive')}
        onClear={() => setSelectedIds([])}
      />

      {isError ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-8 text-center space-y-3">
          <AlertCircle className="w-8 h-8 text-rose-600 mx-auto" />
          <p className="text-sm text-rose-700">{extractErrorMessage(error)}</p>
          <Button variant="outline" size="sm" onClick={() => refetch()} leftIcon={<RefreshCw className="w-4 h-4" />}>
            Retry
          </Button>
        </div>
      ) : (
        <div>
          <DataTable
            columns={columns}
            data={tickets}
            keyExtractor={(t) => t.id}
            isLoading={isLoading}
            onRowClick={(t) => navigate(`/admin/tickets/${t.id}`)}
            emptyTitle="No matching tickets"
            emptyDescription="Try adjusting your search or filter criteria."
          />
          {data && data.total > 0 && (
            <Pagination currentPage={page} pageSize={pageSize} totalItems={data.total} onPageChange={setPage} />
          )}
        </div>
      )}
    </div>
  );
};

export default AllTicketsPage;
