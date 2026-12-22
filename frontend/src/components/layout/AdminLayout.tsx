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
  BarChart3,
} from 'lucide-react';

const adminNavItems: NavItem[] = [
  {
    name: 'Dashboard',
    href: '/admin',
    icon: LayoutDashboard,
  },
  {
    name: 'Analytics',
    href: '/admin/analytics',
    icon: BarChart3,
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
    <div className="flex min-h-screen bg-[#f5f3ed]">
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

        <main className="flex-1 overflow-y-auto px-4 py-6 sm:px-7 sm:py-8 lg:px-10 lg:py-10">
          <div className="mx-auto max-w-[1440px]">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};

export default AdminLayout;
