import React from 'react';
import { NavLink } from 'react-router-dom';
import { cn } from '../../utils/cn';
import { LucideIcon, LifeBuoy, User, X } from 'lucide-react';

export interface NavItem {
  name: string;
  href: string;
  icon: LucideIcon;
  badge?: number | string;
}

export interface SidebarProps {
  items: NavItem[];
  portalName: string;
  portalBadge?: string;
  isOpenOnMobile: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  items,
  portalName,
  portalBadge,
  isOpenOnMobile,
  onCloseMobile,
}) => {
  return (
    <>
      {/* Mobile Backdrop */}
      {isOpenOnMobile && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-sm lg:hidden transition-opacity"
        />
      )}

      {/* Sidebar Panel */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-[#fffefa] border-r border-[#e4dfd5] transition-transform duration-200 ease-in-out lg:sticky lg:top-0 lg:h-screen lg:translate-x-0',
          isOpenOnMobile ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        {/* Brand / Logo Header */}
        <div className="flex h-[76px] items-center justify-between px-6 border-b border-[#eee9e0]">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#a84f36] text-white">
              <LifeBuoy className="h-5 w-5" />
            </div>
            <div>
              <span className="font-semibold text-[#28251f] text-base tracking-tight leading-none block">
                HelpDesk
              </span>
              <span className="text-[10px] font-medium text-[#898278] uppercase tracking-wider block mt-0.5">
                Enterprise
              </span>
            </div>
          </div>
          <button
            onClick={onCloseMobile}
            className="lg:hidden rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Portal Indicator */}
        <div className="px-4 pt-4 pb-2">
          <div className="flex items-center justify-between rounded-md bg-[#f7f5ef] px-3 py-2.5 border border-[#e9e4dc]">
            <span className="text-xs font-semibold text-[#454139]">{portalName}</span>
            {portalBadge && (
              <span className="rounded bg-[#f0e1d9] px-1.5 py-0.5 text-[10px] font-semibold text-[#8f422d] uppercase tracking-wide">
                {portalBadge}
              </span>
            )}
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 px-3 py-3 space-y-1 overflow-y-auto">
          {items.map((item) => {
            // Determine exact vs prefix matching:
            // - Root pages (/dashboard, /admin) require exact matching
            // - Sub-resource roots like /requests require exact matching so /requests/new does not trigger it
            // - Admin tickets (/admin/tickets) requires exact matching so /admin/tickets/archived does not trigger it
            // If another item starts with `${item.href}/`, then item.href must use exact match (end={true}).
            const hasSubItem = items.some(
              (other) => other.href !== item.href && other.href.startsWith(`${item.href}/`)
            );
            const isExact =
              item.href === '/dashboard' ||
              item.href === '/requester' ||
              item.href === '/assignee' ||
              item.href === '/admin' ||
              hasSubItem;

            return (
              <NavLink
                key={item.href}
                to={item.href}
                end={isExact}
                onClick={onCloseMobile}
                className={({ isActive }) =>
                  cn(
                    'flex items-center justify-between rounded-md px-3 py-2.5 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-[#f5e9e3] text-[#8f422d] font-semibold'
                      : 'text-[#6d675e] hover:bg-[#f7f5ef] hover:text-[#28251f]'
                  )
                }
              >
                <div className="flex items-center gap-3">
                  <item.icon className="h-4 w-4 shrink-0" />
                  <span>{item.name}</span>
                </div>
                {item.badge !== undefined && (
                  <span className="rounded-full bg-slate-200/80 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                    {item.badge}
                  </span>
                )}
              </NavLink>
            );
          })}
          <NavLink
            to="/profile"
            onClick={onCloseMobile}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors',
                isActive
                  ? 'bg-[#f5e9e3] text-[#8f422d] font-semibold'
                  : 'text-[#6d675e] hover:bg-[#f7f5ef] hover:text-[#28251f]'
              )
            }
          >
            <User className="h-4 w-4 shrink-0" />
            <span>My Profile</span>
          </NavLink>
        </nav>

        {/* Sidebar Footer info */}
        <div className="p-3 border-t border-slate-100">
          <p className="px-3 text-xs font-medium text-[#9a9388]">HelpDesk System v1.0</p>
        </div>
      </aside>
    </>
  );
};
