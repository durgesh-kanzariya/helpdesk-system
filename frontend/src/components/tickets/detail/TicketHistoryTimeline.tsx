import React from 'react';
import { Clock, RefreshCw } from 'lucide-react';
import { Button } from '../../common/Button';
import { HistoryResponse } from '../../../types';
import { formatDateTime } from '../../../utils/formatters';
import { extractErrorMessage } from '../../../utils/errorExtractor';
import { cn } from '../../../utils/cn';
import { getEventBadgeConfig, safeFormatValue } from '../../../utils/ticketHistoryFormatter';

interface TicketHistoryTimelineProps {
  history: HistoryResponse[];
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  onRetry: () => void;
}

export const TicketHistoryTimeline: React.FC<TicketHistoryTimelineProps> = ({
  history,
  isLoading,
  isError,
  error,
  onRetry,
}) => {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
      <div className="flex items-center justify-between pb-2 border-b border-slate-100">
        <h2 className="text-sm font-semibold text-slate-800 uppercase tracking-wide flex items-center gap-2">
          <Clock className="w-4 h-4 text-slate-400" /> Activity History (Audit Trail)
        </h2>
        {isLoading && (
          <span className="text-xs text-slate-400 flex items-center gap-1">
            <RefreshCw className="w-3 h-3 animate-spin" /> Updating...
          </span>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-4 pl-4 border-l-2 border-slate-200 animate-pulse">
          <div className="space-y-1.5">
            <div className="h-3.5 w-32 bg-slate-200 rounded" />
            <div className="h-3 w-48 bg-slate-100 rounded" />
          </div>
          <div className="space-y-1.5">
            <div className="h-3.5 w-28 bg-slate-200 rounded" />
            <div className="h-3 w-40 bg-slate-100 rounded" />
          </div>
        </div>
      ) : isError ? (
        <div className="rounded-lg bg-rose-50 border border-rose-200 p-4 text-xs text-rose-800 flex items-center justify-between">
          <span>Failed to load activity history ({extractErrorMessage(error)})</span>
          <Button
            variant="outline"
            size="sm"
            onClick={onRetry}
            leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
            className="bg-white hover:bg-rose-50 text-rose-700 border-rose-300"
          >
            Retry
          </Button>
        </div>
      ) : history.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
          <Clock className="w-5 h-5 text-slate-400 mx-auto mb-1.5 opacity-60" />
          <p className="font-medium text-slate-700">No activity recorded yet</p>
          <p className="text-slate-400 text-[11px] mt-0.5">
            Events and changes to this ticket will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-4 pl-3 border-l-2 border-slate-200 text-xs">
          {history.map((item) => {
            const config = getEventBadgeConfig(item.eventType);
            return (
              <div key={item.id} className="relative pl-5 pb-5 last:pb-1">
                <div
                  className={cn(
                    'absolute -left-[18px] top-1 w-2.5 h-2.5 rounded-full border-2 border-white ring-2',
                    config.dotColor
                  )}
                />
                <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1">
                  <div className="font-semibold text-slate-900">{config.label}</div>
                  <span className="text-[11px] text-slate-400">
                    {formatDateTime(item.occurredAtUtc)}
                  </span>
                </div>
                <div className="text-slate-500 text-xs mt-0.5 flex flex-wrap items-center gap-1.5">
                  <span>
                    By <span className="font-medium text-slate-700">{item.actorName}</span>
                  </span>
                  {item.actorRole && (
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                      {item.actorRole}
                    </span>
                  )}
                  {item.actorEmail && (
                    <span className="text-[11px] text-slate-400">({item.actorEmail})</span>
                  )}
                </div>

                {item.reason && (
                  <div className="mt-1.5 text-xs text-slate-600 bg-slate-50 border border-slate-200/80 rounded px-2.5 py-1.5 italic">
                    <span className="font-medium not-italic text-slate-700">Reason:</span>{' '}
                    {item.reason}
                  </div>
                )}

                {(item.previousValue !== null || item.newValue !== null) && (
                  <div className="mt-2 text-xs bg-slate-50/70 border border-slate-100 rounded p-2 space-y-1">
                    {item.previousValue !== null && (
                      <div className="flex items-start gap-1.5 text-slate-500">
                        <span className="font-medium text-slate-600 shrink-0">Previous:</span>
                        <span className="font-mono text-[11px] text-slate-600 break-words">
                          {safeFormatValue(item.previousValue) || 'None'}
                        </span>
                      </div>
                    )}
                    {item.newValue !== null && (
                      <div className="flex items-start gap-1.5 text-slate-700">
                        <span className="font-medium text-slate-800 shrink-0">Updated:</span>
                        <span className="font-mono text-[11px] text-slate-800 break-words">
                          {safeFormatValue(item.newValue) || 'None'}
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
