import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar, NavItem } from './Sidebar';
import { Navbar } from './Navbar';
import { useAuth } from '../../hooks/useAuth';
import { LayoutDashboard, Inbox, Ticket, PlusCircle } from 'lucide-react';

const assigneeNavItems: NavItem[] = [
  {
    name: 'Dashboard',
    href: '/assignee',
    icon: LayoutDashboard,
  },
  {
    name: 'Assigned to Me',
    href: '/assigned',
    icon: Inbox,
  },
  {
    name: 'My Requests',
    href: '/requests',
    icon: Ticket,
  },
  {
    name: 'New Ticket',
    href: '/requests/new',
    icon: PlusCircle,
  },
];

export const AssigneeLayout: React.FC = () => {
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const { user } = useAuth();

  return (
    <div className="flex min-h-screen bg-slate-50">
      <Sidebar
        items={assigneeNavItems}
        portalName="Assignee Portal"
        portalBadge="Agent"
        isOpenOnMobile={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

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

export default AssigneeLayout;
