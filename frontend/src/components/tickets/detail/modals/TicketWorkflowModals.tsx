import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert } from '../../../common/Alert';
import { Button } from '../../../common/Button';
import { Modal } from '../../../common/Modal';
import { Select } from '../../../common/Select';
import { Textarea } from '../../../common/Textarea';
import { useAuth } from '../../../../hooks/useAuth';
import { useCatalogTree } from '../../../../hooks/useCatalog';
import { useChangeCategory, useChangePriority, useChangeStatus } from '../../../../hooks/useTickets';
import { BlockingReason, TicketPriority, TicketResponse } from '../../../../types';

interface TicketWorkflowModalsProps {
  ticket: TicketResponse;
  activeModal: 'priority' | 'category' | 'block' | null;
  modalError: string | null;
  onSetError: (msg: string | null) => void;
  onClose: () => void;
  onRunAction: (fn: () => Promise<void>, successMessage: string) => Promise<void>;
}

export const TicketWorkflowModals: React.FC<TicketWorkflowModalsProps> = ({
  ticket,
  activeModal,
  modalError,
  onSetError,
  onClose,
  onRunAction,
}) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { data: catalogTree } = useCatalogTree();

  const [newPriority, setNewPriority] = useState<TicketPriority>('Medium');
  const [reasonInput, setReasonInput] = useState('');
  const [blockingReason, setBlockingReason] = useState<BlockingReason>('WaitingForInformation');
  const [blockingNote, setBlockingNote] = useState('');
  const [newCategoryId, setNewCategoryId] = useState('');
  const [newSubCategoryId, setNewSubCategoryId] = useState('');

  const changePriorityMutation = useChangePriority();
  const changeCategoryMutation = useChangeCategory();
  const changeStatusMutation = useChangeStatus();

  useEffect(() => {
    if (activeModal === 'priority') {
      setNewPriority(ticket.priority);
      setReasonInput('');
    } else if (activeModal === 'category') {
      setNewCategoryId(String(ticket.categoryId));
      setNewSubCategoryId(String(ticket.subCategoryId));
    } else if (activeModal === 'block') {
      setBlockingReason('WaitingForInformation');
      setBlockingNote('');
    }
  }, [activeModal, ticket]);

  const activeCategories = (catalogTree || [])
    .filter((c) => c.isActive)
    .map((c) => ({ ...c, subcategories: c.subcategories.filter((s) => s.isActive) }))
    .filter((c) => c.subcategories.length > 0);

  return (
    <>
      <Modal isOpen={activeModal === 'priority'} onClose={onClose} title="Change Ticket Priority">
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
          <Textarea label="Reason (Required)" placeholder="Explain why priority is being changed..." value={reasonInput} onChange={(e) => setReasonInput(e.target.value)} rows={3} required />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>Cancel</Button>
            <Button
              isLoading={changePriorityMutation.isPending}
              onClick={() => {
                if (!reasonInput.trim()) {
                  onSetError('A reason is required to change priority.');
                  return;
                }
                onRunAction(
                  () => changePriorityMutation.mutateAsync({ id: ticket.id, payload: { priority: newPriority, reason: reasonInput.trim() } }),
                  'Ticket priority updated.'
                );
              }}
            >
              Update Priority
            </Button>
          </div>
        </div>
      </Modal>

      <Modal isOpen={activeModal === 'category'} onClose={onClose} title="Change Category & Subcategory">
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
            options={(activeCategories.find((c) => String(c.id) === newCategoryId)?.subcategories || []).map((s) => ({
              value: String(s.id),
              label: `${s.name} (${s.defaultPriority})`,
            }))}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>Cancel</Button>
            <Button
              isLoading={changeCategoryMutation.isPending}
              onClick={() =>
                onRunAction(async () => {
                  await changeCategoryMutation.mutateAsync({
                    id: ticket.id,
                    payload: { categoryId: Number(newCategoryId), subCategoryId: Number(newSubCategoryId) },
                  });
                  if (user?.role === 'Assignee' && ticket.createdByUserId !== user.id) {
                    navigate('/assigned', { replace: true });
                  }
                }, 'Ticket category updated.')
              }
            >
              Update Category
            </Button>
          </div>
        </div>
      </Modal>

      <Modal isOpen={activeModal === 'block'} onClose={onClose} title="Block Ticket">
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
          <Textarea label="Blocking Note (Optional)" placeholder="Additional context..." value={blockingNote} onChange={(e) => setBlockingNote(e.target.value)} rows={3} />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>Cancel</Button>
            <Button
              isLoading={changeStatusMutation.isPending}
              onClick={() =>
                onRunAction(
                  () => changeStatusMutation.mutateAsync({ id: ticket.id, payload: { status: 'Blocked', blockingReason, blockingNote: blockingNote.trim() || null } }),
                  'Ticket marked as Blocked.'
                )
              }
            >
              Confirm Block
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
};
