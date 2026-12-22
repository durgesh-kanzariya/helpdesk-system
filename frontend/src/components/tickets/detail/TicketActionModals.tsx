import React, { useEffect, useState } from 'react';
import { AssignTicketModal } from '../AssignTicketModal';
import { ReasonActionModal } from './modals/ReasonActionModal';
import { TicketEditAndVisitModals } from './modals/TicketEditAndVisitModals';
import { TicketWorkflowModals } from './modals/TicketWorkflowModals';
import { useArchiveTicket, useChangeStatus, useRejectApproval } from '../../../hooks/useTickets';
import { TicketResponse } from '../../../types';
import { extractErrorMessage } from '../../../utils/errorExtractor';

export type TicketActionModalType =
  | null
  | 'editDetails'
  | 'priority'
  | 'category'
  | 'block'
  | 'reopen'
  | 'reject'
  | 'visit'
  | 'archive';

interface TicketActionModalsProps {
  ticket: TicketResponse;
  isAdminView: boolean;
  isAssignModalOpen: boolean;
  onCloseAssignModal: () => void;
  activeModal: TicketActionModalType;
  onCloseModal: () => void;
  onNotify: (variant: 'success' | 'error', message: string) => void;
}

export const TicketActionModals: React.FC<TicketActionModalsProps> = ({
  ticket,
  isAdminView,
  isAssignModalOpen,
  onCloseAssignModal,
  activeModal,
  onCloseModal,
  onNotify,
}) => {
  const [modalError, setModalError] = useState<string | null>(null);
  const changeStatusMutation = useChangeStatus();
  const rejectMutation = useRejectApproval();
  const archiveMutation = useArchiveTicket();

  useEffect(() => {
    setModalError(null);
  }, [activeModal]);

  const runModalAction = async (fn: () => Promise<void>, successMessage: string) => {
    setModalError(null);
    try {
      await fn();
      onCloseModal();
      onNotify('success', successMessage);
    } catch (err) {
      setModalError(extractErrorMessage(err));
    }
  };

  return (
    <>
      {isAdminView && (
        <AssignTicketModal
          isOpen={isAssignModalOpen}
          onClose={onCloseAssignModal}
          ticket={ticket}
          onSuccess={(msg) => onNotify('success', msg)}
        />
      )}

      <TicketEditAndVisitModals
        ticket={ticket}
        activeModal={activeModal === 'editDetails' || activeModal === 'visit' ? activeModal : null}
        modalError={modalError}
        onSetError={setModalError}
        onClose={onCloseModal}
        onRunAction={runModalAction}
      />

      <TicketWorkflowModals
        ticket={ticket}
        activeModal={activeModal === 'priority' || activeModal === 'category' || activeModal === 'block' ? activeModal : null}
        modalError={modalError}
        onSetError={setModalError}
        onClose={onCloseModal}
        onRunAction={runModalAction}
      />

      <ReasonActionModal
        isOpen={activeModal === 'reopen'}
        title="Reopen Resolved Ticket"
        label="Reason (Required)"
        placeholder="Why does this ticket need to be reopened?"
        confirmLabel="Reopen"
        required
        requiredError="A reason is required to reopen a ticket."
        isLoading={changeStatusMutation.isPending}
        error={modalError}
        onClose={onCloseModal}
        onConfirm={(reason) =>
          runModalAction(
            () => changeStatusMutation.mutateAsync({ id: ticket.id, payload: { status: 'Reopened', reason } }),
            'Ticket reopened.'
          )
        }
      />

      <ReasonActionModal
        isOpen={activeModal === 'reject'}
        title="Reject Approval"
        label="Rejection Reason (Required)"
        placeholder="Explain why approval was rejected..."
        confirmLabel="Reject & Return to In Progress"
        required
        requiredError="A rejection reason is required."
        isLoading={rejectMutation.isPending}
        error={modalError}
        onClose={onCloseModal}
        onConfirm={(reason) =>
          runModalAction(
            () => rejectMutation.mutateAsync({ id: ticket.id, reason }),
            'Approval rejected and ticket returned to In Progress.'
          )
        }
      />

      <ReasonActionModal
        isOpen={activeModal === 'archive'}
        title="Archive Ticket"
        label="Reason (Optional)"
        placeholder="Optional archive reason..."
        confirmLabel="Confirm Archive"
        isLoading={archiveMutation.isPending}
        error={modalError}
        onClose={onCloseModal}
        onConfirm={(reason) =>
          runModalAction(
            () => archiveMutation.mutateAsync({ id: ticket.id, payload: { reason: reason || null } }),
            'Ticket archived.'
          )
        }
      />
    </>
  );
};
