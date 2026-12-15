import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { UserRole } from '../../types';
import { Button } from '../common/Button';
import { WifiOff, RefreshCw, LogOut } from 'lucide-react';

interface ProtectedRouteProps {
  allowedRoles?: UserRole[];
  children?: React.ReactNode;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  allowedRoles,
  children,
}) => {
  const { user, isAuthenticated, isLoading, isServerUnreachable, retryAuth, logout } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-3 border-blue-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-xs font-medium text-slate-500">Verifying session...</p>
        </div>
      </div>
    );
  }

  // Handle Unresolved / Server Unreachable State:
  // When a network failure prevents verifying the stored token against the backend,
  // do NOT silently trust a cached profile or grant authorization.
  // Instead, present an explicit connection retry screen.
  if (isServerUnreachable) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm text-center space-y-5">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 border border-amber-200 text-amber-600 mx-auto">
            <WifiOff className="h-6 w-6" />
          </div>

          <div className="space-y-1.5">
            <h2 className="text-lg font-bold text-slate-900 tracking-tight">
              Backend Service Unreachable
            </h2>
            <p className="text-xs text-slate-500 leading-relaxed max-w-xs mx-auto">
              Unable to connect to the HelpDesk API to verify your authenticated session. Your credentials are safe in local storage.
            </p>
          </div>

          <div className="pt-2 flex flex-col gap-2.5">
            <Button
              onClick={() => retryAuth()}
              className="w-full"
              leftIcon={<RefreshCw className="w-4 h-4" />}
            >
              Retry Connection
            </Button>
            <Button
              variant="outline"
              onClick={logout}
              className="w-full"
              leftIcon={<LogOut className="w-4 h-4" />}
            >
              Sign Out &amp; Return to Login
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    // Preserve requested location for post-login redirect
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    // User role is not authorized for this route: redirect to 403 Forbidden
    return <Navigate to="/403" replace />;
  }

  return children ? <>{children}</> : <Outlet />;
};

export default ProtectedRoute;
