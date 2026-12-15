using HelpDeskSystem.Contracts.Ai;
using HelpDeskSystem.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace HelpDeskSystem.Controllers;

[ApiController]
[Route("api/ai")]
[Authorize]
public sealed class AiController(IAiAssistantService aiService) : ControllerBase
{
    [HttpPost("assist")]
    [ProducesResponseType<AiAssistResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public Task<AiAssistResponse> Assist(AiAssistRequest request, CancellationToken cancellationToken) =>
        aiService.AssistAsync(request, cancellationToken);
}
