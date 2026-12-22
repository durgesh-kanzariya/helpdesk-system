using HelpDeskSystem.Contracts;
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
    Task<PageResponse<AdminUserResponse>> GetAllAsync(int page, int pageSize, CancellationToken cancellationToken = default);

    Task<AdminUserResponse?> GetByIdAsync(int id, CancellationToken cancellationToken = default);

    Task<UserManagementResult> UpdateRoleAsync(int id, string role, CancellationToken cancellationToken = default, int? actorUserId = null);

    Task<UserManagementResult> SetActiveAsync(int id, bool isActive, CancellationToken cancellationToken = default, int? actorUserId = null);

    Task<UserManagementResult> UpdateAssignedCategoriesAsync(int id, IReadOnlyList<int> categoryIds, CancellationToken cancellationToken = default, int? actorUserId = null);

    Task<UserManagementResult> UpdateAssignedSubCategoriesAsync(int id, IReadOnlyList<int> subCategoryIds, CancellationToken cancellationToken = default, int? actorUserId = null);

    Task<UserManagementResult> UpdateReportingManagerAsync(int id, int? managerId, CancellationToken cancellationToken = default, int? actorUserId = null);

    Task<UserManagementResult> UnlockAsync(int id, int actorUserId, CancellationToken cancellationToken = default);

    Task<PageResponse<AdminAuditLogResponse>> GetAuditLogsAsync(int page, int pageSize, CancellationToken cancellationToken = default);
}
