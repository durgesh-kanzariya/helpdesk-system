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
            .Select(user => new AdminUserResponse(user.Id, user.Name, user.Email, user.Role, user.IsActive,
                _context.Tickets.Count(ticket => ticket.AssignedUserId == user.Id && ticket.ArchivedAtUtc == null)))
            .ToListAsync(cancellationToken);
        return new(users, page, pageSize, total);
    }

    public async Task<AdminUserResponse?> GetByIdAsync(int id, CancellationToken cancellationToken = default)
    {
        var user = await _context.Users.AsNoTracking()
            .FirstOrDefaultAsync(candidate => candidate.Id == id, cancellationToken);
        return user is null ? null : ToResponse(user);
    }

    public async Task<UserManagementResult> UpdateRoleAsync(
        int id,
        string role,
        CancellationToken cancellationToken = default)
    {
        if (role is not (Roles.Admin or Roles.Employee))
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

    private Task<int> CountActiveAdminsAsync(CancellationToken cancellationToken) =>
        _context.Users.CountAsync(user => user.IsActive && user.Role == Roles.Admin, cancellationToken);

    private AdminUserResponse ToResponse(User user) =>
        new(user.Id, user.Name, user.Email, user.Role, user.IsActive,
            _context.Tickets.Count(ticket => ticket.AssignedUserId == user.Id && ticket.ArchivedAtUtc == null));
}
