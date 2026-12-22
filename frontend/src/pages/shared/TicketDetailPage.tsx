import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import axios from 'axios';
import { ArrowLeft, Printer } from 'lucide-react';
import { Alert } from '../../components/common/Alert';
import { Button } from '../../components/common/Button';
import { PageHeader } from '../../components/common/PageHeader';
import { TicketActionModalType, TicketActionModals } from '../../components/tickets/detail/TicketActionModals';
import { TicketAiInsightsCard } from '../../components/tickets/detail/TicketAiInsightsCard';
import { TicketAttachmentsSection } from '../../components/tickets/detail/TicketAttachmentsSection';
import { TicketCommentsSection } from '../../components/tickets/detail/TicketCommentsSection';
import { TicketDescriptionCard } from '../../components/tickets/detail/TicketDescriptionCard';
import {
  TicketDetailErrorView,
  TicketDetailSkeleton,
  TicketNotFoundView,
} from '../../components/tickets/detail/TicketDetailStates';
import { TicketHistoryTimeline } from '../../components/tickets/detail/TicketHistoryTimeline';
import { TicketPropertiesSidebar } from '../../components/tickets/detail/TicketPropertiesSidebar';
import { useAuth } from '../../hooks/useAuth';
import {
  isValidTicketId,
  useApproveTicket,
  useChangeStatus,
  useRestoreTicket,
  useTicketAttachments,
  useTicketComments,
  useTicketDetail,
  useTicketHistory,
} from '../../hooks/useTickets';
import { TicketStatus } from '../../types';
import { extractErrorMessage } from '../../utils/errorExtractor';

export interface TicketDetailPageProps {
  portal?: 'employee' | 'admin';
}

export const TicketDetailPage: React.FC<TicketDetailPageProps> = ({ portal = 'employee' }) => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();

  const isAdminView = portal === 'admin' || user?.role === 'Admin';
  const backDestination = isAdminView
    ? '/admin/tickets'
    : user?.role === 'Assignee'
    ? '/assigned'
    : '/requests';

  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [activeModal, setActiveModal] = useState<TicketActionModalType>(null);
  const [notification, setNotification] = useState<{
    variant: 'success' | 'error';
    message: string;
  } | null>(null);

  const changeStatusMutation = useChangeStatus();
  const approveMutation = useApproveTicket();
  const restoreMutation = useRestoreTicket();

  const isValidId = isValidTicketId(id);
  const ticketId = isValidId ? Number(id) : NaN;

  const ticketQuery = useTicketDetail(isValidId ? ticketId : undefined);
  const hasValidTicket = ticketQuery.isSuccess && !!ticketQuery.data;

  const historyQuery = useTicketHistory(
    isValidId && hasValidTicket ? ticketId : undefined,
    isValidId && hasValidTicket
  );
  const commentsQuery = useTicketComments(
    isValidId && hasValidTicket ? ticketId : undefined,
    isValidId && hasValidTicket
  );
  const attachmentsQuery = useTicketAttachments(
    isValidId && hasValidTicket ? ticketId : undefined,
    isValidId && hasValidTicket
  );

  const is404 =
    !isValidId ||
    (axios.isAxiosError(ticketQuery.error) && ticketQuery.error.response?.status === 404) ||
    (ticketQuery.error as { status?: number })?.status === 404;

  if (!isValidId || is404) {
    return (
      <TicketNotFoundView
        isAdminView={isAdminView}
        onBack={() => navigate(backDestination)}
      />
    );
  }

  if (ticketQuery.isPending) {
    return (
      <TicketDetailSkeleton
        isAdminView={isAdminView}
        onBack={() => navigate(backDestination)}
      />
    );
  }

  if (ticketQuery.isError) {
    return (
      <TicketDetailErrorView
        isAdminView={isAdminView}
        onBack={() => navigate(backDestination)}
        error={ticketQuery.error}
        onRetry={() => ticketQuery.refetch()}
      />
    );
  }

  if (!ticketQuery.data) {
    return null;
  }

  const ticket = ticketQuery.data;
  const isArchived = !!ticket.archivedAtUtc;
  const canWork = !isArchived && (user?.role === 'Admin' || ticket.assignedUserId === user?.id);
  const canEditDetails =
    !isArchived &&
    (user?.role === 'Admin' || (ticket.createdByUserId === user?.id && ticket.status === 'New'));
  const canReopen =
    !isArchived &&
    ticket.status === 'Resolved' &&
    (user?.role === 'Admin' || ticket.createdByUserId === user?.id);
  const canApproveOrReject =
    !isArchived &&
    user?.role === 'Admin' &&
    ticket.status === 'Blocked' &&
    ticket.blockingReason === 'WaitingForApproval' &&
    ticket.createdByUserId !== user?.id;

  const canSummarizeWithAi = user?.role === 'Admin' || user?.role === 'Assignee';
  const canCheckSimilarTickets = user?.role === 'Assignee' && ticket.assignedUserId === user.id;

  const notify = (variant: 'success' | 'error', message: string) =>
    setNotification({ variant, message });

  const runDirectAction = async (fn: () => Promise<void>, successMessage: string) => {
    try {
      await fn();
      notify('success', successMessage);
    } catch (err) {
      notify('error', extractErrorMessage(err));
    }
  };

  const breadcrumbText = isAdminView
    ? `Administration Console / Tickets / ${ticket.referenceCode || `#${ticket.id}`}`
    : `Workspace / Requests / ${ticket.referenceCode || `#${ticket.id}`}`;

  return (
    <div className="space-y-6 w-full">
      <PageHeader
        breadcrumb={breadcrumbText}
        title={ticket.title}
        actions={
          <div className="flex items-center gap-2 print:hidden">
            <Button
              variant="outline"
              size="sm"
              data-testid="print-work-order-btn"
              onClick={() => window.print()}
              leftIcon={<Printer className="w-4 h-4" />}
            >
              Print Work Order
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate(backDestination)}
              leftIcon={<ArrowLeft className="w-4 h-4" />}
            >
              {isAdminView ? 'Back to All Tickets' : 'Back to Requests'}
            </Button>
          </div>
        }
      />

      {notification && (
        <Alert variant={notification.variant} onClose={() => setNotification(null)}>
          {notification.message}
        </Alert>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-6">
          <TicketDescriptionCard ticket={ticket} />

          <TicketAiInsightsCard
            ticketId={ticket.id}
            canSummarize={canSummarizeWithAi}
            canCheckSimilar={canCheckSimilarTickets}
            isAdminView={isAdminView}
          />

          <TicketCommentsSection
            ticketId={ticket.id}
            comments={commentsQuery.data || []}
            isArchived={isArchived}
            canWork={canWork}
            onNotify={notify}
            extractError={extractErrorMessage}
          />

          <TicketAttachmentsSection
            ticketId={ticket.id}
            attachments={attachmentsQuery.data || []}
            isArchived={isArchived}
            onNotify={notify}
          />

          <TicketHistoryTimeline
            history={historyQuery.data || []}
            isLoading={historyQuery.isLoading}
            isError={historyQuery.isError}
            error={historyQuery.error}
            onRetry={() => historyQuery.refetch()}
          />
        </div>

        <div className="lg:col-span-4">
          <TicketPropertiesSidebar
          ticket={ticket}
          isAdminView={isAdminView}
          isArchived={isArchived}
          canWork={canWork}
          canEditDetails={canEditDetails}
          canReopen={canReopen}
          canApproveOrReject={canApproveOrReject}
          isStatusPending={changeStatusMutation.isPending}
          isApprovePending={approveMutation.isPending}
          isRestorePending={restoreMutation.isPending}
          onOpenAssign={() => setIsAssignModalOpen(true)}
          onOpenModal={setActiveModal}
          onQuickStatus={(status: TicketStatus) =>
            runDirectAction(
              () => changeStatusMutation.mutateAsync({ id: ticket.id, payload: { status } }),
              `Ticket moved to ${status}.`
            )
          }
          onApprove={() =>
            runDirectAction(
              () => approveMutation.mutateAsync(ticket.id),
              'Ticket approved and moved to In Progress.'
            )
          }
          onRestore={() =>
            runDirectAction(
              () => restoreMutation.mutateAsync(ticket.id),
              'Ticket restored.'
            )
          }
          />
        </div>
      </div>

      <TicketActionModals
        ticket={ticket}
        isAdminView={isAdminView}
        isAssignModalOpen={isAssignModalOpen}
        onCloseAssignModal={() => setIsAssignModalOpen(false)}
        activeModal={activeModal}
        onCloseModal={() => setActiveModal(null)}
        onNotify={notify}
      />
    </div>
  );
};

export default TicketDetailPage;
