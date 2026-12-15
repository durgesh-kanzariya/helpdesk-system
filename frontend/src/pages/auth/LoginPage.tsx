import React, { useState } from 'react';
import { Link, useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { extractErrorMessage } from '../../utils/errorExtractor';
import { AuthShell } from '../../components/auth/AuthShell';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { Alert } from '../../components/common/Alert';
import { ArrowRight, Lock, Mail } from 'lucide-react';

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { login } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isSessionExpired = searchParams.get('expired') === 'true';

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setErrorMessage('Please enter your corporate email address.');
      return;
    }
    if (!password) {
      setErrorMessage('Please enter your account password.');
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await login({
        email: trimmedEmail,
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
      subtitle="Sign in with your corporate credentials to access your support workspace."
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

      <form onSubmit={handleLogin} className="space-y-4">
        <Input
          data-testid="login-email"
          label="Work Email"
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
          data-testid="login-password"
          label="Password"
          type="password"
          placeholder="••••••••"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          leftIcon={<Lock className="w-4 h-4" />}
          enablePasswordToggle
          autoComplete="current-password"
          disabled={isSubmitting}
          required
        />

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
