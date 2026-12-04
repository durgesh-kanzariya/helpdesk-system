import React from 'react';
import { useRouteError, isRouteErrorResponse, Link } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, RefreshCw } from 'lucide-react';
import { Button } from './Button';

/**
 * Route-level Error Boundary fallback for unexpected React exceptions or routing errors.
 */
export const RouteErrorBoundary: React.FC = () => {
  const error = useRouteError();

  let title = 'An Unexpected Error Occurred';
  let description =
    'Something went wrong while rendering this section. Please try refreshing or return to your workspace.';

  if (isRouteErrorResponse(error)) {
    if (error.status === 404) {
      title = '404 - Resource Not Found';
      description = 'The requested resource could not be found.';
    } else if (error.status === 403) {
      title = '403 - Access Denied';
      description = 'You do not have permission to view this resource.';
    } else {
      title = `Error ${error.status}`;
      description = error.statusText || description;
    }
  } else if (error instanceof Error && error.message) {
    description = error.message;
  }

  return (
    <div className="min-h-[400px] flex items-center justify-center p-6">
      <div className="max-w-md w-full rounded-2xl border border-rose-200 bg-rose-50/50 p-8 text-center space-y-4 shadow-sm">
        <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-100 text-rose-600 mb-2">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <h2 className="text-xl font-bold text-slate-900">{title}</h2>
        <p className="text-sm text-slate-600 leading-relaxed">{description}</p>
        <div className="flex items-center justify-center gap-3 pt-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => window.location.reload()}
            leftIcon={<RefreshCw className="w-4 h-4" />}
          >
            Reload Page
          </Button>
          <Link to="/">
            <Button size="sm" leftIcon={<ArrowLeft className="w-4 h-4" />}>
              Return Home
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
};

export default RouteErrorBoundary;
