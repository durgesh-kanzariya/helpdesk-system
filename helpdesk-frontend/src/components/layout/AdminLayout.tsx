import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar, NavItem } from './Sidebar';
import { Navbar } from './Navbar';
import { useAuth } from '../../hooks/useAuth';
import {
  LayoutDashboard,
  FolderGit2,
  Archive,
  Layers,
  Users,
} from 'lucide-react';

const adminNavItems: NavItem[] = [
  {
    name: 'Dashboard',
    href: '/admin',
    icon: LayoutDashboard,
  },
  {
    name: 'All Tickets',
    href: '/admin/tickets',
    icon: FolderGit2,
  },
  {
    name: 'Archived Tickets',
    href: '/admin/tickets/archived',
    icon: Archive,
  },
  {
    name: 'Categories & Subcategories',
    href: '/admin/catalog',
    icon: Layers,
  },
  {
    name: 'User Management',
    href: '/admin/users',
    icon: Users,
  },
];

export const AdminLayout: React.FC = () => {
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const { user } = useAuth();

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Sidebar */}
      <Sidebar
        items={adminNavItems}
        portalName="Admin Console"
        portalBadge="Administrator"
        isOpenOnMobile={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      {/* Main Container */}
      <div className="flex flex-1 flex-col overflow-hidden">
        <Navbar
          user={user}
          onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
        />

        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-7xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};

export default AdminLayout;
