import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { Badge } from '../../common/Badge';
import { TicketResponse } from '../../../types';

interface TicketDescriptionCardProps {
  ticket: TicketResponse;
}

export const TicketDescriptionCard: React.FC<TicketDescriptionCardProps> = ({ ticket }) => {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
      <div className="flex items-center justify-between pb-2 border-b border-slate-100">
        <h2 className="text-sm font-semibold text-slate-800 uppercase tracking-wide">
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
          <span className="font-mono text-xs font-semibold text-slate-500">
            {ticket.referenceCode || `#${ticket.id}`}
          </span>
        </div>
      </div>

      <div className="text-slate-800 text-sm leading-relaxed whitespace-pre-wrap bg-slate-50/60 p-4 rounded-lg border border-slate-100">
        {ticket.description}
      </div>

      {ticket.customFields && Object.keys(ticket.customFields).length > 0 && (
        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-2">
          <div className="text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
            {ticket.categoryName} Details
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            {Object.entries(ticket.customFields).map(([key, val]) => (
              <div key={key}>
                <span className="text-slate-400 capitalize block">{key}</span>
                <span className="font-semibold text-slate-800">{val}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {ticket.status === 'Blocked' && (
        <div className="rounded-lg bg-rose-50 border border-rose-200 p-4 text-xs text-rose-800 flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold block mb-0.5">
              Ticket Blocked: {ticket.blockingReason || 'Blocked'}
            </span>
            <p className="opacity-90">
              {ticket.blockingNote || 'Awaiting resolution or approval before work can proceed.'}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
