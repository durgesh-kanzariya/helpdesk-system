import React, { useState } from 'react';
import { Download, Paperclip } from 'lucide-react';
import { Alert } from '../../common/Alert';
import { Button } from '../../common/Button';
import { AttachmentResponse } from '../../../types';
import { ticketsApi } from '../../../api/ticketsApi';
import { useAddAttachment } from '../../../hooks/useTickets';
import { extractErrorMessage } from '../../../utils/errorExtractor';
import { formatDateTime } from '../../../utils/formatters';

interface TicketAttachmentsSectionProps {
  ticketId: number;
  attachments: AttachmentResponse[];
  isArchived: boolean;
  onNotify: (variant: 'success' | 'error', message: string) => void;
}

export const TicketAttachmentsSection: React.FC<TicketAttachmentsSectionProps> = ({
  ticketId,
  attachments,
  isArchived,
  onNotify,
}) => {
  const [attachmentError, setAttachmentError] = useState<string | null>(null);
  const addAttachmentMutation = useAddAttachment();

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
      <div className="flex items-center justify-between pb-2 border-b border-slate-100">
        <h2 className="text-sm font-semibold text-slate-800 uppercase tracking-wide flex items-center gap-2">
          <Paperclip className="w-4 h-4 text-slate-400" /> Attachments
        </h2>
        {!isArchived && (
          <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer">
            <span>{addAttachmentMutation.isPending ? 'Uploading...' : 'Upload File'}</span>
            <input
              type="file"
              className="hidden"
              disabled={addAttachmentMutation.isPending}
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (!file) return;
                setAttachmentError(null);
                try {
                  await addAttachmentMutation.mutateAsync({ id: ticketId, file });
                  onNotify('success', `Uploaded "${file.name}".`);
                } catch (err) {
                  setAttachmentError(extractErrorMessage(err));
                }
              }}
            />
          </label>
        )}
      </div>

      {attachmentError && <Alert variant="error">{attachmentError}</Alert>}

      {attachments.length === 0 ? (
        <p className="text-xs text-slate-500">No attachments uploaded.</p>
      ) : (
        <div className="space-y-2">
          {attachments.map((att) => (
            <div
              key={att.id}
              className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs"
            >
              <div>
                <div className="font-semibold text-slate-800">{att.originalFileName}</div>
                <div className="text-[11px] text-slate-400">
                  {Math.max(1, Math.round(att.sizeBytes / 1024))} KB &bull; Uploaded by{' '}
                  {att.uploadedByName} on {formatDateTime(att.uploadedAtUtc)}
                </div>
              </div>
              <Button
                size="sm"
                variant="outline"
                leftIcon={<Download className="w-3.5 h-3.5" />}
                onClick={() =>
                  ticketsApi.downloadAttachment(ticketId, att.id, att.originalFileName)
                }
              >
                Download
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
