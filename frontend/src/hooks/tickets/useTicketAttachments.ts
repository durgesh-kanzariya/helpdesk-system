import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ticketsApi } from '../../api/ticketsApi';
import { AttachmentResponse } from '../../types';
import { ticketKeys } from './ticketKeys';

export function useTicketAttachments(id: number | undefined, enabled: boolean = true) {
  return useQuery<AttachmentResponse[], Error>({
    queryKey: ticketKeys.attachments(id ?? 0),
    queryFn: () => ticketsApi.getAttachments(id!),
    enabled: Boolean(id) && enabled,
  });
}

export function useAddAttachment() {
  const queryClient = useQueryClient();
  return useMutation<AttachmentResponse, Error, { id: number; file: File }>({
    mutationFn: ({ id, file }) => ticketsApi.addAttachment(id, file),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ticketKeys.attachments(variables.id) });
      queryClient.invalidateQueries({ queryKey: ticketKeys.detail(variables.id) });
    },
  });
}
