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
import { useAuth } from '../../hooks/useAuth';
import { useCatalogTree } from '../../hooks/useCatalog';
import {
  useTicketDetail,
  useTicketHistory,
  useTicketComments,
  useAddComment,
  useTicketAttachments,
  useAddAttachment,
  useChangeStatus,
  useChangePriority,
  useChangeCategory,
  useUpdateDetails,
  useApproveTicket,
  useRejectApproval,
  useSetScheduledVisit,
  useArchiveTicket,
  useRestoreTicket,
  isValidTicketId,
} from '../../hooks/useTickets';
import { ticketsApi } from '../../api/ticketsApi';
import { Modal } from '../../components/common/Modal';
import { Input } from '../../components/common/Input';
import { Select } from '../../components/common/Select';
import { Textarea } from '../../components/common/Textarea';
import { Badge } from '../../components/common/Badge';
import { BlockingReason, TicketPriority, TicketStatus } from '../../types';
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
  MessageSquare,
  Paperclip,
  Download,
  Lock,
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
    case 'ApprovalRejected':
      return {
        label: 'Approval Rejected',
        dotColor: 'bg-rose-500 ring-rose-300',
      };
    case 'ScheduledVisitUpdated':
      return {
        label: 'Scheduled Visit Updated',
        dotColor: 'bg-cyan-500 ring-cyan-300',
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
  const { user } = useAuth();

  const isAdminView = portal === 'admin' || user?.role === 'Admin';
  const backDestination = isAdminView
    ? '/admin/tickets'
    : user?.role === 'Assignee'
    ? '/assigned'
    : '/requests';

  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [activeModal, setActiveModal] = useState<
    null | 'editDetails' | 'priority' | 'category' | 'block' | 'reopen' | 'reject' | 'visit' | 'archive'
  >(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [newPriority, setNewPriority] = useState<TicketPriority>('Medium');
  const [reasonInput, setReasonInput] = useState('');
  const [blockingReason, setBlockingReason] = useState<BlockingReason>('WaitingForInformation');
  const [blockingNote, setBlockingNote] = useState('');
  const [newCategoryId, setNewCategoryId] = useState('');
  const [newSubCategoryId, setNewSubCategoryId] = useState('');
  const [visitInput, setVisitInput] = useState('');
  const [commentBody, setCommentBody] = useState('');
  const [isInternalComment, setIsInternalComment] = useState(false);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);
  const [notification, setNotification] = useState<{
    variant: 'success' | 'error';
    message: string;
  } | null>(null);

  const { data: catalogTree } = useCatalogTree();
  const addCommentMutation = useAddComment();
  const addAttachmentMutation = useAddAttachment();
  const changeStatusMutation = useChangeStatus();
  const changePriorityMutation = useChangePriority();
  const changeCategoryMutation = useChangeCategory();
  const updateDetailsMutation = useUpdateDetails();
  const approveMutation = useApproveTicket();
  const rejectMutation = useRejectApproval();
  const visitMutation = useSetScheduledVisit();
  const archiveMutation = useArchiveTicket();
  const restoreMutation = useRestoreTicket();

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
  const commentsQuery = useTicketComments(
    isValidId && hasValidTicket ? ticketId : undefined,
    isValidId && hasValidTicket
  );
  const attachmentsQuery = useTicketAttachments(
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

  const isArchived = !!ticket.archivedAtUtc;
  const canWork = !isArchived && (user?.role === 'Admin' || ticket.assignedUserId === user?.id);
  const canEditDetails =
    !isArchived &&
    (user?.role === 'Admin' || (ticket.createdByUserId === user?.id && ticket.status === 'New'));
  const canReopen =
    !isArchived &&
    ticket.status === 'Resolved' &&
    (user?.role === 'Admin' || ticket.createdByUserId === user?.id);
  const canApproveOrReject =
    !isArchived &&
    user?.role === 'Admin' &&
    ticket.status === 'Blocked' &&
    ticket.blockingReason === 'WaitingForApproval' &&
    ticket.createdByUserId !== user?.id;

  const activeCategories = (catalogTree || [])
    .filter((c) => c.isActive)
    .map((c) => ({ ...c, subcategories: c.subcategories.filter((s) => s.isActive) }))
    .filter((c) => c.subcategories.length > 0);

  const runAction = async (fn: () => Promise<void>, successMessage: string) => {
    setModalError(null);
    try {
      await fn();
      setActiveModal(null);
      setReasonInput('');
      setBlockingNote('');
      setNotification({ variant: 'success', message: successMessage });
    } catch (err) {
      const msg = extractErrorMessage(err);
      if (activeModal) {
        setModalError(msg);
      } else {
        setNotification({ variant: 'error', message: msg });
      }
    }
  };

  const handleQuickStatus = async (status: TicketStatus) => {
    await runAction(
      () => changeStatusMutation.mutateAsync({ id: ticket.id, payload: { status } }),
      `Ticket moved to ${status}.`
    );
  };

  const breadcrumbText = isAdminView
    ? `Administration Console / Tickets / ${ticket.referenceCode || `#${ticket.id}`}`
    : `Workspace / Requests / ${ticket.referenceCode || `#${ticket.id}`}`;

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
              <div className="flex items-center gap-2">
                {ticket.isSafetyHazard && (
                  <Badge variant="warning" size="sm" data-testid="ticket-safety-hazard-badge">
                    Safety Hazard
                  </Badge>
                )}
                {ticket.isOverdue && (
                  <Badge variant="danger" size="sm" data-testid="ticket-overdue-badge">
                    Overdue
                  </Badge>
                )}
                <span className="font-mono text-xs font-semibold text-slate-500">
                  {ticket.referenceCode || `#${ticket.id}`}
                </span>
              </div>
            </div>
            <div className="text-slate-800 text-sm leading-relaxed whitespace-pre-wrap bg-slate-50/60 p-4 rounded-lg border border-slate-100">
              {ticket.description}
            </div>

            {ticket.customFields && Object.keys(ticket.customFields).length > 0 && (
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-2">
                <div className="text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                  {ticket.categoryName} Details
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  {Object.entries(ticket.customFields).map(([key, val]) => (
                    <div key={key}>
                      <span className="text-slate-400 capitalize block">{key}</span>
                      <span className="font-semibold text-slate-800">{val}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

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
                      <div className="text-slate-500 text-xs mt-0.5 flex flex-wrap items-center gap-1.5">
                        <span>By <span className="font-medium text-slate-700">{item.actorName}</span></span>
                        {item.actorRole && (
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                            {item.actorRole}
                          </span>
                        )}
                        {item.actorEmail && (
                          <span className="text-[11px] text-slate-400">({item.actorEmail})</span>
                        )}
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

          {/* Comments & Internal Notes */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h2 className="text-sm font-semibold text-slate-800 uppercase tracking-wide flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-slate-400" /> Comments &amp; Communication
              </h2>
            </div>

            <div className="space-y-3">
              {(commentsQuery.data || []).length === 0 ? (
                <p className="text-xs text-slate-500">No comments yet.</p>
              ) : (
                (commentsQuery.data || []).map((c) => (
                  <div
                    key={c.id}
                    className={cn(
                      'rounded-lg border p-3 text-xs space-y-1',
                      c.isInternal
                        ? 'bg-amber-50/70 border-amber-200'
                        : 'bg-slate-50/70 border-slate-200'
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold text-slate-900">{c.authorName}</span>
                        <Badge variant="default" size="sm">{c.authorRole}</Badge>
                        <span className="text-slate-400">({c.authorEmail})</span>
                        {c.isInternal && (
                          <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                            <Lock className="w-2.5 h-2.5" /> Internal Note
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-slate-400 shrink-0">
                        {formatDateTime(c.createdAtUtc)}
                      </span>
                    </div>
                    <p className="text-slate-700 whitespace-pre-wrap leading-relaxed">{c.body}</p>
                  </div>
                ))
              )}
            </div>

            {!isArchived && (
              <div className="pt-2 border-t border-slate-100 space-y-2">
                <Textarea
                  label="Add a Comment"
                  placeholder="Write a message or update..."
                  data-testid="comment-input"
                  value={commentBody}
                  onChange={(e) => setCommentBody(e.target.value)}
                  rows={3}
                />
                <div className="flex items-center justify-between gap-2">
                  {canWork ? (
                    <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        data-testid="comment-internal-checkbox"
                        checked={isInternalComment}
                        onChange={(e) => setIsInternalComment(e.target.checked)}
                        className="rounded border-slate-300 text-amber-600 focus:ring-amber-500"
                      />
                      <span>Internal Note (hidden from requester)</span>
                    </label>
                  ) : (
                    <span />
                  )}
                  <Button
                    size="sm"
                    data-testid="post-comment-btn"
                    isLoading={addCommentMutation.isPending}
                    disabled={!commentBody.trim()}
                    onClick={() =>
                      runAction(async () => {
                        await addCommentMutation.mutateAsync({
                          id: ticket.id,
                          payload: { body: commentBody.trim(), isInternal: canWork && isInternalComment },
                        });
                        setCommentBody('');
                        setIsInternalComment(false);
                      }, 'Comment posted.')
                    }
                  >
                    Post Comment
                  </Button>
                </div>
              </div>
            )}
          </div>

          {/* Attachments */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h2 className="text-sm font-semibold text-slate-800 uppercase tracking-wide flex items-center gap-2">
                <Paperclip className="w-4 h-4 text-slate-400" /> Attachments
              </h2>
              {!isArchived && (
                <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer">
                  <span>{addAttachmentMutation.isPending ? 'Uploading...' : 'Upload File'}</span>
                  <input
                    type="file"
                    className="hidden"
                    disabled={addAttachmentMutation.isPending}
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (!file) return;
                      setAttachmentError(null);
                      try {
                        await addAttachmentMutation.mutateAsync({ id: ticket.id, file });
                        setNotification({ variant: 'success', message: `Uploaded "${file.name}".` });
                      } catch (err) {
                        setAttachmentError(extractErrorMessage(err));
                      }
                    }}
                  />
                </label>
              )}
            </div>

            {attachmentError && <Alert variant="error">{attachmentError}</Alert>}

            {(attachmentsQuery.data || []).length === 0 ? (
              <p className="text-xs text-slate-500">No attachments uploaded.</p>
            ) : (
              <div className="space-y-2">
                {(attachmentsQuery.data || []).map((att) => (
                  <div
                    key={att.id}
                    className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-slate-800">{att.originalFileName}</div>
                      <div className="text-[11px] text-slate-400">
                        {Math.max(1, Math.round(att.sizeBytes / 1024))} KB &bull; Uploaded by {att.uploadedByName} on {formatDateTime(att.uploadedAtUtc)}
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      leftIcon={<Download className="w-3.5 h-3.5" />}
                      onClick={() =>
                        ticketsApi.downloadAttachment(ticket.id, att.id, att.originalFileName)
                      }
                    >
                      Download
                    </Button>
                  </div>
                ))}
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

              {ticket.dueAtUtc && (
                <div>
                  <span className="text-slate-400 flex items-center gap-1.5 mb-1">
                    <Clock className="w-3.5 h-3.5" /> SLA Deadline
                  </span>
                  <div className="flex items-center gap-2">
                    <span className={cn('font-medium', ticket.isOverdue ? 'text-rose-600' : 'text-slate-800')}>
                      {formatDateTime(ticket.dueAtUtc)}
                    </span>
                    {ticket.isOverdue && (
                      <Badge variant="danger" size="sm">Overdue</Badge>
                    )}
                  </div>
                </div>
              )}

              {ticket.supportsScheduledVisit && (
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-slate-400 flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5" /> Scheduled Visit
                    </span>
                    {canWork && (
                      <button
                        type="button"
                        onClick={() => {
                          setModalError(null);
                          setVisitInput(
                            ticket.scheduledVisitDateUtc
                              ? new Date(ticket.scheduledVisitDateUtc).toISOString().slice(0, 16)
                              : ''
                          );
                          setActiveModal('visit');
                        }}
                        className="text-[11px] font-medium text-blue-600 hover:underline"
                      >
                        {ticket.scheduledVisitDateUtc ? 'Change' : 'Schedule'}
                      </button>
                    )}
                  </div>
                  <span className="font-medium text-slate-800">
                    {ticket.scheduledVisitDateUtc ? (
                      formatDateTime(ticket.scheduledVisitDateUtc)
                    ) : (
                      <span className="text-slate-400 italic">Not scheduled</span>
                    )}
                  </span>
                </div>
              )}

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

            {/* Workflow Actions */}
            <div className="pt-4 border-t border-slate-100 space-y-2">
              <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
                Workflow Actions
              </span>

              <div className="space-y-1.5">
                {canApproveOrReject && (
                  <div className="grid grid-cols-2 gap-1.5">
                    <Button
                      variant="primary"
                      size="sm"
                      data-testid="approve-ticket-btn"
                      className="w-full text-xs"
                      leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
                      disabled={approveMutation.isPending}
                      onClick={() =>
                        runAction(
                          () => approveMutation.mutateAsync(ticket.id),
                          'Ticket approved and moved to In Progress.'
                        )
                      }
                    >
                      Approve
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      data-testid="reject-ticket-btn"
                      className="w-full text-xs text-rose-600 border-rose-200 hover:bg-rose-50"
                      onClick={() => {
                        setModalError(null);
                        setReasonInput('');
                        setActiveModal('reject');
                      }}
                    >
                      Reject
                    </Button>
                  </div>
                )}

                {canWork && (ticket.status === 'New' || ticket.status === 'Reopened') && (
                  <Button
                    variant="primary"
                    size="sm"
                    data-testid="start-work-btn"
                    className="w-full text-xs"
                    disabled={changeStatusMutation.isPending}
                    onClick={() => handleQuickStatus('InProgress')}
                  >
                    Start Work (In Progress)
                  </Button>
                )}

                {canWork && ticket.status === 'Blocked' && ticket.blockingReason !== 'WaitingForApproval' && (
                  <Button
                    variant="primary"
                    size="sm"
                    data-testid="unblock-resume-btn"
                    className="w-full text-xs"
                    disabled={changeStatusMutation.isPending}
                    onClick={() => handleQuickStatus('InProgress')}
                  >
                    Unblock &amp; Resume Work
                  </Button>
                )}

                {canWork && ticket.status === 'InProgress' && (
                  <div className="grid grid-cols-2 gap-1.5">
                    <Button
                      variant="primary"
                      size="sm"
                      data-testid="resolve-ticket-btn"
                      className="w-full text-xs"
                      disabled={changeStatusMutation.isPending}
                      onClick={() => handleQuickStatus('Resolved')}
                    >
                      Resolve
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      data-testid="block-ticket-btn"
                      className="w-full text-xs"
                      onClick={() => {
                        setModalError(null);
                        setBlockingReason('WaitingForInformation');
                        setBlockingNote('');
                        setActiveModal('block');
                      }}
                    >
                      Block
                    </Button>
                  </div>
                )}

                {canReopen && (
                  <Button
                    variant="outline"
                    size="sm"
                    data-testid="reopen-ticket-btn"
                    className="w-full text-xs text-orange-600 border-orange-200 hover:bg-orange-50"
                    onClick={() => {
                      setModalError(null);
                      setReasonInput('');
                      setActiveModal('reopen');
                    }}
                  >
                    Reopen Ticket
                  </Button>
                )}

                {canWork && (
                  <div className="grid grid-cols-2 gap-1.5">
                    <Button
                      variant="outline"
                      size="sm"
                      data-testid="priority-btn"
                      className="w-full text-xs"
                      onClick={() => {
                        setModalError(null);
                        setNewPriority(ticket.priority);
                        setReasonInput('');
                        setActiveModal('priority');
                      }}
                    >
                      Priority
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      data-testid="category-btn"
                      className="w-full text-xs"
                      onClick={() => {
                        setModalError(null);
                        setNewCategoryId(String(ticket.categoryId));
                        setNewSubCategoryId(String(ticket.subCategoryId));
                        setActiveModal('category');
                      }}
                    >
                      Category
                    </Button>
                  </div>
                )}

                {canEditDetails && (
                  <Button
                    variant="outline"
                    size="sm"
                    data-testid="edit-details-btn"
                    className="w-full text-xs"
                    onClick={() => {
                      setModalError(null);
                      setEditTitle(ticket.title);
                      setEditDescription(ticket.description);
                      setActiveModal('editDetails');
                    }}
                  >
                    Edit Details
                  </Button>
                )}

                {isAdminView && !isArchived && (
                  <>
                    <Button
                      variant="outline"
                      size="sm"
                      data-testid="assign-ticket-btn"
                      className="w-full text-xs"
                      onClick={() => setIsAssignModalOpen(true)}
                      leftIcon={<UserCheck className="w-3.5 h-3.5" />}
                    >
                      {ticket.assignedUserId ? 'Reassign' : 'Assign'}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      data-testid="archive-ticket-btn"
                      className="w-full text-xs text-rose-600 hover:text-rose-700 hover:bg-rose-50"
                      onClick={() => {
                        setModalError(null);
                        setReasonInput('');
                        setActiveModal('archive');
                      }}
                    >
                      Archive Ticket
                    </Button>
                  </>
                )}

                {isAdminView && isArchived && (
                  <Button
                    variant="outline"
                    size="sm"
                    data-testid="restore-ticket-btn"
                    className="w-full text-xs"
                    disabled={restoreMutation.isPending}
                    onClick={() =>
                      runAction(() => restoreMutation.mutateAsync(ticket.id), 'Ticket restored.')
                    }
                  >
                    Restore Ticket
                  </Button>
                )}
              </div>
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

      {/* Edit Details Modal */}
      <Modal
        isOpen={activeModal === 'editDetails'}
        onClose={() => setActiveModal(null)}
        title="Edit Ticket Details"
      >
        <div className="space-y-4">
          {modalError && <Alert variant="error">{modalError}</Alert>}
          <Input
            label="Title"
            value={editTitle}
            onChange={(e) => setEditTitle(e.target.value)}
            maxLength={200}
            required
          />
          <Textarea
            label="Description"
            value={editDescription}
            onChange={(e) => setEditDescription(e.target.value)}
            rows={5}
            maxLength={10000}
            required
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setActiveModal(null)}>
              Cancel
            </Button>
            <Button
              isLoading={updateDetailsMutation.isPending}
              onClick={() =>
                runAction(
                  () =>
                    updateDetailsMutation.mutateAsync({
                      id: ticket.id,
                      payload: { title: editTitle.trim(), description: editDescription.trim() },
                    }),
                  'Ticket details updated.'
                )
              }
            >
              Save
            </Button>
          </div>
        </div>
      </Modal>

      {/* Change Priority Modal */}
      <Modal
        isOpen={activeModal === 'priority'}
        onClose={() => setActiveModal(null)}
        title="Change Ticket Priority"
      >
        <div className="space-y-4">
          {modalError && <Alert variant="error">{modalError}</Alert>}
          <Select
            label="New Priority"
            value={newPriority}
            onChange={(e) => setNewPriority(e.target.value as TicketPriority)}
            options={[
              { value: 'Critical', label: 'Critical' },
              { value: 'High', label: 'High' },
              { value: 'Medium', label: 'Medium' },
              { value: 'Low', label: 'Low' },
            ]}
          />
          <Textarea
            label="Reason (Required)"
            placeholder="Explain why priority is being changed..."
            value={reasonInput}
            onChange={(e) => setReasonInput(e.target.value)}
            rows={3}
            required
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setActiveModal(null)}>
              Cancel
            </Button>
            <Button
              isLoading={changePriorityMutation.isPending}
              onClick={() => {
                if (!reasonInput.trim()) {
                  setModalError('A reason is required to change priority.');
                  return;
                }
                runAction(
                  () =>
                    changePriorityMutation.mutateAsync({
                      id: ticket.id,
                      payload: { priority: newPriority, reason: reasonInput.trim() },
                    }),
                  'Ticket priority updated.'
                );
              }}
            >
              Update Priority
            </Button>
          </div>
        </div>
      </Modal>

      {/* Change Category Modal */}
      <Modal
        isOpen={activeModal === 'category'}
        onClose={() => setActiveModal(null)}
        title="Change Category & Subcategory"
      >
        <div className="space-y-4">
          {modalError && <Alert variant="error">{modalError}</Alert>}
          <Select
            label="Category"
            value={newCategoryId}
            onChange={(e) => {
              const cid = e.target.value;
              setNewCategoryId(cid);
              const cat = activeCategories.find((c) => String(c.id) === cid);
              setNewSubCategoryId(cat?.subcategories[0] ? String(cat.subcategories[0].id) : '');
            }}
            options={activeCategories.map((c) => ({ value: String(c.id), label: c.name }))}
          />
          <Select
            label="Subcategory"
            value={newSubCategoryId}
            onChange={(e) => setNewSubCategoryId(e.target.value)}
            options={(
              activeCategories.find((c) => String(c.id) === newCategoryId)?.subcategories || []
            ).map((s) => ({ value: String(s.id), label: `${s.name} (${s.defaultPriority})` }))}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setActiveModal(null)}>
              Cancel
            </Button>
            <Button
              isLoading={changeCategoryMutation.isPending}
              onClick={() =>
                runAction(
                  async () => {
                    await changeCategoryMutation.mutateAsync({
                      id: ticket.id,
                      payload: {
                        categoryId: Number(newCategoryId),
                        subCategoryId: Number(newSubCategoryId),
                      },
                    });
                    if (user?.role === 'Assignee' && ticket.createdByUserId !== user.id) {
                      navigate('/assigned', { replace: true });
                    }
                  },
                  'Ticket category updated.'
                )
              }
            >
              Update Category
            </Button>
          </div>
        </div>
      </Modal>

      {/* Block Ticket Modal */}
      <Modal
        isOpen={activeModal === 'block'}
        onClose={() => setActiveModal(null)}
        title="Block Ticket"
      >
        <div className="space-y-4">
          {modalError && <Alert variant="error">{modalError}</Alert>}
          <Select
            label="Blocking Reason"
            value={blockingReason}
            onChange={(e) => setBlockingReason(e.target.value as BlockingReason)}
            options={[
              { value: 'WaitingForInformation', label: 'Waiting for Information' },
              { value: 'WaitingForApproval', label: 'Waiting for Approval' },
              { value: 'WaitingForThirdParty', label: 'Waiting for Third Party' },
            ]}
          />
          <Textarea
            label="Blocking Note (Optional)"
            placeholder="Additional context..."
            value={blockingNote}
            onChange={(e) => setBlockingNote(e.target.value)}
            rows={3}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setActiveModal(null)}>
              Cancel
            </Button>
            <Button
              isLoading={changeStatusMutation.isPending}
              onClick={() =>
                runAction(
                  () =>
                    changeStatusMutation.mutateAsync({
                      id: ticket.id,
                      payload: {
                        status: 'Blocked',
                        blockingReason,
                        blockingNote: blockingNote.trim() || null,
                      },
                    }),
                  'Ticket marked as Blocked.'
                )
              }
            >
              Confirm Block
            </Button>
          </div>
        </div>
      </Modal>

      {/* Reopen Modal */}
      <Modal
        isOpen={activeModal === 'reopen'}
        onClose={() => setActiveModal(null)}
        title="Reopen Resolved Ticket"
      >
        <div className="space-y-4">
          {modalError && <Alert variant="error">{modalError}</Alert>}
          <Textarea
            label="Reason (Required)"
            placeholder="Why does this ticket need to be reopened?"
            value={reasonInput}
            onChange={(e) => setReasonInput(e.target.value)}
            rows={3}
            required
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setActiveModal(null)}>
              Cancel
            </Button>
            <Button
              isLoading={changeStatusMutation.isPending}
              onClick={() => {
                if (!reasonInput.trim()) {
                  setModalError('A reason is required to reopen a ticket.');
                  return;
                }
                runAction(
                  () =>
                    changeStatusMutation.mutateAsync({
                      id: ticket.id,
                      payload: { status: 'Reopened', reason: reasonInput.trim() },
                    }),
                  'Ticket reopened.'
                );
              }}
            >
              Reopen
            </Button>
          </div>
        </div>
      </Modal>

      {/* Reject Approval Modal */}
      <Modal
        isOpen={activeModal === 'reject'}
        onClose={() => setActiveModal(null)}
        title="Reject Approval"
      >
        <div className="space-y-4">
          {modalError && <Alert variant="error">{modalError}</Alert>}
          <Textarea
            label="Rejection Reason (Required)"
            placeholder="Explain why approval was rejected..."
            value={reasonInput}
            onChange={(e) => setReasonInput(e.target.value)}
            rows={3}
            required
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setActiveModal(null)}>
              Cancel
            </Button>
            <Button
              isLoading={rejectMutation.isPending}
              onClick={() => {
                if (!reasonInput.trim()) {
                  setModalError('A rejection reason is required.');
                  return;
                }
                runAction(
                  () =>
                    rejectMutation.mutateAsync({
                      id: ticket.id,
                      reason: reasonInput.trim(),
                    }),
                  'Approval rejected and ticket returned to In Progress.'
                );
              }}
            >
              Reject &amp; Return to In Progress
            </Button>
          </div>
        </div>
      </Modal>

      {/* Scheduled Visit Modal */}
      <Modal
        isOpen={activeModal === 'visit'}
        onClose={() => setActiveModal(null)}
        title="Schedule Visit Date"
      >
        <div className="space-y-4">
          {modalError && <Alert variant="error">{modalError}</Alert>}
          <Input
            label="Scheduled Visit Date & Time"
            type="datetime-local"
            value={visitInput}
            onChange={(e) => setVisitInput(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setActiveModal(null)}>
              Cancel
            </Button>
            {ticket.scheduledVisitDateUtc && (
              <Button
                variant="ghost"
                onClick={() =>
                  runAction(
                    () =>
                      visitMutation.mutateAsync({
                        id: ticket.id,
                        scheduledVisitDateUtc: null,
                      }),
                    'Scheduled visit cleared.'
                  )
                }
              >
                Clear
              </Button>
            )}
            <Button
              isLoading={visitMutation.isPending}
              onClick={() => {
                if (!visitInput) {
                  setModalError('Select a valid date and time.');
                  return;
                }
                runAction(
                  () =>
                    visitMutation.mutateAsync({
                      id: ticket.id,
                      scheduledVisitDateUtc: new Date(visitInput).toISOString(),
                    }),
                  'Scheduled visit updated.'
                );
              }}
            >
              Save Visit Date
            </Button>
          </div>
        </div>
      </Modal>

      {/* Archive Modal */}
      <Modal
        isOpen={activeModal === 'archive'}
        onClose={() => setActiveModal(null)}
        title="Archive Ticket"
      >
        <div className="space-y-4">
          {modalError && <Alert variant="error">{modalError}</Alert>}
          <Textarea
            label="Reason (Optional)"
            placeholder="Optional archive reason..."
            value={reasonInput}
            onChange={(e) => setReasonInput(e.target.value)}
            rows={3}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setActiveModal(null)}>
              Cancel
            </Button>
            <Button
              isLoading={archiveMutation.isPending}
              onClick={() =>
                runAction(
                  () =>
                    archiveMutation.mutateAsync({
                      id: ticket.id,
                      payload: { reason: reasonInput.trim() || null },
                    }),
                  'Ticket archived.'
                )
              }
            >
              Confirm Archive
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default TicketDetailPage;
