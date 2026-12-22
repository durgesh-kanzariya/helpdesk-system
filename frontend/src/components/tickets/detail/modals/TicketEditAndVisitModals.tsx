import React, { useEffect, useState } from 'react';
import { Alert } from '../../../common/Alert';
import { Button } from '../../../common/Button';
import { Input } from '../../../common/Input';
import { Modal } from '../../../common/Modal';
import { Textarea } from '../../../common/Textarea';
import { useSetScheduledVisit, useUpdateDetails } from '../../../../hooks/useTickets';
import { TicketResponse } from '../../../../types';

interface TicketEditAndVisitModalsProps {
  ticket: TicketResponse;
  activeModal: 'editDetails' | 'visit' | null;
  modalError: string | null;
  onSetError: (msg: string | null) => void;
  onClose: () => void;
  onRunAction: (fn: () => Promise<void>, successMessage: string) => Promise<void>;
}

export const TicketEditAndVisitModals: React.FC<TicketEditAndVisitModalsProps> = ({
  ticket,
  activeModal,
  modalError,
  onSetError,
  onClose,
  onRunAction,
}) => {
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [visitInput, setVisitInput] = useState('');

  const updateDetailsMutation = useUpdateDetails();
  const visitMutation = useSetScheduledVisit();

  useEffect(() => {
    if (activeModal === 'editDetails') {
      setEditTitle(ticket.title);
      setEditDescription(ticket.description);
    } else if (activeModal === 'visit') {
      setVisitInput(
        ticket.scheduledVisitDateUtc
          ? new Date(ticket.scheduledVisitDateUtc).toISOString().slice(0, 16)
          : ''
      );
    }
  }, [activeModal, ticket]);

  return (
    <>
      <Modal isOpen={activeModal === 'editDetails'} onClose={onClose} title="Edit Ticket Details">
        <div className="space-y-4">
          {modalError && <Alert variant="error">{modalError}</Alert>}
          <Input label="Title" value={editTitle} onChange={(e) => setEditTitle(e.target.value)} maxLength={200} required />
          <Textarea label="Description" value={editDescription} onChange={(e) => setEditDescription(e.target.value)} rows={5} maxLength={10000} required />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>Cancel</Button>
            <Button
              isLoading={updateDetailsMutation.isPending}
              onClick={() =>
                onRunAction(
                  () => updateDetailsMutation.mutateAsync({ id: ticket.id, payload: { title: editTitle.trim(), description: editDescription.trim() } }),
                  'Ticket details updated.'
                )
              }
            >
              Save
            </Button>
          </div>
        </div>
      </Modal>

      <Modal isOpen={activeModal === 'visit'} onClose={onClose} title="Schedule Visit Date">
        <div className="space-y-4">
          {modalError && <Alert variant="error">{modalError}</Alert>}
          <Input label="Scheduled Visit Date & Time" type="datetime-local" value={visitInput} onChange={(e) => setVisitInput(e.target.value)} />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>Cancel</Button>
            {ticket.scheduledVisitDateUtc && (
              <Button
                variant="ghost"
                onClick={() => onRunAction(() => visitMutation.mutateAsync({ id: ticket.id, scheduledVisitDateUtc: null }), 'Scheduled visit cleared.')}
              >
                Clear
              </Button>
            )}
            <Button
              isLoading={visitMutation.isPending}
              onClick={() => {
                if (!visitInput) {
                  onSetError('Select a valid date and time.');
                  return;
                }
                onRunAction(
                  () => visitMutation.mutateAsync({ id: ticket.id, scheduledVisitDateUtc: new Date(visitInput).toISOString() }),
                  'Scheduled visit updated.'
                );
              }}
            >
              Save Visit Date
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
};
