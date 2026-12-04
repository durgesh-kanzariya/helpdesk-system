import React from 'react';
import { Link } from 'react-router-dom';
import { HelpCircle, ArrowLeft } from 'lucide-react';
import { Button } from '../../components/common/Button';
import { useAuth } from '../../hooks/useAuth';

export const NotFoundPage: React.FC = () => {
  const { user, isAuthenticated } = useAuth();
  const returnDestination = !isAuthenticated ? '/login' : (user?.role === 'Admin' ? '/admin' : '/dashboard');

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
      <div className="max-w-md w-full text-center space-y-5">
        <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-600 mb-2">
          <HelpCircle className="h-8 w-8" />
        </div>
        <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">404 - Page Not Found</h1>
        <p className="text-sm text-slate-500 leading-relaxed">
          The requested route does not exist or has been relocated within the HelpDesk portal.
        </p>
        <div>
          <Link to={returnDestination}>
            <Button variant="outline" leftIcon={<ArrowLeft className="w-4 h-4" />}>
              Return to HelpDesk
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
};

export default NotFoundPage;
