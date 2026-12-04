import React from 'react';
import { PageHeader } from '../../components/common/PageHeader';
import { DataTable, Column } from '../../components/common/DataTable';
import { Badge } from '../../components/common/Badge';
import { mockUsers } from '../../mockData';
import { AdminUserResponse } from '../../types';

export const UserManagementPage: React.FC = () => {
  const columns: Column<AdminUserResponse>[] = [
    {
      header: 'User Account',
      cell: (user) => (
        <div>
          <div className="font-semibold text-slate-900">{user.name}</div>
          <div className="text-xs text-slate-400 mt-0.5">{user.email}</div>
        </div>
      ),
      className: 'w-72',
    },
    {
      header: 'Assigned Role',
      cell: (user) => (
        <Badge variant={user.role === 'Admin' ? 'purple' : 'primary'} size="sm">
          {user.role}
        </Badge>
      ),
      className: 'w-32',
    },
    {
      header: 'Account Status',
      cell: (user) => (
        <Badge variant={user.isActive ? 'success' : 'default'} size="sm" dot>
          {user.isActive ? 'Active' : 'Inactive'}
        </Badge>
      ),
      className: 'w-32',
    },
    {
      header: 'Active Assigned Tickets',
      cell: (user) => (
        <span className="font-mono text-xs font-semibold text-slate-700 bg-slate-50 px-2.5 py-1 rounded border border-slate-200">
          {user.openAssignedTicketsCount} open {user.openAssignedTicketsCount === 1 ? 'ticket' : 'tickets'}
        </span>
      ),
      className: 'w-48',
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumb="Administration Console / Security"
        title="User & Staff Management"
        description="View employee accounts, assign administrative privileges, and manage account activation status."
      />

      {/* Explicit Development Preview Notice */}
      <div className="flex items-center gap-2.5 rounded-lg bg-amber-50 border border-amber-200 px-4 py-2.5 text-xs text-amber-800">
        <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
        <span>
          <strong className="font-semibold">Development Preview Data:</strong> User management and role administration APIs (`GET /api/users`, `PATCH /api/users/:id/role`) will connect in Phase 5.
        </span>
      </div>

      <DataTable
        columns={columns}
        data={mockUsers}
        keyExtractor={(u) => u.id}
      />
    </div>
  );
};
