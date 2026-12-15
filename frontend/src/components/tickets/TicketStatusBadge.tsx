import React from 'react';
import { Badge } from '../common/Badge';
import { TicketStatus } from '../../types';

export interface TicketStatusBadgeProps {
  status: TicketStatus;
  size?: 'sm' | 'md';
}

export const TicketStatusBadge: React.FC<TicketStatusBadgeProps> = ({ status, size = 'md' }) => {
  const configs: Record<
    TicketStatus,
    { label: string; variant: 'primary' | 'warning' | 'danger' | 'success' | 'purple' }
  > = {
    New: { label: 'New', variant: 'primary' },
    InProgress: { label: 'In Progress', variant: 'warning' },
    Blocked: { label: 'Blocked', variant: 'danger' },
    Resolved: { label: 'Resolved', variant: 'success' },
    Reopened: { label: 'Reopened', variant: 'purple' },
  };

  const config = configs[status] || { label: status, variant: 'primary' };

  return (
    <Badge variant={config.variant} size={size} dot>
      {config.label}
    </Badge>
  );
};
