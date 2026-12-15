import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldAlert, ArrowLeft } from 'lucide-react';
import { Button } from '../../components/common/Button';
import { useAuth } from '../../hooks/useAuth';

export const ForbiddenPage: React.FC = () => {
  const { user } = useAuth();
  const returnDestination =
    user?.role === 'Admin'
      ? '/admin'
      : user?.role === 'Assignee'
      ? '/assignee'
      : user?.role === 'Requester'
      ? '/requester'
      : '/login';
  const returnLabel =
    user?.role === 'Admin'
      ? 'Return to Admin Console'
      : user?.role === 'Assignee'
      ? 'Return to Assignee Portal'
      : user?.role === 'Requester'
      ? 'Return to Requester Portal'
      : 'Return to Login';

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
      <div className="max-w-md w-full text-center space-y-5">
        <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-100 text-rose-600 mb-2">
          <ShieldAlert className="h-8 w-8" />
        </div>
        <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">403 - Access Forbidden</h1>
        <p className="text-sm text-slate-500 leading-relaxed">
          You do not possess the required permissions to access this page.
        </p>
        <div>
          <Link to={returnDestination}>
            <Button variant="outline" leftIcon={<ArrowLeft className="w-4 h-4" />}>
              {returnLabel}
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
};

export default ForbiddenPage;
