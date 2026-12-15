import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { extractErrorMessage } from '../../utils/errorExtractor';
import { AuthShell } from '../../components/auth/AuthShell';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { Alert } from '../../components/common/Alert';
import { ArrowRight, CheckCircle2, Lock, Mail, User } from 'lucide-react';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const RegisterPage: React.FC = () => {
  const { register, login } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittingStatus, setSubmittingStatus] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{
    name?: string;
    email?: string;
    password?: string;
  }>({});
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [registrationSuccessFallback, setRegistrationSuccessFallback] = useState(false);

  const validateForm = (): boolean => {
    const errors: { name?: string; email?: string; password?: string } = {};
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();

    if (!trimmedName) {
      errors.name = 'Full name is required.';
    } else if (trimmedName.length > 120) {
      errors.name = 'Full name cannot exceed 120 characters.';
    }

    if (!trimmedEmail) {
      errors.email = 'Corporate email is required.';
    } else if (!EMAIL_REGEX.test(trimmedEmail)) {
      errors.email = 'Please enter a valid email address.';
    } else if (trimmedEmail.length > 320) {
      errors.email = 'Email address cannot exceed 320 characters.';
    }

    if (!password) {
      errors.password = 'Password is required.';
    } else if (password.length < 8) {
      errors.password = 'Password must be at least 8 characters long.';
    } else if (password.length > 128) {
      errors.password = 'Password cannot exceed 128 characters.';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    setErrorMessage(null);
    setRegistrationSuccessFallback(false);

    if (!validateForm()) {
      return;
    }

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();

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

          <form onSubmit={handleRegister} noValidate className="space-y-4">
            <Input
              data-testid="register-name"
              label="Full Name"
              placeholder="e.g. Alex Morgan"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (fieldErrors.name) setFieldErrors((prev) => ({ ...prev, name: undefined }));
                if (errorMessage) setErrorMessage(null);
              }}
              error={fieldErrors.name}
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
              onChange={(e) => {
                setEmail(e.target.value);
                if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: undefined }));
                if (errorMessage) setErrorMessage(null);
              }}
              error={fieldErrors.email}
              leftIcon={<Mail className="w-4 h-4" />}
              autoComplete="email"
              disabled={isSubmitting}
              required
            />

            <Input
              data-testid="register-password"
              label="Password"
              type="password"
              placeholder="Min 8 characters"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (fieldErrors.password) setFieldErrors((prev) => ({ ...prev, password: undefined }));
                if (errorMessage) setErrorMessage(null);
              }}
              error={fieldErrors.password}
              leftIcon={<Lock className="w-4 h-4" />}
              enablePasswordToggle
              helperText="Must be at least 8 characters."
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
