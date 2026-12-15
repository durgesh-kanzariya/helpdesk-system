import React from 'react';
import { useAuth } from '../../hooks/useAuth';
import { AdminLayout } from './AdminLayout';
import { RequesterLayout } from './RequesterLayout';
import { AssigneeLayout } from './AssigneeLayout';

export const RolePortalLayout: React.FC = () => {
  const { user } = useAuth();
  if (user?.role === 'Admin') {
    return <AdminLayout />;
  }
  if (user?.role === 'Assignee') {
    return <AssigneeLayout />;
  }
  return <RequesterLayout />;
};

export default RolePortalLayout;
