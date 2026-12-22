using HelpDeskSystem.Contracts;
using HelpDeskSystem.Data;
using HelpDeskSystem.Models;
using Microsoft.EntityFrameworkCore;

namespace HelpDeskSystem.Services;

public sealed class TicketCommentService(
    HelpDeskDbContext db,
    TicketNotificationHelper? notifications = null)
{
    public async Task<IReadOnlyList<CommentResponse>> ListCommentsAsync(
        int ticketId,
        int actorId,
        bool admin,
        CancellationToken ct)
    {
        var ticket = await db.Tickets.AsNoTracking()
            .Where(t => t.Id == ticketId && (admin || (t.ArchivedAtUtc == null && (t.CreatedByUserId == actorId || t.AssignedUserId == actorId))))
            .Select(t => new { t.Id, t.AssignedUserId })
            .FirstOrDefaultAsync(ct) ?? throw new ApiException(404, "Ticket not found.");

        var canSeeInternal = admin || ticket.AssignedUserId == actorId;
        return await db.TicketComments.AsNoTracking()
            .Where(c => c.TicketId == ticketId && (canSeeInternal || !c.IsInternal))
            .OrderBy(c => c.CreatedAtUtc)
            .ThenBy(c => c.Id)
            .Select(c => new CommentResponse(
                c.Id, c.TicketId, c.AuthorUserId, c.AuthorUser.Name, c.AuthorUser.Email,
                c.AuthorUser.Role, c.Body, c.IsInternal, c.CreatedAtUtc))
            .ToListAsync(ct);
    }

    public async Task<CommentResponse> AddCommentAsync(
        int ticketId,
        CreateCommentRequest request,
        int actorId,
        bool admin,
        CancellationToken ct)
    {
        var ticket = await db.Tickets.FirstOrDefaultAsync(
            t => t.Id == ticketId && (admin || t.CreatedByUserId == actorId || t.AssignedUserId == actorId), ct)
            ?? throw new ApiException(404, "Ticket not found.");
        TicketMapper.EnsureActive(ticket);

        var canPostInternal = admin || ticket.AssignedUserId == actorId;
        if (request.IsInternal && !canPostInternal)
            throw new ApiException(403, "Only Assignees or Admins can post internal notes.");

        var body = request.Body.Trim();
        if (body.Length == 0) throw new ApiException(400, "Comment body is required.");

        var now = DateTimeOffset.UtcNow;
        var comment = new TicketComment
        {
            TicketId = ticketId,
            AuthorUserId = actorId,
            Body = body,
            IsInternal = request.IsInternal,
            CreatedAtUtc = now
        };
        db.TicketComments.Add(comment);
        ticket.UpdatedAtUtc = now;
        await db.SaveChangesAsync(ct);

        var created = await db.TicketComments.AsNoTracking()
            .Where(c => c.Id == comment.Id)
            .Select(c => new CommentResponse(
                c.Id, c.TicketId, c.AuthorUserId, c.AuthorUser.Name, c.AuthorUser.Email,
                c.AuthorUser.Role, c.Body, c.IsInternal, c.CreatedAtUtc))
            .FirstAsync(ct);

        if (notifications is not null)
        {
            await notifications.NotifyCommentAddedAsync(
                ticket, actorId, created.AuthorName, body, request.IsInternal, ct);
        }

        return created;
    }
}
