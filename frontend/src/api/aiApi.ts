import apiClient from './client';
import { AiAssistRequest, AiAssistResponse } from '../types';

export const aiApi = {
  async assist(payload: AiAssistRequest): Promise<AiAssistResponse> {
    const response = await apiClient.post<AiAssistResponse>('/api/ai/assist', payload);
    return response.data;
  },
};
