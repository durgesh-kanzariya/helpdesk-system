import React, { useState } from 'react';
import { Lock, MessageSquare } from 'lucide-react';
import { Badge } from '../../common/Badge';
import { Button } from '../../common/Button';
import { Textarea } from '../../common/Textarea';
import { CommentResponse } from '../../../types';
import { useAddComment } from '../../../hooks/useTickets';
import { formatDateTime } from '../../../utils/formatters';
import { cn } from '../../../utils/cn';

interface TicketCommentsSectionProps {
  ticketId: number;
  comments: CommentResponse[];
  isArchived: boolean;
  canWork: boolean;
  onNotify: (variant: 'success' | 'error', message: string) => void;
  extractError: (err: unknown) => string;
}

export const TicketCommentsSection: React.FC<TicketCommentsSectionProps> = ({
  ticketId,
  comments,
  isArchived,
  canWork,
  onNotify,
  extractError,
}) => {
  const [commentBody, setCommentBody] = useState('');
  const [isInternalComment, setIsInternalComment] = useState(false);
  const addCommentMutation = useAddComment();

  const handleSubmit = async () => {
    if (!commentBody.trim()) return;
    try {
      await addCommentMutation.mutateAsync({
        id: ticketId,
        payload: { body: commentBody.trim(), isInternal: canWork && isInternalComment },
      });
      setCommentBody('');
      setIsInternalComment(false);
      onNotify('success', 'Comment posted.');
    } catch (err) {
      onNotify('error', extractError(err));
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
      <div className="flex items-center justify-between pb-2 border-b border-slate-100">
        <h2 className="text-sm font-semibold text-slate-800 uppercase tracking-wide flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-slate-400" /> Comments &amp; Communication
        </h2>
      </div>

      <div className="space-y-3">
        {comments.length === 0 ? (
          <p className="text-xs text-slate-500">No comments yet.</p>
        ) : (
          comments.map((c) => (
            <div
              key={c.id}
              className={cn(
                'rounded-lg border p-3 text-xs space-y-1',
                c.isInternal ? 'bg-amber-50/70 border-amber-200' : 'bg-slate-50/70 border-slate-200'
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-semibold text-slate-900">{c.authorName}</span>
                  <Badge variant="default" size="sm">{c.authorRole}</Badge>
                  <span className="text-slate-400">({c.authorEmail})</span>
                  {c.isInternal && (
                    <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                      <Lock className="w-2.5 h-2.5" /> Internal Note
                    </span>
                  )}
                </div>
                <span className="text-[11px] text-slate-400 shrink-0">
                  {formatDateTime(c.createdAtUtc)}
                </span>
              </div>
              <p className="text-slate-700 whitespace-pre-wrap leading-relaxed">{c.body}</p>
            </div>
          ))
        )}
      </div>

      {!isArchived && (
        <div className="pt-2 border-t border-slate-100 space-y-2">
          <Textarea
            label="Add a Comment"
            placeholder="Write a message or update..."
            data-testid="comment-input"
            value={commentBody}
            onChange={(e) => setCommentBody(e.target.value)}
            rows={3}
          />
          <div className="flex items-center justify-between gap-2">
            {canWork ? (
              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  data-testid="comment-internal-checkbox"
                  checked={isInternalComment}
                  onChange={(e) => setIsInternalComment(e.target.checked)}
                  className="rounded border-slate-300 text-amber-600 focus:ring-amber-500"
                />
                <span>Internal Note (hidden from requester)</span>
              </label>
            ) : (
              <span />
            )}
            <Button
              size="sm"
              data-testid="post-comment-btn"
              isLoading={addCommentMutation.isPending}
              disabled={!commentBody.trim()}
              onClick={handleSubmit}
            >
              Post Comment
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};
