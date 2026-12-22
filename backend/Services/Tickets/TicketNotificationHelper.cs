using HelpDeskSystem.Contracts;
using HelpDeskSystem.Data;
using HelpDeskSystem.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace HelpDeskSystem.Services;

public sealed class TicketNotificationHelper(
    HelpDeskDbContext db,
    TicketQueryService queryService,
    IEmailNotificationService emailService,
    IOptions<EmailOptions> emailOptions,
    NotificationService? inAppNotifications = null)
{
    private string BuildTicketUrl(int ticketId, bool isAdmin)
    {
        var baseUrl = (emailOptions.Value.FrontendBaseUrl ?? "http://localhost:5173").TrimEnd('/');
        return isAdmin ? $"{baseUrl}/admin/tickets/{ticketId}" : $"{baseUrl}/requests/{ticketId}";
    }

    private Task PushInAppAsync(IEnumerable<int> userIds, int ticketId, string title, string message, string type, CancellationToken ct) =>
        inAppNotifications is null ? Task.CompletedTask : inAppNotifications.CreateForUsersAsync(userIds, ticketId, title, message, type, ct);

    private Task<List<(int Id, string Email)>> GetActiveAdminsAsync(int? excludeUserId, CancellationToken ct) =>
        db.Users.Where(u => u.IsActive && u.Role == Roles.Admin && (!excludeUserId.HasValue || u.Id != excludeUserId.Value))
            .Select(u => new ValueTuple<int, string>(u.Id, u.Email)).ToListAsync(ct);

    private Task<string?> GetUserEmailAsync(int userId, CancellationToken ct) =>
        db.Users.Where(u => u.Id == userId).Select(u => u.Email).FirstOrDefaultAsync(ct);

    public async Task NotifyCreatedAsync(TicketResponse ticket, CancellationToken ct)
    {
        var requesterEmail = await GetUserEmailAsync(ticket.CreatedByUserId, ct);
        if (requesterEmail is not null)
        {
            var body = EmailTemplateBuilder.BuildTicketEmail(
                "Support Request Created", "New Request", "#2563eb",
                ticket.AssignedUserId.HasValue
                    ? $"Your support request has been logged and automatically assigned to {ticket.AssignedUserName}."
                    : "Your support request has been logged and is awaiting specialist assignment.",
                ticket, BuildTicketUrl(ticket.Id, false), "Track My Request");
            await emailService.SendAsync([requesterEmail], $"[{ticket.ReferenceCode}] Request Created: {ticket.Title}", body, ct, isHtml: true);
        }

        if (ticket.AssignedUserId.HasValue)
        {
            var assigneeEmail = await GetUserEmailAsync(ticket.AssignedUserId.Value, ct);
            if (assigneeEmail is not null)
            {
                var body = EmailTemplateBuilder.BuildTicketEmail(
                    "New Ticket Auto-Assigned", "Auto-Assigned", "#7c3aed",
                    "A new support request in your category has been automatically assigned to you.",
                    ticket, BuildTicketUrl(ticket.Id, false), "View Assigned Ticket");
                await emailService.SendAsync([assigneeEmail], $"[{ticket.ReferenceCode}] New Ticket Assigned: {ticket.Title}", body, ct, isHtml: true);
            }
            await PushInAppAsync([ticket.AssignedUserId.Value], ticket.Id, $"Assigned: {ticket.ReferenceCode}", ticket.Title, "Assigned", ct);
            return;
        }

        var admins = await GetActiveAdminsAsync(null, ct);
        var adminBody = EmailTemplateBuilder.BuildTicketEmail(
            "Unassigned Ticket Created", "Action Needed", "#d97706",
            "No eligible Assignee was available for this category. Please assign this ticket manually.",
            ticket, BuildTicketUrl(ticket.Id, true), "Assign Ticket");
        await emailService.SendAsync(admins.Select(a => a.Email), $"[{ticket.ReferenceCode}] Unassigned Ticket Created", adminBody, ct, isHtml: true);
        await PushInAppAsync(admins.Select(a => a.Id), ticket.Id, $"Unassigned: {ticket.ReferenceCode}", $"{ticket.Title} needs manual assignment.", "Unassigned", ct);
    }

    public async Task NotifyAssignedAsync(Ticket ticket, string assigneeEmail, int actorId, CancellationToken ct)
    {
        var dto = await queryService.GetAsync(ticket.Id, actorId, true, ct);
        var body = EmailTemplateBuilder.BuildTicketEmail(
            "Ticket Assigned to You", "Assigned", "#7c3aed",
            "A support ticket has been assigned to you. Please review the details below and start work.",
            dto, BuildTicketUrl(ticket.Id, false), "Open Assigned Ticket");
        await emailService.SendAsync([assigneeEmail], $"[{ticket.ReferenceCode}] Ticket Assigned: {ticket.Title}", body, ct, isHtml: true);
        if (ticket.AssignedUserId.HasValue)
            await PushInAppAsync([ticket.AssignedUserId.Value], ticket.Id, $"Assigned: {ticket.ReferenceCode}", ticket.Title, "Assigned", ct);
    }

    public async Task NotifyReassignedAfterCategoryChangeAsync(Ticket ticket, int newlyAssignedId, int actorId, CancellationToken ct)
    {
        var email = await GetUserEmailAsync(newlyAssignedId, ct);
        if (email is null) return;
        var dto = await queryService.GetAsync(ticket.Id, actorId, true, ct);
        var body = EmailTemplateBuilder.BuildTicketEmail(
            "Ticket Reassigned After Category Change", "Reassigned", "#7c3aed",
            "This ticket was moved to your category and automatically assigned to you.",
            dto, BuildTicketUrl(ticket.Id, false), "Open Assigned Ticket");
        await emailService.SendAsync([email], $"[{ticket.ReferenceCode}] Ticket Reassigned: {ticket.Title}", body, ct, isHtml: true);
    }

    public async Task NotifyUnassignedAfterCategoryChangeAsync(Ticket ticket, int actorId, CancellationToken ct)
    {
        var admins = await GetActiveAdminsAsync(null, ct);
        var dto = await queryService.GetAsync(ticket.Id, actorId, true, ct);
        var body = EmailTemplateBuilder.BuildTicketEmail(
            "Unassigned Ticket Needs Attention", "Unassigned", "#d97706",
            "This ticket changed category and no active Assignee is available in the target category. Please assign it manually.",
            dto, BuildTicketUrl(ticket.Id, true), "Assign in Admin Console");
        await emailService.SendAsync(admins.Select(a => a.Email), $"[{ticket.ReferenceCode}] Unassigned Ticket Needs Attention", body, ct, isHtml: true);
    }

    public async Task NotifyStatusChangeAsync(Ticket ticket, string newStatus, string? reason, CancellationToken ct)
    {
        var dto = await queryService.GetAsync(ticket.Id, ticket.CreatedByUserId, true, ct);
        var requesterEmail = await GetUserEmailAsync(ticket.CreatedByUserId, ct);
        var assigneeEmail = ticket.AssignedUserId.HasValue ? await GetUserEmailAsync(ticket.AssignedUserId.Value, ct) : null;

        var recipients = new List<string>();
        if (requesterEmail is not null) recipients.Add(requesterEmail);
        if (newStatus == TicketStatuses.Reopened && assigneeEmail is not null) recipients.Add(assigneeEmail);

        var (heading, badgeColor, intro) = newStatus switch
        {
            TicketStatuses.Resolved => ("Ticket Resolved", "#059669", "Your support request has been marked as Resolved. If the issue persists, you can reopen it from the portal."),
            TicketStatuses.Reopened => ("Ticket Reopened", "#ea580c", "This ticket has been reopened by the requester and has an updated SLA deadline."),
            TicketStatuses.Blocked => ("Ticket Blocked", "#e11d48", $"Work on this ticket is currently blocked ({ticket.BlockingReason ?? "Waiting"})."),
            _ => ($"Ticket Status: {newStatus}", "#2563eb", $"Your ticket status has been updated to {newStatus}.")
        };

        var extraLabel = !string.IsNullOrWhiteSpace(reason) ? "Reason" : !string.IsNullOrWhiteSpace(ticket.BlockingNote) ? "Blocking Note" : null;
        var extraValue = !string.IsNullOrWhiteSpace(reason) ? reason : ticket.BlockingNote;
        var body = EmailTemplateBuilder.BuildTicketEmail(heading, newStatus, badgeColor, intro, dto, BuildTicketUrl(ticket.Id, false), "View Ticket", extraLabel, extraValue);
        await emailService.SendAsync(recipients, $"[{ticket.ReferenceCode}] Status Updated: {newStatus}", body, ct, isHtml: true);

        var notifyIds = ticket.AssignedUserId.HasValue ? new[] { ticket.CreatedByUserId, ticket.AssignedUserId.Value } : [ticket.CreatedByUserId];
        await PushInAppAsync(notifyIds, ticket.Id, $"Status {newStatus}: {ticket.ReferenceCode}", $"{ticket.Title} is now {newStatus}.", "StatusChanged", ct);

        if (newStatus == TicketStatuses.Blocked && ticket.BlockingReason == BlockingReasons.WaitingForApproval)
        {
            var admins = await GetActiveAdminsAsync(ticket.CreatedByUserId, ct);
            var approvalBody = EmailTemplateBuilder.BuildTicketEmail(
                "Approval Required", "Waiting For Approval", "#7c3aed",
                "An Assignee has marked this ticket as Waiting for Approval. Please review and approve or reject it.",
                dto, BuildTicketUrl(ticket.Id, true), "Review in Admin Console",
                !string.IsNullOrWhiteSpace(ticket.BlockingNote) ? "Blocking Note" : null, ticket.BlockingNote);
            await emailService.SendAsync(admins.Select(a => a.Email), $"[{ticket.ReferenceCode}] Approval Required: {ticket.Title}", approvalBody, ct, isHtml: true);
            await PushInAppAsync(admins.Select(a => a.Id), ticket.Id, $"Approval Needed: {ticket.ReferenceCode}", ticket.Title, "ApprovalRequired", ct);
        }
    }

    public async Task NotifyApprovalDecisionAsync(Ticket ticket, bool approved, string? decisionReason, CancellationToken ct)
    {
        var dto = await queryService.GetAsync(ticket.Id, ticket.CreatedByUserId, true, ct);
        var recipients = new List<string>();
        if (await GetUserEmailAsync(ticket.CreatedByUserId, ct) is { } reqEmail) recipients.Add(reqEmail);
        if (ticket.AssignedUserId.HasValue && await GetUserEmailAsync(ticket.AssignedUserId.Value, ct) is { } assEmail) recipients.Add(assEmail);

        var body = EmailTemplateBuilder.BuildTicketEmail(
            approved ? "Approval Granted — Ticket Unblocked" : "Approval Rejected — Returned to In Progress",
            approved ? "Approved" : "Rejected", approved ? "#059669" : "#e11d48",
            approved
                ? "An Admin has approved this ticket. It is now unblocked and back in In Progress."
                : "An Admin has rejected the approval request. The ticket has been returned to In Progress for follow-up.",
            dto, BuildTicketUrl(ticket.Id, false), "View Ticket",
            approved ? null : "Rejection Reason", approved ? null : decisionReason);
        await emailService.SendAsync(recipients, $"[{ticket.ReferenceCode}] Approval {(approved ? "Granted" : "Rejected")}: {ticket.Title}", body, ct, isHtml: true);

        var notifyIds = ticket.AssignedUserId.HasValue ? new[] { ticket.CreatedByUserId, ticket.AssignedUserId.Value } : [ticket.CreatedByUserId];
        await PushInAppAsync(notifyIds, ticket.Id, $"{(approved ? "Approved" : "Rejected")}: {ticket.ReferenceCode}",
            approved ? $"Approval granted for {ticket.Title}." : $"Approval rejected: {decisionReason}", approved ? "Approved" : "Rejected", ct);
    }

    public async Task NotifyCommentAddedAsync(Ticket ticket, int authorUserId, string authorName, string commentBody, bool isInternal, CancellationToken ct)
    {
        var recipients = new List<(int Id, string Email, bool IsAdmin)>();
        if (!isInternal && ticket.CreatedByUserId != authorUserId && await GetUserEmailAsync(ticket.CreatedByUserId, ct) is { } reqEmail)
            recipients.Add((ticket.CreatedByUserId, reqEmail, false));

        if (ticket.AssignedUserId.HasValue && ticket.AssignedUserId.Value != authorUserId && await GetUserEmailAsync(ticket.AssignedUserId.Value, ct) is { } assEmail)
            recipients.Add((ticket.AssignedUserId.Value, assEmail, false));

        if (isInternal || (!ticket.AssignedUserId.HasValue && ticket.CreatedByUserId == authorUserId))
            recipients.AddRange((await GetActiveAdminsAsync(authorUserId, ct)).Select(a => (a.Id, a.Email, true)));

        var distinct = recipients.GroupBy(u => u.Id).Select(g => g.First()).ToList();
        if (distinct.Count == 0) return;

        var preview = commentBody.Length > 180 ? $"{commentBody[..180]}..." : commentBody;
        var label = isInternal ? "Internal Note" : "New Comment";
        await PushInAppAsync(distinct.Select(d => d.Id), ticket.Id, $"{label}: {ticket.ReferenceCode}", $"{authorName}: {preview}", isInternal ? "InternalNote" : "Comment", ct);

        var dto = await queryService.GetAsync(ticket.Id, authorUserId, true, ct);
        var body = EmailTemplateBuilder.BuildTicketEmail(
            isInternal ? "New Internal Note Added" : "New Reply on Your Ticket", label, isInternal ? "#475569" : "#2563eb",
            $"{authorName} posted {(isInternal ? "an internal note" : "a comment")} on this ticket.",
            dto, BuildTicketUrl(ticket.Id, distinct.All(d => d.IsAdmin)), "View Conversation", label, preview);
        await emailService.SendAsync(distinct.Select(d => d.Email), $"[{ticket.ReferenceCode}] {label} from {authorName}", body, ct, isHtml: true);
    }
}
