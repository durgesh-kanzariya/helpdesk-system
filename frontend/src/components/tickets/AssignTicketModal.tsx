import React, { useState, useEffect } from 'react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { Select, SelectOption } from '../common/Select';
import { Alert } from '../common/Alert';
import { Spinner } from '../common/Spinner';
import { useActiveEmployees } from '../../hooks/useUsers';
import { useAssignTicket } from '../../hooks/useTickets';
import { TicketResponse } from '../../types';
import { extractErrorMessage } from '../../utils/errorExtractor';
import { User, UserX, UserCheck, AlertTriangle } from 'lucide-react';

export interface AssignTicketModalProps {
  isOpen: boolean;
  onClose: () => void;
  ticket: TicketResponse;
  onSuccess?: (message: string) => void;
}

export const AssignTicketModal: React.FC<AssignTicketModalProps> = ({
  isOpen,
  onClose,
  ticket,
  onSuccess,
}) => {
  const [selectedUserId, setSelectedUserId] = useState<string>('');
  const [localError, setLocalError] = useState<string | null>(null);

  // Fetch active employees eligible for assignment (Admin self-assignment and inactive users already excluded)
  const {
    assignableEmployees,
    isLoading: isEmployeesLoading,
    isError: isEmployeesError,
    error: employeesError,
  } = useActiveEmployees();

  // Assignment mutation
  const assignMutation = useAssignTicket();

  const isAssigned = ticket.assignedUserId !== null && ticket.assignedUserId !== undefined;
  const isPending = assignMutation.isPending;

  // Reset or initialize state when modal opens
  useEffect(() => {
    if (isOpen) {
      setSelectedUserId(ticket.assignedUserId ? String(ticket.assignedUserId) : '');
      setLocalError(null);
      assignMutation.reset();
    }
  }, [isOpen, ticket.assignedUserId]);

  const employeeOptions: SelectOption[] = assignableEmployees
    .filter((emp) => {
      if (emp.id === ticket.createdByUserId) return false;
      const inMainCategory = emp.assignedCategoryIds?.includes(ticket.categoryId) ?? false;
      const inExactSubCategory = emp.assignedSubCategoryIds?.includes(ticket.subCategoryId) ?? false;
      return inMainCategory || inExactSubCategory;
    })
    .sort((a, b) => {
      const aSpec = a.assignedSubCategoryIds?.includes(ticket.subCategoryId) ? 0 : 1;
      const bSpec = b.assignedSubCategoryIds?.includes(ticket.subCategoryId) ? 0 : 1;
      return aSpec - bSpec;
    })
    .map((emp) => {
      const count = emp.openAssignedTicketsCount ?? emp.activeAssignments ?? 0;
      const isSpecialist = emp.assignedSubCategoryIds?.includes(ticket.subCategoryId) ?? false;
      return {
        value: String(emp.id),
        label: `${isSpecialist ? '★ ' : ''}${emp.name} (${emp.email})${
          isSpecialist ? ' — Subcategory specialist' : ''
        }${
          count > 0
            ? ` — ${count} open task${count === 1 ? '' : 's'}`
            : ' — Available'
        }`,
      };
    });

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedUserId) {
      setLocalError('Please select an active employee to assign this ticket.');
      return;
    }

    const targetUserId = Number(selectedUserId);
    if (!Number.isSafeInteger(targetUserId) || targetUserId <= 0) {
      setLocalError('Invalid employee selected.');
      return;
    }

    if (ticket.assignedUserId === targetUserId) {
      setLocalError('This ticket is already assigned to the selected employee.');
      return;
    }

    setLocalError(null);

    try {
      await assignMutation.mutateAsync({
        id: ticket.id,
        payload: { assignedUserId: targetUserId },
      });

      const assignedEmployee = assignableEmployees.find((e) => e.id === targetUserId);
      const assigneeName = assignedEmployee ? assignedEmployee.name : `Specialist #${targetUserId}`;

      onClose();
      if (onSuccess) {
        onSuccess(
          isAssigned
            ? `Ticket #${ticket.id} successfully reassigned to ${assigneeName}.`
            : `Ticket #${ticket.id} successfully assigned to ${assigneeName}.`
        );
      }
    } catch (err: unknown) {
      setLocalError(extractErrorMessage(err));
    }
  };

  const handleUnassign = async () => {
    setLocalError(null);

    try {
      await assignMutation.mutateAsync({
        id: ticket.id,
        payload: { assignedUserId: null },
      });

      onClose();
      if (onSuccess) {
        onSuccess(`Ticket #${ticket.id} has been unassigned.`);
      }
    } catch (err: unknown) {
      setLocalError(extractErrorMessage(err));
    }
  };

  const activeError = localError || (assignMutation.isError ? extractErrorMessage(assignMutation.error) : null);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isAssigned ? 'Reassign Ticket Specialist' : 'Assign Ticket Specialist'}
      description={`Manage assignment for ticket #${ticket.id}.`}
      maxWidth="md"
    >
      <form onSubmit={handleAssign} className="space-y-4">
        {/* Ticket Summary Card */}
        <div className="rounded-lg bg-slate-50 border border-slate-200 p-3.5 space-y-1.5 text-xs">
          <div className="flex items-center justify-between text-slate-500">
            <span className="font-mono font-medium">Ticket #{ticket.id}</span>
            <span className="font-medium text-slate-600">
              {ticket.categoryName} &rsaquo; {ticket.subCategoryName}
            </span>
          </div>
          <div className="font-medium text-slate-900 text-sm line-clamp-1">{ticket.title}</div>
          <div className="pt-1 border-t border-slate-200/60 flex items-center justify-between">
            <span className="text-slate-500">Current Assignee:</span>
            <span className="font-semibold text-slate-800">
              {ticket.assignedUserName || <span className="text-slate-400 italic">Unassigned</span>}
            </span>
          </div>
        </div>

        {/* Error Alert */}
        {activeError && <Alert variant="error">{activeError}</Alert>}

        {/* Unassignment Option for Currently Assigned Tickets */}
        {isAssigned && (
          <div className="rounded-lg bg-amber-50/70 border border-amber-200 p-3 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2 text-amber-900">
              <User className="w-4 h-4 text-amber-700 shrink-0" />
              <span>
                Assigned to <strong>{ticket.assignedUserName}</strong>
              </span>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleUnassign}
              disabled={isPending}
              isLoading={isPending && selectedUserId === ''}
              leftIcon={<UserX className="w-3.5 h-3.5 text-rose-600" />}
              className="text-xs text-rose-700 border-rose-300 hover:bg-rose-50 hover:border-rose-400 bg-white"
            >
              Unassign Ticket
            </Button>
          </div>
        )}

        {/* Employee Dropdown Selection */}
        {isEmployeesLoading ? (
          <div className="flex items-center justify-center py-8 text-xs text-slate-500 gap-2">
            <Spinner size="sm" />
            <span>Loading active employee directory...</span>
          </div>
        ) : isEmployeesError ? (
          <Alert variant="error">
            Failed to load active employee directory: {extractErrorMessage(employeesError)}
          </Alert>
        ) : assignableEmployees.length === 0 ? (
          <div className="rounded-lg border border-dashed border-amber-300 bg-amber-50/50 p-6 text-center space-y-1.5">
            <AlertTriangle className="w-5 h-5 text-amber-600 mx-auto" />
            <h4 className="text-xs font-semibold text-amber-900">No active employees available</h4>
            <p className="text-[11px] text-amber-700 max-w-xs mx-auto">
              There are currently no active employee accounts available to receive ticket assignments.
            </p>
          </div>
        ) : (
          <div className="space-y-1.5">
            <Select
              label="Select Specialist"
              placeholder="Select an active employee..."
              options={employeeOptions}
              value={selectedUserId}
              onChange={(e) => {
                setSelectedUserId(e.target.value);
                if (localError) setLocalError(null);
              }}
              helperText="Only verified active employees are listed. Administrators cannot assign tickets to themselves."
              disabled={isPending}
              required
            />
          </div>
        )}

        {/* Modal Action Buttons */}
        <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
          <Button
            type="button"
            variant="outline"
            size="md"
            onClick={onClose}
            disabled={isPending}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="md"
            disabled={
              isPending ||
              isEmployeesLoading ||
              assignableEmployees.length === 0 ||
              !selectedUserId ||
              (isAssigned && Number(selectedUserId) === ticket.assignedUserId)
            }
            isLoading={isPending && selectedUserId !== ''}
            leftIcon={<UserCheck className="w-4 h-4" />}
          >
            {isAssigned ? 'Reassign Specialist' : 'Assign Specialist'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};

export default AssignTicketModal;
