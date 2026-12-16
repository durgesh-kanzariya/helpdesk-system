using HelpDeskSystem.Configuration;
using HelpDeskSystem.Contracts.Ai;
using HelpDeskSystem.Data;
using HelpDeskSystem.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace HelpDeskSystem.Services;

public sealed class AiAssistantService(
    HelpDeskDbContext db,
    IHttpClientFactory httpClientFactory,
    IOptions<AiOptions> options,
    ILogger<AiAssistantService> logger) : IAiAssistantService
{
    public async Task<AiAssistResponse> AssistAsync(
        AiAssistRequest request,
        CancellationToken cancellationToken = default)
    {
        var userMessage = request.Message.Trim();
        var catalog = await db.Categories.AsNoTracking()
            .Where(c => c.IsActive)
            .Include(c => c.SubCategories.Where(s => s.IsActive))
            .OrderBy(c => c.Name)
            .ToListAsync(cancellationToken);

        var payload = AiTicketDraftHelper.BuildAssistPayload(options.Value.Model, userMessage, request.History, catalog);
        var content = await GroqClient.SendJsonPromptAsync(httpClientFactory, options.Value, logger, payload, cancellationToken);
        if (content is not null)
        {
            var parsed = AiTicketDraftHelper.ParseAssistResponse(content, userMessage, catalog);
            if (parsed is not null) return parsed;
            logger.LogWarning("AI provider returned invalid structured output; using fallback.");
        }

        return AiTicketDraftHelper.BuildFallbackResponse(userMessage, catalog);
    }

    public async Task<AiTicketSummaryResponse> SummarizeTicketAsync(
        int ticketId,
        int userId,
        string userRole,
        CancellationToken cancellationToken = default)
    {
        var isAdmin = string.Equals(userRole, Roles.Admin, StringComparison.OrdinalIgnoreCase);
        var ticket = await db.Tickets.AsNoTracking()
            .Include(t => t.Category)
            .Include(t => t.SubCategory)
            .Include(t => t.CreatedByUser)
            .Include(t => t.AssignedUser)
            .Include(t => t.Comments.OrderBy(c => c.CreatedAtUtc))
                .ThenInclude(c => c.AuthorUser)
            .Include(t => t.History.OrderByDescending(h => h.OccurredAtUtc).Take(15))
                .ThenInclude(h => h.ActorUser)
            .FirstOrDefaultAsync(t => t.Id == ticketId, cancellationToken)
            ?? throw new ApiException(StatusCodes.Status404NotFound, $"Ticket {ticketId} was not found.");

        if (!isAdmin && ticket.AssignedUserId != userId && ticket.CreatedByUserId != userId)
            throw new ApiException(StatusCodes.Status403Forbidden, "You do not have access to summarize this ticket.");

        var fallback = AiTicketInsightsHelper.BuildFallbackSummary(ticket);
        var payload = AiTicketInsightsHelper.BuildSummaryPayload(options.Value.Model, ticket);
        var content = await GroqClient.SendJsonPromptAsync(httpClientFactory, options.Value, logger, payload, cancellationToken);
        if (content is null) return fallback;

        try
        {
            return AiTicketInsightsHelper.ParseSummaryResponse(ticket.Id, content) ?? fallback;
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Failed to parse AI ticket summary response; using fallback.");
            return fallback;
        }
    }

    public async Task<SimilarTicketsResponse> FindSimilarAssignedTicketsAsync(
        int ticketId,
        int userId,
        string userRole,
        CancellationToken cancellationToken = default)
    {
        var isAdmin = string.Equals(userRole, Roles.Admin, StringComparison.OrdinalIgnoreCase);
        var ticket = await db.Tickets.AsNoTracking()
            .Include(t => t.Category)
            .Include(t => t.SubCategory)
            .FirstOrDefaultAsync(t => t.Id == ticketId, cancellationToken)
            ?? throw new ApiException(StatusCodes.Status404NotFound, $"Ticket {ticketId} was not found.");

        if (!isAdmin && ticket.AssignedUserId != userId && ticket.CreatedByUserId != userId)
            throw new ApiException(StatusCodes.Status403Forbidden, "You do not have access to inspect similar tickets for this ticket.");

        if (ticket.AssignedUserId is null)
            return new SimilarTicketsResponse(ticket.Id, [], UsedFallback: true);

        var candidates = await db.Tickets.AsNoTracking()
            .Where(t => t.ArchivedAtUtc == null && t.Id != ticket.Id && t.AssignedUserId == ticket.AssignedUserId)
            .OrderByDescending(t => t.CreatedAtUtc)
            .Take(40)
            .ToListAsync(cancellationToken);

        var fallbackMatches = candidates
            .Select(c => new { Candidate = c, Score = AiTicketInsightsHelper.ScoreSimilarity(ticket, c, out var reason), Reason = reason })
            .Where(x => x.Score >= 25)
            .OrderByDescending(x => x.Score)
            .Take(5)
            .Select(x => new SimilarTicketMatchDto(
                x.Candidate.Id, x.Candidate.ReferenceCode, x.Candidate.Title,
                x.Candidate.Status, x.Candidate.Priority, x.Score, x.Reason))
            .ToList();

        if (fallbackMatches.Count == 0)
            return new SimilarTicketsResponse(ticket.Id, [], UsedFallback: false);

        var payload = AiTicketInsightsHelper.BuildSimilarPayload(options.Value.Model, ticket, fallbackMatches);
        var content = await GroqClient.SendJsonPromptAsync(httpClientFactory, options.Value, logger, payload, cancellationToken);
        if (content is null)
            return new SimilarTicketsResponse(ticket.Id, fallbackMatches, UsedFallback: true);

        try
        {
            var enriched = AiTicketInsightsHelper.EnrichSimilarReasons(content, fallbackMatches);
            return new SimilarTicketsResponse(ticket.Id, enriched, UsedFallback: false);
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Failed to parse AI similar-tickets response; using fallback reasons.");
            return new SimilarTicketsResponse(ticket.Id, fallbackMatches, UsedFallback: true);
        }
    }
}
