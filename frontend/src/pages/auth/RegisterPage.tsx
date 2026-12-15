import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { extractErrorMessage } from '../../utils/errorExtractor';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { Alert } from '../../components/common/Alert';
import { LifeBuoy, Lock, Mail, User, CheckCircle2 } from 'lucide-react';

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
    if (isSubmitting) return; // Prevent duplicate submissions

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
      // Step 1: Call registration API
      await register({
        name: trimmedName,
        email: trimmedEmail,
        password,
      });

      // Step 2: On registration success, auto-login with submitted credentials
      setSubmittingStatus('Signing in...');
      try {
        await login({
          email: trimmedEmail,
          password,
        });

        // Step 3: Clear form memory (password never saved to storage)
        setName('');
        setEmail('');
        setPassword('');

        // Step 4: Redirect authenticated Requester directly to Requester dashboard
        navigate('/requester', { replace: true });
      } catch (loginErr: unknown) {
        // Fallback: Registration succeeded, but automatic login had an issue
        setRegistrationSuccessFallback(true);
        setName('');
        setEmail('');
        setPassword('');
        setErrorMessage('Your account was created successfully, but automatic sign-in failed. Please sign in manually.');
      }
    } catch (err: unknown) {
      const friendlyMessage = extractErrorMessage(err);
      setErrorMessage(friendlyMessage);
    } finally {
      setIsSubmitting(false);
      setSubmittingStatus(null);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-blue-600 text-white shadow-md mb-2">
            <LifeBuoy className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Create HelpDesk Account</h1>
          <p className="text-sm text-slate-500">
            New corporate accounts are provisioned with standard <span className="font-semibold text-slate-700">Employee</span> access
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm space-y-5">
          {registrationSuccessFallback ? (
            <div className="space-y-4 py-2">
              <Alert variant="success" title="Account Provisioned Successfully">
                Your employee account has been created. Please proceed to sign in with your corporate credentials.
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
                  className="w-full"
                  isLoading={isSubmitting}
                >
                  {submittingStatus || 'Register Account'}
                </Button>
              </form>

              <div className="mt-6 text-center text-xs text-slate-500 border-t border-slate-100 pt-4">
                Already have an account?{' '}
                <Link to="/login" className="font-semibold text-blue-600 hover:text-blue-700">
                  Sign in
                </Link>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default RegisterPage;
