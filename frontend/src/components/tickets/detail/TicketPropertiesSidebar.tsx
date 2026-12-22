import React from 'react';
import {
  Archive,
  Calendar,
  Clock,
  Shield,
  Tag,
  User,
} from 'lucide-react';
import { Badge } from '../../common/Badge';
import { TicketPriorityBadge } from '../TicketPriorityBadge';
import { TicketStatusBadge } from '../TicketStatusBadge';
import { TicketActionsPanel } from './TicketActionsPanel';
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
  const hasAnyAction = canApproveOrReject || canWork || canReopen || canEditDetails || isAdminView;

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <h3 className="text-base font-semibold text-slate-900">Details</h3>
          {isAdminView && (
            <span className="flex items-center gap-1 text-xs font-medium text-purple-700 bg-purple-50 px-2.5 py-0.5 rounded border border-purple-200">
              <Shield className="w-3.5 h-3.5" /> Admin
            </span>
          )}
        </div>

        <div className="space-y-4">
          <div>
            <span className="text-sm text-slate-500 block mb-1">Status</span>
            <TicketStatusBadge status={ticket.status} />
          </div>

          <div>
            <span className="text-sm text-slate-500 block mb-1">Priority</span>
            <TicketPriorityBadge priority={ticket.priority} />
          </div>

          <div>
            <span className="text-sm text-slate-500 flex items-center gap-1.5 mb-1">
              <Tag className="w-4 h-4" /> Category
            </span>
            <span className="text-base font-medium text-slate-900">
              {ticket.categoryName} &rsaquo; {ticket.subCategoryName}
            </span>
          </div>

          <div>
            <span className="text-sm text-slate-500 flex items-center gap-1.5 mb-1">
              <User className="w-4 h-4" /> Requester
            </span>
            <span className="text-base font-medium text-slate-900">{ticket.createdByName}</span>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-sm text-slate-500 flex items-center gap-1.5">
                <User className="w-4 h-4" /> Assigned To
              </span>
              {isAdminView && !ticket.archivedAtUtc && (
                <button
                  type="button"
                  onClick={onOpenAssign}
                  className="text-sm font-medium text-blue-600 hover:text-blue-700 hover:underline"
                >
                  {ticket.assignedUserId ? 'Reassign' : 'Assign'}
                </button>
              )}
            </div>
            <span className="text-base font-medium text-slate-900">
              {ticket.assignedUserName || (
                <span className="text-slate-400 italic">Unassigned</span>
              )}
            </span>
          </div>

          <div>
            <span className="text-sm text-slate-500 flex items-center gap-1.5 mb-1">
              <Calendar className="w-4 h-4" /> Created
            </span>
            <span className="text-base font-medium text-slate-900">
              {formatDate(ticket.createdAtUtc)}
            </span>
          </div>

          {ticket.dueAtUtc && (
            <div>
              <span className="text-sm text-slate-500 flex items-center gap-1.5 mb-1">
                <Clock className="w-4 h-4" /> SLA Deadline
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <span className={cn('text-base font-medium', ticket.isOverdue ? 'text-rose-600' : 'text-slate-900')}>
                  {formatDateTime(ticket.dueAtUtc)}
                </span>
                {ticket.isOverdue && <Badge variant="danger" size="sm">Overdue</Badge>}
              </div>
            </div>
          )}

          {ticket.supportsScheduledVisit && (
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-sm text-slate-500 flex items-center gap-1.5">
                  <Calendar className="w-4 h-4" /> Scheduled Visit
                </span>
                {canWork && (
                  <button
                    type="button"
                    onClick={() => onOpenModal('visit')}
                    className="text-sm font-medium text-blue-600 hover:underline"
                  >
                    {ticket.scheduledVisitDateUtc ? 'Change' : 'Schedule'}
                  </button>
                )}
              </div>
              <span className="text-base font-medium text-slate-900">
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
              <span className="text-sm text-slate-500 flex items-center gap-1.5 mb-1">
                <Archive className="w-4 h-4 text-rose-500" /> Archived
              </span>
              <span className="text-base font-medium text-rose-600">
                {formatDateTime(ticket.archivedAtUtc)}
              </span>
            </div>
          )}
        </div>

        {/* Workflow Actions */}
        {hasAnyAction && (
          <TicketActionsPanel
            ticket={ticket}
            isAdminView={isAdminView}
            isArchived={isArchived}
            canWork={canWork}
            canEditDetails={canEditDetails}
            canReopen={canReopen}
            canApproveOrReject={canApproveOrReject}
            isStatusPending={isStatusPending}
            isApprovePending={isApprovePending}
            isRestorePending={isRestorePending}
            onQuickStatus={onQuickStatus}
            onApprove={onApprove}
            onRestore={onRestore}
            onOpenAssign={onOpenAssign}
            onOpenModal={onOpenModal}
          />
        )}
      </div>
    </div>
  );
};
