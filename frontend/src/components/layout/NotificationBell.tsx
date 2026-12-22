import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
  useUnreadNotificationCount,
} from '../../hooks/useNotifications';
import { useAuth } from '../../hooks/useAuth';
import { formatDate } from '../../utils/formatters';

export const NotificationBell: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const { user } = useAuth();

  const { data: unreadCount = 0 } = useUnreadNotificationCount();
  const { data: listData, isLoading } = useNotifications(1, 12, isOpen);
  const markReadMutation = useMarkNotificationRead();
  const markAllMutation = useMarkAllNotificationsRead();

  useEffect(() => {
    const handleOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleOutside);
    }
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [isOpen]);

  const handleOpenNotification = async (id: number, ticketId: number | null, isRead: boolean) => {
    if (!isRead) {
      markReadMutation.mutate(id);
    }
    setIsOpen(false);
    if (ticketId) {
      const base = user?.role === 'Admin' ? '/admin/tickets' : '/requests';
      navigate(`${base}/${ticketId}`);
    }
  };

  const notifications = listData?.items ?? [];

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        data-testid="notification-bell-button"
        aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ''}`}
        onClick={() => setIsOpen((prev) => !prev)}
        className="relative rounded-md p-2 text-[#6d675e] hover:bg-[#f5f3ed] hover:text-[#28251f] transition-colors cursor-pointer"
      >
        <Bell className="h-4.5 w-4.5" />
        {unreadCount > 0 && (
          <span
            data-testid="notification-unread-badge"
            className="absolute -top-0.5 -right-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white"
          >
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div
          data-testid="notification-dropdown"
          className="absolute right-0 mt-2 w-80 sm:w-96 rounded-xl border border-slate-200 bg-white shadow-xl z-50 overflow-hidden"
        >
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <span className="text-sm font-semibold text-slate-900">Notifications</span>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => markAllMutation.mutate()}
                disabled={markAllMutation.isPending}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-800 dark:text-[#e5987e] dark:hover:text-[#f0b39e] cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" /> Mark all read
              </button>
            )}
          </div>

          <div className="max-h-96 overflow-y-auto divide-y divide-slate-100">
            {isLoading ? (
              <div className="p-6 text-center text-sm text-slate-500">Loading notifications...</div>
            ) : notifications.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-500">
                You&apos;re all caught up. No notifications yet.
              </div>
            ) : (
              notifications.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleOpenNotification(item.id, item.ticketId, item.isRead)}
                  className={`w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors cursor-pointer ${
                    !item.isRead ? 'bg-blue-50/40 dark:bg-[#3a221a]/40' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900 line-clamp-1">
                      {item.title}
                    </span>
                    {!item.isRead && (
                      <span className="mt-1.5 h-2 w-2 rounded-full bg-blue-600 dark:bg-[#c96a4e] shrink-0" />
                    )}
                  </div>
                  <p className="text-sm text-slate-600 mt-0.5 line-clamp-2">{item.message}</p>
                  <span className="text-xs text-slate-400 mt-1 block">
                    {formatDate(item.createdAtUtc)}
                  </span>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default NotificationBell;
