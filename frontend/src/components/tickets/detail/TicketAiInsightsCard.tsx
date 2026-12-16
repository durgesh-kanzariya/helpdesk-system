import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, GitCompare, CheckCircle2 } from 'lucide-react';
import { Button } from '../../common/Button';
import { Badge } from '../../common/Badge';
import { Alert } from '../../common/Alert';
import { aiApi } from '../../../api/aiApi';
import { AiTicketSummaryResponse, SimilarTicketsResponse } from '../../../types';
import { extractErrorMessage } from '../../../utils/errorExtractor';

interface TicketAiInsightsCardProps {
  ticketId: number;
  canSummarize: boolean;
  canCheckSimilar: boolean;
  isAdminView: boolean;
}

export const TicketAiInsightsCard: React.FC<TicketAiInsightsCardProps> = ({
  ticketId,
  canSummarize,
  canCheckSimilar,
  isAdminView,
}) => {
  const [summary, setSummary] = useState<AiTicketSummaryResponse | null>(null);
  const [similar, setSimilar] = useState<SimilarTicketsResponse | null>(null);
  const [isSummarizing, setIsSummarizing] = useState(false);
  const [isCheckingSimilar, setIsCheckingSimilar] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!canSummarize && !canCheckSimilar) return null;

  const handleSummarize = async () => {
    setError(null);
    setIsSummarizing(true);
    try {
      const result = await aiApi.summarizeTicket(ticketId);
      setSummary(result);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setIsSummarizing(false);
    }
  };

  const handleCheckSimilar = async () => {
    setError(null);
    setIsCheckingSimilar(true);
    try {
      const result = await aiApi.getSimilarAssignedTickets(ticketId);
      setSimilar(result);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setIsCheckingSimilar(false);
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-blue-600" />
          <h2 className="text-sm font-semibold text-slate-900">AI Ticket Insights</h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canSummarize && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              data-testid="ai-summarize-btn"
              isLoading={isSummarizing}
              onClick={handleSummarize}
              leftIcon={!isSummarizing ? <Sparkles className="w-3.5 h-3.5" /> : undefined}
            >
              Summarize Ticket
            </Button>
          )}
          {canCheckSimilar && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              data-testid="ai-similar-btn"
              isLoading={isCheckingSimilar}
              onClick={handleCheckSimilar}
              leftIcon={!isCheckingSimilar ? <GitCompare className="w-3.5 h-3.5" /> : undefined}
            >
              Check Similar Assigned
            </Button>
          )}
        </div>
      </div>

      {error && (
        <Alert variant="error" onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {summary && (
        <div
          data-testid="ai-summary-card"
          className="rounded-lg border border-blue-100 bg-blue-50/50 p-4 space-y-2.5 text-sm"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-blue-800">
              Thread Summary
            </span>
            {summary.usedFallback && (
              <span className="text-xs text-slate-500">(Offline summary)</span>
            )}
          </div>
          <p className="text-slate-800 leading-relaxed">{summary.summary}</p>
          {summary.keyPoints.length > 0 && (
            <ul className="space-y-1 pt-1 border-t border-blue-100">
              {summary.keyPoints.map((pt, idx) => (
                <li key={idx} className="flex items-start gap-2 text-slate-700">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>{pt}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {similar && (
        <div
          data-testid="ai-similar-card"
          className="rounded-lg border border-slate-200 bg-slate-50/60 p-4 space-y-3 text-sm"
        >
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-700">
            Similar Tickets in Assigned Queue ({similar.matches.length})
          </div>
          {similar.matches.length === 0 ? (
            <p className="text-slate-600">No similar tickets are currently assigned.</p>
          ) : (
            <div className="space-y-2">
              {similar.matches.map((match) => (
                <div
                  key={match.ticketId}
                  className="rounded-lg border border-slate-200 bg-white p-3 flex flex-col gap-1"
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <Link
                      to={isAdminView ? `/admin/tickets/${match.ticketId}` : `/requests/${match.ticketId}`}
                      className="font-medium text-blue-700 hover:underline"
                    >
                      {match.referenceCode} — {match.title}
                    </Link>
                    <div className="flex items-center gap-1.5">
                      <Badge variant="default" size="sm">{match.status}</Badge>
                      <Badge variant="primary" size="sm">{match.similarityScore}% match</Badge>
                    </div>
                  </div>
                  <p className="text-xs text-slate-600">{match.reason}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
