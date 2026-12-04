using System.Text.Json;
using HelpDeskSystem.Contracts;
using HelpDeskSystem.Data;
using HelpDeskSystem.Models;
using Microsoft.EntityFrameworkCore;

namespace HelpDeskSystem.Services;

public sealed class TicketWorkflowService(HelpDeskDbContext db)
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);
    private const string AssignmentLockSql = "SELECT pg_advisory_xact_lock(723461208)";

    public async Task<PageResponse<TicketResponse>> ListAsync(int actorId, bool admin, string? view, int page, int pageSize,
        string? status, string? priority, int? categoryId, int? subCategoryId, int? assigneeId, DateTime? fromUtc, DateTime? toUtc, bool archived, CancellationToken ct)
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
        var rows = await q.Include(t => t.CreatedByUser).Include(t => t.AssignedUser).Include(t => t.Category).Include(t => t.SubCategory)
            .OrderByDescending(t => t.CreatedAtUtc).Skip((page - 1) * pageSize).Take(pageSize).ToListAsync(ct);
        return new(rows.Select(ToResponse).ToList(), page, pageSize, total);
    }

    public async Task<TicketResponse> GetAsync(int id, int actorId, bool admin, CancellationToken ct)
    {
        var q = db.Tickets.AsNoTracking().Include(t => t.CreatedByUser).Include(t => t.AssignedUser).Include(t => t.Category).Include(t => t.SubCategory)
            .Where(t => t.Id == id && (admin || t.ArchivedAtUtc == null));
        if (!admin) q = q.Where(t => t.CreatedByUserId == actorId || t.AssignedUserId == actorId);
        var t = await q.FirstOrDefaultAsync(ct);
        return t is null ? throw new ApiException(404, "Ticket not found.") : ToResponse(t);
    }

    public async Task<TicketResponse> CreateAsync(TicketCreateRequest request, int actorId, CancellationToken ct)
    {
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        var sub = await db.SubCategories.Include(x => x.Category).FirstOrDefaultAsync(x => x.Id == request.SubCategoryId && x.CategoryId == request.CategoryId, ct)
            ?? throw new ApiException(400, "The subcategory does not belong to the selected category.");
        if (!sub.IsActive || !sub.Category.IsActive) throw new ApiException(400, "Select an active category and subcategory.");
        var now = DateTime.UtcNow;
        var ticket = new Ticket { Title = request.Title.Trim(), Description = request.Description.Trim(), CreatedByUserId = actorId,
            CategoryId = request.CategoryId, SubCategoryId = request.SubCategoryId, Priority = sub.DefaultPriority, Status = TicketStatuses.New,
            CreatedAtUtc = now, UpdatedAtUtc = now };
        db.Tickets.Add(ticket);
        await db.SaveChangesAsync(ct);
        AddHistory(ticket.Id, actorId, "TicketCreated", null, new { ticket.Id, ticket.Title, ticket.CategoryId, ticket.SubCategoryId, ticket.Status, ticket.Priority }, null, now);
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return await GetAsync(ticket.Id, actorId, true, ct);
    }

    public async Task UpdateDetailsAsync(int id, TicketDetailsRequest request, int actorId, bool admin, CancellationToken ct)
    {
        var t = await FindAsync(id, ct); EnsureActive(t);
        if (t.CreatedByUserId != actorId && t.AssignedUserId != actorId && !admin) throw new ApiException(404, "Ticket not found.");
        if (t.CreatedByUserId == actorId && !admin && t.AssignedUserId != actorId && t.Status != TicketStatuses.New) throw new ApiException(409, "Only new requests can be edited by their requester.");
        var old = new { t.Title, t.Description };
        if (request.Title is not null) t.Title = request.Title.Trim();
        if (request.Description is not null) t.Description = request.Description.Trim();
        await ChangeAsync(t, actorId, "TicketDetailsUpdated", old, new { t.Title, t.Description }, null, ct);
    }

    public async Task AssignAsync(int id, int? assigneeId, int actorId, CancellationToken ct)
    {
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        await db.Database.ExecuteSqlRawAsync(AssignmentLockSql, ct);
        var t = await FindAsync(id, ct); EnsureActive(t);
        User? target = null;
        if (assigneeId.HasValue)
        {
            target = await db.Users.FirstOrDefaultAsync(u => u.Id == assigneeId && u.IsActive && u.Role == Roles.Employee, ct)
                ?? throw new ApiException(400, "Only active Employees can be assigned.");
        }
        if (assigneeId == actorId) throw new ApiException(400, "Admins cannot assign tickets to themselves.");
        var old = t.AssignedUserId;
        var oldName = old.HasValue ? await db.Users.Where(u => u.Id == old.Value).Select(u => u.Name).FirstOrDefaultAsync(ct) : null;
        t.AssignedUserId = assigneeId;
        var now = DateTime.UtcNow;
        t.UpdatedAtUtc = now;
        AddHistory(t.Id, actorId, old is null ? "TicketAssigned" : "TicketReassigned",
            new { assignedUserId = old, assigneeName = oldName }, new { assignedUserId = assigneeId, assigneeName = target?.Name }, null, now);
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
    }

    public async Task ChangeStatusAsync(int id, TicketStatusRequest request, int actorId, bool admin, CancellationToken ct)
    {
        var t = await FindAsync(id, ct); EnsureActive(t);
        if (!TicketStatuses.All.Contains(request.Status)) throw new ApiException(400, "Invalid ticket status.");
        if (request.Status == TicketStatuses.Reopened)
        {
            if (t.Status != TicketStatuses.Resolved || (!admin && t.CreatedByUserId != actorId)) throw new ApiException(409, "Only the requester or an Admin can reopen a resolved ticket.");
            if (string.IsNullOrWhiteSpace(request.Reason)) throw new ApiException(400, "A reason is required to reopen a ticket.");
            await using var reopenTx = await db.Database.BeginTransactionAsync(ct);
            var previous = t.Status; var reopenNow = DateTime.UtcNow; t.Status = TicketStatuses.Reopened; t.UpdatedAtUtc = reopenNow;
            AddHistory(t.Id, actorId, "TicketReopened", new { status = previous }, new { status = TicketStatuses.Reopened }, request.Reason.Trim(), reopenNow);
            await db.SaveChangesAsync(ct); await reopenTx.CommitAsync(ct);
            return;
        }
        EnsureCanWork(t, actorId, admin);
        var valid = (t.Status, request.Status) switch
        {
            (TicketStatuses.New, TicketStatuses.InProgress or TicketStatuses.Blocked or TicketStatuses.Resolved) => true,
            (TicketStatuses.InProgress, TicketStatuses.Blocked or TicketStatuses.Resolved) => true,
            (TicketStatuses.Reopened, TicketStatuses.InProgress or TicketStatuses.Blocked or TicketStatuses.Resolved) => true,
            (TicketStatuses.Blocked, TicketStatuses.InProgress or TicketStatuses.Resolved) => true,
            _ => false
        };
        if (!valid) throw new ApiException(409, "That ticket status transition is not allowed.");
        if (request.Status == TicketStatuses.Blocked && !BlockingReasons.All.Contains(request.BlockingReason ?? "")) throw new ApiException(400, "A valid blocking reason is required.");
        if (t.Status == TicketStatuses.Blocked)
        {
            if (t.BlockingReason == BlockingReasons.WaitingForApproval)
                throw new ApiException(admin ? 409 : 403, admin ? "Use the approval endpoint to approve this ticket." : "Only an Admin can approve this ticket.");
            if (request.Status != TicketStatuses.InProgress) throw new ApiException(409, "Blocked tickets must return to InProgress when unblocked.");
        }
        var wasBlocked = t.Status == TicketStatuses.Blocked;
        var oldStatus = t.Status; var oldReason = t.BlockingReason; var oldNote = t.BlockingNote;
        t.Status = request.Status;
        if (request.Status == TicketStatuses.Blocked) { t.BlockingReason = request.BlockingReason; t.BlockingNote = request.BlockingNote?.Trim(); }
        else { t.BlockingReason = null; t.BlockingNote = null; }
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        var now = DateTime.UtcNow; t.UpdatedAtUtc = now;
        if (request.Status == TicketStatuses.Blocked) AddHistory(t.Id, actorId, "TicketBlocked", new { status = oldStatus }, new { status = t.Status, reason = t.BlockingReason, note = t.BlockingNote }, null, now);
        else if (wasBlocked) AddHistory(t.Id, actorId, "TicketUnblocked", new { status = oldStatus, reason = oldReason, note = oldNote }, new { status = t.Status }, null, now);
        else AddHistory(t.Id, actorId, "StatusChanged", new { status = oldStatus }, new { status = t.Status }, request.Reason, now);
        await db.SaveChangesAsync(ct); await tx.CommitAsync(ct);
    }

    public async Task ChangePriorityAsync(int id, TicketPriorityRequest request, int actorId, bool admin, CancellationToken ct)
    {
        var t = await FindAsync(id, ct); EnsureActive(t); EnsureCanWork(t, actorId, admin);
        if (!Priorities.All.Contains(request.Priority)) throw new ApiException(400, "Invalid priority.");
        if (t.Priority == request.Priority) return;
        var old = t.Priority; t.Priority = request.Priority;
        await ChangeAsync(t, actorId, "PriorityChanged", new { priority = old }, new { priority = t.Priority }, request.Reason.Trim(), ct);
    }

    public async Task ChangeCategoryAsync(int id, TicketCategoryRequest request, int actorId, bool admin, CancellationToken ct)
    {
        var t = await FindAsync(id, ct); EnsureActive(t);
        if (!admin && t.AssignedUserId != actorId) throw new ApiException(403, "Only the assigned Employee or an Admin can change ticket category.");
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        var sub = await db.SubCategories.Include(x => x.Category).FirstOrDefaultAsync(x => x.Id == request.SubCategoryId && x.CategoryId == request.CategoryId, ct)
            ?? throw new ApiException(400, "The subcategory does not belong to the selected category.");
        if (!sub.IsActive || !sub.Category.IsActive) throw new ApiException(400, "Select an active category and subcategory.");
        var oldCat = t.CategoryId; var oldSub = t.SubCategoryId; var oldPriority = t.Priority;
        var now = DateTime.UtcNow;
        t.CategoryId = request.CategoryId; t.SubCategoryId = request.SubCategoryId; t.Priority = sub.DefaultPriority; t.UpdatedAtUtc = now;
        AddHistory(t.Id, actorId, "CategoryChanged", new { categoryId = oldCat }, new { categoryId = t.CategoryId }, null, now);
        AddHistory(t.Id, actorId, "SubCategoryChanged", new { subCategoryId = oldSub }, new { subCategoryId = t.SubCategoryId }, null, now);
        if (oldPriority != t.Priority) AddHistory(t.Id, actorId, "PriorityChanged", new { priority = oldPriority }, new { priority = t.Priority }, "Subcategory default priority applied.", now);
        await db.SaveChangesAsync(ct); await tx.CommitAsync(ct);
    }

    public async Task ApproveAsync(int id, int actorId, CancellationToken ct)
    {
        var t = await FindAsync(id, ct); EnsureActive(t);
        if (t.Status != TicketStatuses.Blocked || t.BlockingReason != BlockingReasons.WaitingForApproval) throw new ApiException(409, "Ticket is not waiting for approval.");
        var reason = t.BlockingReason; var note = t.BlockingNote;
        await using var tx = await db.Database.BeginTransactionAsync(ct); var now = DateTime.UtcNow;
        t.Status = TicketStatuses.InProgress; t.BlockingReason = null; t.BlockingNote = null; t.UpdatedAtUtc = now;
        AddHistory(t.Id, actorId, "ApprovalGranted", new { blockingReason = reason }, new { approved = true }, null, now);
        AddHistory(t.Id, actorId, "TicketUnblocked", new { status = TicketStatuses.Blocked, reason, note }, new { status = TicketStatuses.InProgress }, null, now);
        await db.SaveChangesAsync(ct); await tx.CommitAsync(ct);
    }

    public async Task ArchiveAsync(int id, int actorId, string? reason, bool restore, CancellationToken ct)
    {
        var t = await FindAsync(id, ct);
        if (restore ? t.ArchivedAtUtc is null : t.ArchivedAtUtc is not null) throw new ApiException(409, restore ? "Ticket is not archived." : "Ticket is already archived.");
        await using var tx = await db.Database.BeginTransactionAsync(ct); var now = DateTime.UtcNow;
        var prior = t.ArchivedAtUtc;
        if (restore) { t.ArchivedAtUtc = null; t.ArchivedByUserId = null; }
        else { t.ArchivedAtUtc = now; t.ArchivedByUserId = actorId; }
        t.UpdatedAtUtc = now;
        AddHistory(t.Id, actorId, restore ? "TicketRestored" : "TicketArchived", new { archivedAtUtc = prior }, new { archivedAtUtc = t.ArchivedAtUtc }, reason, now);
        await db.SaveChangesAsync(ct); await tx.CommitAsync(ct);
    }

    public async Task<IReadOnlyList<HistoryResponse>> HistoryAsync(int id, int actorId, bool admin, CancellationToken ct)
    {
        var allowed = await db.Tickets.AnyAsync(t => t.Id == id && (admin || t.CreatedByUserId == actorId || t.AssignedUserId == actorId), ct);
        if (!allowed) throw new ApiException(404, "Ticket not found.");
        var rows = await db.TicketHistory.AsNoTracking().Where(h => h.TicketId == id).OrderBy(h => h.OccurredAtUtc).ThenBy(h => h.Id)
            .Select(h => new { h.Id, h.TicketId, h.ActorUserId, ActorName = h.ActorUser.Name, h.EventType, h.PreviousValue, h.NewValue, h.Reason, h.OccurredAtUtc }).ToListAsync(ct);
        return rows.Select(h => new HistoryResponse(h.Id, h.TicketId, h.ActorUserId, h.ActorName, h.EventType,
            ParseJson(h.PreviousValue), ParseJson(h.NewValue), h.Reason, h.OccurredAtUtc)).ToList();
    }

    private async Task<Ticket> FindAsync(int id, CancellationToken ct) => await db.Tickets.FirstOrDefaultAsync(t => t.Id == id, ct) ?? throw new ApiException(404, "Ticket not found.");
    private static void EnsureActive(Ticket t) { if (t.ArchivedAtUtc is not null) throw new ApiException(409, "Archived tickets cannot be changed."); }
    private static void EnsureCanWork(Ticket t, int actorId, bool admin) { if (!admin && t.AssignedUserId != actorId) throw new ApiException(403, "Only the assigned Employee or an Admin can work on this ticket."); }

    private async Task ChangeAsync(Ticket t, int actorId, string eventType, object? oldValue, object? newValue, string? reason, CancellationToken ct)
    {
        await using var tx = await db.Database.BeginTransactionAsync(ct); var now = DateTime.UtcNow;
        t.UpdatedAtUtc = now; AddHistory(t.Id, actorId, eventType, oldValue, newValue, reason, now);
        await db.SaveChangesAsync(ct); await tx.CommitAsync(ct);
    }

    private void AddHistory(int ticketId, int actorId, string eventType, object? oldValue, object? newValue, string? reason, DateTime now) =>
        db.TicketHistory.Add(new TicketHistory { TicketId = ticketId, ActorUserId = actorId, EventType = eventType,
            PreviousValue = oldValue is null ? null : JsonSerializer.Serialize(oldValue, JsonOptions),
            NewValue = newValue is null ? null : JsonSerializer.Serialize(newValue, JsonOptions), Reason = reason, OccurredAtUtc = now });

    private static JsonElement? ParseJson(string? value) => value is null ? null : JsonDocument.Parse(value).RootElement.Clone();

    private static TicketResponse ToResponse(Ticket t) => new(t.Id, t.Title, t.Description, t.CreatedByUserId, t.CreatedByUser.Name,
        t.AssignedUserId, t.AssignedUser == null ? null : t.AssignedUser.Name, t.CategoryId, t.Category.Name, t.SubCategoryId,
        t.SubCategory.Name, t.Status, t.Priority, t.BlockingReason, t.BlockingNote, t.CreatedAtUtc, t.UpdatedAtUtc, t.ArchivedAtUtc);
}
