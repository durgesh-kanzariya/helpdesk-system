using System.Text.Json;

namespace HelpDeskSystem.Contracts;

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
    JsonElement? PreviousValue,
    JsonElement? NewValue,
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

public sealed record AssigneePerformanceItem(
    int UserId,
    string Name,
    string Email,
    int OpenTickets,
    int ResolvedTickets,
    int OverdueTickets);

public sealed record SubcategoryAnalyticsItem(
    int CategoryId,
    string CategoryName,
    int SubCategoryId,
    string SubCategoryName,
    int TotalTickets,
    int OpenTickets,
    int OverdueTickets);

public sealed record AdminAnalyticsResponse(
    int Days,
    int TotalTickets,
    int ResolvedTickets,
    int OverdueTickets,
    int SafetyHazardTickets,
    double? SlaCompliancePercent,
    double? ReopenRatePercent,
    IReadOnlyList<AssigneePerformanceItem> ByAssignee,
    IReadOnlyList<SubcategoryAnalyticsItem> BySubcategory);
