import React from 'react';
import { Sparkles, ArrowRight, AlertTriangle } from 'lucide-react';
import { Button } from '../common/Button';
import { Badge } from '../common/Badge';
import { AiSuggestedTicketDto } from '../../types';

interface AiTicketDraftCardProps {
  draft: AiSuggestedTicketDto;
  onUseDraft: (draft: AiSuggestedTicketDto) => void;
}

export const AiTicketDraftCard: React.FC<AiTicketDraftCardProps> = ({
  draft,
  onUseDraft,
}) => {
  return (
    <div className="w-full max-w-[90%] rounded-xl border border-blue-200 bg-blue-50/60 p-4 space-y-3 text-sm">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span className="text-xs font-semibold uppercase tracking-wider text-blue-800 flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5" /> Ready-to-Review Ticket Draft
        </span>
        <div className="flex items-center gap-1.5">
          {draft.isSafetyHazard && (
            <Badge variant="warning" size="sm">
              <AlertTriangle className="w-3 h-3 mr-1 inline" />
              Safety Hazard
            </Badge>
          )}
          <Badge variant="primary" size="sm">
            {draft.priority}
          </Badge>
        </div>
      </div>

      <div className="space-y-1">
        <p className="font-semibold text-slate-900">{draft.title}</p>
        {draft.categoryName && (
          <p className="text-xs text-slate-600">
            {draft.categoryName}
            {draft.subCategoryName ? ` › ${draft.subCategoryName}` : ''}
          </p>
        )}
      </div>

      <Button
        type="button"
        size="sm"
        data-testid="ai-create-ticket-btn"
        onClick={() => onUseDraft(draft)}
        rightIcon={<ArrowRight className="w-4 h-4" />}
        className="w-full"
      >
        Create Ticket with These Details
      </Button>
    </div>
  );
};
