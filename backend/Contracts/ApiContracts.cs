using System.ComponentModel.DataAnnotations;

namespace HelpDeskSystem.Contracts;

public sealed record PageResponse<T>(IReadOnlyList<T> Items, int Page, int PageSize, int Total);
public sealed record TicketResponse(int Id, string Title, string Description, int CreatedByUserId, string CreatedByName, int? AssignedUserId, string? AssignedUserName, int CategoryId, string CategoryName, int SubCategoryId, string SubCategoryName, string Status, string Priority, string? BlockingReason, string? BlockingNote, DateTime CreatedAtUtc, DateTime UpdatedAtUtc, DateTime? ArchivedAtUtc);
public sealed record HistoryResponse(long Id, int TicketId, int ActorUserId, string ActorName, string EventType, System.Text.Json.JsonElement? PreviousValue, System.Text.Json.JsonElement? NewValue, string? Reason, DateTime OccurredAtUtc);
public sealed record TicketCreateRequest([Required, StringLength(200, MinimumLength = 1)] string Title, [Required, StringLength(10000, MinimumLength = 1)] string Description, [Range(1, int.MaxValue)] int CategoryId, [Range(1, int.MaxValue)] int SubCategoryId);
public sealed record TicketDetailsRequest([StringLength(200, MinimumLength = 1)] string? Title, [StringLength(10000, MinimumLength = 1)] string? Description);
public sealed record TicketAssignmentRequest(int? AssignedUserId);
public sealed record TicketStatusRequest([Required, StringLength(16)] string Status, [StringLength(32)] string? BlockingReason,
    string? BlockingNote, [StringLength(1000)] string? Reason);
public sealed record TicketPriorityRequest([Required] string Priority, [Required, StringLength(1000, MinimumLength = 1)] string Reason);
public sealed record TicketCategoryRequest(int CategoryId, int SubCategoryId);
public sealed record TicketReasonRequest([StringLength(1000)] string? Reason);
public sealed record CategoryWriteRequest([Required, StringLength(120, MinimumLength = 1)] string Name);
public sealed record ActiveRequest(bool IsActive);
public sealed record SubCategoryWriteRequest([Required, StringLength(120, MinimumLength = 1)] string Name, string? DefaultPriority);
public sealed record DefaultPriorityRequest([Required] string DefaultPriority);
