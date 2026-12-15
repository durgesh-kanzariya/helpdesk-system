import React from 'react';
import { PageHeader } from '../../components/common/PageHeader';
import { HelpDeskAssistantChat } from '../../components/ai/HelpDeskAssistantChat';

export const AssistantPage: React.FC = () => {
  return (
    <div className="space-y-6 w-full">
      <PageHeader
        breadcrumb="Workspace / AI Assistant"
        title="HelpDesk AI Assistant"
        description="Get instant troubleshooting steps for your issue or generate a pre-filled support ticket to review and submit."
      />

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <HelpDeskAssistantChat />
      </div>
    </div>
  );
};

export default AssistantPage;
