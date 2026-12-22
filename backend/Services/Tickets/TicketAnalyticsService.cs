using HelpDeskSystem.Contracts;
using HelpDeskSystem.Data;
using HelpDeskSystem.Models;
using Microsoft.EntityFrameworkCore;

namespace HelpDeskSystem.Services;

public sealed class TicketAnalyticsService(HelpDeskDbContext db)
{
    public async Task<AdminAnalyticsResponse> GetAdminAnalyticsAsync(int days, CancellationToken ct)
    {
        var clampedDays = Math.Clamp(days, 1, 365);
        var now = DateTimeOffset.UtcNow;
        var sinceUtc = now.AddDays(-clampedDays);

        var tickets = await db.Tickets.AsNoTracking()
            .Where(t => t.ArchivedAtUtc == null && t.CreatedAtUtc >= sinceUtc)
            .Select(t => new
            {
                t.Id,
                t.AssignedUserId,
                t.CategoryId,
                t.SubCategoryId,
                t.Status,
                t.IsSafetyHazard,
                t.DueAtUtc,
                t.UpdatedAtUtc
            })
            .ToListAsync(ct);

        var ticketIds = tickets.Select(t => t.Id).ToList();
        var historyRows = ticketIds.Count == 0
            ? []
            : await db.TicketHistory.AsNoTracking()
                .Where(h => ticketIds.Contains(h.TicketId) &&
                            (h.EventType == "StatusChanged" || h.EventType == "TicketReopened"))
                .Select(h => new { h.TicketId, h.EventType, h.NewValue, h.OccurredAtUtc })
                .ToListAsync(ct);

        var resolvedAtByTicket = historyRows
            .Where(h => h.EventType == "StatusChanged" && h.NewValue != null && h.NewValue.Contains("\"Resolved\"", StringComparison.Ordinal))
            .GroupBy(h => h.TicketId)
            .ToDictionary(g => g.Key, g => g.Max(x => x.OccurredAtUtc));

        var reopenedIds = historyRows
            .Where(h => h.EventType == "TicketReopened")
            .Select(h => h.TicketId)
            .ToHashSet();

        var resolvedTickets = tickets.Where(t => t.Status == TicketStatuses.Resolved).ToList();

        double? slaCompliancePercent = resolvedTickets.Count > 0
            ? Math.Round(resolvedTickets.Count(t =>
                (resolvedAtByTicket.TryGetValue(t.Id, out var ts) ? ts : t.UpdatedAtUtc) <= t.DueAtUtc) * 100.0 / resolvedTickets.Count, 1)
            : null;

        double? reopenRatePercent = tickets.Count > 0
            ? Math.Round(reopenedIds.Count * 100.0 / tickets.Count, 1)
            : null;

        var assignees = await db.Users.AsNoTracking()
            .Where(u => u.IsActive && u.Role == Roles.Assignee)
            .OrderBy(u => u.Name)
            .Select(u => new { u.Id, u.Name, u.Email })
            .ToListAsync(ct);

        var byAssignee = assignees.Select(a =>
        {
            var mine = tickets.Where(t => t.AssignedUserId == a.Id).ToList();
            return new AssigneePerformanceItem(
                a.Id,
                a.Name,
                a.Email,
                mine.Count(t => t.Status != TicketStatuses.Resolved),
                mine.Count(t => t.Status == TicketStatuses.Resolved),
                mine.Count(t => t.Status != TicketStatuses.Resolved && t.DueAtUtc < now));
        }).OrderByDescending(x => x.ResolvedTickets + x.OpenTickets).ToList();

        var subCategories = await db.SubCategories.AsNoTracking()
            .Where(sc => sc.IsActive && sc.Category.IsActive)
            .OrderBy(sc => sc.Category.Name)
            .ThenBy(sc => sc.Name)
            .Select(sc => new { sc.CategoryId, CategoryName = sc.Category.Name, sc.Id, sc.Name })
            .ToListAsync(ct);

        var bySubcategory = subCategories.Select(sc =>
        {
            var subTickets = tickets.Where(t => t.SubCategoryId == sc.Id).ToList();
            return new SubcategoryAnalyticsItem(
                sc.CategoryId,
                sc.CategoryName,
                sc.Id,
                sc.Name,
                subTickets.Count,
                subTickets.Count(t => t.Status != TicketStatuses.Resolved),
                subTickets.Count(t => t.Status != TicketStatuses.Resolved && t.DueAtUtc < now));
        }).OrderByDescending(x => x.TotalTickets).ToList();

        return new AdminAnalyticsResponse(
            clampedDays,
            tickets.Count,
            resolvedTickets.Count,
            tickets.Count(t => t.Status != TicketStatuses.Resolved && t.DueAtUtc < now),
            tickets.Count(t => t.IsSafetyHazard),
            slaCompliancePercent,
            reopenRatePercent,
            byAssignee,
            bySubcategory);
    }
}
