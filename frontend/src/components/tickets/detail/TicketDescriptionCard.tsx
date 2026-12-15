import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { Badge } from '../../common/Badge';
import { TicketResponse } from '../../../types';

interface TicketDescriptionCardProps {
  ticket: TicketResponse;
}

export const TicketDescriptionCard: React.FC<TicketDescriptionCardProps> = ({ ticket }) => {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
        <h2 className="text-base font-semibold text-slate-900">
          Issue Description
        </h2>
        <div className="flex items-center gap-2">
          {ticket.isSafetyHazard && (
            <Badge variant="warning" size="sm" data-testid="ticket-safety-hazard-badge">
              Safety Hazard
            </Badge>
          )}
          {ticket.isOverdue && (
            <Badge variant="danger" size="sm" data-testid="ticket-overdue-badge">
              Overdue
            </Badge>
          )}
          {ticket.referenceCode && (
            <span className="font-mono text-sm font-semibold text-slate-500">
              {ticket.referenceCode}
            </span>
          )}
        </div>
      </div>

      <div className="text-slate-800 text-base leading-7 whitespace-pre-wrap bg-slate-50/70 p-4 rounded-lg border border-slate-100">
        {ticket.description}
      </div>

      {ticket.customFields && Object.keys(ticket.customFields).length > 0 && (
        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-3">
          <div className="text-sm font-semibold text-slate-700">
            {ticket.categoryName} Details
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {Object.entries(ticket.customFields).map(([key, val]) => (
              <div key={key}>
                <span className="text-sm text-slate-500 capitalize block">{key}</span>
                <span className="text-base font-medium text-slate-900">{val}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {ticket.status === 'Blocked' && (
        <div className="rounded-lg bg-rose-50 border border-rose-200 p-4 text-base text-rose-800 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-1" />
          <div>
            <span className="font-semibold block mb-0.5">
              Ticket Blocked: {ticket.blockingReason || 'Blocked'}
            </span>
            <p className="text-sm opacity-90">
              {ticket.blockingNote || 'Awaiting resolution or approval before work can proceed.'}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
