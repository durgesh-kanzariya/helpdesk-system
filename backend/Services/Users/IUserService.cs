using HelpDeskSystem.Contracts.Users;

namespace HelpDeskSystem.Services;

public enum UserManagementResult
{
    Updated,
    NotFound,
    LastActiveAdmin
}

public interface IUserService
{
    Task<HelpDeskSystem.Contracts.PageResponse<AdminUserResponse>> GetAllAsync(int page, int pageSize, CancellationToken cancellationToken = default);

    Task<AdminUserResponse?> GetByIdAsync(int id, CancellationToken cancellationToken = default);

    Task<UserManagementResult> UpdateRoleAsync(int id, string role, CancellationToken cancellationToken = default);

    Task<UserManagementResult> SetActiveAsync(int id, bool isActive, CancellationToken cancellationToken = default);

    Task<UserManagementResult> UpdateAssignedCategoriesAsync(int id, IReadOnlyList<int> categoryIds, CancellationToken cancellationToken = default);

    Task<UserManagementResult> UpdateReportingManagerAsync(int id, int? managerId, CancellationToken cancellationToken = default);
}
