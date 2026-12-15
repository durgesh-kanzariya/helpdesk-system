export function safeFormatValue(val: unknown): string {
  if (val === null || val === undefined) return '';
  if (typeof val === 'string') return val;
  if (typeof val === 'number' || typeof val === 'boolean') return String(val);
  if (Array.isArray(val)) {
    return val.map(safeFormatValue).filter(Boolean).join(', ');
  }
  if (typeof val === 'object') {
    return Object.entries(val as Record<string, unknown>)
      .map(([k, v]) => `${k}: ${safeFormatValue(v)}`)
      .join(', ');
  }
  return String(val);
}

export function getEventBadgeConfig(eventType: string) {
  switch (eventType) {
    case 'TicketCreated':
      return { label: 'Ticket Created', dotColor: 'bg-blue-500 ring-blue-300' };
    case 'TicketDetailsUpdated':
      return { label: 'Ticket Details Updated', dotColor: 'bg-indigo-500 ring-indigo-300' };
    case 'TicketAssigned':
      return { label: 'Specialist Assigned', dotColor: 'bg-purple-500 ring-purple-300' };
    case 'TicketReassigned':
      return { label: 'Specialist Reassigned', dotColor: 'bg-purple-500 ring-purple-300' };
    case 'TicketBlocked':
      return { label: 'Ticket Blocked', dotColor: 'bg-rose-500 ring-rose-300' };
    case 'TicketUnblocked':
      return { label: 'Ticket Unblocked', dotColor: 'bg-emerald-500 ring-emerald-300' };
    case 'StatusChanged':
      return { label: 'Status Changed', dotColor: 'bg-amber-500 ring-amber-300' };
    case 'TicketReopened':
      return { label: 'Ticket Reopened', dotColor: 'bg-orange-500 ring-orange-300' };
    case 'PriorityChanged':
      return { label: 'Priority Changed', dotColor: 'bg-amber-500 ring-amber-300' };
    case 'CategoryChanged':
      return { label: 'Category Changed', dotColor: 'bg-sky-500 ring-sky-300' };
    case 'SubCategoryChanged':
      return { label: 'Subcategory Changed', dotColor: 'bg-sky-500 ring-sky-300' };
    case 'ApprovalGranted':
      return { label: 'Approval Granted', dotColor: 'bg-emerald-500 ring-emerald-300' };
    case 'ApprovalRejected':
      return { label: 'Approval Rejected', dotColor: 'bg-rose-500 ring-rose-300' };
    case 'ScheduledVisitUpdated':
      return { label: 'Scheduled Visit Updated', dotColor: 'bg-cyan-500 ring-cyan-300' };
    case 'TicketArchived':
      return { label: 'Ticket Archived', dotColor: 'bg-slate-500 ring-slate-300' };
    case 'TicketRestored':
      return { label: 'Ticket Restored', dotColor: 'bg-emerald-500 ring-emerald-300' };
    default:
      return {
        label: eventType.replace(/([A-Z])/g, ' $1').trim(),
        dotColor: 'bg-slate-400 ring-slate-200',
      };
  }
}
