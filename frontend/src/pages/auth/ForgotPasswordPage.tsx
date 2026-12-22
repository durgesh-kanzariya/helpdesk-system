import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, ArrowLeft, Send } from 'lucide-react';
import { AuthShell } from '../../components/auth/AuthShell';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { Alert } from '../../components/common/Alert';
import { authApi } from '../../api/authApi';
import { extractErrorMessage } from '../../utils/errorExtractor';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const ForgotPasswordPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string | undefined>(undefined);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [status, setStatus] = useState<{ variant: 'success' | 'error'; message: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus(null);
    setEmailError(undefined);

    const trimmed = email.trim();
    if (!trimmed) {
      setEmailError('Please enter your work email address.');
      return;
    }
    if (!EMAIL_REGEX.test(trimmed)) {
      setEmailError('Please enter a valid email address.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await authApi.forgotPassword({ email: trimmed });
      setStatus({ variant: 'success', message: res.message });
    } catch (err) {
      setStatus({ variant: 'error', message: extractErrorMessage(err) });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Forgot your password?"
      subtitle="Enter your work email and we'll send you a single-use link to reset your password."
    >
      {status && (
        <Alert variant={status.variant} onClose={() => setStatus(null)}>
          {status.message}
        </Alert>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <Input
          data-testid="forgot-password-email"
          label="Work Email"
          type="email"
          placeholder="name@company.com"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (emailError) setEmailError(undefined);
            if (status) setStatus(null);
          }}
          error={emailError}
          leftIcon={<Mail className="w-4 h-4" />}
          autoComplete="email"
          disabled={isSubmitting}
          required
        />

        <Button
          data-testid="forgot-password-submit"
          type="submit"
          className="w-full"
          isLoading={isSubmitting}
          rightIcon={!isSubmitting ? <Send className="w-4 h-4" /> : undefined}
        >
          Send Reset Link
        </Button>
      </form>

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

export default ForgotPasswordPage;
