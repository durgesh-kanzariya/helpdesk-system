import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Bot,
  CheckCircle2,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { Button } from '../common/Button';
import { Badge } from '../common/Badge';
import { Alert } from '../common/Alert';
import { useAuth } from '../../hooks/useAuth';
import { useAiAssistant } from '../../hooks/useAiAssistant';
import { AiChatTurn, AiSuggestedTicketDto } from '../../types';
import { extractErrorMessage } from '../../utils/errorExtractor';
import { cn } from '../../utils/cn';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  suggestedSteps?: string[];
  ticketDraft?: AiSuggestedTicketDto | null;
  usedFallback?: boolean;
}

interface HelpDeskAssistantChatProps {
  onTicketDraftSelected?: () => void;
  compact?: boolean;
}

const SAMPLE_PROMPTS = [
  'The AC in Room 403, Floor 4, Building A is not cooling.',
  'Water is leaking near an electrical outlet in the pantry.',
  'Flickering light in Meeting Room 3 on Floor 2.',
];

const WELCOME_MESSAGE: ChatMessage = {
  id: 'welcome',
  role: 'assistant',
  content:
    'Describe the issue you are facing. I will suggest quick troubleshooting steps first, and prepare a pre-filled support ticket if you still need assistance.',
};

export const HelpDeskAssistantChat: React.FC<HelpDeskAssistantChatProps> = ({
  onTicketDraftSelected,
  compact = false,
}) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const assistMutation = useAiAssistant();
  const storageKey = `helpdesk_ai_chat_${user?.id ?? 'guest'}`;

  const [input, setInput] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    try {
      const saved = sessionStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved) as ChatMessage[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // Ignore invalid storage payload
    }
    return [WELCOME_MESSAGE];
  });

  useEffect(() => {
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(messages));
    } catch {
      // Ignore storage quota errors
    }
  }, [messages, storageKey]);

  const handleClearChat = () => {
    setMessages([WELCOME_MESSAGE]);
    setErrorMessage(null);
    try {
      sessionStorage.removeItem(storageKey);
    } catch {
      // Ignore
    }
  };

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || assistMutation.isPending) return;

    setErrorMessage(null);
    setInput('');

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: trimmed,
    };

    const history: AiChatTurn[] = messages
      .filter((m) => m.id !== 'welcome')
      .slice(-6)
      .map((m) => ({ role: m.role, content: m.content }));

    setMessages((prev) => [...prev, userMsg]);

    try {
      const res = await assistMutation.mutateAsync({ message: trimmed, history });
      const assistantMsg: ChatMessage = {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        content: res.reply,
        suggestedSteps: res.suggestedSteps,
        ticketDraft: res.ticketDraft,
        usedFallback: res.usedFallback,
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      setErrorMessage(extractErrorMessage(err));
    }
  };

  const handleUseDraft = (draft: AiSuggestedTicketDto) => {
    onTicketDraftSelected?.();
    navigate('/requests/new', { state: { prefill: draft } });
  };

  return (
    <div className="flex flex-col h-full">
      {/* Message List */}
      <div
        className={cn(
          'flex-1 overflow-y-auto space-y-4 pr-1',
          compact ? 'max-h-[55vh] p-4' : 'min-h-[380px] max-h-[60vh] p-5'
        )}
      >
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={cn(
              'flex flex-col gap-2',
              msg.role === 'user' ? 'items-end' : 'items-start'
            )}
          >
            <div
              className={cn(
                'rounded-xl px-4 py-3 text-sm leading-relaxed max-w-[90%]',
                msg.role === 'user'
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-100 text-slate-800 border border-slate-200'
              )}
            >
              {msg.role === 'assistant' && (
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 mb-1">
                  <Bot className="w-3.5 h-3.5 text-blue-600" />
                  <span>HelpDesk Assistant</span>
                  {msg.usedFallback && (
                    <span className="text-[11px] font-normal text-slate-400">
                      (Offline guide)
                    </span>
                  )}
                </div>
              )}
              <p className="whitespace-pre-wrap">{msg.content}</p>

              {msg.suggestedSteps && msg.suggestedSteps.length > 0 && (
                <ul className="mt-3 space-y-1.5 border-t border-slate-200/80 pt-2.5 text-sm text-slate-700">
                  {msg.suggestedSteps.map((step, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      <span>{step}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {msg.ticketDraft && (
              <div className="w-full max-w-[90%] rounded-xl border border-blue-200 bg-blue-50/60 p-4 space-y-3 text-sm">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs font-semibold uppercase tracking-wider text-blue-800 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" /> Ready-to-Review Ticket Draft
                  </span>
                  <div className="flex items-center gap-1.5">
                    {msg.ticketDraft.isSafetyHazard && (
                      <Badge variant="warning" size="sm">
                        <AlertTriangle className="w-3 h-3 mr-1 inline" />
                        Safety Hazard
                      </Badge>
                    )}
                    <Badge variant="primary" size="sm">
                      {msg.ticketDraft.priority}
                    </Badge>
                  </div>
                </div>

                <div className="space-y-1">
                  <p className="font-semibold text-slate-900">{msg.ticketDraft.title}</p>
                  {msg.ticketDraft.categoryName && (
                    <p className="text-xs text-slate-600">
                      {msg.ticketDraft.categoryName}
                      {msg.ticketDraft.subCategoryName
                        ? ` › ${msg.ticketDraft.subCategoryName}`
                        : ''}
                    </p>
                  )}
                </div>

                <Button
                  type="button"
                  size="sm"
                  data-testid="ai-create-ticket-btn"
                  onClick={() => handleUseDraft(msg.ticketDraft!)}
                  rightIcon={<ArrowRight className="w-4 h-4" />}
                  className="w-full"
                >
                  Create Ticket with These Details
                </Button>
              </div>
            )}
          </div>
        ))}

        {assistMutation.isPending && (
          <div className="flex items-start">
            <div className="rounded-xl bg-slate-100 border border-slate-200 px-4 py-3 text-sm text-slate-500 animate-pulse">
              Analyzing your issue and preparing suggestions...
            </div>
          </div>
        )}
      </div>

      {/* Starter Prompts */}
      {messages.length === 1 && (
        <div className="px-4 pb-3 flex flex-wrap gap-2">
          {SAMPLE_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => sendMessage(prompt)}
              className="text-xs rounded-full border border-slate-200 bg-white px-3 py-1.5 text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors text-left"
            >
              {prompt}
            </button>
          ))}
        </div>
      )}

      {errorMessage && (
        <div className="px-4 pb-2">
          <Alert variant="error" onClose={() => setErrorMessage(null)}>
            {errorMessage}
          </Alert>
        </div>
      )}

      {/* Input Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage(input);
        }}
        className="border-t border-slate-200 p-4 flex items-center gap-2 bg-white rounded-b-xl"
      >
        {messages.length > 1 && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleClearChat}
            title="Clear chat history"
            aria-label="Clear chat history"
            leftIcon={<Trash2 className="w-4 h-4" />}
          >
            Clear
          </Button>
        )}
        <input
          data-testid="ai-chat-input"
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Describe your issue (e.g. AC not cooling in Room 403)..."
          disabled={assistMutation.isPending}
          maxLength={2000}
          className="flex-1 rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
        />
        <Button
          data-testid="ai-chat-send"
          type="submit"
          isLoading={assistMutation.isPending}
          disabled={!input.trim()}
          leftIcon={!assistMutation.isPending ? <Send className="w-4 h-4" /> : undefined}
        >
          Ask
        </Button>
      </form>
    </div>
  );
};
