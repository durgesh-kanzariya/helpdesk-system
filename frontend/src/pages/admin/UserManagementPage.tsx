import React, { useState } from 'react';
import { PageHeader } from '../../components/common/PageHeader';
import { DataTable, Column } from '../../components/common/DataTable';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Alert } from '../../components/common/Alert';
import { Modal } from '../../components/common/Modal';
import {
  useUsers,
  useUpdateUserRole,
  useSetUserActive,
  useUpdateUserCategories,
} from '../../hooks/useUsers';
import { useCatalogTree } from '../../hooks/useCatalog';
import { AdminUserResponse, UserRole } from '../../types';
import { extractErrorMessage } from '../../utils/errorExtractor';
import { Tags } from 'lucide-react';

export const UserManagementPage: React.FC = () => {
  const { data: usersPage, isLoading, isError, error, refetch } = useUsers(1, 100);
  const { data: catalogTree } = useCatalogTree();
  const updateRoleMutation = useUpdateUserRole();
  const setActiveMutation = useSetUserActive();
  const updateCategoriesMutation = useUpdateUserCategories();

  const [actionError, setActionError] = useState<string | null>(null);
  const [categoryModalUser, setCategoryModalUser] = useState<AdminUserResponse | null>(null);
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<number[]>([]);

  const users = usersPage?.items || [];
  const categories = catalogTree || [];

  const handleRoleChange = async (userId: number, role: UserRole) => {
    setActionError(null);
    try {
      await updateRoleMutation.mutateAsync({ userId, role });
    } catch (err) {
      setActionError(extractErrorMessage(err));
    }
  };

  const handleToggleActive = async (user: AdminUserResponse) => {
    setActionError(null);
    try {
      await setActiveMutation.mutateAsync({ userId: user.id, isActive: !user.isActive });
    } catch (err) {
      setActionError(extractErrorMessage(err));
    }
  };

  const openCategoryModal = (user: AdminUserResponse) => {
    setActionError(null);
    setCategoryModalUser(user);
    setSelectedCategoryIds(user.assignedCategoryIds || []);
  };

  const toggleCategoryId = (categoryId: number) => {
    setSelectedCategoryIds((prev) =>
      prev.includes(categoryId) ? prev.filter((id) => id !== categoryId) : [...prev, categoryId]
    );
  };

  const handleSaveCategories = async () => {
    if (!categoryModalUser) return;
    setActionError(null);
    try {
      await updateCategoriesMutation.mutateAsync({
        userId: categoryModalUser.id,
        categoryIds: selectedCategoryIds,
      });
      setCategoryModalUser(null);
    } catch (err) {
      setActionError(extractErrorMessage(err));
    }
  };

  const getRoleBadgeVariant = (role: UserRole) => {
    if (role === 'Admin') return 'purple';
    if (role === 'Assignee') return 'info';
    return 'primary';
  };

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
          <Badge variant={getRoleBadgeVariant(user.role)} size="sm">
            {user.role}
          </Badge>
          <select
            data-testid={`user-role-select-${user.id}`}
            aria-label={`Role for ${user.name}`}
            value={user.role}
            onChange={(e) => handleRoleChange(user.id, e.target.value as UserRole)}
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
      header: 'Assigned Categories',
      cell: (user) => {
        if (user.role !== 'Assignee') {
          return <span className="text-sm text-slate-400">—</span>;
        }
        const assignedNames = categories
          .filter((c) => user.assignedCategoryIds?.includes(c.id))
          .map((c) => c.name);
        return (
          <div className="flex items-center gap-2 flex-wrap">
            {assignedNames.length > 0 ? (
              assignedNames.map((name) => (
                <Badge key={name} variant="default" size="sm">
                  {name}
                </Badge>
              ))
            ) : (
              <span className="text-sm text-amber-600">Unassigned</span>
            )}
            <Button
              data-testid={`user-categories-btn-${user.id}`}
              size="sm"
              variant="outline"
              onClick={() => openCategoryModal(user)}
              leftIcon={<Tags className="w-3 h-3" />}
            >
              Configure
            </Button>
          </div>
        );
      },
    },
    {
      header: 'Status',
      cell: (user) => (
        <div className="flex items-center gap-2">
          <Badge variant={user.isActive ? 'success' : 'default'} size="sm" dot>
            {user.isActive ? 'Active' : 'Inactive'}
          </Badge>
          <Button
            data-testid={`user-active-btn-${user.id}`}
            size="sm"
            variant="outline"
            onClick={() => handleToggleActive(user)}
            disabled={setActiveMutation.isPending}
          >
            {user.isActive ? 'Deactivate' : 'Activate'}
          </Button>
        </div>
      ),
    },
    {
      header: 'Active Tickets',
      cell: (user) => {
        const count = user.activeAssignments ?? user.openAssignedTicketsCount ?? 0;
        return (
          <span className="font-mono text-xs font-semibold text-slate-700 bg-slate-50 px-2.5 py-1 rounded border border-slate-200">
            {count} open
          </span>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumb="Administration Console / Security"
        title="User & Staff Management"
        description="Manage Requester, Assignee, and Admin roles, assign categories to agents, and control account activation."
      />

      {actionError && <Alert variant="error" title="Action failed">{actionError}</Alert>}

      {isError ? (
        <Alert variant="error" title="Unable to load users">
          <div className="flex items-center justify-between gap-3">
            <span>{extractErrorMessage(error)}</span>
            <Button size="sm" variant="outline" onClick={() => refetch()}>
              Retry
            </Button>
          </div>
        </Alert>
      ) : (
        <DataTable
          columns={columns}
          data={users}
          keyExtractor={(u) => u.id}
          isLoading={isLoading}
        />
      )}

      <Modal
        isOpen={Boolean(categoryModalUser)}
        onClose={() => setCategoryModalUser(null)}
        title={`Assign Categories — ${categoryModalUser?.name || ''}`}
      >
        <div className="space-y-4">
          <p className="text-xs text-slate-600">
            Select the categories this Assignee is responsible for handling.
          </p>
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {categories.map((cat) => (
              <label
                key={cat.id}
                className="flex items-center gap-2.5 rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 cursor-pointer hover:bg-slate-50"
              >
                <input
                  type="checkbox"
                  checked={selectedCategoryIds.includes(cat.id)}
                  onChange={() => toggleCategoryId(cat.id)}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span>{cat.name}</span>
              </label>
            ))}
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setCategoryModalUser(null)}>
              Cancel
            </Button>
            <Button
              onClick={handleSaveCategories}
              isLoading={updateCategoriesMutation.isPending}
            >
              Save Categories
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
