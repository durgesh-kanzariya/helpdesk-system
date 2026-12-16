import apiClient from './client';
import {
  AiAssistRequest,
  AiAssistResponse,
  AiTicketSummaryResponse,
  SimilarTicketsResponse,
} from '../types';

export const aiApi = {
  async assist(payload: AiAssistRequest): Promise<AiAssistResponse> {
    const response = await apiClient.post<AiAssistResponse>('/api/ai/assist', payload);
    return response.data;
  },

  async summarizeTicket(ticketId: number): Promise<AiTicketSummaryResponse> {
    const response = await apiClient.post<AiTicketSummaryResponse>(
      `/api/ai/tickets/${ticketId}/summarize`
    );
    return response.data;
  },

  async getSimilarAssignedTickets(ticketId: number): Promise<SimilarTicketsResponse> {
    const response = await apiClient.get<SimilarTicketsResponse>(
      `/api/ai/tickets/${ticketId}/similar`
    );
    return response.data;
  },
};
