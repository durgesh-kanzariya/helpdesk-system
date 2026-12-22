import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Lock, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { AuthShell } from '../../components/auth/AuthShell';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { Alert } from '../../components/common/Alert';
import { authApi } from '../../api/authApi';
import { extractErrorMessage } from '../../utils/errorExtractor';

export const ResetPasswordPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') ?? '';

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [succeeded, setSucceeded] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!token) {
      setErrorMessage('Missing or invalid password reset token. Please request a new reset link.');
      return;
    }
    if (newPassword.length < 8) {
      setErrorMessage('Password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMessage('Passwords do not match.');
      return;
    }

    setIsSubmitting(true);
    try {
      await authApi.resetPassword({ token, newPassword });
      setSucceeded(true);
    } catch (err) {
      setErrorMessage(extractErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Set a new password"
      subtitle="Choose a strong password (8+ characters) for your HelpDesk account."
    >
      {errorMessage && (
        <Alert variant="error" onClose={() => setErrorMessage(null)}>
          {errorMessage}
        </Alert>
      )}

      {succeeded ? (
        <div className="space-y-4">
          <Alert variant="success">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              Your password has been reset. You can now sign in with your new password.
            </span>
          </Alert>
          <Link
            to="/login"
            className="block w-full text-center rounded-lg bg-[#a84f36] hover:bg-[#793824] text-white text-sm font-semibold py-2.5 transition-colors"
          >
            Go to Sign In
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <Input
            data-testid="reset-new-password"
            label="New Password"
            type="password"
            placeholder="At least 8 characters"
            value={newPassword}
            onChange={(e) => {
              setNewPassword(e.target.value);
              if (errorMessage) setErrorMessage(null);
            }}
            leftIcon={<Lock className="w-4 h-4" />}
            enablePasswordToggle
            autoComplete="new-password"
            disabled={isSubmitting || !token}
            required
          />

          <Input
            data-testid="reset-confirm-password"
            label="Confirm New Password"
            type="password"
            placeholder="Re-enter your new password"
            value={confirmPassword}
            onChange={(e) => {
              setConfirmPassword(e.target.value);
              if (errorMessage) setErrorMessage(null);
            }}
            leftIcon={<Lock className="w-4 h-4" />}
            enablePasswordToggle
            autoComplete="new-password"
            disabled={isSubmitting || !token}
            required
          />

          {!token && (
            <Alert variant="warning">
              No reset token was found in the URL. Please request a new password reset link.
            </Alert>
          )}

          <Button
            data-testid="reset-password-submit"
            type="submit"
            className="w-full"
            isLoading={isSubmitting}
            disabled={!token}
          >
            Reset Password
          </Button>
        </form>
      )}

      <div className="text-center text-xs text-[#777168] border-t border-[#e9e4dc] pt-5">
        <Link
          to="/login"
          className="inline-flex items-center gap-1 font-semibold text-[#a84f36] hover:text-[#793824] hover:underline"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
        </Link>
      </div>
    </AuthShell>
  );
};

export default ResetPasswordPage;
