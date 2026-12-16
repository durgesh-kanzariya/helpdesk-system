using HelpDeskSystem.Contracts.Ai;

namespace HelpDeskSystem.Services;

public interface IAiAssistantService
{
    Task<AiAssistResponse> AssistAsync(AiAssistRequest request, CancellationToken cancellationToken = default);

    Task<AiTicketSummaryResponse> SummarizeTicketAsync(
        int ticketId,
        int userId,
        string userRole,
        CancellationToken cancellationToken = default);

    Task<SimilarTicketsResponse> FindSimilarAssignedTicketsAsync(
        int ticketId,
        int userId,
        string userRole,
        CancellationToken cancellationToken = default);
}
