using System.ComponentModel.DataAnnotations;

namespace HelpDeskSystem.Contracts;

public sealed record CategoryFieldDefinition(
    [Required, StringLength(64, MinimumLength = 1)] string Key,
    [Required, StringLength(120, MinimumLength = 1)] string Label,
    bool Required = true);

public sealed record PageResponse<T>(IReadOnlyList<T> Items, int Page, int PageSize, int Total);

public sealed record TicketResponse(
    int Id,
    string ReferenceCode,
    string Title,
    string Description,
    int CreatedByUserId,
    string CreatedByName,
    int? AssignedUserId,
    string? AssignedUserName,
    int CategoryId,
    string CategoryName,
    int SubCategoryId,
    string SubCategoryName,
    string Status,
    string Priority,
    string? BlockingReason,
    string? BlockingNote,
    bool IsSafetyHazard,
    bool SupportsScheduledVisit,
    IReadOnlyDictionary<string, string>? CustomFields,
    DateTimeOffset? ScheduledVisitDateUtc,
    DateTimeOffset DueAtUtc,
    bool IsOverdue,
    DateTimeOffset CreatedAtUtc,
    DateTimeOffset UpdatedAtUtc,
    DateTimeOffset? ArchivedAtUtc);

public sealed record HistoryResponse(
    long Id,
    int TicketId,
    int ActorUserId,
    string ActorName,
    string ActorEmail,
    string ActorRole,
    string EventType,
    System.Text.Json.JsonElement? PreviousValue,
    System.Text.Json.JsonElement? NewValue,
    string? Reason,
    DateTimeOffset OccurredAtUtc);

public sealed record CommentResponse(
    long Id,
    int TicketId,
    int AuthorUserId,
    string AuthorName,
    string AuthorEmail,
    string AuthorRole,
    string Body,
    bool IsInternal,
    DateTimeOffset CreatedAtUtc);

public sealed record CreateCommentRequest(
    [Required, StringLength(5000, MinimumLength = 1)] string Body,
    bool IsInternal = false);

public sealed record AttachmentResponse(
    long Id,
    int TicketId,
    int UploadedByUserId,
    string UploadedByName,
    string OriginalFileName,
    string ContentType,
    long SizeBytes,
    DateTimeOffset UploadedAtUtc);

public sealed record CategoryReportItem(
    int CategoryId,
    string CategoryName,
    int TotalTickets,
    int OpenTickets,
    int OverdueTickets);

public sealed record AdminReportResponse(
    int TotalTickets,
    int UnassignedTickets,
    int PendingApprovalTickets,
    int OverdueTickets,
    int OpenTickets,
    int ResolvedTickets,
    IReadOnlyList<CategoryReportItem> ByCategory);

public sealed record TicketCreateRequest(
    [Required, StringLength(200, MinimumLength = 1)] string Title,
    [Required, StringLength(10000, MinimumLength = 1)] string Description,
    [Range(1, int.MaxValue)] int CategoryId,
    [Range(1, int.MaxValue)] int SubCategoryId,
    Dictionary<string, string>? CustomFields = null,
    bool IsSafetyHazard = false);

public sealed record TicketDetailsRequest([StringLength(200, MinimumLength = 1)] string? Title, [StringLength(10000, MinimumLength = 1)] string? Description);
public sealed record TicketAssignmentRequest(int? AssignedUserId);
public sealed record TicketStatusRequest([Required, StringLength(16)] string Status, [StringLength(32)] string? BlockingReason,
    string? BlockingNote, [StringLength(1000)] string? Reason);
public sealed record TicketPriorityRequest([Required] string Priority, [Required, StringLength(1000, MinimumLength = 1)] string Reason);
public sealed record TicketCategoryRequest(int CategoryId, int SubCategoryId);
public sealed record TicketReasonRequest([StringLength(1000)] string? Reason);
public sealed record TicketRejectRequest([Required, StringLength(1000, MinimumLength = 1)] string Reason);
public sealed record TicketScheduledVisitRequest(DateTimeOffset? ScheduledVisitDateUtc);

public sealed record CategoryWriteRequest(
    [Required, StringLength(120, MinimumLength = 1)] string Name,
    [StringLength(1000)] string? Description = null,
    bool SupportsScheduledVisit = false,
    IReadOnlyList<CategoryFieldDefinition>? FieldSchema = null,
    Dictionary<string, int>? SlaHours = null);

public sealed record ActiveRequest(bool IsActive);
public sealed record SubCategoryWriteRequest(
    [Required, StringLength(120, MinimumLength = 1)] string Name,
    string? DefaultPriority = null,
    [StringLength(1000)] string? Description = null);
public sealed record DefaultPriorityRequest([Required] string DefaultPriority);
