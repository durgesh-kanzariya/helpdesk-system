import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar, NavItem } from './Sidebar';
import { Navbar } from './Navbar';
import { useAuth } from '../../hooks/useAuth';
import {
  LayoutDashboard,
  Ticket,
  PlusCircle,
  Inbox,
} from 'lucide-react';

const employeeNavItems: NavItem[] = [
  {
    name: 'Dashboard',
    href: '/dashboard',
    icon: LayoutDashboard,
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
  {
    name: 'Assigned to Me',
    href: '/assigned',
    icon: Inbox,
  },
];

export const EmployeeLayout: React.FC = () => {
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const { user } = useAuth();

  return (
    <div className="flex min-h-screen bg-[#f5f3ed]">
      {/* Sidebar */}
      <Sidebar
        items={employeeNavItems}
        portalName="Employee Portal"
        portalBadge="Staff"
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

export default EmployeeLayout;
