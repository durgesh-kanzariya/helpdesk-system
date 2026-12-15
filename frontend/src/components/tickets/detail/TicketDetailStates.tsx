import React from 'react';
import { AlertCircle, ArrowLeft, HelpCircle, RefreshCw } from 'lucide-react';
import { PageHeader } from '../../common/PageHeader';
import { Button } from '../../common/Button';
import { extractErrorMessage } from '../../../utils/errorExtractor';

interface TicketStateProps {
  isAdminView: boolean;
  onBack: () => void;
}

export const TicketNotFoundView: React.FC<TicketStateProps> = ({ isAdminView, onBack }) => (
  <div className="space-y-6 max-w-5xl">
    <PageHeader
      breadcrumb={
        isAdminView
          ? 'Administration Console / Tickets / Not Found'
          : 'Employee Workspace / My Requests / Not Found'
      }
      title="Ticket Not Found"
      actions={
        <Button variant="outline" size="sm" onClick={onBack} leftIcon={<ArrowLeft className="w-4 h-4" />}>
          {isAdminView ? 'Back to All Tickets' : 'Back to Requests'}
        </Button>
      }
    />
    <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center space-y-4 shadow-sm">
      <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-600 mb-2">
        <HelpCircle className="h-8 w-8" />
      </div>
      <h2 className="text-xl font-bold text-slate-900">404 - Ticket Not Found</h2>
      <p className="text-sm text-slate-500 max-w-md mx-auto leading-relaxed">
        The support ticket you are looking for does not exist, has been removed, or you do not have permission to view it.
      </p>
      <div className="pt-2">
        <Button variant="outline" onClick={onBack} leftIcon={<ArrowLeft className="w-4 h-4" />}>
          {isAdminView ? 'Back to All Tickets' : 'Back to Requests'}
        </Button>
      </div>
    </div>
  </div>
);

export const TicketDetailSkeleton: React.FC<TicketStateProps> = ({ isAdminView, onBack }) => (
  <div className="space-y-6 max-w-5xl animate-pulse">
    <div className="flex items-center justify-between">
      <div className="space-y-2">
        <div className="h-3.5 w-48 bg-slate-200 rounded" />
        <div className="h-7 w-72 bg-slate-300 rounded" />
      </div>
      <Button variant="outline" size="sm" onClick={onBack} leftIcon={<ArrowLeft className="w-4 h-4" />} disabled>
        {isAdminView ? 'Back to All Tickets' : 'Back to Requests'}
      </Button>
    </div>
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 space-y-6">
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
          <div className="h-4 w-32 bg-slate-200 rounded" />
          <div className="space-y-2 py-2">
            <div className="h-4 w-full bg-slate-100 rounded" />
            <div className="h-4 w-5/6 bg-slate-100 rounded" />
            <div className="h-4 w-4/6 bg-slate-100 rounded" />
          </div>
        </div>
      </div>
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <div className="h-4 w-24 bg-slate-200 rounded" />
        <div className="h-5 w-24 bg-slate-200 rounded" />
        <div className="h-5 w-20 bg-slate-200 rounded" />
      </div>
    </div>
  </div>
);

export const TicketDetailErrorView: React.FC<
  TicketStateProps & { error: unknown; onRetry: () => void }
> = ({ isAdminView, onBack, error, onRetry }) => (
  <div className="space-y-6 max-w-5xl">
    <PageHeader
      breadcrumb={isAdminView ? 'Administration Console / Tickets' : 'Employee Workspace / My Requests'}
      title="Error Loading Ticket"
      actions={
        <Button variant="outline" size="sm" onClick={onBack} leftIcon={<ArrowLeft className="w-4 h-4" />}>
          {isAdminView ? 'Back to All Tickets' : 'Back to Requests'}
        </Button>
      }
    />
    <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-8 sm:p-12 text-center space-y-4">
      <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-rose-100 text-rose-600 mb-2">
        <AlertCircle className="w-6 h-6" />
      </div>
      <div>
        <h3 className="text-base font-semibold text-rose-900 mb-1">Failed to load ticket details</h3>
        <p className="text-sm text-rose-700 max-w-md mx-auto">{extractErrorMessage(error)}</p>
      </div>
      <div>
        <Button
          variant="outline"
          size="sm"
          onClick={onRetry}
          leftIcon={<RefreshCw className="w-4 h-4" />}
          className="bg-white hover:bg-rose-50 border-rose-300 text-rose-800"
        >
          Retry
        </Button>
      </div>
    </div>
  </div>
);
