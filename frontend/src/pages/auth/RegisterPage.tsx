import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { extractErrorMessage } from '../../utils/errorExtractor';
import { AuthShell } from '../../components/auth/AuthShell';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { Alert } from '../../components/common/Alert';
import { ArrowRight, CheckCircle2, Lock, Mail, User } from 'lucide-react';

export const RegisterPage: React.FC = () => {
  const { register, login } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittingStatus, setSubmittingStatus] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [registrationSuccessFallback, setRegistrationSuccessFallback] = useState(false);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    setErrorMessage(null);
    setRegistrationSuccessFallback(false);

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();

    if (!trimmedName || !trimmedEmail || !password) {
      setErrorMessage('All registration fields are required.');
      return;
    }
    if (password.length < 6) {
      setErrorMessage('Password must be at least 6 characters long.');
      return;
    }

    setIsSubmitting(true);
    setSubmittingStatus('Creating corporate account...');

    try {
      await register({
        name: trimmedName,
        email: trimmedEmail,
        password,
      });

      setSubmittingStatus('Signing in...');
      try {
        await login({
          email: trimmedEmail,
          password,
        });

        setName('');
        setEmail('');
        setPassword('');

        navigate('/requester', { replace: true });
      } catch {
        setRegistrationSuccessFallback(true);
        setName('');
        setEmail('');
        setPassword('');
        setErrorMessage(
          'Your account was created successfully, but automatic sign-in failed. Please sign in manually.'
        );
      }
    } catch (err: unknown) {
      setErrorMessage(extractErrorMessage(err));
    } finally {
      setIsSubmitting(false);
      setSubmittingStatus(null);
    }
  };

  return (
    <AuthShell
      title="Create your account"
      subtitle={
        <>
          New corporate accounts are provisioned with standard{' '}
          <span className="font-semibold text-[#454139]">Requester</span> access.
        </>
      }
    >
      {registrationSuccessFallback ? (
        <div className="space-y-4 py-2">
          <Alert variant="success" title="Account Provisioned Successfully">
            Your employee account has been created. Please proceed to sign in with your corporate
            credentials.
          </Alert>

          <Link to="/login" className="block w-full">
            <Button className="w-full" leftIcon={<CheckCircle2 className="w-4 h-4" />}>
              Proceed to Sign In
            </Button>
          </Link>
        </div>
      ) : (
        <>
          {errorMessage && (
            <Alert variant="error" onClose={() => setErrorMessage(null)}>
              {errorMessage}
            </Alert>
          )}

          <form onSubmit={handleRegister} className="space-y-4">
            <Input
              data-testid="register-name"
              label="Full Name"
              placeholder="e.g. Alex Morgan"
              value={name}
              onChange={(e) => setName(e.target.value)}
              leftIcon={<User className="w-4 h-4" />}
              autoComplete="name"
              disabled={isSubmitting}
              required
            />

            <Input
              data-testid="register-email"
              label="Corporate Email"
              type="email"
              placeholder="name@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              leftIcon={<Mail className="w-4 h-4" />}
              autoComplete="email"
              disabled={isSubmitting}
              required
            />

            <Input
              data-testid="register-password"
              label="Password"
              type="password"
              placeholder="Min 6 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              leftIcon={<Lock className="w-4 h-4" />}
              enablePasswordToggle
              helperText="Must be at least 6 characters."
              autoComplete="new-password"
              disabled={isSubmitting}
              required
            />

            <Button
              data-testid="register-submit"
              type="submit"
              className="w-full mt-2"
              isLoading={isSubmitting}
              rightIcon={!isSubmitting ? <ArrowRight className="w-4 h-4" /> : undefined}
            >
              {submittingStatus || 'Register Account'}
            </Button>
          </form>

          <div className="text-center text-xs text-[#777168] border-t border-[#e9e4dc] pt-5">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-[#a84f36] hover:text-[#793824] hover:underline">
              Sign in instead
            </Link>
          </div>
        </>
      )}
    </AuthShell>
  );
};

export default RegisterPage;
