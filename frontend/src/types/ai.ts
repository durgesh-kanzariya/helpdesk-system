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

export interface AiTicketSummaryResponse {
  ticketId: number;
  summary: string;
  keyPoints: string[];
  usedFallback: boolean;
}

export interface SimilarTicketMatch {
  ticketId: number;
  referenceCode: string;
  title: string;
  status: string;
  priority: string;
  similarityScore: number;
  reason: string;
}

export interface SimilarTicketsResponse {
  ticketId: number;
  matches: SimilarTicketMatch[];
  usedFallback: boolean;
}
