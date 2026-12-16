using System.Security.Claims;
using HelpDeskSystem.Contracts.Ai;
using HelpDeskSystem.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace HelpDeskSystem.Controllers;

[ApiController]
[Route("api/ai")]
[Authorize]
public sealed class AiController(IAiAssistantService aiService) : ControllerBase
{
    [HttpPost("assist")]
    [EnableRateLimiting("ai-assist")]
    [ProducesResponseType<AiAssistResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    public Task<AiAssistResponse> Assist(AiAssistRequest request, CancellationToken cancellationToken) =>
        aiService.AssistAsync(request, cancellationToken);

    [HttpPost("tickets/{id:int}/summarize")]
    [Authorize(Roles = "Admin,Assignee")]
    [EnableRateLimiting("ai-assist")]
    [ProducesResponseType<AiTicketSummaryResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    public Task<AiTicketSummaryResponse> SummarizeTicket(int id, CancellationToken cancellationToken) =>
        aiService.SummarizeTicketAsync(id, CurrentUserId, CurrentUserRole, cancellationToken);

    [HttpGet("tickets/{id:int}/similar")]
    [Authorize(Roles = "Admin,Assignee")]
    [EnableRateLimiting("ai-assist")]
    [ProducesResponseType<SimilarTicketsResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status429TooManyRequests)]
    public Task<SimilarTicketsResponse> SimilarTickets(int id, CancellationToken cancellationToken) =>
        aiService.FindSimilarAssignedTicketsAsync(id, CurrentUserId, CurrentUserRole, cancellationToken);

    private int CurrentUserId =>
        int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

    private string CurrentUserRole =>
        User.FindFirstValue(ClaimTypes.Role) ?? string.Empty;
}
