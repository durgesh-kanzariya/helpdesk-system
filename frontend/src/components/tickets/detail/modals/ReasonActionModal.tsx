import React, { useEffect, useState } from 'react';
import { Alert } from '../../../common/Alert';
import { Button } from '../../../common/Button';
import { Modal } from '../../../common/Modal';
import { Textarea } from '../../../common/Textarea';

interface ReasonActionModalProps {
  isOpen: boolean;
  title: string;
  label: string;
  placeholder: string;
  confirmLabel: string;
  required?: boolean;
  requiredError?: string;
  isLoading: boolean;
  error: string | null;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}

export const ReasonActionModal: React.FC<ReasonActionModalProps> = ({
  isOpen,
  title,
  label,
  placeholder,
  confirmLabel,
  required = false,
  requiredError = 'A reason is required.',
  isLoading,
  error,
  onClose,
  onConfirm,
}) => {
  const [reason, setReason] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setReason('');
      setLocalError(null);
    }
  }, [isOpen]);

  const activeError = localError || error;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title}>
      <div className="space-y-4">
        {activeError && <Alert variant="error">{activeError}</Alert>}
        <Textarea
          label={label}
          placeholder={placeholder}
          value={reason}
          onChange={(e) => {
            setReason(e.target.value);
            if (localError) setLocalError(null);
          }}
          rows={3}
          required={required}
        />
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            isLoading={isLoading}
            onClick={() => {
              const trimmed = reason.trim();
              if (required && !trimmed) {
                setLocalError(requiredError);
                return;
              }
              onConfirm(trimmed);
            }}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  );
};
