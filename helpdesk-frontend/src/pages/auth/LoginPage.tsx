import React, { useState } from 'react';
import { Link, useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { extractErrorMessage } from '../../utils/errorExtractor';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { Alert } from '../../components/common/Alert';
import { LifeBuoy, Lock, Mail } from 'lucide-react';

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { login } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Check if user was redirected here due to an expired session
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

      // Post-login redirect logic preserving original destination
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
          navigate(!from.startsWith('/admin') && !from.startsWith('/assigned') && !from.startsWith('/assignee') ? from : '/requester', { replace: true });
        }
      } else {
        navigate(defaultPath, { replace: true });
      }
    } catch (err: unknown) {
      const friendlyMessage = extractErrorMessage(err);
      setErrorMessage(friendlyMessage);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-blue-600 text-white shadow-md mb-2">
            <LifeBuoy className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Sign in to HelpDesk</h1>
          <p className="text-sm text-slate-500">Enter your corporate credentials to access your support portal</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm space-y-5">
          {/* Expired Session Notice */}
          {isSessionExpired && !errorMessage && (
            <Alert variant="warning">
              Your session has expired. Please sign in again to continue.
            </Alert>
          )}

          {/* Error Notice */}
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
            >
              Sign In
            </Button>
          </form>

          <div className="mt-6 text-center text-xs text-slate-500 border-t border-slate-100 pt-4">
            Don't have an account yet?{' '}
            <Link to="/register" className="font-semibold text-blue-600 hover:text-blue-700">
              Register here
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
