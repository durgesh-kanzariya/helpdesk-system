import React from 'react';
import { Search, RotateCcw } from 'lucide-react';
import { Button } from '../common/Button';
import { Select } from '../common/Select';

export type QuickFilter = 'all' | 'overdue' | 'unassigned' | 'safety' | 'approval';

interface TicketsFilterBarProps {
  searchInput: string;
  onSearchChange: (value: string) => void;
  statusFilter: string;
  onStatusChange: (value: string) => void;
  priorityFilter: string;
  onPriorityChange: (value: string) => void;
  categoryFilter: string;
  onCategoryChange: (value: string) => void;
  subCategoryFilter: string;
  onSubCategoryChange: (value: string) => void;
  assigneeFilter: string;
  onAssigneeChange: (value: string) => void;
  fromDate: string;
  onFromDateChange: (value: string) => void;
  toDate: string;
  onToDateChange: (value: string) => void;
  sortOption: string;
  onSortChange: (value: string) => void;
  quickFilter: QuickFilter;
  onQuickFilterChange: (value: QuickFilter) => void;
  categoryOptions: Array<{ value: string; label: string }>;
  subCategoryOptions: Array<{ value: string; label: string }>;
  assigneeOptions: Array<{ value: string; label: string }>;
  hasActiveFilters: boolean;
  onReset: () => void;
}

const STATUS_OPTIONS = [
  { value: '', label: 'All Statuses' },
  { value: 'New', label: 'New' },
  { value: 'InProgress', label: 'In Progress' },
  { value: 'Blocked', label: 'Blocked' },
  { value: 'Resolved', label: 'Resolved' },
  { value: 'Reopened', label: 'Reopened' },
];

const PRIORITY_OPTIONS = [
  { value: '', label: 'All Priorities' },
  { value: 'Critical', label: 'Critical' },
  { value: 'High', label: 'High' },
  { value: 'Medium', label: 'Medium' },
  { value: 'Low', label: 'Low' },
];

const SORT_OPTIONS = [
  { value: 'createdAt:desc', label: 'Newest First' },
  { value: 'createdAt:asc', label: 'Oldest First' },
  { value: 'updatedAt:desc', label: 'Recently Updated' },
  { value: 'dueAt:asc', label: 'SLA Due Soonest' },
  { value: 'priority:desc', label: 'Highest Priority' },
];

const QUICK_FILTERS: Array<{ key: QuickFilter; label: string }> = [
  { key: 'all', label: 'All Tickets' },
  { key: 'overdue', label: 'Overdue SLA' },
  { key: 'unassigned', label: 'Unassigned' },
  { key: 'safety', label: 'Safety Hazard' },
  { key: 'approval', label: 'Pending Approval' },
];

const selectHeight = 'h-[42px] py-2';

export const TicketsFilterBar: React.FC<TicketsFilterBarProps> = ({
  searchInput,
  onSearchChange,
  statusFilter,
  onStatusChange,
  priorityFilter,
  onPriorityChange,
  categoryFilter,
  onCategoryChange,
  subCategoryFilter,
  onSubCategoryChange,
  assigneeFilter,
  onAssigneeChange,
  fromDate,
  onFromDateChange,
  toDate,
  onToDateChange,
  sortOption,
  onSortChange,
  quickFilter,
  onQuickFilterChange,
  categoryOptions,
  subCategoryOptions,
  assigneeOptions,
  hasActiveFilters,
  onReset,
}) => (
  <div className="rounded-xl border border-[#e4dfd5] bg-[#fffefa] p-4 shadow-sm space-y-3">
    {/* Row 1: Search + Status + Priority + Category + Subcategory */}
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-center">
      <div className="relative sm:col-span-2 lg:col-span-4">
        <Search className="w-4 h-4 text-[#898278] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="search"
          data-testid="admin-ticket-search"
          value={searchInput}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search reference or title..."
          className="h-[42px] w-full rounded-md border border-[#d8d2c8] bg-[#fffefa] pl-9 pr-3 text-sm text-[#28251f] placeholder:text-[#9c958b] focus:border-[#a84f36] focus:outline-none focus:ring-2 focus:ring-[#a84f36]/15"
        />
      </div>
      <div className="lg:col-span-2">
        <Select className={selectHeight} value={statusFilter} onChange={(e) => onStatusChange(e.target.value)} options={STATUS_OPTIONS} aria-label="Filter by status" />
      </div>
      <div className="lg:col-span-2">
        <Select className={selectHeight} value={priorityFilter} onChange={(e) => onPriorityChange(e.target.value)} options={PRIORITY_OPTIONS} aria-label="Filter by priority" />
      </div>
      <div className="lg:col-span-2">
        <Select className={selectHeight} value={categoryFilter} onChange={(e) => onCategoryChange(e.target.value)} options={categoryOptions} aria-label="Filter by category" />
      </div>
      <div className="lg:col-span-2">
        <Select
          className={selectHeight}
          value={subCategoryFilter}
          onChange={(e) => onSubCategoryChange(e.target.value)}
          options={subCategoryOptions}
          disabled={!categoryFilter}
          aria-label="Filter by subcategory"
        />
      </div>
    </div>

    {/* Row 2: Assignee + From Date + To Date + Sort */}
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-center">
      <div className="lg:col-span-4">
        <Select className={selectHeight} value={assigneeFilter} onChange={(e) => onAssigneeChange(e.target.value)} options={assigneeOptions} aria-label="Filter by assignee" />
      </div>
      <div className="lg:col-span-3 flex h-[42px] items-center gap-2 rounded-md border border-[#d8d2c8] bg-[#fffefa] px-3 focus-within:border-[#a84f36] focus-within:ring-2 focus-within:ring-[#a84f36]/15">
        <span className="text-xs font-medium text-[#898278] shrink-0">From</span>
        <input
          type="date"
          data-testid="filter-from-date"
          aria-label="Created from date"
          value={fromDate}
          onChange={(e) => onFromDateChange(e.target.value)}
          className="w-full bg-transparent text-sm text-[#28251f] focus:outline-none"
        />
      </div>
      <div className="lg:col-span-3 flex h-[42px] items-center gap-2 rounded-md border border-[#d8d2c8] bg-[#fffefa] px-3 focus-within:border-[#a84f36] focus-within:ring-2 focus-within:ring-[#a84f36]/15">
        <span className="text-xs font-medium text-[#898278] shrink-0">To</span>
        <input
          type="date"
          data-testid="filter-to-date"
          aria-label="Created to date"
          value={toDate}
          onChange={(e) => onToDateChange(e.target.value)}
          className="w-full bg-transparent text-sm text-[#28251f] focus:outline-none"
        />
      </div>
      <div className="lg:col-span-2">
        <Select className={selectHeight} value={sortOption} onChange={(e) => onSortChange(e.target.value)} options={SORT_OPTIONS} aria-label="Sort tickets" />
      </div>
    </div>

    {/* Row 3: Quick Filter Chips + Reset */}
    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
      <div className="flex flex-wrap items-center gap-2">
        {QUICK_FILTERS.map((chip) => (
          <button
            key={chip.key}
            type="button"
            data-testid={`quick-filter-${chip.key}`}
            onClick={() => onQuickFilterChange(chip.key)}
            className={`rounded-full px-3 py-1 text-xs font-medium border transition-colors cursor-pointer ${
              quickFilter === chip.key
                ? 'bg-[#a84f36] text-white border-[#a84f36]'
                : 'bg-[#f5f3ed] text-[#5c564e] border-[#e4dfd5] hover:bg-[#ebe7de]'
            }`}
          >
            {chip.label}
          </button>
        ))}
      </div>
      {hasActiveFilters && (
        <Button variant="outline" size="sm" onClick={onReset} leftIcon={<RotateCcw className="w-3.5 h-3.5" />}>
          Reset
        </Button>
      )}
    </div>
  </div>
);
