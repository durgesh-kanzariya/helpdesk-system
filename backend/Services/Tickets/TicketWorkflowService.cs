using HelpDeskSystem.Contracts;
using HelpDeskSystem.Data;
using HelpDeskSystem.Domain;
using HelpDeskSystem.Models;
using Microsoft.EntityFrameworkCore;

namespace HelpDeskSystem.Services;

public sealed class TicketWorkflowService(
    HelpDeskDbContext db,
    AutoAssignmentService autoAssignment,
    TicketNotificationHelper notifications)
{
    private const string AssignmentLockSql = "SELECT pg_advisory_xact_lock(723461208)";

    public async Task AssignAsync(int id, int? assigneeId, int actorId, CancellationToken ct)
    {
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        await db.Database.ExecuteSqlRawAsync(AssignmentLockSql, ct);

        var ticket = await TicketMapper.FindAsync(db, id, ct);
        TicketMapper.EnsureActive(ticket);

        User? target = null;
        if (assigneeId.HasValue)
        {
            target = await db.Users.FirstOrDefaultAsync(u => u.Id == assigneeId && u.IsActive && u.Role == Roles.Assignee, ct)
                ?? throw new ApiException(400, "Only active Assignees can be assigned.");
            var belongsToScope = await db.AssigneeCategories.AnyAsync(
                ac => ac.UserId == assigneeId.Value && ac.CategoryId == ticket.CategoryId, ct)
                || await db.AssigneeSubCategories.AnyAsync(
                asc => asc.UserId == assigneeId.Value && asc.SubCategoryId == ticket.SubCategoryId, ct);
            if (!belongsToScope)
                throw new ApiException(400, "The selected Assignee is not assigned to this ticket's category or subcategory.");
        }

        if (assigneeId == actorId) throw new ApiException(400, "Admins cannot assign tickets to themselves.");
        if (assigneeId == ticket.CreatedByUserId) throw new ApiException(400, "A user cannot be assigned to their own ticket.");

        var old = ticket.AssignedUserId;
        var oldName = old.HasValue
            ? await db.Users.Where(u => u.Id == old.Value).Select(u => u.Name).FirstOrDefaultAsync(ct)
            : null;
        ticket.AssignedUserId = assigneeId;
        var now = DateTimeOffset.UtcNow;
        ticket.UpdatedAtUtc = now;
        TicketMapper.AddHistory(db, ticket.Id, actorId, old is null ? "TicketAssigned" : "TicketReassigned",
            new { assignedUserId = old, assigneeName = oldName },
            new { assignedUserId = assigneeId, assigneeName = target?.Name }, null, now);

        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);

        if (target is not null)
            await notifications.NotifyAssignedAsync(ticket, target.Email, actorId, ct);
    }

    public async Task ChangeStatusAsync(int id, TicketStatusRequest request, int actorId, bool admin, CancellationToken ct)
    {
        var ticket = await TicketMapper.FindAsync(db, id, ct);
        TicketMapper.EnsureActive(ticket);
        if (!TicketStatuses.All.Contains(request.Status)) throw new ApiException(400, "Invalid ticket status.");

        if (request.Status == TicketStatuses.Reopened)
        {
            if (ticket.Status != TicketStatuses.Resolved || (!admin && ticket.CreatedByUserId != actorId))
                throw new ApiException(409, "Only the requester or an Admin can reopen a resolved ticket.");
            if (string.IsNullOrWhiteSpace(request.Reason))
                throw new ApiException(400, "A reason is required to reopen a ticket.");

            await using var reopenTx = await db.Database.BeginTransactionAsync(ct);
            var slaHoursJson = await db.Categories.Where(c => c.Id == ticket.CategoryId).Select(c => c.SlaHoursJson).FirstOrDefaultAsync(ct);
            var previous = ticket.Status;
            var reopenNow = DateTimeOffset.UtcNow;
            ticket.Status = TicketStatuses.Reopened;
            ticket.DueAtUtc = reopenNow.AddHours(SlaPolicy.ResolveSlaHours(slaHoursJson, ticket.Priority));
            ticket.UpdatedAtUtc = reopenNow;
            TicketMapper.AddHistory(db, ticket.Id, actorId, "TicketReopened",
                new { status = previous }, new { status = TicketStatuses.Reopened, dueAtUtc = ticket.DueAtUtc },
                request.Reason.Trim(), reopenNow);
            await db.SaveChangesAsync(ct);
            await reopenTx.CommitAsync(ct);

            await notifications.NotifyStatusChangeAsync(ticket, TicketStatuses.Reopened, request.Reason.Trim(), ct);
            return;
        }

        TicketMapper.EnsureCanWork(ticket, actorId, admin);
        var valid = (ticket.Status, request.Status) switch
        {
            (TicketStatuses.New, TicketStatuses.InProgress) => true,
            (TicketStatuses.InProgress, TicketStatuses.Blocked or TicketStatuses.Resolved) => true,
            (TicketStatuses.Reopened, TicketStatuses.InProgress) => true,
            (TicketStatuses.Blocked, TicketStatuses.InProgress) => true,
            _ => false
        };
        if (!valid) throw new ApiException(409, "That ticket status transition is not allowed.");
        if (request.Status == TicketStatuses.Blocked && !BlockingReasons.All.Contains(request.BlockingReason ?? ""))
            throw new ApiException(400, "A valid blocking reason is required.");

        if (ticket.Status == TicketStatuses.Blocked)
        {
            if (ticket.BlockingReason == BlockingReasons.WaitingForApproval)
                throw new ApiException(admin ? 409 : 403, admin ? "Use the approval endpoint to approve this ticket." : "Only an Admin can approve this ticket.");
            if (request.Status != TicketStatuses.InProgress)
                throw new ApiException(409, "Blocked tickets must return to InProgress when unblocked.");
        }

        var wasBlocked = ticket.Status == TicketStatuses.Blocked;
        var oldStatus = ticket.Status;
        var oldReason = ticket.BlockingReason;
        var oldNote = ticket.BlockingNote;

        ticket.Status = request.Status;
        if (request.Status == TicketStatuses.Blocked)
        {
            ticket.BlockingReason = request.BlockingReason;
            ticket.BlockingNote = request.BlockingNote?.Trim();
        }
        else
        {
            ticket.BlockingReason = null;
            ticket.BlockingNote = null;
        }

        await using var tx = await db.Database.BeginTransactionAsync(ct);
        var now = DateTimeOffset.UtcNow;
        ticket.UpdatedAtUtc = now;

        if (request.Status == TicketStatuses.Blocked)
            TicketMapper.AddHistory(db, ticket.Id, actorId, "TicketBlocked", new { status = oldStatus }, new { status = ticket.Status, reason = ticket.BlockingReason, note = ticket.BlockingNote }, null, now);
        else if (wasBlocked)
            TicketMapper.AddHistory(db, ticket.Id, actorId, "TicketUnblocked", new { status = oldStatus, reason = oldReason, note = oldNote }, new { status = ticket.Status }, null, now);
        else
            TicketMapper.AddHistory(db, ticket.Id, actorId, "StatusChanged", new { status = oldStatus }, new { status = ticket.Status }, request.Reason, now);

        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);

        await notifications.NotifyStatusChangeAsync(ticket, ticket.Status, request.Reason, ct);
    }

    public async Task ChangePriorityAsync(int id, TicketPriorityRequest request, int actorId, bool admin, CancellationToken ct)
    {
        var ticket = await TicketMapper.FindAsync(db, id, ct);
        TicketMapper.EnsureActive(ticket);
        TicketMapper.EnsureCanWork(ticket, actorId, admin);
        if (!Priorities.All.Contains(request.Priority)) throw new ApiException(400, "Invalid priority.");
        if (ticket.Priority == request.Priority) return;

        var slaHoursJson = await db.Categories.Where(c => c.Id == ticket.CategoryId).Select(c => c.SlaHoursJson).FirstOrDefaultAsync(ct);
        var old = ticket.Priority;
        ticket.Priority = request.Priority;
        ticket.DueAtUtc = DateTimeOffset.UtcNow.AddHours(SlaPolicy.ResolveSlaHours(slaHoursJson, ticket.Priority));
        await TicketMapper.RecordChangeAsync(db, ticket, actorId, "PriorityChanged",
            new { priority = old }, new { priority = ticket.Priority, dueAtUtc = ticket.DueAtUtc }, request.Reason.Trim(), ct);
    }

    public async Task ChangeCategoryAsync(int id, TicketCategoryRequest request, int actorId, bool admin, CancellationToken ct)
    {
        var ticket = await TicketMapper.FindAsync(db, id, ct);
        TicketMapper.EnsureActive(ticket);
        if (!admin && ticket.AssignedUserId != actorId)
            throw new ApiException(403, "Only the assigned Assignee or an Admin can change ticket category.");

        await using var tx = await db.Database.BeginTransactionAsync(ct);
        await db.Database.ExecuteSqlRawAsync(AssignmentLockSql, ct);

        var sub = await db.SubCategories.Include(x => x.Category)
            .FirstOrDefaultAsync(x => x.Id == request.SubCategoryId && x.CategoryId == request.CategoryId, ct)
            ?? throw new ApiException(400, "The subcategory does not belong to the selected category.");
        if (!sub.IsActive || !sub.Category.IsActive)
            throw new ApiException(400, "Select an active category and subcategory.");

        var oldCat = ticket.CategoryId;
        var oldSub = ticket.SubCategoryId;
        var oldPriority = ticket.Priority;
        var now = DateTimeOffset.UtcNow;

        ticket.CategoryId = request.CategoryId;
        ticket.SubCategoryId = request.SubCategoryId;
        ticket.Priority = sub.DefaultPriority;
        ticket.DueAtUtc = now.AddHours(SlaPolicy.ResolveSlaHours(sub.Category.SlaHoursJson, ticket.Priority));
        ticket.UpdatedAtUtc = now;

        TicketMapper.AddHistory(db, ticket.Id, actorId, "CategoryChanged", new { categoryId = oldCat }, new { categoryId = ticket.CategoryId }, null, now);
        TicketMapper.AddHistory(db, ticket.Id, actorId, "SubCategoryChanged", new { subCategoryId = oldSub }, new { subCategoryId = ticket.SubCategoryId }, null, now);
        if (oldPriority != ticket.Priority)
            TicketMapper.AddHistory(db, ticket.Id, actorId, "PriorityChanged", new { priority = oldPriority }, new { priority = ticket.Priority }, "Subcategory default priority applied.", now);

        int? newlyAssignedId = null;
        bool becameUnassigned = false;
        if (ticket.AssignedUserId.HasValue)
        {
            var staysEligible = await db.Users.AnyAsync(u =>
                u.Id == ticket.AssignedUserId.Value &&
                u.IsActive &&
                u.Role == Roles.Assignee &&
                (u.AssignedCategories.Any(ac => ac.CategoryId == request.CategoryId) ||
                 u.AssignedSubCategories.Any(asc => asc.SubCategoryId == request.SubCategoryId)), ct);

            if (!staysEligible)
            {
                var prevAssigneeId = ticket.AssignedUserId;
                var prevName = await db.Users.Where(u => u.Id == prevAssigneeId.Value).Select(u => u.Name).FirstOrDefaultAsync(ct);
                var nextAssigneeId = await autoAssignment.FindBestAssigneeIdAsync(request.CategoryId, ticket.CreatedByUserId, ct, request.SubCategoryId);
                ticket.AssignedUserId = nextAssigneeId;

                if (nextAssigneeId.HasValue)
                {
                    newlyAssignedId = nextAssigneeId;
                    var nextName = await db.Users.Where(u => u.Id == nextAssigneeId.Value).Select(u => u.Name).FirstOrDefaultAsync(ct);
                    TicketMapper.AddHistory(db, ticket.Id, actorId, "TicketReassigned",
                        new { assignedUserId = prevAssigneeId, assigneeName = prevName },
                        new { assignedUserId = nextAssigneeId, assigneeName = nextName },
                        "Reassigned automatically after category change.", now);
                }
                else
                {
                    becameUnassigned = true;
                    if (ticket.Status == TicketStatuses.InProgress) ticket.Status = TicketStatuses.New;
                    TicketMapper.AddHistory(db, ticket.Id, actorId, "TicketUnassigned",
                        new { assignedUserId = prevAssigneeId, assigneeName = prevName },
                        new { assignedUserId = (int?)null, assigneeName = (string?)null },
                        "Unassigned after category change; no assignee available in target category.", now);
                }
            }
        }

        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);

        if (newlyAssignedId.HasValue)
            await notifications.NotifyReassignedAfterCategoryChangeAsync(ticket, newlyAssignedId.Value, actorId, ct);
        else if (becameUnassigned)
            await notifications.NotifyUnassignedAfterCategoryChangeAsync(ticket, actorId, ct);
    }

    public async Task ApproveAsync(int id, int actorId, CancellationToken ct)
    {
        var ticket = await TicketMapper.FindAsync(db, id, ct);
        TicketMapper.EnsureActive(ticket);
        if (ticket.CreatedByUserId == actorId) throw new ApiException(403, "You cannot approve your own request.");
        if (ticket.Status != TicketStatuses.Blocked || ticket.BlockingReason != BlockingReasons.WaitingForApproval)
            throw new ApiException(409, "Ticket is not waiting for approval.");

        var reason = ticket.BlockingReason;
        var note = ticket.BlockingNote;
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        var now = DateTimeOffset.UtcNow;
        ticket.Status = TicketStatuses.InProgress;
        ticket.BlockingReason = null;
        ticket.BlockingNote = null;
        ticket.UpdatedAtUtc = now;
        TicketMapper.AddHistory(db, ticket.Id, actorId, "ApprovalGranted", new { blockingReason = reason }, new { approved = true }, null, now);
        TicketMapper.AddHistory(db, ticket.Id, actorId, "TicketUnblocked", new { status = TicketStatuses.Blocked, reason, note }, new { status = TicketStatuses.InProgress }, null, now);
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);

        await notifications.NotifyApprovalDecisionAsync(ticket, approved: true, decisionReason: null, ct);
    }

    public async Task RejectApprovalAsync(int id, int actorId, string rejectionReason, CancellationToken ct)
    {
        var ticket = await TicketMapper.FindAsync(db, id, ct);
        TicketMapper.EnsureActive(ticket);
        if (ticket.CreatedByUserId == actorId) throw new ApiException(403, "You cannot reject your own request.");
        if (ticket.Status != TicketStatuses.Blocked || ticket.BlockingReason != BlockingReasons.WaitingForApproval)
            throw new ApiException(409, "Ticket is not waiting for approval.");

        var trimmedReason = rejectionReason.Trim();
        if (trimmedReason.Length == 0) throw new ApiException(400, "A rejection reason is required.");

        var reason = ticket.BlockingReason;
        var note = ticket.BlockingNote;
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        var now = DateTimeOffset.UtcNow;
        ticket.Status = TicketStatuses.InProgress;
        ticket.BlockingReason = null;
        ticket.BlockingNote = null;
        ticket.UpdatedAtUtc = now;
        TicketMapper.AddHistory(db, ticket.Id, actorId, "ApprovalRejected", new { blockingReason = reason }, new { approved = false }, trimmedReason, now);
        TicketMapper.AddHistory(db, ticket.Id, actorId, "TicketUnblocked", new { status = TicketStatuses.Blocked, reason, note }, new { status = TicketStatuses.InProgress }, trimmedReason, now);
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);

        await notifications.NotifyApprovalDecisionAsync(ticket, approved: false, decisionReason: trimmedReason, ct);
    }

    public async Task SetScheduledVisitAsync(int id, DateTimeOffset? scheduledVisitDateUtc, int actorId, bool admin, CancellationToken ct)
    {
        var ticket = await TicketMapper.FindAsync(db, id, ct);
        TicketMapper.EnsureActive(ticket);
        TicketMapper.EnsureCanWork(ticket, actorId, admin);

        var supportsVisit = await db.Categories.Where(c => c.Id == ticket.CategoryId).Select(c => c.SupportsScheduledVisit).FirstOrDefaultAsync(ct);
        if (!supportsVisit) throw new ApiException(400, "Scheduled visit date is not supported for this category.");

        var previous = ticket.ScheduledVisitDateUtc;
        ticket.ScheduledVisitDateUtc = scheduledVisitDateUtc;
        await TicketMapper.RecordChangeAsync(db, ticket, actorId, "ScheduledVisitUpdated",
            new { scheduledVisitDateUtc = previous }, new { scheduledVisitDateUtc = ticket.ScheduledVisitDateUtc }, null, ct);
    }
}
