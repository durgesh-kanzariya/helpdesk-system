import { useQuery } from '@tanstack/react-query';
import { ticketsApi } from '../../api/ticketsApi';
import { useAuth } from '../useAuth';
import { AdminAnalyticsResponse, AdminReportResponse, TicketStatus } from '../../types';
import { ticketKeys } from './ticketKeys';

export interface AdminDashboardStats {
  totalTickets: number;
  newTickets: number;
  inProgressTickets: number;
  blockedTickets: number;
  resolvedTickets: number;
  reopenedTickets: number;
  statusDistribution: Array<{
    status: string;
    rawStatus: TicketStatus;
    count: number;
    percentage: number;
    color: string;
  }>;
}

export function useAdminDashboardStats() {
  const { user, isAuthenticated, isLoading: isAuthLoading } = useAuth();
  const isAdmin = user?.role === 'Admin';

  return useQuery<AdminDashboardStats, Error>({
    queryKey: ticketKeys.adminStats(),
    queryFn: async () => {
      const [
        totalRes,
        newRes,
        inProgressRes,
        blockedRes,
        resolvedRes,
        reopenedRes,
      ] = await Promise.all([
        ticketsApi.getAllTickets({ pageSize: 1 }),
        ticketsApi.getAllTickets({ status: 'New', pageSize: 1 }),
        ticketsApi.getAllTickets({ status: 'InProgress', pageSize: 1 }),
        ticketsApi.getAllTickets({ status: 'Blocked', pageSize: 1 }),
        ticketsApi.getAllTickets({ status: 'Resolved', pageSize: 1 }),
        ticketsApi.getAllTickets({ status: 'Reopened', pageSize: 1 }),
      ]);

      const totalTickets = totalRes.total;
      const newTickets = newRes.total;
      const inProgressTickets = inProgressRes.total;
      const blockedTickets = blockedRes.total;
      const resolvedTickets = resolvedRes.total;
      const reopenedTickets = reopenedRes.total;

      const calcPct = (count: number) =>
        totalTickets > 0 ? Math.round((count / totalTickets) * 100) : 0;

      const statusDistribution = [
        {
          status: 'New',
          rawStatus: 'New' as TicketStatus,
          count: newTickets,
          percentage: calcPct(newTickets),
          color: 'bg-blue-500',
        },
        {
          status: 'In Progress',
          rawStatus: 'InProgress' as TicketStatus,
          count: inProgressTickets,
          percentage: calcPct(inProgressTickets),
          color: 'bg-amber-500',
        },
        {
          status: 'Blocked',
          rawStatus: 'Blocked' as TicketStatus,
          count: blockedTickets,
          percentage: calcPct(blockedTickets),
          color: 'bg-rose-500',
        },
        {
          status: 'Resolved',
          rawStatus: 'Resolved' as TicketStatus,
          count: resolvedTickets,
          percentage: calcPct(resolvedTickets),
          color: 'bg-emerald-500',
        },
        {
          status: 'Reopened',
          rawStatus: 'Reopened' as TicketStatus,
          count: reopenedTickets,
          percentage: calcPct(reopenedTickets),
          color: 'bg-orange-500',
        },
      ];

      return {
        totalTickets,
        newTickets,
        inProgressTickets,
        blockedTickets,
        resolvedTickets,
        reopenedTickets,
        statusDistribution,
      };
    },
    enabled: isAuthenticated && !isAuthLoading && isAdmin,
  });
}

export function useAdminReport() {
  const { user, isAuthenticated, isLoading: isAuthLoading } = useAuth();
  return useQuery<AdminReportResponse, Error>({
    queryKey: ticketKeys.adminReport(),
    queryFn: () => ticketsApi.getAdminReport(),
    enabled: isAuthenticated && !isAuthLoading && user?.role === 'Admin',
  });
}

export function useAdminAnalytics(days = 30) {
  const { user, isAuthenticated, isLoading: isAuthLoading } = useAuth();
  return useQuery<AdminAnalyticsResponse, Error>({
    queryKey: [...ticketKeys.all, 'admin-analytics', days],
    queryFn: () => ticketsApi.getAdminAnalytics(days),
    enabled: isAuthenticated && !isAuthLoading && user?.role === 'Admin',
  });
}
