import { useQuery } from '@tanstack/react-query';
import axios from 'axios';
import { ticketsApi } from '../../api/ticketsApi';
import { useAuth } from '../useAuth';
import {
  HistoryResponse,
  PageResponse,
  TicketFilterParams,
  TicketResponse,
  TicketStatus,
} from '../../types';
import { isValidTicketId, ticketKeys } from './ticketKeys';

const shouldRetryTicketQuery = (failureCount: number, error: unknown): boolean => {
  if (
    axios.isAxiosError(error) &&
    (error.response?.status === 404 || error.response?.status === 403)
  ) {
    return false;
  }
  return failureCount < 1;
};

export function useMyRequests(
  page: number = 1,
  pageSize: number = 25,
  search?: string,
  status?: TicketStatus
) {
  const { user, isAuthenticated, isLoading: isAuthLoading } = useAuth();
  const userId = user?.id;

  return useQuery<PageResponse<TicketResponse>, Error>({
    queryKey: ticketKeys.myRequests(userId, page, pageSize, search, status),
    queryFn: () => ticketsApi.getMyRequests(page, pageSize, search, status),
    enabled: isAuthenticated && !isAuthLoading && !!userId,
  });
}

export function useAllTickets(params?: TicketFilterParams) {
  const { user, isAuthenticated, isLoading: isAuthLoading } = useAuth();
  const isAdmin = user?.role === 'Admin';

  return useQuery<PageResponse<TicketResponse>, Error>({
    queryKey: ticketKeys.allTickets(params),
    queryFn: () => ticketsApi.getAllTickets(params),
    enabled: isAuthenticated && !isAuthLoading && isAdmin,
  });
}

export function useTicketDetail(id: number | string | undefined) {
  const isValid = isValidTicketId(id);
  const numericId = isValid ? Number(id) : NaN;

  return useQuery<TicketResponse, Error>({
    queryKey: ticketKeys.detail(isValid ? numericId : 0),
    queryFn: () => ticketsApi.getTicketById(numericId),
    enabled: isValid,
    retry: shouldRetryTicketQuery,
  });
}

export function useTicketHistory(
  id: number | string | undefined,
  enabled: boolean = true
) {
  const isValid = isValidTicketId(id);
  const numericId = isValid ? Number(id) : NaN;

  return useQuery<HistoryResponse[], Error>({
    queryKey: ticketKeys.history(isValid ? numericId : 0),
    queryFn: () => ticketsApi.getTicketHistory(numericId),
    enabled: isValid && enabled,
    retry: shouldRetryTicketQuery,
  });
}

export function useAssignedTickets(
  page: number = 1,
  pageSize: number = 25,
  search?: string,
  status?: TicketStatus,
  overdueOnly?: boolean
) {
  const { user, isAuthenticated, isLoading: isAuthLoading } = useAuth();
  const userId = user?.id;

  return useQuery<PageResponse<TicketResponse>, Error>({
    queryKey: ticketKeys.assignedToMe(userId, page, pageSize, search, status, overdueOnly),
    queryFn: () => ticketsApi.getAssignedTickets(page, pageSize, search, status, overdueOnly),
    enabled: isAuthenticated && !isAuthLoading && !!userId,
  });
}

export function useArchivedTickets(page: number = 1, pageSize: number = 25) {
  const { user, isAuthenticated, isLoading: isAuthLoading } = useAuth();
  const isAdmin = user?.role === 'Admin';

  return useQuery<PageResponse<TicketResponse>, Error>({
    queryKey: ticketKeys.archived(page, pageSize),
    queryFn: () => ticketsApi.getArchivedTickets(page, pageSize),
    enabled: isAuthenticated && !isAuthLoading && isAdmin,
  });
}
