import React from 'react';
import {
  Archive,
  Calendar,
  CheckCircle2,
  Clock,
  Shield,
  Tag,
  User,
  UserCheck,
} from 'lucide-react';
import { Badge } from '../../common/Badge';
import { Button } from '../../common/Button';
import { TicketPriorityBadge } from '../TicketPriorityBadge';
import { TicketStatusBadge } from '../TicketStatusBadge';
import { TicketResponse, TicketStatus } from '../../../types';
import { formatDate, formatDateTime } from '../../../utils/formatters';
import { cn } from '../../../utils/cn';
import { TicketActionModalType } from './TicketActionModals';

interface TicketPropertiesSidebarProps {
  ticket: TicketResponse;
  isAdminView: boolean;
  isArchived: boolean;
  canWork: boolean;
  canEditDetails: boolean;
  canReopen: boolean;
  canApproveOrReject: boolean;
  isStatusPending: boolean;
  isApprovePending: boolean;
  isRestorePending: boolean;
  onOpenAssign: () => void;
  onOpenModal: (modal: TicketActionModalType) => void;
  onQuickStatus: (status: TicketStatus) => void;
  onApprove: () => void;
  onRestore: () => void;
}

export const TicketPropertiesSidebar: React.FC<TicketPropertiesSidebarProps> = ({
  ticket,
  isAdminView,
  isArchived,
  canWork,
  canEditDetails,
  canReopen,
  canApproveOrReject,
  isStatusPending,
  isApprovePending,
  isRestorePending,
  onOpenAssign,
  onOpenModal,
  onQuickStatus,
  onApprove,
  onRestore,
}) => {
  return (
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
                  onClick={onOpenAssign}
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
                {ticket.isOverdue && <Badge variant="danger" size="sm">Overdue</Badge>}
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
                    onClick={() => onOpenModal('visit')}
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
                  disabled={isApprovePending}
                  onClick={onApprove}
                >
                  Approve
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  data-testid="reject-ticket-btn"
                  className="w-full text-xs text-rose-600 border-rose-200 hover:bg-rose-50"
                  onClick={() => onOpenModal('reject')}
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
                disabled={isStatusPending}
                onClick={() => onQuickStatus('InProgress')}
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
                disabled={isStatusPending}
                onClick={() => onQuickStatus('InProgress')}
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
                  disabled={isStatusPending}
                  onClick={() => onQuickStatus('Resolved')}
                >
                  Resolve
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  data-testid="block-ticket-btn"
                  className="w-full text-xs"
                  onClick={() => onOpenModal('block')}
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
                onClick={() => onOpenModal('reopen')}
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
                  onClick={() => onOpenModal('priority')}
                >
                  Priority
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  data-testid="category-btn"
                  className="w-full text-xs"
                  onClick={() => onOpenModal('category')}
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
                onClick={() => onOpenModal('editDetails')}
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
                  onClick={onOpenAssign}
                  leftIcon={<UserCheck className="w-3.5 h-3.5" />}
                >
                  {ticket.assignedUserId ? 'Reassign' : 'Assign'}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  data-testid="archive-ticket-btn"
                  className="w-full text-xs text-rose-600 hover:text-rose-700 hover:bg-rose-50"
                  onClick={() => onOpenModal('archive')}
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
                disabled={isRestorePending}
                onClick={onRestore}
              >
                Restore Ticket
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
