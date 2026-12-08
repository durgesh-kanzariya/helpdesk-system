using System.Data;
using HelpDeskSystem.Contracts.Users;
using HelpDeskSystem.Data;
using HelpDeskSystem.Models;
using Microsoft.EntityFrameworkCore;

namespace HelpDeskSystem.Services;

public sealed class UserService : IUserService
{
    private const string AdminManagementLockSql = "SELECT pg_advisory_xact_lock(723461208)";
    private readonly HelpDeskDbContext _context;

    public UserService(HelpDeskDbContext context)
    {
        _context = context;
    }

    public async Task<HelpDeskSystem.Contracts.PageResponse<AdminUserResponse>> GetAllAsync(int page, int pageSize, CancellationToken cancellationToken = default)
    {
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
                user.AssignedCategories.Select(ac => ac.CategoryId).ToList()))
            .ToListAsync(cancellationToken);
        return new(users, page, pageSize, total);
    }

    public async Task<AdminUserResponse?> GetByIdAsync(int id, CancellationToken cancellationToken = default)
    {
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
                user.AssignedCategories.Select(ac => ac.CategoryId).ToList()))
            .FirstOrDefaultAsync(cancellationToken);
    }

    public async Task<UserManagementResult> UpdateRoleAsync(
        int id,
        string role,
        CancellationToken cancellationToken = default)
    {
        if (!Roles.All.Contains(role))
        {
            return UserManagementResult.NotFound;
        }

        await using var transaction = await _context.Database.BeginTransactionAsync(
            IsolationLevel.Serializable, cancellationToken);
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
        }
        await _context.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return UserManagementResult.Updated;
    }

    public async Task<UserManagementResult> SetActiveAsync(
        int id,
        bool isActive,
        CancellationToken cancellationToken = default)
    {
        await using var transaction = await _context.Database.BeginTransactionAsync(
            IsolationLevel.Serializable, cancellationToken);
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
        await _context.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return UserManagementResult.Updated;
    }

    public async Task<UserManagementResult> UpdateAssignedCategoriesAsync(
        int id,
        IReadOnlyList<int> categoryIds,
        CancellationToken cancellationToken = default)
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

        _context.AssigneeCategories.RemoveRange(user.AssignedCategories);
        foreach (var categoryId in distinctIds)
        {
            _context.AssigneeCategories.Add(new AssigneeCategory { UserId = id, CategoryId = categoryId });
        }

        await _context.SaveChangesAsync(cancellationToken);
        return UserManagementResult.Updated;
    }

    public async Task<UserManagementResult> UpdateReportingManagerAsync(
        int id,
        int? managerId,
        CancellationToken cancellationToken = default)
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

        user.ReportingManagerId = managerId;
        await _context.SaveChangesAsync(cancellationToken);
        return UserManagementResult.Updated;
    }

    private Task<int> CountActiveAdminsAsync(CancellationToken cancellationToken) =>
        _context.Users.CountAsync(user => user.IsActive && user.Role == Roles.Admin, cancellationToken);

    private AdminUserResponse ToResponse(User user) =>
        new(user.Id, user.Name, user.Email, user.Role, user.IsActive,
            _context.Tickets.Count(ticket => ticket.AssignedUserId == user.Id && ticket.ArchivedAtUtc == null));
}
