using HelpDeskSystem.Data;
using HelpDeskSystem.Models;
using Microsoft.EntityFrameworkCore;

namespace HelpDeskSystem.Services;

public sealed class AutoAssignmentService(HelpDeskDbContext db)
{
    public async Task<int?> FindBestAssigneeIdAsync(int categoryId, int excludeUserId, CancellationToken ct = default)
    {
        return await db.Users
            .AsNoTracking()
            .Where(u => u.IsActive
                        && u.Role == Roles.Assignee
                        && u.Id != excludeUserId
                        && u.AssignedCategories.Any(ac => ac.CategoryId == categoryId))
            .OrderBy(u => db.Tickets.Count(t =>
                t.AssignedUserId == u.Id &&
                t.ArchivedAtUtc == null &&
                t.Status != TicketStatuses.Resolved))
            .ThenBy(u => u.Id)
            .Select(u => (int?)u.Id)
            .FirstOrDefaultAsync(ct);
    }
}
