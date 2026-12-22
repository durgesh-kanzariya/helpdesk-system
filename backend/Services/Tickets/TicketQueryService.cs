using System.Text;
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
        CancellationToken ct,
        string? search = null,
        bool overdueOnly = false,
        bool unassignedOnly = false,
        bool safetyHazardOnly = false,
        bool pendingApprovalOnly = false,
        string? sortBy = null,
        string? sortDir = null)
    {
        var q = BuildFilteredQuery(
            actorId, admin, view, status, priority, categoryId, subCategoryId,
            assigneeId, fromUtc, toUtc, archived, search, overdueOnly,
            unassignedOnly, safetyHazardOnly, pendingApprovalOnly, sortBy, sortDir);

        var total = await q.CountAsync(ct);
        var rows = await q
            .Include(t => t.CreatedByUser)
            .Include(t => t.AssignedUser)
            .Include(t => t.Category)
            .Include(t => t.SubCategory)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(ct);

        return new(rows.Select(TicketMapper.ToResponse).ToList(), page, pageSize, total);
    }

    public async Task<string> ExportCsvAsync(
        int actorId,
        bool admin,
        string? status,
        string? priority,
        int? categoryId,
        int? subCategoryId,
        int? assigneeId,
        DateTimeOffset? fromUtc,
        DateTimeOffset? toUtc,
        bool archived,
        string? search,
        bool overdueOnly,
        bool unassignedOnly,
        bool safetyHazardOnly,
        bool pendingApprovalOnly,
        string? sortBy,
        string? sortDir,
        CancellationToken ct)
    {
        var q = BuildFilteredQuery(
            actorId, admin, null, status, priority, categoryId, subCategoryId,
            assigneeId, fromUtc, toUtc, archived, search, overdueOnly,
            unassignedOnly, safetyHazardOnly, pendingApprovalOnly, sortBy, sortDir);

        var rows = await q
            .Include(t => t.CreatedByUser)
            .Include(t => t.AssignedUser)
            .Include(t => t.Category)
            .Include(t => t.SubCategory)
            .Take(5000)
            .ToListAsync(ct);

        var sb = new StringBuilder();
        sb.AppendLine("ReferenceCode,Title,Status,Priority,SafetyHazard,Category,SubCategory,Requester,Assignee,DueAtUtc,Overdue,CreatedAtUtc,UpdatedAtUtc");
        var now = DateTimeOffset.UtcNow;
        foreach (var t in rows)
        {
            var isOverdue = t.Status != TicketStatuses.Resolved && t.DueAtUtc < now;
            sb.Append(Csv(t.ReferenceCode)).Append(',')
              .Append(Csv(t.Title)).Append(',')
              .Append(Csv(t.Status)).Append(',')
              .Append(Csv(t.Priority)).Append(',')
              .Append(t.IsSafetyHazard ? "Yes" : "No").Append(',')
              .Append(Csv(t.Category.Name)).Append(',')
              .Append(Csv(t.SubCategory.Name)).Append(',')
              .Append(Csv(t.CreatedByUser.Name)).Append(',')
              .Append(Csv(t.AssignedUser?.Name ?? "Unassigned")).Append(',')
              .Append(Csv(t.DueAtUtc.ToString("O"))).Append(',')
              .Append(isOverdue ? "Yes" : "No").Append(',')
              .Append(Csv(t.CreatedAtUtc.ToString("O"))).Append(',')
              .Append(Csv(t.UpdatedAtUtc.ToString("O")))
              .AppendLine();
        }
        return sb.ToString();
    }

    private IQueryable<Ticket> BuildFilteredQuery(
        int actorId,
        bool admin,
        string? view,
        string? status,
        string? priority,
        int? categoryId,
        int? subCategoryId,
        int? assigneeId,
        DateTimeOffset? fromUtc,
        DateTimeOffset? toUtc,
        bool archived,
        string? search,
        bool overdueOnly,
        bool unassignedOnly,
        bool safetyHazardOnly,
        bool pendingApprovalOnly,
        string? sortBy,
        string? sortDir)
    {
        var now = DateTimeOffset.UtcNow;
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

        if (overdueOnly)
            q = q.Where(t => t.Status != TicketStatuses.Resolved && t.DueAtUtc < now);
        if (unassignedOnly)
            q = q.Where(t => t.AssignedUserId == null && t.Status != TicketStatuses.Resolved);
        if (safetyHazardOnly)
            q = q.Where(t => t.IsSafetyHazard);
        if (pendingApprovalOnly)
            q = q.Where(t => t.Status == TicketStatuses.Blocked && t.BlockingReason == BlockingReasons.WaitingForApproval);

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLower();
            q = q.Where(t =>
                t.ReferenceCode.ToLower().Contains(term) ||
                t.Title.ToLower().Contains(term) ||
                t.Description.ToLower().Contains(term));
        }

        var asc = string.Equals(sortDir, "asc", StringComparison.OrdinalIgnoreCase);
        return (sortBy?.ToLowerInvariant()) switch
        {
            "updatedat" => asc ? q.OrderBy(t => t.UpdatedAtUtc) : q.OrderByDescending(t => t.UpdatedAtUtc),
            "dueat" => asc ? q.OrderBy(t => t.DueAtUtc) : q.OrderByDescending(t => t.DueAtUtc),
            "status" => asc ? q.OrderBy(t => t.Status).ThenByDescending(t => t.CreatedAtUtc) : q.OrderByDescending(t => t.Status).ThenByDescending(t => t.CreatedAtUtc),
            "priority" => asc
                ? q.OrderBy(t => t.Priority == Priorities.Low ? 1 : t.Priority == Priorities.Medium ? 2 : t.Priority == Priorities.High ? 3 : 4)
                    .ThenByDescending(t => t.CreatedAtUtc)
                : q.OrderBy(t => t.Priority == Priorities.Critical ? 1 : t.Priority == Priorities.High ? 2 : t.Priority == Priorities.Medium ? 3 : 4)
                    .ThenByDescending(t => t.CreatedAtUtc),
            _ => asc ? q.OrderBy(t => t.CreatedAtUtc) : q.OrderByDescending(t => t.CreatedAtUtc)
        };
    }

    private static string Csv(string? value)
    {
        var raw = value ?? "";
        // Protect against spreadsheet formula injection.
        if (raw.Length > 0 && raw[0] is '=' or '+' or '-' or '@' or '\t' or '\r')
        {
            raw = $"'{raw}";
        }
        if (raw.Contains(',') || raw.Contains('"') || raw.Contains('\n') || raw.Contains('\r'))
        {
            return $"\"{raw.Replace("\"", "\"\"")}\"";
        }
        return raw;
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
