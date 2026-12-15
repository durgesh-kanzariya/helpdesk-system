import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ticketsApi } from '../../api/ticketsApi';
import { CommentResponse, CreateCommentRequest } from '../../types';
import { ticketKeys } from './ticketKeys';

export function useTicketComments(id: number | undefined, enabled: boolean = true) {
  return useQuery<CommentResponse[], Error>({
    queryKey: ticketKeys.comments(id ?? 0),
    queryFn: () => ticketsApi.getComments(id!),
    enabled: Boolean(id) && enabled,
  });
}

export function useAddComment() {
  const queryClient = useQueryClient();
  return useMutation<CommentResponse, Error, { id: number; payload: CreateCommentRequest }>({
    mutationFn: ({ id, payload }) => ticketsApi.addComment(id, payload),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ticketKeys.comments(variables.id) });
      queryClient.invalidateQueries({ queryKey: ticketKeys.detail(variables.id) });
    },
  });
}
