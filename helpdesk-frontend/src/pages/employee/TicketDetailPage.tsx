import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { PageHeader } from '../../components/common/PageHeader';
import { Button } from '../../components/common/Button';
import { Alert } from '../../components/common/Alert';
import { TicketStatusBadge } from '../../components/tickets/TicketStatusBadge';
import { TicketPriorityBadge } from '../../components/tickets/TicketPriorityBadge';
import { AssignTicketModal } from '../../components/tickets/AssignTicketModal';
import { formatDate, formatDateTime } from '../../utils/formatters';
import { extractErrorMessage } from '../../utils/errorExtractor';
import { cn } from '../../utils/cn';
import { useTicketDetail, useTicketHistory, isValidTicketId } from '../../hooks/useTickets';
import {
  ArrowLeft,
  Clock,
  User,
  UserCheck,
  Tag,
  Calendar,
  Shield,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  RefreshCw,
  HelpCircle,
  Archive,
} from 'lucide-react';

export interface TicketDetailPageProps {
  portal?: 'employee' | 'admin';
}

/**
 * Safely format dynamic JSON history payloads (strings, primitives, objects, arrays, null).
 * Prevents runtime errors when encountering unexpected schema shapes.
 */
function safeFormatValue(val: unknown): string {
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

/**
 * Visual styling and label configuration for ticket audit trail events
 */
function getEventBadgeConfig(eventType: string) {
  switch (eventType) {
    case 'TicketCreated':
      return {
        label: 'Ticket Created',
        dotColor: 'bg-blue-500 ring-blue-300',
      };
    case 'TicketDetailsUpdated':
      return {
        label: 'Ticket Details Updated',
        dotColor: 'bg-indigo-500 ring-indigo-300',
      };
    case 'TicketAssigned':
      return {
        label: 'Specialist Assigned',
        dotColor: 'bg-purple-500 ring-purple-300',
      };
    case 'TicketReassigned':
      return {
        label: 'Specialist Reassigned',
        dotColor: 'bg-purple-500 ring-purple-300',
      };
    case 'TicketBlocked':
      return {
        label: 'Ticket Blocked',
        dotColor: 'bg-rose-500 ring-rose-300',
      };
    case 'TicketUnblocked':
      return {
        label: 'Ticket Unblocked',
        dotColor: 'bg-emerald-500 ring-emerald-300',
      };
    case 'StatusChanged':
      return {
        label: 'Status Changed',
        dotColor: 'bg-amber-500 ring-amber-300',
      };
    case 'TicketReopened':
      return {
        label: 'Ticket Reopened',
        dotColor: 'bg-orange-500 ring-orange-300',
      };
    case 'PriorityChanged':
      return {
        label: 'Priority Changed',
        dotColor: 'bg-amber-500 ring-amber-300',
      };
    case 'CategoryChanged':
      return {
        label: 'Category Changed',
        dotColor: 'bg-sky-500 ring-sky-300',
      };
    case 'SubCategoryChanged':
      return {
        label: 'Subcategory Changed',
        dotColor: 'bg-sky-500 ring-sky-300',
      };
    case 'ApprovalGranted':
      return {
        label: 'Approval Granted',
        dotColor: 'bg-emerald-500 ring-emerald-300',
      };
    case 'TicketArchived':
      return {
        label: 'Ticket Archived',
        dotColor: 'bg-slate-500 ring-slate-300',
      };
    case 'TicketRestored':
      return {
        label: 'Ticket Restored',
        dotColor: 'bg-emerald-500 ring-emerald-300',
      };
    default:
      return {
        label: eventType.replace(/([A-Z])/g, ' $1').trim(),
        dotColor: 'bg-slate-400 ring-slate-200',
      };
  }
}

export const TicketDetailPage: React.FC<TicketDetailPageProps> = ({ portal = 'employee' }) => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const isAdminView = portal === 'admin';
  const backDestination = isAdminView ? '/admin/tickets' : '/requests';

  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [notification, setNotification] = useState<{
    variant: 'success' | 'error';
    message: string;
  } | null>(null);

  // 1. Strict validation: Must be a positive finite integer.
  const isValidId = isValidTicketId(id);
  const ticketId = isValidId ? Number(id) : NaN;

  // 2. Fetch ticket detail. Only enabled if ID is strictly valid.
  const ticketQuery = useTicketDetail(isValidId ? ticketId : undefined);

  // 3. Fetch history timeline ONLY after detail query has successfully returned a valid ticket object.
  // Avoids firing a secondary request when ticket is nonexistent or inaccessible.
  const hasValidTicket = ticketQuery.isSuccess && !!ticketQuery.data;
  const historyQuery = useTicketHistory(
    isValidId && hasValidTicket ? ticketId : undefined,
    isValidId && hasValidTicket
  );

  // Security & 404 detection:
  // The backend deliberately returns 404 when an Employee attempts to access a ticket they do not own or manage.
  // Display the exact same Not Found page for nonexistent, unauthorized, and invalid IDs without leaking info.
  const is404 =
    !isValidId ||
    (axios.isAxiosError(ticketQuery.error) && ticketQuery.error.response?.status === 404) ||
    (ticketQuery.error as { status?: number })?.status === 404;

  // State A: Not Found State (Invalid ID or 404 from backend)
  if (!isValidId || is404) {
    return (
      <div className="space-y-6 max-w-5xl">
        <PageHeader
          breadcrumb={
            isAdminView
              ? 'Administration Console / Tickets / Not Found'
              : 'Employee Workspace / My Requests / Not Found'
          }
          title="Ticket Not Found"
          actions={
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate(backDestination)}
              leftIcon={<ArrowLeft className="w-4 h-4" />}
            >
              {isAdminView ? 'Back to All Tickets' : 'Back to Requests'}
            </Button>
          }
        />

        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center space-y-4 shadow-sm">
          <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-600 mb-2">
            <HelpCircle className="h-8 w-8" />
          </div>
          <h2 className="text-xl font-bold text-slate-900">404 - Ticket Not Found</h2>
          <p className="text-sm text-slate-500 max-w-md mx-auto leading-relaxed">
            The support ticket you are looking for does not exist, has been removed, or you do not have permission to view it.
          </p>
          <div className="pt-2">
            <Button
              variant="outline"
              onClick={() => navigate(backDestination)}
              leftIcon={<ArrowLeft className="w-4 h-4" />}
            >
              {isAdminView ? 'Back to All Tickets' : 'Back to Requests'}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // State B: Loading Skeleton (Pending data retrieval)
  if (ticketQuery.isPending) {
    return (
      <div className="space-y-6 max-w-5xl animate-pulse">
        <div className="flex items-center justify-between">
          <div className="space-y-2">
            <div className="h-3.5 w-48 bg-slate-200 rounded" />
            <div className="h-7 w-72 bg-slate-300 rounded" />
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate(backDestination)}
            leftIcon={<ArrowLeft className="w-4 h-4" />}
            disabled
          >
            {isAdminView ? 'Back to All Tickets' : 'Back to Requests'}
          </Button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <div className="h-4 w-32 bg-slate-200 rounded" />
                <div className="h-3 w-16 bg-slate-100 rounded" />
              </div>
              <div className="space-y-2 py-2">
                <div className="h-4 w-full bg-slate-100 rounded" />
                <div className="h-4 w-5/6 bg-slate-100 rounded" />
                <div className="h-4 w-4/6 bg-slate-100 rounded" />
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
              <div className="h-4 w-40 bg-slate-200 rounded" />
              <div className="space-y-4 pl-4 border-l-2 border-slate-200">
                <div className="space-y-1">
                  <div className="h-3.5 w-32 bg-slate-200 rounded" />
                  <div className="h-3 w-48 bg-slate-100 rounded" />
                </div>
                <div className="space-y-1">
                  <div className="h-3.5 w-28 bg-slate-200 rounded" />
                  <div className="h-3 w-40 bg-slate-100 rounded" />
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-6">
            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
              <div className="h-4 w-24 bg-slate-200 rounded border-b pb-2" />
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <div className="h-3 w-16 bg-slate-100 rounded" />
                  <div className="h-5 w-24 bg-slate-200 rounded" />
                </div>
                <div className="space-y-1.5">
                  <div className="h-3 w-16 bg-slate-100 rounded" />
                  <div className="h-5 w-20 bg-slate-200 rounded" />
                </div>
                <div className="space-y-1.5">
                  <div className="h-3 w-28 bg-slate-100 rounded" />
                  <div className="h-4 w-36 bg-slate-200 rounded" />
                </div>
                <div className="space-y-1.5">
                  <div className="h-3 w-20 bg-slate-100 rounded" />
                  <div className="h-4 w-28 bg-slate-200 rounded" />
                </div>
                <div className="space-y-1.5">
                  <div className="h-3 w-24 bg-slate-100 rounded" />
                  <div className="h-4 w-32 bg-slate-200 rounded" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // State C: Genuine Network/Server Error State (with retry option)
  if (ticketQuery.isError) {
    return (
      <div className="space-y-6 max-w-5xl">
        <PageHeader
          breadcrumb={isAdminView ? 'Administration Console / Tickets' : 'Employee Workspace / My Requests'}
          title="Error Loading Ticket"
          actions={
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate(backDestination)}
              leftIcon={<ArrowLeft className="w-4 h-4" />}
            >
              {isAdminView ? 'Back to All Tickets' : 'Back to Requests'}
            </Button>
          }
        />
        <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-8 sm:p-12 text-center space-y-4">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-rose-100 text-rose-600 mb-2">
            <AlertCircle className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-rose-900 mb-1">
              Failed to load ticket details
            </h3>
            <p className="text-sm text-rose-700 max-w-md mx-auto">
              {extractErrorMessage(ticketQuery.error)}
            </p>
          </div>
          <div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                ticketQuery.refetch();
              }}
              leftIcon={<RefreshCw className="w-4 h-4" />}
              className="bg-white hover:bg-rose-50 border-rose-300 text-rose-800"
            >
              Retry
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // Guard against any case where data is undefined before proceeding
  if (!ticketQuery.data) {
    return null;
  }

  const ticket = ticketQuery.data;
  const history = historyQuery.data || [];

  const breadcrumbText = isAdminView
    ? `Administration Console / Tickets / #${ticket.id}`
    : `Employee Workspace / My Requests / #${ticket.id}`;

  return (
    <div className="space-y-6 max-w-5xl">
      <PageHeader
        breadcrumb={breadcrumbText}
        title={ticket.title}
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate(backDestination)}
              leftIcon={<ArrowLeft className="w-4 h-4" />}
            >
              {isAdminView ? 'Back to All Tickets' : 'Back to Requests'}
            </Button>
          </div>
        }
      />

      {notification && (
        <Alert
          variant={notification.variant}
          onClose={() => setNotification(null)}
        >
          {notification.message}
        </Alert>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Details Pane */}
        <div className="lg:col-span-2 space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h2 className="text-sm font-semibold text-slate-800 uppercase tracking-wide">
                Issue Description
              </h2>
              <span className="font-mono text-xs text-slate-400">ID #{ticket.id}</span>
            </div>
            <div className="text-slate-800 text-sm leading-relaxed whitespace-pre-wrap bg-slate-50/60 p-4 rounded-lg border border-slate-100">
              {ticket.description}
            </div>

            {ticket.status === 'Blocked' && (
              <div className="rounded-lg bg-rose-50 border border-rose-200 p-4 text-xs text-rose-800 flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold block mb-0.5">
                    Ticket Blocked: {ticket.blockingReason || 'Blocked'}
                  </span>
                  <p className="opacity-90">
                    {ticket.blockingNote || 'Awaiting resolution or approval before work can proceed.'}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Activity / Audit Timeline: Only rendered after ticket details are valid */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h2 className="text-sm font-semibold text-slate-800 uppercase tracking-wide flex items-center gap-2">
                <Clock className="w-4 h-4 text-slate-400" /> Activity History (Audit Trail)
              </h2>
              {historyQuery.isLoading && (
                <span className="text-xs text-slate-400 flex items-center gap-1">
                  <RefreshCw className="w-3 h-3 animate-spin" /> Updating...
                </span>
              )}
            </div>

            {historyQuery.isLoading ? (
              <div className="space-y-4 pl-4 border-l-2 border-slate-200 animate-pulse">
                <div className="space-y-1.5">
                  <div className="h-3.5 w-32 bg-slate-200 rounded" />
                  <div className="h-3 w-48 bg-slate-100 rounded" />
                </div>
                <div className="space-y-1.5">
                  <div className="h-3.5 w-28 bg-slate-200 rounded" />
                  <div className="h-3 w-40 bg-slate-100 rounded" />
                </div>
              </div>
            ) : historyQuery.isError ? (
              <div className="rounded-lg bg-rose-50 border border-rose-200 p-4 text-xs text-rose-800 flex items-center justify-between">
                <span>Failed to load activity history ({extractErrorMessage(historyQuery.error)})</span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => historyQuery.refetch()}
                  leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
                  className="bg-white hover:bg-rose-50 text-rose-700 border-rose-300"
                >
                  Retry
                </Button>
              </div>
            ) : history.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                <Clock className="w-5 h-5 text-slate-400 mx-auto mb-1.5 opacity-60" />
                <p className="font-medium text-slate-700">No activity recorded yet</p>
                <p className="text-slate-400 text-[11px] mt-0.5">
                  Events and changes to this ticket will appear here.
                </p>
              </div>
            ) : (
              <div className="space-y-4 pl-3 border-l-2 border-slate-200 text-xs">
                {history.map((item) => {
                  const config = getEventBadgeConfig(item.eventType);
                  return (
                    <div key={item.id} className="relative pl-5 pb-5 last:pb-1">
                      <div
                        className={cn(
                          'absolute -left-[18px] top-1 w-2.5 h-2.5 rounded-full border-2 border-white ring-2',
                          config.dotColor
                        )}
                      />
                      <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1">
                        <div className="font-semibold text-slate-900">
                          {config.label}
                        </div>
                        <span className="text-[11px] text-slate-400">
                          {formatDateTime(item.occurredAtUtc)}
                        </span>
                      </div>
                      <div className="text-slate-500 text-xs mt-0.5">
                        By <span className="font-medium text-slate-700">{item.actorName}</span>
                      </div>

                      {item.reason && (
                        <div className="mt-1.5 text-xs text-slate-600 bg-slate-50 border border-slate-200/80 rounded px-2.5 py-1.5 italic">
                          <span className="font-medium not-italic text-slate-700">Reason:</span> {item.reason}
                        </div>
                      )}

                      {(item.previousValue !== null || item.newValue !== null) && (
                        <div className="mt-2 text-xs bg-slate-50/70 border border-slate-100 rounded p-2 space-y-1">
                          {item.previousValue !== null && (
                            <div className="flex items-start gap-1.5 text-slate-500">
                              <span className="font-medium text-slate-600 shrink-0">Previous:</span>
                              <span className="font-mono text-[11px] text-slate-600 break-words">
                                {safeFormatValue(item.previousValue) || 'None'}
                              </span>
                            </div>
                          )}
                          {item.newValue !== null && (
                            <div className="flex items-start gap-1.5 text-slate-700">
                              <span className="font-medium text-slate-800 shrink-0">Updated:</span>
                              <span className="font-mono text-[11px] text-slate-800 break-words">
                                {safeFormatValue(item.newValue) || 'None'}
                              </span>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Metadata Sidebar */}
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4 text-xs">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="font-semibold text-slate-900 uppercase tracking-wider text-[11px]">
                Properties
              </h3>
              {isAdminView && (
                <span className="flex items-center gap-1 text-[10px] font-semibold text-purple-700 bg-purple-50 px-2 py-0.5 rounded border border-purple-200">
                  <Shield className="w-3 h-3" /> Admin View
                </span>
              )}
            </div>

            <div className="space-y-3.5">
              <div>
                <span className="text-slate-400 block mb-1">Status</span>
                <TicketStatusBadge status={ticket.status} />
              </div>

              <div>
                <span className="text-slate-400 block mb-1">Priority</span>
                <TicketPriorityBadge priority={ticket.priority} />
              </div>

              <div>
                <span className="text-slate-400 flex items-center gap-1.5 mb-1">
                  <Tag className="w-3.5 h-3.5" /> Category &amp; Subcategory
                </span>
                <span className="font-medium text-slate-800">
                  {ticket.categoryName} &rsaquo; {ticket.subCategoryName}
                </span>
              </div>

              <div>
                <span className="text-slate-400 flex items-center gap-1.5 mb-1">
                  <User className="w-3.5 h-3.5" /> Requester
                </span>
                <span className="font-medium text-slate-800">{ticket.createdByName}</span>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-slate-400 flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5" /> Assigned Specialist
                  </span>
                  {isAdminView && !ticket.archivedAtUtc && (
                    <button
                      type="button"
                      onClick={() => setIsAssignModalOpen(true)}
                      className="text-[11px] font-medium text-blue-600 hover:text-blue-700 hover:underline"
                    >
                      {ticket.assignedUserId ? 'Reassign' : 'Assign'}
                    </button>
                  )}
                </div>
                <span className="font-medium text-slate-800">
                  {ticket.assignedUserName || (
                    <span className="text-slate-400 italic">Unassigned</span>
                  )}
                </span>
              </div>

              <div>
                <span className="text-slate-400 flex items-center gap-1.5 mb-1">
                  <Calendar className="w-3.5 h-3.5" /> Created Date
                </span>
                <span className="font-medium text-slate-800">
                  {formatDate(ticket.createdAtUtc)}
                </span>
              </div>

              <div>
                <span className="text-slate-400 flex items-center gap-1.5 mb-1">
                  <Clock className="w-3.5 h-3.5" /> Last Updated
                </span>
                <span className="font-medium text-slate-800">
                  {formatDateTime(ticket.updatedAtUtc)}
                </span>
              </div>

              {ticket.archivedAtUtc && (
                <div>
                  <span className="text-slate-400 flex items-center gap-1.5 mb-1">
                    <Archive className="w-3.5 h-3.5 text-rose-500" /> Archived Date
                  </span>
                  <span className="font-medium text-rose-600">
                    {formatDateTime(ticket.archivedAtUtc)}
                  </span>
                </div>
              )}
            </div>

            {/* Workflow Action Placeholders Preview */}
            <div className="pt-4 border-t border-slate-100 space-y-2">
              <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
                Workflow Actions (Phase 5 Preview)
              </span>
              {isAdminView ? (
                <div className="space-y-1.5">
                  {ticket.status === 'Blocked' && ticket.blockingReason === 'WaitingForApproval' && (
                    <Button
                      variant="primary"
                      size="sm"
                      className="w-full text-xs"
                      leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
                      onClick={() => alert('Approval action placeholder (Phase 5).')}
                    >
                      Approve Ticket
                    </Button>
                  )}
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full text-xs"
                    onClick={() => setIsAssignModalOpen(true)}
                    disabled={!!ticket.archivedAtUtc}
                    leftIcon={<UserCheck className="w-3.5 h-3.5" />}
                  >
                    {ticket.assignedUserId ? 'Reassign' : 'Assign'}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-full text-xs text-rose-600 hover:text-rose-700 hover:bg-rose-50"
                    onClick={() => alert('Archive ticket action placeholder (Phase 5).')}
                  >
                    Archive Ticket
                  </Button>
                </div>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full text-xs"
                  onClick={() => alert('Edit ticket details placeholder (Phase 5).')}
                  disabled={ticket.status !== 'New'}
                >
                  {ticket.status === 'New' ? 'Edit Details' : 'Details Locked (In Progress)'}
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>

      {isAdminView && (
        <AssignTicketModal
          isOpen={isAssignModalOpen}
          onClose={() => setIsAssignModalOpen(false)}
          ticket={ticket}
          onSuccess={(msg) => {
            setNotification({ variant: 'success', message: msg });
          }}
        />
      )}
    </div>
  );
};

export default TicketDetailPage;
