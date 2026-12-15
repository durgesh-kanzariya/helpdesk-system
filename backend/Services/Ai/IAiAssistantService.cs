using HelpDeskSystem.Contracts.Ai;

namespace HelpDeskSystem.Services;

public interface IAiAssistantService
{
    Task<AiAssistResponse> AssistAsync(AiAssistRequest request, CancellationToken cancellationToken = default);
}
