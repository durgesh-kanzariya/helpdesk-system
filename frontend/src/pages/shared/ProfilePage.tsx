import React, { useEffect, useState } from 'react';
import { Mail, ShieldCheck, User, Check } from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { Alert } from '../../components/common/Alert';
import { Badge } from '../../components/common/Badge';
import { useAuth } from '../../hooks/useAuth';
import { extractErrorMessage } from '../../utils/errorExtractor';

export const ProfilePage: React.FC = () => {
  const { user, updateProfile } = useAuth();
  const [name, setName] = useState(user?.name ?? '');
  const [nameError, setNameError] = useState<string | undefined>(undefined);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [notification, setNotification] = useState<{
    variant: 'success' | 'error';
    message: string;
  } | null>(null);

  useEffect(() => {
    if (user?.name !== undefined) {
      setName(user.name);
    }
  }, [user?.name]);

  if (!user) return null;

  const trimmedName = name.trim();
  const hasChanges = trimmedName !== user.name;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotification(null);
    setNameError(undefined);

    if (!trimmedName) {
      setNameError('Full name is required.');
      return;
    }
    if (trimmedName.length > 120) {
      setNameError('Full name cannot exceed 120 characters.');
      return;
    }

    setIsSubmitting(true);
    try {
      await updateProfile({ name: trimmedName });
      setNotification({
        variant: 'success',
        message: 'Your profile name has been updated.',
      });
    } catch (err) {
      setNotification({
        variant: 'error',
        message: extractErrorMessage(err),
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 w-full">
      <PageHeader
        breadcrumb="Account / Profile"
        title="My Profile"
        description="Update your display name and review your workspace account details."
      />

      {notification && (
        <Alert variant={notification.variant} onClose={() => setNotification(null)}>
          {notification.message}
        </Alert>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
          <div className="pb-3 border-b border-slate-100">
            <h2 className="text-base font-semibold text-slate-900">Personal Information</h2>
            <p className="text-sm text-slate-500 mt-0.5">
              This name appears on tickets, comments, and activity history across HelpDesk.
            </p>
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <Input
              data-testid="profile-name-input"
              label="Full Name"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (nameError) setNameError(undefined);
                if (notification) setNotification(null);
              }}
              error={nameError}
              leftIcon={<User className="w-4 h-4" />}
              maxLength={120}
              disabled={isSubmitting}
              required
            />

            <div className="flex justify-end pt-2">
              <Button
                data-testid="profile-save-btn"
                type="submit"
                isLoading={isSubmitting}
                disabled={!hasChanges || !trimmedName}
                leftIcon={!isSubmitting ? <Check className="w-4 h-4" /> : undefined}
              >
                Save Changes
              </Button>
            </div>
          </form>
        </div>

        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
          <div className="pb-3 border-b border-slate-100">
            <h2 className="text-base font-semibold text-slate-900">Account Details</h2>
          </div>

          <div className="space-y-4">
            <div>
              <span className="text-sm text-slate-500 flex items-center gap-1.5 mb-1">
                <Mail className="w-4 h-4" /> Email Address
              </span>
              <span className="text-base font-medium text-slate-900 break-all">{user.email}</span>
            </div>

            <div>
              <span className="text-sm text-slate-500 flex items-center gap-1.5 mb-1.5">
                <ShieldCheck className="w-4 h-4" /> Workspace Role
              </span>
              <Badge variant={user.role === 'Admin' ? 'purple' : 'primary'} size="sm">
                {user.role}
              </Badge>
            </div>

            <div>
              <span className="text-sm text-slate-500 block mb-1.5">Account Status</span>
              <Badge variant="success" size="sm">
                Active
              </Badge>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProfilePage;
