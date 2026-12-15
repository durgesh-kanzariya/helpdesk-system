import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert } from '../../common/Alert';
import { Button } from '../../common/Button';
import { Input } from '../../common/Input';
import { Modal } from '../../common/Modal';
import { Select } from '../../common/Select';
import { Textarea } from '../../common/Textarea';
import { AssignTicketModal } from '../AssignTicketModal';
import { useCatalogTree } from '../../../hooks/useCatalog';
import { useAuth } from '../../../hooks/useAuth';
import {
  useArchiveTicket,
  useChangeCategory,
  useChangePriority,
  useChangeStatus,
  useRejectApproval,
  useSetScheduledVisit,
  useUpdateDetails,
} from '../../../hooks/useTickets';
import { BlockingReason, TicketPriority, TicketResponse } from '../../../types';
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
  const navigate = useNavigate();
  const { user } = useAuth();
  const { data: catalogTree } = useCatalogTree();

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

  const updateDetailsMutation = useUpdateDetails();
  const changePriorityMutation = useChangePriority();
  const changeCategoryMutation = useChangeCategory();
  const changeStatusMutation = useChangeStatus();
  const rejectMutation = useRejectApproval();
  const visitMutation = useSetScheduledVisit();
  const archiveMutation = useArchiveTicket();

  useEffect(() => {
    setModalError(null);
    if (activeModal === 'editDetails') {
      setEditTitle(ticket.title);
      setEditDescription(ticket.description);
    } else if (activeModal === 'priority') {
      setNewPriority(ticket.priority);
      setReasonInput('');
    } else if (activeModal === 'category') {
      setNewCategoryId(String(ticket.categoryId));
      setNewSubCategoryId(String(ticket.subCategoryId));
    } else if (activeModal === 'block') {
      setBlockingReason('WaitingForInformation');
      setBlockingNote('');
    } else if (activeModal === 'reopen' || activeModal === 'reject' || activeModal === 'archive') {
      setReasonInput('');
    } else if (activeModal === 'visit') {
      setVisitInput(
        ticket.scheduledVisitDateUtc
          ? new Date(ticket.scheduledVisitDateUtc).toISOString().slice(0, 16)
          : ''
      );
    }
  }, [activeModal, ticket]);

  const activeCategories = (catalogTree || [])
    .filter((c) => c.isActive)
    .map((c) => ({ ...c, subcategories: c.subcategories.filter((s) => s.isActive) }))
    .filter((c) => c.subcategories.length > 0);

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

      {/* Edit Details Modal */}
      <Modal
        isOpen={activeModal === 'editDetails'}
        onClose={onCloseModal}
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
            <Button variant="outline" onClick={onCloseModal}>
              Cancel
            </Button>
            <Button
              isLoading={updateDetailsMutation.isPending}
              onClick={() =>
                runModalAction(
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
        onClose={onCloseModal}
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
            <Button variant="outline" onClick={onCloseModal}>
              Cancel
            </Button>
            <Button
              isLoading={changePriorityMutation.isPending}
              onClick={() => {
                if (!reasonInput.trim()) {
                  setModalError('A reason is required to change priority.');
                  return;
                }
                runModalAction(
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
        onClose={onCloseModal}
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
            <Button variant="outline" onClick={onCloseModal}>
              Cancel
            </Button>
            <Button
              isLoading={changeCategoryMutation.isPending}
              onClick={() =>
                runModalAction(async () => {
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
                }, 'Ticket category updated.')
              }
            >
              Update Category
            </Button>
          </div>
        </div>
      </Modal>

      {/* Block Ticket Modal */}
      <Modal isOpen={activeModal === 'block'} onClose={onCloseModal} title="Block Ticket">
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
            <Button variant="outline" onClick={onCloseModal}>
              Cancel
            </Button>
            <Button
              isLoading={changeStatusMutation.isPending}
              onClick={() =>
                runModalAction(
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
        onClose={onCloseModal}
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
            <Button variant="outline" onClick={onCloseModal}>
              Cancel
            </Button>
            <Button
              isLoading={changeStatusMutation.isPending}
              onClick={() => {
                if (!reasonInput.trim()) {
                  setModalError('A reason is required to reopen a ticket.');
                  return;
                }
                runModalAction(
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
      <Modal isOpen={activeModal === 'reject'} onClose={onCloseModal} title="Reject Approval">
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
            <Button variant="outline" onClick={onCloseModal}>
              Cancel
            </Button>
            <Button
              isLoading={rejectMutation.isPending}
              onClick={() => {
                if (!reasonInput.trim()) {
                  setModalError('A rejection reason is required.');
                  return;
                }
                runModalAction(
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
      <Modal isOpen={activeModal === 'visit'} onClose={onCloseModal} title="Schedule Visit Date">
        <div className="space-y-4">
          {modalError && <Alert variant="error">{modalError}</Alert>}
          <Input
            label="Scheduled Visit Date & Time"
            type="datetime-local"
            value={visitInput}
            onChange={(e) => setVisitInput(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onCloseModal}>
              Cancel
            </Button>
            {ticket.scheduledVisitDateUtc && (
              <Button
                variant="ghost"
                onClick={() =>
                  runModalAction(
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
                runModalAction(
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
      <Modal isOpen={activeModal === 'archive'} onClose={onCloseModal} title="Archive Ticket">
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
            <Button variant="outline" onClick={onCloseModal}>
              Cancel
            </Button>
            <Button
              isLoading={archiveMutation.isPending}
              onClick={() =>
                runModalAction(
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
    </>
  );
};
