export interface AiChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface AiAssistRequest {
  message: string;
  history?: AiChatTurn[];
}

export interface AiSuggestedTicketDto {
  title: string;
  description: string;
  categoryId?: number | null;
  categoryName?: string | null;
  subCategoryId?: number | null;
  subCategoryName?: string | null;
  priority: string;
  isSafetyHazard: boolean;
  customFields?: Record<string, string> | null;
}

export interface AiAssistResponse {
  reply: string;
  suggestedSteps: string[];
  ticketDraft?: AiSuggestedTicketDto | null;
  usedFallback: boolean;
}
