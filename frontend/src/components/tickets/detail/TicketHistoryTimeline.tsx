import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Clock, RefreshCw } from 'lucide-react';
import { Button } from '../../common/Button';
import { HistoryResponse } from '../../../types';
import { formatDateTime } from '../../../utils/formatters';
import { extractErrorMessage } from '../../../utils/errorExtractor';
import { cn } from '../../../utils/cn';
import { formatHistorySummary, getEventBadgeConfig } from '../../../utils/ticketHistoryFormatter';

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
  const [isExpanded, setIsExpanded] = useState(false);

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
          <Clock className="w-4 h-4 text-slate-400" />
          Activity History
          {history.length > 0 && (
            <span className="text-sm font-normal text-slate-500">({history.length})</span>
          )}
        </h2>
        <div className="flex items-center gap-2">
          {isLoading && (
            <span className="text-sm text-slate-400 flex items-center gap-1">
              <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Loading...
            </span>
          )}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setIsExpanded((prev) => !prev)}
            rightIcon={
              isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />
            }
          >
            {isExpanded ? 'Hide' : 'Show'}
          </Button>
        </div>
      </div>

      {isExpanded && (
        <div className="pt-4 border-t border-slate-100">
          {isLoading ? (
            <div className="space-y-4 pl-4 border-l-2 border-slate-200 animate-pulse">
              <div className="space-y-1.5">
                <div className="h-4 w-36 bg-slate-200 rounded" />
                <div className="h-3.5 w-48 bg-slate-100 rounded" />
              </div>
            </div>
          ) : isError ? (
            <div className="rounded-lg bg-rose-50 border border-rose-200 p-4 text-sm text-rose-800 flex items-center justify-between">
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
            <p className="text-base text-slate-500">No activity recorded yet.</p>
          ) : (
            <div className="space-y-5 pl-3 border-l-2 border-slate-200">
              {history.map((item) => {
                const config = getEventBadgeConfig(item.eventType);
                const summary = formatHistorySummary(item);

                return (
                  <div key={item.id} className="relative pl-5 pb-4 last:pb-0">
                    <div
                      className={cn(
                        'absolute -left-[18px] top-1.5 w-2.5 h-2.5 rounded-full border-2 border-white ring-2',
                        config.dotColor
                      )}
                    />
                    <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1">
                      <span className="text-base font-semibold text-slate-900">{config.label}</span>
                      <span className="text-sm text-slate-400">
                        {formatDateTime(item.occurredAtUtc)}
                      </span>
                    </div>
                    <div className="text-slate-600 text-sm mt-0.5 flex flex-wrap items-center gap-2">
                      <span>
                        By <span className="font-medium text-slate-800">{item.actorName}</span>
                      </span>
                      {item.actorRole && (
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                          {item.actorRole}
                        </span>
                      )}
                    </div>
                    {summary && <p className="mt-1.5 text-base text-slate-700">{summary}</p>}
                    {item.reason && (
                      <p className="mt-1.5 text-sm text-slate-600 bg-slate-50 border border-slate-200/80 rounded px-3 py-2">
                        <span className="font-medium text-slate-700">Note:</span> {item.reason}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
