import React from 'react';
import { Link } from 'react-router-dom';
import { LifeBuoy, User, ShieldCheck, ArrowRight, Layers, Lock, AlertCircle } from 'lucide-react';

export const WelcomePage: React.FC = () => {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-xl text-center space-y-3">
        <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-md mb-2">
          <LifeBuoy className="h-8 w-8" />
        </div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">
          HelpDesk Management System
        </h1>
        <p className="text-sm text-slate-500 max-w-md mx-auto">
          Frontend Foundation &amp; Enterprise Design System
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-xl px-4 sm:px-0">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm space-y-6">
          {/* Explicit Development Preview Notice */}
          <div className="flex items-start gap-3 rounded-lg bg-amber-50/80 border border-amber-200 p-3.5 text-xs text-amber-900">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold block mb-0.5">Development Preview Notice:</span>
              Authentication and role-based access control are not yet connected (Phase 2). This portal switcher is a development-only tool allowing review of both the Employee and Admin layouts.
            </div>
          </div>

          <div>
            <h2 className="text-base font-semibold text-slate-900 mb-1">
              Select Workspace Preview
            </h2>
            <p className="text-xs text-slate-500">
              Explore the two distinct layouts and dashboard shells built with clean enterprise styling:
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Employee Card */}
            <Link
              to="/dashboard"
              className="flex flex-col justify-between p-5 rounded-xl border border-slate-200 bg-slate-50/50 hover:bg-blue-50/60 hover:border-blue-300 transition-all group"
            >
              <div>
                <div className="h-10 w-10 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center mb-3">
                  <User className="h-5 w-5" />
                </div>
                <h3 className="font-semibold text-slate-900 text-sm group-hover:text-blue-700 transition-colors">
                  Employee Portal
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  View submitted requests, submit new tickets, and inspect assigned tasks.
                </p>
              </div>
              <div className="mt-4 flex items-center gap-1.5 text-xs font-semibold text-blue-600">
                Launch Employee Portal <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
              </div>
            </Link>

            {/* Admin Card */}
            <Link
              to="/admin"
              className="flex flex-col justify-between p-5 rounded-xl border border-slate-200 bg-slate-50/50 hover:bg-purple-50/60 hover:border-purple-300 transition-all group"
            >
              <div>
                <div className="h-10 w-10 rounded-lg bg-purple-100 text-purple-700 flex items-center justify-center mb-3">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <h3 className="font-semibold text-slate-900 text-sm group-hover:text-purple-700 transition-colors">
                  Admin Console
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Operations overview, global ticket queue, service catalog configuration, and user management.
                </p>
              </div>
              <div className="mt-4 flex items-center gap-1.5 text-xs font-semibold text-purple-600">
                Launch Admin Console <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
              </div>
            </Link>
          </div>

          <div className="border-t border-slate-100 pt-5">
            <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">
              Authentication Placeholders (Phase 2 Preview)
            </h4>
            <div className="flex flex-wrap gap-2 text-xs">
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 transition-colors"
              >
                <Lock className="w-3.5 h-3.5 text-slate-400" /> Sign In
              </Link>
              <Link
                to="/register"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 transition-colors"
              >
                <Layers className="w-3.5 h-3.5 text-slate-400" /> Register Account
              </Link>
              <Link
                to="/403"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 transition-colors"
              >
                403 Forbidden Screen
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
