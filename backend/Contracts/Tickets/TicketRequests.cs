using System.ComponentModel.DataAnnotations;

namespace HelpDeskSystem.Contracts;

public sealed record CreateCommentRequest(
    [Required, StringLength(5000, MinimumLength = 1)] string Body,
    bool IsInternal = false);

public sealed record TicketCreateRequest(
    [Required, StringLength(200, MinimumLength = 1)] string Title,
    [Required, StringLength(10000, MinimumLength = 1)] string Description,
    [Range(1, int.MaxValue)] int CategoryId,
    [Range(1, int.MaxValue)] int SubCategoryId,
    Dictionary<string, string>? CustomFields = null,
    bool IsSafetyHazard = false);

public sealed record TicketDetailsRequest(
    [StringLength(200, MinimumLength = 1)] string? Title,
    [StringLength(10000, MinimumLength = 1)] string? Description);

public sealed record TicketAssignmentRequest(int? AssignedUserId);

public sealed record TicketStatusRequest(
    [Required, StringLength(16)] string Status,
    [StringLength(32)] string? BlockingReason,
    string? BlockingNote,
    [StringLength(1000)] string? Reason);

public sealed record TicketPriorityRequest(
    [Required] string Priority,
    [Required, StringLength(1000, MinimumLength = 1)] string Reason);

public sealed record TicketCategoryRequest(int CategoryId, int SubCategoryId);

public sealed record TicketReasonRequest([StringLength(1000)] string? Reason);

public sealed record TicketRejectRequest([Required, StringLength(1000, MinimumLength = 1)] string Reason);

public sealed record TicketScheduledVisitRequest(DateTimeOffset? ScheduledVisitDateUtc);

public sealed record BulkAssignRequest(
    [Required] IReadOnlyList<int> TicketIds,
    int? AssignedUserId);

public sealed record BulkPriorityRequest(
    [Required] IReadOnlyList<int> TicketIds,
    [Required] string Priority,
    [Required, StringLength(1000, MinimumLength = 1)] string Reason);

public sealed record BulkArchiveRequest(
    [Required] IReadOnlyList<int> TicketIds,
    [StringLength(1000)] string? Reason);

public sealed record BulkActionResult(
    int SucceededCount,
    int SkippedCount,
    IReadOnlyList<string> Errors);
