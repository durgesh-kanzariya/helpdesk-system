import React from 'react';
import { Paperclip, X } from 'lucide-react';

interface PendingAttachmentsPickerProps {
  files: File[];
  disabled?: boolean;
  onAddFiles: (newFiles: File[]) => void;
  onRemoveFile: (index: number) => void;
}

export const PendingAttachmentsPicker: React.FC<PendingAttachmentsPickerProps> = ({
  files,
  disabled = false,
  onAddFiles,
  onRemoveFile,
}) => {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-slate-700">
          Supporting Attachments (Optional)
        </span>
        <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer">
          <Paperclip className="w-3.5 h-3.5 text-slate-500" />
          <span>Attach Files</span>
          <input
            type="file"
            multiple
            accept=".png,.jpg,.jpeg,.webp,.pdf,.txt,.docx,.xlsx"
            className="hidden"
            disabled={disabled}
            onChange={(e) => {
              const chosen = Array.from(e.target.files || []);
              e.target.value = '';
              if (chosen.length > 0) {
                onAddFiles(chosen);
              }
            }}
          />
        </label>
      </div>
      <p className="text-[11px] text-slate-400">
        Attach photos, screenshots, or documents (max 5 MB each; .png, .jpg, .webp, .pdf, .txt,
        .docx, .xlsx).
      </p>
      {files.length > 0 && (
        <div className="space-y-1.5 pt-1">
          {files.map((file, idx) => (
            <div
              key={`${file.name}-${idx}`}
              className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs"
            >
              <span className="text-slate-700 truncate">
                {file.name} ({Math.max(1, Math.round(file.size / 1024))} KB)
              </span>
              <button
                type="button"
                onClick={() => onRemoveFile(idx)}
                className="text-slate-400 hover:text-rose-600 p-0.5"
                aria-label={`Remove ${file.name}`}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
