import React from 'react';
import { Badge } from '../common/Badge';
import { TicketPriority } from '../../types';

export interface TicketPriorityBadgeProps {
  priority: TicketPriority;
  size?: 'sm' | 'md';
}

export const TicketPriorityBadge: React.FC<TicketPriorityBadgeProps> = ({ priority, size = 'md' }) => {
  const configs: Record<
    TicketPriority,
    { label: string; variant: 'danger' | 'warning' | 'primary' | 'default' }
  > = {
    Critical: { label: 'Critical', variant: 'danger' },
    High: { label: 'High', variant: 'warning' },
    Medium: { label: 'Medium', variant: 'primary' },
    Low: { label: 'Low', variant: 'default' },
  };

  const config = configs[priority] || { label: priority, variant: 'default' };

  return (
    <Badge variant={config.variant} size={size}>
      {config.label}
    </Badge>
  );
};
