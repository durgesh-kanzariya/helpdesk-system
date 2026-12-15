import React, { useState } from 'react';
import { Bot, X } from 'lucide-react';
import { HelpDeskAssistantChat } from './HelpDeskAssistantChat';

export const HelpDeskAssistantDrawer: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      {!isOpen && (
        <button
          type="button"
          data-testid="ai-assistant-fab"
          onClick={() => setIsOpen(true)}
          aria-label="Open HelpDesk AI Assistant"
          className="fixed bottom-6 right-6 z-40 inline-flex items-center gap-2 rounded-full bg-blue-600 px-4 py-3 text-sm font-semibold text-white shadow-lg hover:bg-blue-700 transition-all cursor-pointer"
        >
          <Bot className="w-5 h-5" />
          <span className="hidden sm:inline">AI Assistant</span>
        </button>
      )}

      {isOpen && (
        <div className="fixed bottom-5 right-5 z-50 w-[calc(100vw-2.5rem)] max-w-md rounded-xl border border-slate-200 bg-white shadow-2xl flex flex-col overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 bg-slate-900 text-white">
            <div className="flex items-center gap-2">
              <Bot className="w-5 h-5 text-blue-400" />
              <div>
                <h3 className="text-sm font-semibold leading-none">HelpDesk AI Assistant</h3>
                <span className="text-xs text-slate-400">Troubleshoot or pre-fill a ticket</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Close AI Assistant"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <HelpDeskAssistantChat
            compact
            onTicketDraftSelected={() => setIsOpen(false)}
          />
        </div>
      )}
    </>
  );
};
