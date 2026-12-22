using HelpDeskSystem.Data;
using HelpDeskSystem.Models;
using Microsoft.EntityFrameworkCore;

namespace HelpDeskSystem.Services;

internal static class TicketApprovalHelper
{
    internal static async Task ApproveAsync(
        HelpDeskDbContext db,
        TicketNotificationHelper notifications,
        int id,
        int actorId,
        CancellationToken ct)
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

    internal static async Task RejectApprovalAsync(
        HelpDeskDbContext db,
        TicketNotificationHelper notifications,
        int id,
        int actorId,
        string rejectionReason,
        CancellationToken ct)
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

    internal static async Task SetScheduledVisitAsync(
        HelpDeskDbContext db,
        int id,
        DateTimeOffset? scheduledVisitDateUtc,
        int actorId,
        bool admin,
        CancellationToken ct)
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
