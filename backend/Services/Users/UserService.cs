using System.Data;
using System.Text.Json;
using HelpDeskSystem.Contracts;
using HelpDeskSystem.Contracts.Users;
using HelpDeskSystem.Data;
using HelpDeskSystem.Models;
using Microsoft.EntityFrameworkCore;

namespace HelpDeskSystem.Services;

public sealed class UserService : IUserService
{
    private const string AdminManagementLockSql = "SELECT pg_advisory_xact_lock(723461208)";
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);
    private readonly HelpDeskDbContext _context;

    public UserService(HelpDeskDbContext context)
    {
        _context = context;
    }

    public async Task<PageResponse<AdminUserResponse>> GetAllAsync(int page, int pageSize, CancellationToken cancellationToken = default)
    {
        var now = DateTimeOffset.UtcNow;
        var query = _context.Users.AsNoTracking().OrderBy(user => user.Id);
        var total = await query.CountAsync(cancellationToken);
        var users = await query.Skip((page - 1) * pageSize).Take(pageSize)
            .Select(user => new AdminUserResponse(
                user.Id,
                user.Name,
                user.Email,
                user.Role,
                user.IsActive,
                _context.Tickets.Count(ticket => ticket.AssignedUserId == user.Id && ticket.ArchivedAtUtc == null),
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
        return await _context.Users.AsNoTracking()
            .Where(candidate => candidate.Id == id)
            .Select(user => new AdminUserResponse(
                user.Id,
                user.Name,
                user.Email,
                user.Role,
                user.IsActive,
                _context.Tickets.Count(ticket => ticket.AssignedUserId == user.Id && ticket.ArchivedAtUtc == null),
                user.ReportingManagerId,
                user.ReportingManager != null ? user.ReportingManager.Name : null,
                user.AssignedCategories.Select(ac => ac.CategoryId).ToList(),
                user.LockoutEndUtc != null && user.LockoutEndUtc > now,
                user.LockoutEndUtc != null && user.LockoutEndUtc > now ? user.LockoutEndUtc : null,
                user.AssignedSubCategories.Select(asc => asc.SubCategoryId).ToList()))
            .FirstOrDefaultAsync(cancellationToken);
    }

    public async Task<UserManagementResult> UpdateRoleAsync(
        int id,
        string role,
        CancellationToken cancellationToken = default,
        int? actorUserId = null)
    {
        if (!Roles.All.Contains(role))
        {
            return UserManagementResult.NotFound;
        }

        await using var transaction = await _context.Database.BeginTransactionAsync(
            IsolationLevel.ReadCommitted, cancellationToken);
        await _context.Database.ExecuteSqlRawAsync(AdminManagementLockSql, cancellationToken);

        var user = await _context.Users.FirstOrDefaultAsync(candidate => candidate.Id == id, cancellationToken);
        if (user is null)
        {
            return UserManagementResult.NotFound;
        }

        if (user.IsActive && user.Role == Roles.Admin && role != Roles.Admin &&
            await CountActiveAdminsAsync(cancellationToken) <= 1)
        {
            return UserManagementResult.LastActiveAdmin;
        }

        var previousRole = user.Role;
        user.Role = role;
        if (role != Roles.Assignee)
        {
            var existingCategories = await _context.AssigneeCategories
                .Where(ac => ac.UserId == id)
                .ToListAsync(cancellationToken);
            if (existingCategories.Count > 0)
            {
                _context.AssigneeCategories.RemoveRange(existingCategories);
            }
            var existingSubCategories = await _context.AssigneeSubCategories
                .Where(asc => asc.UserId == id)
                .ToListAsync(cancellationToken);
            if (existingSubCategories.Count > 0)
            {
                _context.AssigneeSubCategories.RemoveRange(existingSubCategories);
            }
        }
        AddAuditLog(actorUserId, id, "RoleChanged", new { previousRole, newRole = role });
        await _context.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return UserManagementResult.Updated;
    }

    public async Task<UserManagementResult> SetActiveAsync(
        int id,
        bool isActive,
        CancellationToken cancellationToken = default,
        int? actorUserId = null)
    {
        await using var transaction = await _context.Database.BeginTransactionAsync(
            IsolationLevel.ReadCommitted, cancellationToken);
        await _context.Database.ExecuteSqlRawAsync(AdminManagementLockSql, cancellationToken);

        var user = await _context.Users.FirstOrDefaultAsync(candidate => candidate.Id == id, cancellationToken);
        if (user is null)
        {
            return UserManagementResult.NotFound;
        }

        if (!isActive && user.IsActive && user.Role == Roles.Admin &&
            await CountActiveAdminsAsync(cancellationToken) <= 1)
        {
            return UserManagementResult.LastActiveAdmin;
        }

        user.IsActive = isActive;
        if (!isActive)
        {
            // Revoke active refresh tokens immediately on deactivation.
            var now = DateTimeOffset.UtcNow;
            var activeTokens = await _context.RefreshTokens
                .Where(rt => rt.UserId == id && rt.RevokedAtUtc == null)
                .ToListAsync(cancellationToken);
            foreach (var token in activeTokens)
            {
                token.RevokedAtUtc = now;
            }
        }
        AddAuditLog(actorUserId, id, isActive ? "UserActivated" : "UserDeactivated", new { isActive });
        await _context.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return UserManagementResult.Updated;
    }

    public async Task<UserManagementResult> UpdateAssignedCategoriesAsync(
        int id,
        IReadOnlyList<int> categoryIds,
        CancellationToken cancellationToken = default,
        int? actorUserId = null)
    {
        var user = await _context.Users
            .Include(u => u.AssignedCategories)
            .FirstOrDefaultAsync(u => u.Id == id, cancellationToken);
        if (user is null) return UserManagementResult.NotFound;
        if (user.Role != Roles.Assignee)
            throw new ApiException(400, "Categories can only be assigned to users with the Assignee role.");

        var distinctIds = categoryIds.Distinct().ToList();
        if (distinctIds.Count > 0)
        {
            var validCount = await _context.Categories.CountAsync(c => distinctIds.Contains(c.Id), cancellationToken);
            if (validCount != distinctIds.Count)
                throw new ApiException(400, "One or more selected categories do not exist.");
        }

        var previousCategoryIds = user.AssignedCategories.Select(ac => ac.CategoryId).OrderBy(x => x).ToList();
        var newCategoryIds = distinctIds.OrderBy(x => x).ToList();
        if (previousCategoryIds.SequenceEqual(newCategoryIds))
        {
            return UserManagementResult.Updated;
        }

        _context.AssigneeCategories.RemoveRange(user.AssignedCategories);
        foreach (var categoryId in distinctIds)
        {
            _context.AssigneeCategories.Add(new AssigneeCategory { UserId = id, CategoryId = categoryId });
        }

        AddAuditLog(actorUserId, id, "CategoriesUpdated", new { previousCategoryIds, newCategoryIds });
        await _context.SaveChangesAsync(cancellationToken);
        return UserManagementResult.Updated;
    }

    public async Task<UserManagementResult> UpdateAssignedSubCategoriesAsync(
        int id,
        IReadOnlyList<int> subCategoryIds,
        CancellationToken cancellationToken = default,
        int? actorUserId = null)
    {
        var user = await _context.Users
            .Include(u => u.AssignedSubCategories)
            .FirstOrDefaultAsync(u => u.Id == id, cancellationToken);
        if (user is null) return UserManagementResult.NotFound;
        if (user.Role != Roles.Assignee)
            throw new ApiException(400, "Subcategories can only be assigned to users with the Assignee role.");

        var distinctIds = subCategoryIds.Distinct().ToList();
        if (distinctIds.Count > 0)
        {
            var validCount = await _context.SubCategories.CountAsync(sc => distinctIds.Contains(sc.Id), cancellationToken);
            if (validCount != distinctIds.Count)
                throw new ApiException(400, "One or more selected subcategories do not exist.");
        }

        var previousSubCategoryIds = user.AssignedSubCategories.Select(asc => asc.SubCategoryId).OrderBy(x => x).ToList();
        var newSubCategoryIds = distinctIds.OrderBy(x => x).ToList();
        if (previousSubCategoryIds.SequenceEqual(newSubCategoryIds))
        {
            return UserManagementResult.Updated;
        }

        _context.AssigneeSubCategories.RemoveRange(user.AssignedSubCategories);
        foreach (var subCategoryId in distinctIds)
        {
            _context.AssigneeSubCategories.Add(new AssigneeSubCategory { UserId = id, SubCategoryId = subCategoryId });
        }

        AddAuditLog(actorUserId, id, "SubCategoriesUpdated", new { previousSubCategoryIds, newSubCategoryIds });
        await _context.SaveChangesAsync(cancellationToken);
        return UserManagementResult.Updated;
    }

    public async Task<UserManagementResult> UpdateReportingManagerAsync(
        int id,
        int? managerId,
        CancellationToken cancellationToken = default,
        int? actorUserId = null)
    {
        var user = await _context.Users.FirstOrDefaultAsync(u => u.Id == id, cancellationToken);
        if (user is null) return UserManagementResult.NotFound;

        if (managerId.HasValue)
        {
            if (managerId.Value == id)
                throw new ApiException(400, "A user cannot be their own reporting manager.");

            var managerExists = await _context.Users.AnyAsync(u => u.Id == managerId.Value && u.IsActive, cancellationToken);
            if (!managerExists)
                throw new ApiException(400, "The selected reporting manager does not exist or is inactive.");
        }

        var previousManagerId = user.ReportingManagerId;
        user.ReportingManagerId = managerId;
        AddAuditLog(actorUserId, id, "ReportingManagerUpdated", new { previousManagerId, newManagerId = managerId });
        await _context.SaveChangesAsync(cancellationToken);
        return UserManagementResult.Updated;
    }

    public async Task<UserManagementResult> UnlockAsync(int id, int actorUserId, CancellationToken cancellationToken = default)
    {
        var user = await _context.Users.FirstOrDefaultAsync(u => u.Id == id, cancellationToken);
        if (user is null) return UserManagementResult.NotFound;

        user.FailedLoginAttempts = 0;
        user.LockoutEndUtc = null;
        AddAuditLog(actorUserId, id, "AccountUnlocked", new { email = user.Email });
        await _context.SaveChangesAsync(cancellationToken);
        return UserManagementResult.Updated;
    }

    public async Task<PageResponse<AdminAuditLogResponse>> GetAuditLogsAsync(int page, int pageSize, CancellationToken cancellationToken = default)
    {
        var query = _context.AdminAuditLogs.AsNoTracking()
            .OrderByDescending(l => l.OccurredAtUtc)
            .ThenByDescending(l => l.Id);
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
            r.Id,
            r.ActorUserId,
            r.ActorName,
            r.ActorEmail,
            r.TargetUserId,
            r.TargetUserName,
            r.Action,
            TicketMapper.ParseJson(r.DetailsJson),
            r.OccurredAtUtc)).ToList();

        return new(items, page, pageSize, total);
    }

    private void AddAuditLog(int? actorUserId, int? targetUserId, string action, object? details)
    {
        if (!actorUserId.HasValue || actorUserId.Value <= 0) return;

        _context.AdminAuditLogs.Add(new AdminAuditLog
        {
            ActorUserId = actorUserId.Value,
            TargetUserId = targetUserId,
            Action = action,
            DetailsJson = details is null ? null : JsonSerializer.Serialize(details, JsonOptions),
            OccurredAtUtc = DateTimeOffset.UtcNow
        });
    }

    private Task<int> CountActiveAdminsAsync(CancellationToken cancellationToken) =>
        _context.Users.CountAsync(user => user.IsActive && user.Role == Roles.Admin, cancellationToken);
}
