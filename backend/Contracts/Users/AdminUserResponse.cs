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
    IReadOnlyList<int>? AssignedCategoryIds = null);

public sealed record UpdateUserCategoriesRequest(IReadOnlyList<int> CategoryIds);

public sealed record UpdateUserManagerRequest(int? ReportingManagerId);
