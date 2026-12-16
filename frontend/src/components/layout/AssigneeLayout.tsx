import React, { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Sidebar, NavItem } from './Sidebar';
import { Navbar } from './Navbar';
import { HelpDeskAssistantDrawer } from '../ai/HelpDeskAssistantDrawer';
import { useAuth } from '../../hooks/useAuth';
import { LayoutDashboard, Inbox, Ticket, PlusCircle, Bot } from 'lucide-react';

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
  {
    name: 'AI Assistant',
    href: '/assistant',
    icon: Bot,
  },
];

export const AssigneeLayout: React.FC = () => {
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const { user } = useAuth();
  const location = useLocation();

  return (
    <div className="flex min-h-screen bg-[#f5f3ed]">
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

        <main className="flex-1 overflow-y-auto px-4 py-6 sm:px-7 sm:py-8 lg:px-10 lg:py-10">
          <div className="mx-auto max-w-[1440px]">
            <Outlet />
          </div>
        </main>
      </div>
      {location.pathname !== '/assistant' && <HelpDeskAssistantDrawer />}
    </div>
  );
};

export default AssigneeLayout;
