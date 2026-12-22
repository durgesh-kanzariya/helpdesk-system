import React, { useState } from 'react';
import { Lock } from 'lucide-react';
import { Input } from '../common/Input';
import { Button } from '../common/Button';
import { Alert } from '../common/Alert';
import { authApi } from '../../api/authApi';
import { extractErrorMessage } from '../../utils/errorExtractor';

export const ChangePasswordCard: React.FC = () => {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [notice, setNotice] = useState<{ variant: 'success' | 'error'; message: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);

    if (!currentPassword) {
      setNotice({ variant: 'error', message: 'Please enter your current password.' });
      return;
    }
    if (newPassword.length < 8) {
      setNotice({ variant: 'error', message: 'New password must be at least 8 characters long.' });
      return;
    }
    if (newPassword === currentPassword) {
      setNotice({ variant: 'error', message: 'New password must be different from your current password.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setNotice({ variant: 'error', message: 'New passwords do not match.' });
      return;
    }

    setIsSaving(true);
    try {
      await authApi.changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setNotice({ variant: 'success', message: 'Your password has been updated. Other active sessions have been signed out.' });
    } catch (err) {
      setNotice({ variant: 'error', message: extractErrorMessage(err) });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-5 max-w-2xl">
      <div className="pb-3 border-b border-slate-100">
        <h2 className="text-base font-semibold text-slate-900">Change Password</h2>
        <p className="text-sm text-slate-500 mt-0.5">Changing your password will sign out your other active sessions.</p>
      </div>

      {notice && <Alert variant={notice.variant} onClose={() => setNotice(null)}>{notice.message}</Alert>}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <Input
          data-testid="profile-current-password"
          label="Current Password"
          type="password"
          value={currentPassword}
          onChange={(e) => { setCurrentPassword(e.target.value); if (notice) setNotice(null); }}
          leftIcon={<Lock className="w-4 h-4" />}
          enablePasswordToggle
          autoComplete="current-password"
          disabled={isSaving}
          required
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            data-testid="profile-new-password"
            label="New Password"
            type="password"
            placeholder="At least 8 characters"
            value={newPassword}
            onChange={(e) => { setNewPassword(e.target.value); if (notice) setNotice(null); }}
            leftIcon={<Lock className="w-4 h-4" />}
            enablePasswordToggle
            autoComplete="new-password"
            disabled={isSaving}
            required
          />
          <Input
            data-testid="profile-confirm-password"
            label="Confirm New Password"
            type="password"
            placeholder="Re-enter new password"
            value={confirmPassword}
            onChange={(e) => { setConfirmPassword(e.target.value); if (notice) setNotice(null); }}
            leftIcon={<Lock className="w-4 h-4" />}
            enablePasswordToggle
            autoComplete="new-password"
            disabled={isSaving}
            required
          />
        </div>

        <div className="flex justify-end pt-2">
          <Button data-testid="profile-change-password-btn" type="submit" isLoading={isSaving} disabled={!currentPassword || !newPassword || !confirmPassword}>
            Update Password
          </Button>
        </div>
      </form>
    </div>
  );
};
