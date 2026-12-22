import React, { useState } from 'react';
import { Archive, Flag, Users } from 'lucide-react';
import { Button } from '../common/Button';
import { AdminUserResponse, TicketPriority } from '../../types';

interface BulkTicketActionBarProps {
  selectedCount: number;
  assignees: AdminUserResponse[];
  isBusy: boolean;
  onAssign: (assigneeId: number) => void;
  onSetPriority: (priority: TicketPriority) => void;
  onArchive: () => void;
  onClear: () => void;
}

export const BulkTicketActionBar: React.FC<BulkTicketActionBarProps> = ({
  selectedCount,
  assignees,
  isBusy,
  onAssign,
  onSetPriority,
  onArchive,
  onClear,
}) => {
  const [assigneeId, setAssigneeId] = useState('');
  const [priority, setPriority] = useState<TicketPriority>('High');

  if (selectedCount === 0) return null;

  return (
    <div
      data-testid="bulk-action-bar"
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3"
    >
      <span className="text-sm font-semibold text-blue-900">
        {selectedCount} ticket(s) selected
      </span>
      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label="Bulk assignee"
          value={assigneeId}
          onChange={(e) => setAssigneeId(e.target.value)}
          className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700"
        >
          <option value="">Select Assignee...</option>
          {assignees.map((emp) => (
            <option key={emp.id} value={String(emp.id)}>
              {emp.name}
            </option>
          ))}
        </select>
        <Button
          size="sm"
          variant="outline"
          disabled={!assigneeId || isBusy}
          leftIcon={<Users className="w-3.5 h-3.5" />}
          onClick={() => onAssign(Number(assigneeId))}
        >
          Assign
        </Button>

        <select
          aria-label="Bulk priority"
          value={priority}
          onChange={(e) => setPriority(e.target.value as TicketPriority)}
          className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700"
        >
          <option value="Critical">Critical</option>
          <option value="High">High</option>
          <option value="Medium">Medium</option>
          <option value="Low">Low</option>
        </select>
        <Button
          size="sm"
          variant="outline"
          disabled={isBusy}
          leftIcon={<Flag className="w-3.5 h-3.5" />}
          onClick={() => onSetPriority(priority)}
        >
          Set Priority
        </Button>

        <Button
          size="sm"
          variant="outline"
          disabled={isBusy}
          leftIcon={<Archive className="w-3.5 h-3.5" />}
          onClick={onArchive}
        >
          Archive
        </Button>

        <Button size="sm" variant="ghost" onClick={onClear}>
          Clear
        </Button>
      </div>
    </div>
  );
};
