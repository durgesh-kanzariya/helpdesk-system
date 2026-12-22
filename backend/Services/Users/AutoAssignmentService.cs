using HelpDeskSystem.Data;
using HelpDeskSystem.Models;
using Microsoft.EntityFrameworkCore;

namespace HelpDeskSystem.Services;

public sealed class AutoAssignmentService(HelpDeskDbContext db)
{
    public async Task<int?> FindBestAssigneeIdAsync(
        int categoryId,
        int excludeUserId,
        CancellationToken ct = default,
        int? subCategoryId = null)
    {
        if (subCategoryId.HasValue)
        {
            var specialistId = await FindLeastLoadedAsync(
                u => u.AssignedSubCategories.Any(asc => asc.SubCategoryId == subCategoryId.Value),
                excludeUserId,
                ct);
            if (specialistId.HasValue) return specialistId;
        }

        // Fall back to main category assignees if no subcategory specialist is available.
        return await FindLeastLoadedAsync(
            u => u.AssignedCategories.Any(ac => ac.CategoryId == categoryId),
            excludeUserId,
            ct);
    }

    private Task<int?> FindLeastLoadedAsync(
        System.Linq.Expressions.Expression<Func<User, bool>> scopePredicate,
        int excludeUserId,
        CancellationToken ct) =>
        db.Users
            .AsNoTracking()
            .Where(u => u.IsActive && u.Role == Roles.Assignee && u.Id != excludeUserId)
            .Where(scopePredicate)
            .OrderBy(u => db.Tickets.Count(t =>
                t.AssignedUserId == u.Id &&
                t.ArchivedAtUtc == null &&
                t.Status != TicketStatuses.Resolved))
            .ThenBy(u => u.Id)
            .Select(u => (int?)u.Id)
            .FirstOrDefaultAsync(ct);
}
