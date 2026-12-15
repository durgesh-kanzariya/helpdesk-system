import { QueryClient, useMutation, useQueryClient } from '@tanstack/react-query';
import { ticketsApi } from '../../api/ticketsApi';
import {
  TicketAssignmentRequest,
  TicketCategoryRequest,
  TicketCreateRequest,
  TicketDetailsRequest,
  TicketPriorityRequest,
  TicketReasonRequest,
  TicketResponse,
  TicketStatusRequest,
} from '../../types';
import { ticketKeys } from './ticketKeys';

function invalidateTicketQueries(
  queryClient: QueryClient,
  ticketId: number,
  includeDashboard: boolean = true
) {
  queryClient.invalidateQueries({ queryKey: ticketKeys.all });
  if (includeDashboard) {
    queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  }
  queryClient.invalidateQueries({ queryKey: ticketKeys.detail(ticketId) });
  queryClient.invalidateQueries({ queryKey: ticketKeys.history(ticketId) });
}

export function useCreateTicket() {
  const queryClient = useQueryClient();

  return useMutation<TicketResponse, Error, TicketCreateRequest>({
    mutationFn: (payload: TicketCreateRequest) => ticketsApi.createTicket(payload),
    onSuccess: (newTicket) => {
      queryClient.invalidateQueries({ queryKey: ticketKeys.all });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.setQueryData(ticketKeys.detail(newTicket.id), newTicket);
    },
  });
}

export function useAssignTicket() {
  const queryClient = useQueryClient();

  return useMutation<void, Error, { id: number; payload: TicketAssignmentRequest }>({
    mutationFn: ({ id, payload }) => ticketsApi.assignTicket(id, payload),
    onSuccess: (_, variables) => invalidateTicketQueries(queryClient, variables.id),
  });
}

export function useChangeStatus() {
  const queryClient = useQueryClient();

  return useMutation<void, Error, { id: number; payload: TicketStatusRequest }>({
    mutationFn: ({ id, payload }) => ticketsApi.changeStatus(id, payload),
    onSuccess: (_, variables) => invalidateTicketQueries(queryClient, variables.id),
  });
}

export function useApproveTicket() {
  const queryClient = useQueryClient();

  return useMutation<void, Error, number>({
    mutationFn: (id: number) => ticketsApi.approveTicket(id),
    onSuccess: (_, id) => invalidateTicketQueries(queryClient, id),
  });
}

export function useChangePriority() {
  const queryClient = useQueryClient();

  return useMutation<void, Error, { id: number; payload: TicketPriorityRequest }>({
    mutationFn: ({ id, payload }) => ticketsApi.changePriority(id, payload),
    onSuccess: (_, variables) => invalidateTicketQueries(queryClient, variables.id),
  });
}

export function useChangeCategory() {
  const queryClient = useQueryClient();

  return useMutation<void, Error, { id: number; payload: TicketCategoryRequest }>({
    mutationFn: ({ id, payload }) => ticketsApi.changeCategory(id, payload),
    onSuccess: (_, variables) => invalidateTicketQueries(queryClient, variables.id),
  });
}

export function useUpdateDetails() {
  const queryClient = useQueryClient();

  return useMutation<void, Error, { id: number; payload: TicketDetailsRequest }>({
    mutationFn: ({ id, payload }) => ticketsApi.updateDetails(id, payload),
    onSuccess: (_, variables) => invalidateTicketQueries(queryClient, variables.id),
  });
}

export function useArchiveTicket() {
  const queryClient = useQueryClient();

  return useMutation<void, Error, { id: number; payload?: TicketReasonRequest }>({
    mutationFn: ({ id, payload }) => ticketsApi.archiveTicket(id, payload),
    onSuccess: (_, variables) => invalidateTicketQueries(queryClient, variables.id),
  });
}

export function useRestoreTicket() {
  const queryClient = useQueryClient();

  return useMutation<void, Error, number>({
    mutationFn: (id: number) => ticketsApi.restoreTicket(id),
    onSuccess: (_, id) => invalidateTicketQueries(queryClient, id),
  });
}

export function useRejectApproval() {
  const queryClient = useQueryClient();

  return useMutation<void, Error, { id: number; reason: string }>({
    mutationFn: ({ id, reason }) => ticketsApi.rejectApproval(id, reason),
    onSuccess: (_, variables) => invalidateTicketQueries(queryClient, variables.id),
  });
}

export function useSetScheduledVisit() {
  const queryClient = useQueryClient();

  return useMutation<void, Error, { id: number; scheduledVisitDateUtc: string | null }>({
    mutationFn: ({ id, scheduledVisitDateUtc }) =>
      ticketsApi.setScheduledVisit(id, scheduledVisitDateUtc),
    onSuccess: (_, variables) => invalidateTicketQueries(queryClient, variables.id, false),
  });
}
