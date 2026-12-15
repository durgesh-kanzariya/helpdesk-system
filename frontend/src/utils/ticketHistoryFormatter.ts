import { HistoryResponse } from '../types';
import { formatDateTime } from './formatters';

const IGNORED_KEYS = new Set([
  'id',
  'categoryId',
  'subCategoryId',
  'assignedUserId',
  'referenceCode',
  'title',
  'isSafetyHazard',
  'dueAtUtc',
]);

function formatFieldValue(key: string, val: unknown): string {
  if (val === null || val === undefined || val === '') return '';
  if ((key === 'scheduledVisitDateUtc' || key === 'archivedAtUtc') && typeof val === 'string') {
    return formatDateTime(val);
  }
  if (typeof val === 'boolean') return val ? 'Yes' : 'No';
  return String(val);
}

export function formatHistorySummary(item: HistoryResponse): string | null {
  const prev = item.previousValue ?? {};
  const next = item.newValue ?? {};

  switch (item.eventType) {
    case 'TicketCreated':
      return null;
    case 'TicketAssigned':
    case 'TicketReassigned': {
      const oldName = formatFieldValue('assigneeName', prev.assigneeName);
      const newName = formatFieldValue('assigneeName', next.assigneeName);
      if (oldName && newName) return `${oldName} → ${newName}`;
      if (newName) return `Assigned to ${newName}`;
      return 'Unassigned';
    }
    case 'TicketUnassigned': {
      const oldName = formatFieldValue('assigneeName', prev.assigneeName);
      return oldName ? `Unassigned from ${oldName}` : 'Unassigned';
    }
    case 'StatusChanged':
    case 'TicketReopened': {
      const oldStatus = formatFieldValue('status', prev.status);
      const newStatus = formatFieldValue('status', next.status);
      return oldStatus && newStatus ? `${oldStatus} → ${newStatus}` : newStatus || null;
    }
    case 'TicketBlocked': {
      const reason = formatFieldValue('reason', next.reason);
      const note = formatFieldValue('note', next.note);
      if (reason && note) return `${reason}: ${note}`;
      return reason || 'Ticket blocked';
    }
    case 'TicketUnblocked': {
      const newStatus = formatFieldValue('status', next.status);
      return newStatus ? `Unblocked → ${newStatus}` : 'Unblocked';
    }
    case 'PriorityChanged': {
      const oldP = formatFieldValue('priority', prev.priority);
      const newP = formatFieldValue('priority', next.priority);
      return oldP && newP ? `${oldP} → ${newP}` : newP || null;
    }
    case 'CategoryChanged':
    case 'SubCategoryChanged':
      return null;
    case 'ScheduledVisitUpdated': {
      const nextVisit = formatFieldValue('scheduledVisitDateUtc', next.scheduledVisitDateUtc);
      return nextVisit ? `Scheduled for ${nextVisit}` : 'Scheduled visit cleared';
    }
    case 'TicketDetailsUpdated':
      return 'Subject or description updated';
    case 'ApprovalGranted':
      return 'Approved';
    case 'ApprovalRejected':
      return 'Rejected';
    case 'TicketArchived':
      return 'Moved to archive';
    case 'TicketRestored':
      return 'Restored from archive';
    default: {
      const entries = Object.entries(next)
        .filter(([k, v]) => !IGNORED_KEYS.has(k) && v !== null && v !== undefined && v !== '')
        .map(([k, v]) => `${k}: ${formatFieldValue(k, v)}`);
      return entries.length > 0 ? entries.join(', ') : null;
    }
  }
}

export function getEventBadgeConfig(eventType: string) {
  switch (eventType) {
    case 'TicketCreated':
      return { label: 'Ticket Created', dotColor: 'bg-blue-500 ring-blue-200' };
    case 'TicketDetailsUpdated':
      return { label: 'Details Updated', dotColor: 'bg-indigo-500 ring-indigo-200' };
    case 'TicketAssigned':
      return { label: 'Specialist Assigned', dotColor: 'bg-purple-500 ring-purple-200' };
    case 'TicketReassigned':
      return { label: 'Specialist Reassigned', dotColor: 'bg-purple-500 ring-purple-200' };
    case 'TicketUnassigned':
      return { label: 'Specialist Unassigned', dotColor: 'bg-slate-500 ring-slate-200' };
    case 'TicketBlocked':
      return { label: 'Ticket Blocked', dotColor: 'bg-rose-500 ring-rose-200' };
    case 'TicketUnblocked':
      return { label: 'Ticket Unblocked', dotColor: 'bg-emerald-500 ring-emerald-200' };
    case 'StatusChanged':
      return { label: 'Status Changed', dotColor: 'bg-amber-500 ring-amber-200' };
    case 'TicketReopened':
      return { label: 'Ticket Reopened', dotColor: 'bg-orange-500 ring-orange-200' };
    case 'PriorityChanged':
      return { label: 'Priority Changed', dotColor: 'bg-amber-500 ring-amber-200' };
    case 'CategoryChanged':
      return { label: 'Category Changed', dotColor: 'bg-sky-500 ring-sky-200' };
    case 'SubCategoryChanged':
      return { label: 'Subcategory Changed', dotColor: 'bg-sky-500 ring-sky-200' };
    case 'ApprovalGranted':
      return { label: 'Approval Granted', dotColor: 'bg-emerald-500 ring-emerald-200' };
    case 'ApprovalRejected':
      return { label: 'Approval Rejected', dotColor: 'bg-rose-500 ring-rose-200' };
    case 'ScheduledVisitUpdated':
      return { label: 'Scheduled Visit Updated', dotColor: 'bg-cyan-500 ring-cyan-200' };
    case 'TicketArchived':
      return { label: 'Ticket Archived', dotColor: 'bg-slate-500 ring-slate-200' };
    case 'TicketRestored':
      return { label: 'Ticket Restored', dotColor: 'bg-emerald-500 ring-emerald-200' };
    default:
      return {
        label: eventType.replace(/([A-Z])/g, ' $1').trim(),
        dotColor: 'bg-slate-400 ring-slate-200',
      };
  }
}
