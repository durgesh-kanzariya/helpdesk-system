using HelpDeskSystem.Contracts;
using HelpDeskSystem.Data;
using HelpDeskSystem.Models;
using Microsoft.EntityFrameworkCore;

namespace HelpDeskSystem.Services;

public sealed class TicketQueryService(HelpDeskDbContext db)
{
    public async Task<PageResponse<TicketResponse>> ListAsync(
        int actorId,
        bool admin,
        string? view,
        int page,
        int pageSize,
        string? status,
        string? priority,
        int? categoryId,
        int? subCategoryId,
        int? assigneeId,
        DateTimeOffset? fromUtc,
        DateTimeOffset? toUtc,
        bool archived,
        CancellationToken ct)
    {
        var q = db.Tickets.AsNoTracking().Where(t => archived ? t.ArchivedAtUtc != null : t.ArchivedAtUtc == null);
        if (!admin) q = q.Where(t => t.CreatedByUserId == actorId || t.AssignedUserId == actorId);
        if (view == "mine") q = q.Where(t => t.CreatedByUserId == actorId);
        if (view == "assigned") q = q.Where(t => t.AssignedUserId == actorId);
        if (!string.IsNullOrWhiteSpace(status)) q = q.Where(t => t.Status == status);
        if (!string.IsNullOrWhiteSpace(priority)) q = q.Where(t => t.Priority == priority);
        if (categoryId.HasValue) q = q.Where(t => t.CategoryId == categoryId);
        if (subCategoryId.HasValue) q = q.Where(t => t.SubCategoryId == subCategoryId);
        if (assigneeId.HasValue) q = q.Where(t => t.AssignedUserId == assigneeId);
        if (fromUtc.HasValue) q = q.Where(t => t.CreatedAtUtc >= fromUtc);
        if (toUtc.HasValue) q = q.Where(t => t.CreatedAtUtc <= toUtc);

        var total = await q.CountAsync(ct);
        var rows = await q
            .Include(t => t.CreatedByUser)
            .Include(t => t.AssignedUser)
            .Include(t => t.Category)
            .Include(t => t.SubCategory)
            .OrderByDescending(t => t.CreatedAtUtc)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(ct);

        return new(rows.Select(TicketMapper.ToResponse).ToList(), page, pageSize, total);
    }

    public async Task<TicketResponse> GetAsync(int id, int actorId, bool admin, CancellationToken ct)
    {
        var q = db.Tickets.AsNoTracking()
            .Include(t => t.CreatedByUser)
            .Include(t => t.AssignedUser)
            .Include(t => t.Category)
            .Include(t => t.SubCategory)
            .Where(t => t.Id == id && (admin || t.ArchivedAtUtc == null));

        if (!admin) q = q.Where(t => t.CreatedByUserId == actorId || t.AssignedUserId == actorId);

        var ticket = await q.FirstOrDefaultAsync(ct);
        return ticket is null
            ? throw new ApiException(404, "Ticket not found.")
            : TicketMapper.ToResponse(ticket);
    }

    public async Task<IReadOnlyList<HistoryResponse>> HistoryAsync(int id, int actorId, bool admin, CancellationToken ct)
    {
        var allowed = await db.Tickets.AnyAsync(
            t => t.Id == id && (admin || t.CreatedByUserId == actorId || t.AssignedUserId == actorId), ct);
        if (!allowed) throw new ApiException(404, "Ticket not found.");

        var rows = await db.TicketHistory.AsNoTracking()
            .Where(h => h.TicketId == id)
            .OrderBy(h => h.OccurredAtUtc)
            .ThenBy(h => h.Id)
            .Select(h => new
            {
                h.Id,
                h.TicketId,
                h.ActorUserId,
                ActorName = h.ActorUser.Name,
                ActorEmail = h.ActorUser.Email,
                ActorRole = h.ActorUser.Role,
                h.EventType,
                h.PreviousValue,
                h.NewValue,
                h.Reason,
                h.OccurredAtUtc
            })
            .ToListAsync(ct);

        return rows.Select(h => new HistoryResponse(
            h.Id, h.TicketId, h.ActorUserId, h.ActorName, h.ActorEmail, h.ActorRole, h.EventType,
            TicketMapper.ParseJson(h.PreviousValue), TicketMapper.ParseJson(h.NewValue), h.Reason, h.OccurredAtUtc)).ToList();
    }

    public async Task<AdminReportResponse> GetAdminReportAsync(CancellationToken ct)
    {
        var now = DateTimeOffset.UtcNow;
        var activeTickets = await db.Tickets.AsNoTracking()
            .Where(t => t.ArchivedAtUtc == null)
            .Select(t => new { t.CategoryId, t.AssignedUserId, t.Status, t.BlockingReason, t.DueAtUtc })
            .ToListAsync(ct);

        var categories = await db.Categories.AsNoTracking()
            .OrderBy(c => c.Name)
            .Select(c => new { c.Id, c.Name })
            .ToListAsync(ct);

        var byCategory = categories.Select(c =>
        {
            var catTickets = activeTickets.Where(t => t.CategoryId == c.Id).ToList();
            return new CategoryReportItem(
                c.Id,
                c.Name,
                catTickets.Count,
                catTickets.Count(t => t.Status != TicketStatuses.Resolved),
                catTickets.Count(t => t.Status != TicketStatuses.Resolved && t.DueAtUtc < now));
        }).ToList();

        return new AdminReportResponse(
            activeTickets.Count,
            activeTickets.Count(t => t.AssignedUserId == null && t.Status != TicketStatuses.Resolved),
            activeTickets.Count(t => t.Status == TicketStatuses.Blocked && t.BlockingReason == BlockingReasons.WaitingForApproval),
            activeTickets.Count(t => t.Status != TicketStatuses.Resolved && t.DueAtUtc < now),
            activeTickets.Count(t => t.Status != TicketStatuses.Resolved),
            activeTickets.Count(t => t.Status == TicketStatuses.Resolved),
            byCategory);
    }
}
