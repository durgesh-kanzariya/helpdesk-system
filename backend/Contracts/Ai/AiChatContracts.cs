namespace HelpDeskSystem.Contracts.Ai;

public sealed record AiChatTurn(string Role, string Content);

public sealed record AiAssistRequest(
    string Message,
    IReadOnlyList<AiChatTurn>? History = null);

public sealed record AiSuggestedTicketDto(
    string Title,
    string Description,
    int? CategoryId,
    string? CategoryName,
    int? SubCategoryId,
    string? SubCategoryName,
    string Priority,
    bool IsSafetyHazard,
    Dictionary<string, string>? CustomFields = null);

public sealed record AiAssistResponse(
    string Reply,
    IReadOnlyList<string> SuggestedSteps,
    AiSuggestedTicketDto? TicketDraft,
    bool UsedFallback = false);
