import React from 'react';
import { Menu, LogOut, ShieldCheck, User as UserIcon } from 'lucide-react';
import { AuthUserResponse } from '../../types';
import { Badge } from '../common/Badge';
import { ThemeToggle } from '../common/ThemeToggle';
import { NotificationBell } from './NotificationBell';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';

export interface NavbarProps {
  user?: AuthUserResponse | null;
  onOpenMobileSidebar: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  user: propUser,
  onOpenMobileSidebar,
}) => {
  const { user: authUser, logout } = useAuth();
  const navigate = useNavigate();

  const user = propUser || authUser;

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <header className="sticky top-0 z-30 flex h-[76px] items-center justify-between border-b border-[#e4dfd5] bg-[#fffefa]/95 px-4 sm:px-7 backdrop-blur print:hidden">
      <div className="flex items-center gap-3">
        <button
          data-testid="mobile-menu-button"
          type="button"
          onClick={onOpenMobileSidebar}
          aria-label="Open mobile menu"
          className="lg:hidden rounded-md p-2 text-[#777168] hover:bg-[#f5f3ed] hover:text-[#28251f]"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div>
          <span className="text-[11px] font-medium text-[#898278] uppercase tracking-[0.16em] hidden sm:block">
            Internal Corporate Workspace
          </span>
          <span className="text-sm font-semibold text-[#28251f] block sm:hidden">
            HelpDesk Portal
          </span>
        </div>
      </div>

      {/* Right User & Actions Bar */}
      <div className="flex items-center gap-3 sm:gap-4">
        <ThemeToggle />
        {user && <NotificationBell />}
        {/* User Profile Capsule */}
        {user && (
          <div className="flex items-center gap-2.5 sm:gap-3 border-l border-[#e4dfd5] pl-3 sm:pl-4">
            <button
              type="button"
              onClick={() => navigate('/profile')}
              title="My Profile"
              className="flex items-center gap-2.5 sm:gap-3 rounded-md px-2 py-1.5 hover:bg-[#f5f3ed] transition-colors cursor-pointer text-left"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#f5e9e3] border border-[#ead8cd] text-[#8f422d] font-semibold text-xs shrink-0">
                {user.role === 'Admin' ? (
                  <ShieldCheck className="h-4 w-4 text-[#a84f36]" />
                ) : (
                  <UserIcon className="h-4 w-4 text-[#6d675e]" />
                )}
              </div>
              <div className="hidden md:block text-left">
                <div className="text-xs font-semibold text-[#28251f] leading-tight">
                  {user.name}
                </div>
                <div className="text-[10px] text-[#898278] leading-tight mt-0.5">
                  {user.email}
                </div>
              </div>
            </button>
            <Badge
              variant={user.role === 'Admin' ? 'purple' : 'primary'}
              size="sm"
              className="hidden sm:inline-flex"
            >
              {user.role}
            </Badge>
            <button
              data-testid="logout-button"
              type="button"
              title="Sign out"
              onClick={handleLogout}
              className="rounded-md p-1.5 text-[#898278] hover:bg-[#f5f3ed] hover:text-[#454139] transition-colors ml-0.5 cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </header>
  );
};

export default Navbar;
