import React, { useMemo, useState } from 'react';
import { Badge } from '../common/Badge';
import { Alert } from '../common/Alert';
import { DataTable, Column } from '../common/DataTable';
import { Pagination } from '../common/Pagination';
import { useAdminAuditLogs } from '../../hooks/useUsers';
import { useCatalogTree } from '../../hooks/useCatalog';
import { AdminAuditLogResponse } from '../../types';
import { formatDateTime } from '../../utils/formatters';
import { extractErrorMessage } from '../../utils/errorExtractor';

const ACTION_LABELS: Record<string, string> = {
  RoleChanged: 'Role Changed',
  UserActivated: 'User Activated',
  UserDeactivated: 'User Deactivated',
  CategoriesUpdated: 'Categories Updated',
  SubCategoriesUpdated: 'Subcategories Updated',
  ReportingManagerUpdated: 'Manager Updated',
  AccountUnlocked: 'Account Unlocked',
};

export const AdminAuditLogTab: React.FC = () => {
  const [page, setPage] = useState(1);
  const { data, isLoading, isError, error } = useAdminAuditLogs(page, 20, true);
  const { data: catalogTree = [] } = useCatalogTree();

  const { categoryMap, subCategoryMap } = useMemo(() => {
    const catMap = new Map<number, string>();
    const subMap = new Map<number, string>();
    for (const cat of catalogTree) {
      catMap.set(cat.id, cat.name);
      for (const sub of cat.subcategories || []) {
        subMap.set(sub.id, sub.name);
      }
    }
    return { categoryMap: catMap, subCategoryMap: subMap };
  }, [catalogTree]);

  const formatList = (raw: unknown, map: Map<number, string>, fallbackPrefix: string): string => {
    const ids = Array.isArray(raw) ? (raw as number[]) : [];
    return ids.length > 0 ? ids.map((id) => map.get(id) ?? `${fallbackPrefix} #${id}`).join(', ') : 'None';
  };

  const renderChange = (log: AdminAuditLogResponse): React.ReactNode => {
    const d = log.details;
    if (!d) return <span className="text-sm text-slate-500">—</span>;

    const renderDiff = (before: string, after: string) => {
      if (before === after) {
        return <span className="text-sm text-slate-500">No changes ({after})</span>;
      }
      return (
        <div className="flex flex-wrap items-center gap-1.5 text-sm">
          <span className="text-slate-500 line-through">{before}</span>
          <span className="text-slate-400">→</span>
          <span className="font-medium text-slate-900">{after}</span>
        </div>
      );
    };

    switch (log.action) {
      case 'RoleChanged':
        return renderDiff(String(d.previousRole ?? 'None'), String(d.newRole ?? 'None'));
      case 'UserActivated':
        return renderDiff('Inactive', 'Active');
      case 'UserDeactivated':
        return renderDiff('Active', 'Inactive');
      case 'AccountUnlocked':
        return renderDiff('Locked', 'Unlocked');
      case 'CategoriesUpdated':
        return renderDiff(
          formatList(d.previousCategoryIds, categoryMap, 'Category'),
          formatList(d.newCategoryIds, categoryMap, 'Category')
        );
      case 'SubCategoriesUpdated':
        return renderDiff(
          formatList(d.previousSubCategoryIds, subCategoryMap, 'Subcategory'),
          formatList(d.newSubCategoryIds, subCategoryMap, 'Subcategory')
        );
      case 'ReportingManagerUpdated':
        return renderDiff(
          d.previousManagerId ? `Manager #${String(d.previousManagerId)}` : 'None',
          d.newManagerId ? `Manager #${String(d.newManagerId)}` : 'None'
        );
      default:
        return <span className="text-sm text-slate-600">Updated</span>;
    }
  };

  const columns: Column<AdminAuditLogResponse>[] = [
    {
      header: 'When',
      cell: (log) => (
        <span className="text-sm text-slate-600 whitespace-nowrap">
          {formatDateTime(log.occurredAtUtc)}
        </span>
      ),
    },
    {
      header: 'Actor',
      cell: (log) => (
        <div>
          <div className="text-sm font-medium text-slate-900">{log.actorName}</div>
          <div className="text-sm text-slate-500">{log.actorEmail}</div>
        </div>
      ),
    },
    {
      header: 'Action',
      cell: (log) => <Badge variant="info" size="sm">{ACTION_LABELS[log.action] ?? log.action}</Badge>,
    },
    {
      header: 'Target User',
      cell: (log) => (
        <span className="text-sm text-slate-700">
          {log.targetUserName || (log.targetUserId ? `User #${log.targetUserId}` : '—')}
        </span>
      ),
    },
    {
      header: 'Previous → Current',
      cell: (log) => renderChange(log),
    },
  ];

  if (isError) {
    return <Alert variant="error" title="Unable to load audit logs">{extractErrorMessage(error)}</Alert>;
  }

  return (
    <div className="space-y-4">
      <DataTable
        columns={columns}
        data={data?.items || []}
        keyExtractor={(l) => l.id}
        isLoading={isLoading}
        emptyTitle="No audit events yet"
        emptyDescription="Role changes, activations, unlocks, and category updates will appear here."
      />
      {data && data.total > data.pageSize && (
        <Pagination currentPage={page} pageSize={data.pageSize} totalItems={data.total} onPageChange={setPage} />
      )}
    </div>
  );
};
