import React from 'react';
import { CheckCircle2, UserCheck } from 'lucide-react';
import { Button } from '../../common/Button';
import { TicketResponse, TicketStatus } from '../../../types';
import { TicketActionModalType } from './TicketActionModals';

interface TicketActionsPanelProps {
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
  onQuickStatus: (status: TicketStatus) => void;
  onApprove: () => void;
  onRestore: () => void;
  onOpenAssign: () => void;
  onOpenModal: (modal: TicketActionModalType) => void;
}

export const TicketActionsPanel: React.FC<TicketActionsPanelProps> = ({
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
  onQuickStatus,
  onApprove,
  onRestore,
  onOpenAssign,
  onOpenModal,
}) => (
  <div className="pt-4 border-t border-slate-100 space-y-2.5">
    <span className="text-sm font-semibold text-slate-700 block">Actions</span>

    <div className="space-y-2">
      {canApproveOrReject && (
        <div className="grid grid-cols-2 gap-2">
          <Button variant="primary" size="sm" data-testid="approve-ticket-btn" className="w-full" leftIcon={<CheckCircle2 className="w-4 h-4" />} disabled={isApprovePending} onClick={onApprove}>
            Approve
          </Button>
          <Button variant="outline" size="sm" data-testid="reject-ticket-btn" className="w-full text-rose-600 border-rose-200 hover:bg-rose-50" onClick={() => onOpenModal('reject')}>
            Reject
          </Button>
        </div>
      )}

      {canWork && (ticket.status === 'New' || ticket.status === 'Reopened') && (
        <Button variant="primary" size="sm" data-testid="start-work-btn" className="w-full" disabled={isStatusPending} onClick={() => onQuickStatus('InProgress')}>
          Start Work
        </Button>
      )}

      {canWork && ticket.status === 'Blocked' && ticket.blockingReason !== 'WaitingForApproval' && (
        <Button variant="primary" size="sm" data-testid="unblock-resume-btn" className="w-full" disabled={isStatusPending} onClick={() => onQuickStatus('InProgress')}>
          Unblock &amp; Resume
        </Button>
      )}

      {canWork && ticket.status === 'InProgress' && (
        <div className="grid grid-cols-2 gap-2">
          <Button variant="primary" size="sm" data-testid="resolve-ticket-btn" className="w-full" disabled={isStatusPending} onClick={() => onQuickStatus('Resolved')}>
            Resolve
          </Button>
          <Button variant="outline" size="sm" data-testid="block-ticket-btn" className="w-full" onClick={() => onOpenModal('block')}>
            Block
          </Button>
        </div>
      )}

      {canReopen && (
        <Button variant="outline" size="sm" data-testid="reopen-ticket-btn" className="w-full text-orange-600 border-orange-200 hover:bg-orange-50" onClick={() => onOpenModal('reopen')}>
          Reopen Ticket
        </Button>
      )}

      {canWork && (
        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" size="sm" data-testid="priority-btn" className="w-full" onClick={() => onOpenModal('priority')}>Priority</Button>
          <Button variant="outline" size="sm" data-testid="category-btn" className="w-full" onClick={() => onOpenModal('category')}>Category</Button>
        </div>
      )}

      {canEditDetails && (
        <Button variant="outline" size="sm" data-testid="edit-details-btn" className="w-full" onClick={() => onOpenModal('editDetails')}>
          Edit Details
        </Button>
      )}

      {isAdminView && !isArchived && (
        <>
          <Button variant="outline" size="sm" data-testid="assign-ticket-btn" className="w-full" onClick={onOpenAssign} leftIcon={<UserCheck className="w-4 h-4" />}>
            {ticket.assignedUserId ? 'Reassign' : 'Assign'}
          </Button>
          <Button variant="ghost" size="sm" data-testid="archive-ticket-btn" className="w-full text-rose-600 hover:text-rose-700 hover:bg-rose-50" onClick={() => onOpenModal('archive')}>
            Archive Ticket
          </Button>
        </>
      )}

      {isAdminView && isArchived && (
        <Button variant="outline" size="sm" data-testid="restore-ticket-btn" className="w-full" disabled={isRestorePending} onClick={onRestore}>
          Restore Ticket
        </Button>
      )}
    </div>
  </div>
);
