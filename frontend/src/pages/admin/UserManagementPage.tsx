import React, { useState } from 'react';
import { Tags, Unlock, ShieldAlert, Users } from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { DataTable, Column } from '../../components/common/DataTable';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Alert } from '../../components/common/Alert';
import { AdminAuditLogTab } from '../../components/admin/AdminAuditLogTab';
import { AssigneeScopeModal } from '../../components/admin/AssigneeScopeModal';
import {
  useUsers,
  useUpdateUserRole,
  useSetUserActive,
  useUpdateUserCategories,
  useUpdateUserSubCategories,
  useUnlockUser,
} from '../../hooks/useUsers';
import { useCatalogTree } from '../../hooks/useCatalog';
import { AdminUserResponse, UserRole } from '../../types';
import { extractErrorMessage } from '../../utils/errorExtractor';

export const UserManagementPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'users' | 'audit'>('users');
  const { data: usersPage, isLoading, isError, error, refetch } = useUsers(1, 100);
  const { data: catalogTree } = useCatalogTree();
  const updateRoleMutation = useUpdateUserRole();
  const setActiveMutation = useSetUserActive();
  const updateCategoriesMutation = useUpdateUserCategories();
  const updateSubCategoriesMutation = useUpdateUserSubCategories();
  const unlockMutation = useUnlockUser();

  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [categoryModalUser, setCategoryModalUser] = useState<AdminUserResponse | null>(null);

  const users = usersPage?.items || [];
  const categories = catalogTree || [];

  const runAction = async (fn: () => Promise<void>, successMessage?: string) => {
    setActionError(null);
    setActionSuccess(null);
    try {
      await fn();
      if (successMessage) setActionSuccess(successMessage);
    } catch (err) {
      setActionError(extractErrorMessage(err));
    }
  };

  const openCategoryModal = (user: AdminUserResponse) => {
    setActionError(null);
    setCategoryModalUser(user);
  };

  const handleSaveScope = async (userId: number, categoryIds: number[], subCategoryIds: number[]) => {
    const prevCats = [...(categoryModalUser?.assignedCategoryIds || [])].sort((a, b) => a - b);
    const nextCats = [...categoryIds].sort((a, b) => a - b);
    const catsChanged = prevCats.length !== nextCats.length || prevCats.some((id, idx) => id !== nextCats[idx]);

    const prevSubs = [...(categoryModalUser?.assignedSubCategoryIds || [])].sort((a, b) => a - b);
    const nextSubs = [...subCategoryIds].sort((a, b) => a - b);
    const subsChanged = prevSubs.length !== nextSubs.length || prevSubs.some((id, idx) => id !== nextSubs[idx]);

    if (!catsChanged && !subsChanged) {
      setCategoryModalUser(null);
      return;
    }

    await runAction(async () => {
      if (catsChanged) await updateCategoriesMutation.mutateAsync({ userId, categoryIds });
      if (subsChanged) await updateSubCategoriesMutation.mutateAsync({ userId, subCategoryIds });
      setCategoryModalUser(null);
    }, 'Assignee categories and subcategories updated.');
  };

  const getRoleBadgeVariant = (role: UserRole) =>
    role === 'Admin' ? 'purple' : role === 'Assignee' ? 'info' : 'primary';

  const columns: Column<AdminUserResponse>[] = [
    {
      header: 'User Account',
      cell: (user) => (
        <div>
          <div className="font-semibold text-slate-900">{user.name}</div>
          <div className="text-sm text-slate-500 mt-0.5">{user.email}</div>
        </div>
      ),
    },
    {
      header: 'Role',
      cell: (user) => (
        <div className="flex items-center gap-2">
          <Badge variant={getRoleBadgeVariant(user.role)} size="sm">{user.role}</Badge>
          <select
            data-testid={`user-role-select-${user.id}`}
            aria-label={`Role for ${user.name}`}
            value={user.role}
            onChange={(e) => runAction(() => updateRoleMutation.mutateAsync({ userId: user.id, role: e.target.value as UserRole }))}
            disabled={updateRoleMutation.isPending}
            className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-700 focus:border-blue-500 focus:outline-none"
          >
            <option value="Requester">Requester</option>
            <option value="Assignee">Assignee</option>
            <option value="Admin">Admin</option>
          </select>
        </div>
      ),
    },
    {
      header: 'Assigned Categories & Subs',
      cell: (user) => {
        if (user.role !== 'Assignee') return <span className="text-sm text-slate-400">—</span>;
        const assignedCatNames = categories.filter((c) => user.assignedCategoryIds?.includes(c.id)).map((c) => c.name);
        const assignedSubNames = categories.flatMap((c) =>
          (c.subcategories || []).filter((s) => user.assignedSubCategoryIds?.includes(s.id)).map((s) => `${c.name} › ${s.name}`)
        );
        return (
          <div className="flex items-center gap-1.5 flex-wrap">
            {assignedCatNames.map((name) => <Badge key={`c-${name}`} variant="default" size="sm">{name}</Badge>)}
            {assignedSubNames.map((name) => <Badge key={`s-${name}`} variant="info" size="sm">{name}</Badge>)}
            {assignedCatNames.length === 0 && assignedSubNames.length === 0 && (
              <span className="text-sm text-amber-600">Unassigned</span>
            )}
            <Button data-testid={`user-categories-btn-${user.id}`} size="sm" variant="outline" onClick={() => openCategoryModal(user)} leftIcon={<Tags className="w-3 h-3" />}>
              Configure
            </Button>
          </div>
        );
      },
    },
    {
      header: 'Status',
      cell: (user) => (
        <div className="flex items-center gap-2 flex-wrap">
          <Badge variant={user.isActive ? 'success' : 'default'} size="sm" dot>{user.isActive ? 'Active' : 'Inactive'}</Badge>
          {user.isLockedOut && <Badge variant="warning" size="sm">Locked</Badge>}
          <Button
            data-testid={`user-active-btn-${user.id}`}
            size="sm"
            variant="outline"
            onClick={() => runAction(() => setActiveMutation.mutateAsync({ userId: user.id, isActive: !user.isActive }))}
            disabled={setActiveMutation.isPending}
          >
            {user.isActive ? 'Deactivate' : 'Activate'}
          </Button>
          {user.isLockedOut && (
            <Button
              data-testid={`user-unlock-btn-${user.id}`}
              size="sm"
              variant="outline"
              onClick={() => runAction(() => unlockMutation.mutateAsync(user.id), `Account for ${user.name} has been unlocked.`)}
              disabled={unlockMutation.isPending}
              leftIcon={<Unlock className="w-3 h-3" />}
            >
              Unlock
            </Button>
          )}
        </div>
      ),
    },
    {
      header: 'Active Tickets',
      cell: (user) => (
        <span className="font-mono text-xs font-semibold text-slate-700 bg-slate-50 px-2.5 py-1 rounded border border-slate-200">
          {user.activeAssignments ?? user.openAssignedTicketsCount ?? 0} open
        </span>
      ),
    },
  ];

  const tabClass = (active: boolean) =>
    `inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
      active ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-800'
    }`;

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumb="Administration Console / Security"
        title="User & Staff Management"
        description="Manage Requester, Assignee, and Admin roles, assign categories to agents, unlock accounts, and review audit logs."
      />

      <div className="flex items-center gap-2 border-b border-slate-200">
        <button type="button" onClick={() => setActiveTab('users')} className={tabClass(activeTab === 'users')}>
          <Users className="w-4 h-4" /> Users ({users.length})
        </button>
        <button type="button" data-testid="admin-audit-tab" onClick={() => setActiveTab('audit')} className={tabClass(activeTab === 'audit')}>
          <ShieldAlert className="w-4 h-4" /> Security Audit Log
        </button>
      </div>

      {actionError && <Alert variant="error" title="Action failed" onClose={() => setActionError(null)}>{actionError}</Alert>}
      {actionSuccess && <Alert variant="success" onClose={() => setActionSuccess(null)}>{actionSuccess}</Alert>}

      {activeTab === 'users' ? (
        isError ? (
          <Alert variant="error" title="Unable to load users">
            <div className="flex items-center justify-between gap-3">
              <span>{extractErrorMessage(error)}</span>
              <Button size="sm" variant="outline" onClick={() => refetch()}>Retry</Button>
            </div>
          </Alert>
        ) : (
          <DataTable columns={columns} data={users} keyExtractor={(u) => u.id} isLoading={isLoading} />
        )
      ) : (
        <AdminAuditLogTab />
      )}

      <AssigneeScopeModal
        user={categoryModalUser}
        categories={categories}
        isSaving={updateCategoriesMutation.isPending || updateSubCategoriesMutation.isPending}
        onClose={() => setCategoryModalUser(null)}
        onSave={handleSaveScope}
      />
    </div>
  );
};
