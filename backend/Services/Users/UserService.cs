using System.Data;
using HelpDeskSystem.Contracts;
using HelpDeskSystem.Contracts.Users;
using HelpDeskSystem.Data;
using HelpDeskSystem.Models;
using Microsoft.EntityFrameworkCore;

namespace HelpDeskSystem.Services;

public sealed class UserService(HelpDeskDbContext context) : IUserService
{
    private const string AdminManagementLockSql = "SELECT pg_advisory_xact_lock(723461208)";

    public async Task<PageResponse<AdminUserResponse>> GetAllAsync(int page, int pageSize, CancellationToken cancellationToken = default)
    {
        var now = DateTimeOffset.UtcNow;
        var query = context.Users.AsNoTracking().OrderBy(user => user.Id);
        var total = await query.CountAsync(cancellationToken);
        var users = await query.Skip((page - 1) * pageSize).Take(pageSize)
            .Select(user => new AdminUserResponse(
                user.Id,
                user.Name,
                user.Email,
                user.Role,
                user.IsActive,
                context.Tickets.Count(ticket => ticket.AssignedUserId == user.Id && ticket.ArchivedAtUtc == null),
                user.ReportingManagerId,
                user.ReportingManager != null ? user.ReportingManager.Name : null,
                user.AssignedCategories.Select(ac => ac.CategoryId).ToList(),
                user.LockoutEndUtc != null && user.LockoutEndUtc > now,
                user.LockoutEndUtc != null && user.LockoutEndUtc > now ? user.LockoutEndUtc : null,
                user.AssignedSubCategories.Select(asc => asc.SubCategoryId).ToList()))
            .ToListAsync(cancellationToken);
        return new(users, page, pageSize, total);
    }

    public async Task<AdminUserResponse?> GetByIdAsync(int id, CancellationToken cancellationToken = default)
    {
        var now = DateTimeOffset.UtcNow;
        return await context.Users.AsNoTracking()
            .Where(candidate => candidate.Id == id)
            .Select(user => new AdminUserResponse(
                user.Id,
                user.Name,
                user.Email,
                user.Role,
                user.IsActive,
                context.Tickets.Count(ticket => ticket.AssignedUserId == user.Id && ticket.ArchivedAtUtc == null),
                user.ReportingManagerId,
                user.ReportingManager != null ? user.ReportingManager.Name : null,
                user.AssignedCategories.Select(ac => ac.CategoryId).ToList(),
                user.LockoutEndUtc != null && user.LockoutEndUtc > now,
                user.LockoutEndUtc != null && user.LockoutEndUtc > now ? user.LockoutEndUtc : null,
                user.AssignedSubCategories.Select(asc => asc.SubCategoryId).ToList()))
            .FirstOrDefaultAsync(cancellationToken);
    }

    public async Task<UserManagementResult> UpdateRoleAsync(int id, string role, CancellationToken cancellationToken = default, int? actorUserId = null)
    {
        if (!Roles.All.Contains(role)) return UserManagementResult.NotFound;

        await using var transaction = await context.Database.BeginTransactionAsync(IsolationLevel.ReadCommitted, cancellationToken);
        await context.Database.ExecuteSqlRawAsync(AdminManagementLockSql, cancellationToken);

        var user = await context.Users.FirstOrDefaultAsync(candidate => candidate.Id == id, cancellationToken);
        if (user is null) return UserManagementResult.NotFound;

        if (user.IsActive && user.Role == Roles.Admin && role != Roles.Admin && await CountActiveAdminsAsync(cancellationToken) <= 1)
            return UserManagementResult.LastActiveAdmin;

        var previousRole = user.Role;
        user.Role = role;
        if (role != Roles.Assignee)
        {
            context.AssigneeCategories.RemoveRange(await context.AssigneeCategories.Where(ac => ac.UserId == id).ToListAsync(cancellationToken));
            context.AssigneeSubCategories.RemoveRange(await context.AssigneeSubCategories.Where(asc => asc.UserId == id).ToListAsync(cancellationToken));
        }
        UserScopeHelper.AddAuditLog(context, actorUserId, id, "RoleChanged", new { previousRole, newRole = role });
        await context.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return UserManagementResult.Updated;
    }

    public async Task<UserManagementResult> SetActiveAsync(int id, bool isActive, CancellationToken cancellationToken = default, int? actorUserId = null)
    {
        await using var transaction = await context.Database.BeginTransactionAsync(IsolationLevel.ReadCommitted, cancellationToken);
        await context.Database.ExecuteSqlRawAsync(AdminManagementLockSql, cancellationToken);

        var user = await context.Users.FirstOrDefaultAsync(candidate => candidate.Id == id, cancellationToken);
        if (user is null) return UserManagementResult.NotFound;

        if (!isActive && user.IsActive && user.Role == Roles.Admin && await CountActiveAdminsAsync(cancellationToken) <= 1)
            return UserManagementResult.LastActiveAdmin;

        user.IsActive = isActive;
        if (!isActive)
        {
            var now = DateTimeOffset.UtcNow;
            var activeTokens = await context.RefreshTokens.Where(rt => rt.UserId == id && rt.RevokedAtUtc == null).ToListAsync(cancellationToken);
            foreach (var token in activeTokens) token.RevokedAtUtc = now;
        }
        UserScopeHelper.AddAuditLog(context, actorUserId, id, isActive ? "UserActivated" : "UserDeactivated", new { isActive });
        await context.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return UserManagementResult.Updated;
    }

    public Task<UserManagementResult> UpdateAssignedCategoriesAsync(int id, IReadOnlyList<int> categoryIds, CancellationToken cancellationToken = default, int? actorUserId = null) =>
        UserScopeHelper.UpdateAssignedCategoriesAsync(context, id, categoryIds, actorUserId, cancellationToken);

    public Task<UserManagementResult> UpdateAssignedSubCategoriesAsync(int id, IReadOnlyList<int> subCategoryIds, CancellationToken cancellationToken = default, int? actorUserId = null) =>
        UserScopeHelper.UpdateAssignedSubCategoriesAsync(context, id, subCategoryIds, actorUserId, cancellationToken);

    public Task<UserManagementResult> UpdateReportingManagerAsync(int id, int? managerId, CancellationToken cancellationToken = default, int? actorUserId = null) =>
        UserScopeHelper.UpdateReportingManagerAsync(context, id, managerId, actorUserId, cancellationToken);

    public async Task<UserManagementResult> UnlockAsync(int id, int actorUserId, CancellationToken cancellationToken = default)
    {
        var user = await context.Users.FirstOrDefaultAsync(u => u.Id == id, cancellationToken);
        if (user is null) return UserManagementResult.NotFound;

        user.FailedLoginAttempts = 0;
        user.LockoutEndUtc = null;
        UserScopeHelper.AddAuditLog(context, actorUserId, id, "AccountUnlocked", new { email = user.Email });
        await context.SaveChangesAsync(cancellationToken);
        return UserManagementResult.Updated;
    }

    public async Task<PageResponse<AdminAuditLogResponse>> GetAuditLogsAsync(int page, int pageSize, CancellationToken cancellationToken = default)
    {
        var query = context.AdminAuditLogs.AsNoTracking().OrderByDescending(l => l.OccurredAtUtc).ThenByDescending(l => l.Id);
        var total = await query.CountAsync(cancellationToken);
        var rows = await query.Skip((page - 1) * pageSize).Take(pageSize)
            .Select(l => new
            {
                l.Id,
                l.ActorUserId,
                ActorName = l.ActorUser.Name,
                ActorEmail = l.ActorUser.Email,
                l.TargetUserId,
                TargetUserName = l.TargetUser != null ? l.TargetUser.Name : null,
                l.Action,
                l.DetailsJson,
                l.OccurredAtUtc
            })
            .ToListAsync(cancellationToken);

        var items = rows.Select(r => new AdminAuditLogResponse(
            r.Id, r.ActorUserId, r.ActorName, r.ActorEmail, r.TargetUserId, r.TargetUserName,
            r.Action, TicketMapper.ParseJson(r.DetailsJson), r.OccurredAtUtc)).ToList();

        return new(items, page, pageSize, total);
    }

    private Task<int> CountActiveAdminsAsync(CancellationToken cancellationToken) =>
        context.Users.CountAsync(user => user.IsActive && user.Role == Roles.Admin, cancellationToken);
}
