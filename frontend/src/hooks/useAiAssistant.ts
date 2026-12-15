import { useMutation } from '@tanstack/react-query';
import { aiApi } from '../api/aiApi';
import { AiAssistRequest, AiAssistResponse } from '../types';

export function useAiAssistant() {
  return useMutation<AiAssistResponse, Error, AiAssistRequest>({
    mutationFn: (payload) => aiApi.assist(payload),
  });
}
