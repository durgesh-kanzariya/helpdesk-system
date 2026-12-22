using System.Text.Json;

namespace HelpDeskSystem.Contracts.Users;

public sealed record AdminUserResponse(
    int Id,
    string Name,
    string Email,
    string Role,
    bool IsActive,
    int ActiveAssignments,
    int? ReportingManagerId = null,
    string? ReportingManagerName = null,
    IReadOnlyList<int>? AssignedCategoryIds = null,
    bool IsLockedOut = false,
    DateTimeOffset? LockoutEndUtc = null,
    IReadOnlyList<int>? AssignedSubCategoryIds = null);

public sealed record UpdateUserCategoriesRequest(IReadOnlyList<int> CategoryIds);

public sealed record UpdateUserSubCategoriesRequest(IReadOnlyList<int> SubCategoryIds);

public sealed record UpdateUserManagerRequest(int? ReportingManagerId);

public sealed record AdminAuditLogResponse(
    long Id,
    int ActorUserId,
    string ActorName,
    string ActorEmail,
    int? TargetUserId,
    string? TargetUserName,
    string Action,
    JsonElement? Details,
    DateTimeOffset OccurredAtUtc);
