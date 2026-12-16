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

public sealed record AiTicketSummaryResponse(
    int TicketId,
    string Summary,
    IReadOnlyList<string> KeyPoints,
    bool UsedFallback = false);

public sealed record SimilarTicketMatchDto(
    int TicketId,
    string ReferenceCode,
    string Title,
    string Status,
    string Priority,
    int SimilarityScore,
    string Reason);

public sealed record SimilarTicketsResponse(
    int TicketId,
    IReadOnlyList<SimilarTicketMatchDto> Matches,
    bool UsedFallback = false);
