import React from 'react';
import { Menu, LogOut, ShieldCheck, User as UserIcon } from 'lucide-react';
import { AuthUserResponse } from '../../types';
import { Badge } from '../common/Badge';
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
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 sm:px-6 backdrop-blur">
      <div className="flex items-center gap-3">
        <button
          data-testid="mobile-menu-button"
          type="button"
          onClick={onOpenMobileSidebar}
          aria-label="Open mobile menu"
          className="lg:hidden rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div>
          <span className="text-xs font-medium text-slate-400 uppercase tracking-wider hidden sm:block">
            Internal Corporate Workspace
          </span>
          <span className="text-sm font-semibold text-slate-900 block sm:hidden">
            HelpDesk Portal
          </span>
        </div>
      </div>

      {/* Right User & Actions Bar */}
      <div className="flex items-center gap-3 sm:gap-4">
        {/* User Profile Capsule */}
        {user && (
          <div className="flex items-center gap-2.5 sm:gap-3 border-l border-slate-200 pl-3 sm:pl-4">
            <button
              type="button"
              onClick={() => navigate('/profile')}
              title="My Profile"
              className="flex items-center gap-2.5 sm:gap-3 rounded-lg px-2 py-1 hover:bg-slate-100 transition-colors cursor-pointer text-left"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 border border-slate-200 text-slate-600 font-semibold text-xs shrink-0">
                {user.role === 'Admin' ? (
                  <ShieldCheck className="h-4 w-4 text-blue-600" />
                ) : (
                  <UserIcon className="h-4 w-4 text-slate-600" />
                )}
              </div>
              <div className="hidden md:block text-left">
                <div className="text-xs font-semibold text-slate-800 leading-tight">
                  {user.name}
                </div>
                <div className="text-[10px] text-slate-400 leading-tight mt-0.5">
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
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors ml-0.5 cursor-pointer"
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
