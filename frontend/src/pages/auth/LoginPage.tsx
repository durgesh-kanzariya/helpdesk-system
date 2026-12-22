import React, { useState } from 'react';
import { Link, useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { extractErrorMessage } from '../../utils/errorExtractor';
import { AuthShell } from '../../components/auth/AuthShell';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { Alert } from '../../components/common/Alert';
import { ArrowRight, Lock, Mail } from 'lucide-react';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { login } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isSessionExpired = searchParams.get('expired') === 'true';

  const validateForm = (): boolean => {
    const errors: { email?: string; password?: string } = {};
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      errors.email = 'Please enter your work email address.';
    } else if (!EMAIL_REGEX.test(trimmedEmail)) {
      errors.email = 'Please enter a valid email address.';
    }

    if (!password) {
      errors.password = 'Please enter your password.';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!validateForm()) {
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await login({
        email: email.trim(),
        password,
      });

      const from = (location.state as { from?: Location })?.from?.pathname;
      const defaultPath =
        response.user.role === 'Admin'
          ? '/admin'
          : response.user.role === 'Assignee'
          ? '/assignee'
          : '/requester';

      if (from && from !== '/login' && from !== '/register' && from !== '/403' && from !== '/404') {
        if (response.user.role === 'Admin') {
          navigate(from.startsWith('/admin') ? from : '/admin', { replace: true });
        } else if (response.user.role === 'Assignee') {
          navigate(!from.startsWith('/admin') ? from : '/assignee', { replace: true });
        } else {
          navigate(
            !from.startsWith('/admin') && !from.startsWith('/assigned') && !from.startsWith('/assignee')
              ? from
              : '/requester',
            { replace: true }
          );
        }
      } else {
        navigate(defaultPath, { replace: true });
      }
    } catch (err: unknown) {
      setErrorMessage(extractErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in with your credentials to access your support workspace."
    >
      {isSessionExpired && !errorMessage && (
        <Alert variant="warning">
          Your session has expired. Please sign in again to continue.
        </Alert>
      )}

      {errorMessage && (
        <Alert variant="error" onClose={() => setErrorMessage(null)}>
          {errorMessage}
        </Alert>
      )}

      <form onSubmit={handleLogin} noValidate className="space-y-4">
        <Input
          data-testid="login-email"
          label="Work Email"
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
          data-testid="login-password"
          label="Password"
          type="password"
          placeholder="••••••••"
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            if (fieldErrors.password) setFieldErrors((prev) => ({ ...prev, password: undefined }));
            if (errorMessage) setErrorMessage(null);
          }}
          error={fieldErrors.password}
          leftIcon={<Lock className="w-4 h-4" />}
          enablePasswordToggle
          autoComplete="current-password"
          disabled={isSubmitting}
          required
        />

        <div className="flex justify-end">
          <Link
            to="/forgot-password"
            className="text-xs font-medium text-[#a84f36] hover:text-[#793824] hover:underline"
          >
            Forgot password?
          </Link>
        </div>

        <Button
          data-testid="login-submit"
          type="submit"
          className="w-full mt-2"
          isLoading={isSubmitting}
          rightIcon={!isSubmitting ? <ArrowRight className="w-4 h-4" /> : undefined}
        >
          Sign In
        </Button>
      </form>

      <div className="text-center text-xs text-[#777168] border-t border-[#e9e4dc] pt-5">
        Don&apos;t have an account yet?{' '}
        <Link to="/register" className="font-semibold text-[#a84f36] hover:text-[#793824] hover:underline">
          Create an account
        </Link>
      </div>
    </AuthShell>
  );
};

export default LoginPage;
