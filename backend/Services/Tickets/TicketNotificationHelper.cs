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
    IOptions<EmailOptions> emailOptions)
{
    private string BuildTicketUrl(int ticketId, bool isAdmin)
    {
        var baseUrl = (emailOptions.Value.FrontendBaseUrl ?? "http://localhost:5173").TrimEnd('/');
        return isAdmin ? $"{baseUrl}/admin/tickets/{ticketId}" : $"{baseUrl}/requests/{ticketId}";
    }

    public async Task NotifyCreatedAsync(TicketResponse ticket, CancellationToken ct)
    {
        var requesterEmail = await db.Users.Where(u => u.Id == ticket.CreatedByUserId).Select(u => u.Email).FirstOrDefaultAsync(ct);
        if (requesterEmail is not null)
        {
            var reqBody = EmailTemplateBuilder.BuildTicketEmail(
                "Support Request Created",
                "New Request",
                "#2563eb",
                ticket.AssignedUserId.HasValue
                    ? $"Your support request has been logged and automatically assigned to {ticket.AssignedUserName}."
                    : "Your support request has been logged and is awaiting specialist assignment.",
                ticket,
                BuildTicketUrl(ticket.Id, isAdmin: false),
                "Track My Request");
            await emailService.SendAsync([requesterEmail], $"[{ticket.ReferenceCode}] Request Created: {ticket.Title}", reqBody, ct, isHtml: true);
        }

        if (ticket.AssignedUserId.HasValue)
        {
            var assigneeEmail = await db.Users.Where(u => u.Id == ticket.AssignedUserId.Value).Select(u => u.Email).FirstOrDefaultAsync(ct);
            if (assigneeEmail is not null)
            {
                var agentBody = EmailTemplateBuilder.BuildTicketEmail(
                    "New Ticket Auto-Assigned",
                    "Auto-Assigned",
                    "#7c3aed",
                    "A new support request in your category has been automatically assigned to you.",
                    ticket,
                    BuildTicketUrl(ticket.Id, isAdmin: false),
                    "View Assigned Ticket");
                await emailService.SendAsync([assigneeEmail], $"[{ticket.ReferenceCode}] New Ticket Assigned: {ticket.Title}", agentBody, ct, isHtml: true);
            }
        }
        else
        {
            var adminEmails = await db.Users.Where(u => u.IsActive && u.Role == Roles.Admin).Select(u => u.Email).ToListAsync(ct);
            var adminBody = EmailTemplateBuilder.BuildTicketEmail(
                "Unassigned Ticket Created",
                "Action Needed",
                "#d97706",
                "No eligible Assignee was available for this category. Please assign this ticket manually.",
                ticket,
                BuildTicketUrl(ticket.Id, isAdmin: true),
                "Assign Ticket");
            await emailService.SendAsync(adminEmails, $"[{ticket.ReferenceCode}] Unassigned Ticket Created", adminBody, ct, isHtml: true);
        }
    }

    public async Task NotifyAssignedAsync(Ticket ticket, string assigneeEmail, int actorId, CancellationToken ct)
    {
        var ticketDto = await queryService.GetAsync(ticket.Id, actorId, true, ct);
        var body = EmailTemplateBuilder.BuildTicketEmail(
            "Ticket Assigned to You",
            "Assigned",
            "#7c3aed",
            "A support ticket has been assigned to you. Please review the details below and start work.",
            ticketDto,
            BuildTicketUrl(ticket.Id, isAdmin: false),
            "Open Assigned Ticket");
        await emailService.SendAsync([assigneeEmail], $"[{ticket.ReferenceCode}] Ticket Assigned: {ticket.Title}", body, ct, isHtml: true);
    }

    public async Task NotifyReassignedAfterCategoryChangeAsync(Ticket ticket, int newlyAssignedId, int actorId, CancellationToken ct)
    {
        var email = await db.Users.Where(u => u.Id == newlyAssignedId).Select(u => u.Email).FirstOrDefaultAsync(ct);
        if (email is null) return;

        var ticketDto = await queryService.GetAsync(ticket.Id, actorId, true, ct);
        var body = EmailTemplateBuilder.BuildTicketEmail(
            "Ticket Reassigned After Category Change",
            "Reassigned",
            "#7c3aed",
            "This ticket was moved to your category and automatically assigned to you.",
            ticketDto,
            BuildTicketUrl(ticket.Id, isAdmin: false),
            "Open Assigned Ticket");
        await emailService.SendAsync([email], $"[{ticket.ReferenceCode}] Ticket Reassigned: {ticket.Title}", body, ct, isHtml: true);
    }

    public async Task NotifyUnassignedAfterCategoryChangeAsync(Ticket ticket, int actorId, CancellationToken ct)
    {
        var adminEmails = await db.Users.Where(u => u.IsActive && u.Role == Roles.Admin).Select(u => u.Email).ToListAsync(ct);
        var ticketDto = await queryService.GetAsync(ticket.Id, actorId, true, ct);
        var body = EmailTemplateBuilder.BuildTicketEmail(
            "Unassigned Ticket Needs Attention",
            "Unassigned",
            "#d97706",
            "This ticket changed category and no active Assignee is available in the target category. Please assign it manually.",
            ticketDto,
            BuildTicketUrl(ticket.Id, isAdmin: true),
            "Assign in Admin Console");
        await emailService.SendAsync(adminEmails, $"[{ticket.ReferenceCode}] Unassigned Ticket Needs Attention", body, ct, isHtml: true);
    }

    public async Task NotifyStatusChangeAsync(Ticket ticket, string newStatus, string? reason, CancellationToken ct)
    {
        var ticketDto = await queryService.GetAsync(ticket.Id, ticket.CreatedByUserId, true, ct);
        var requesterEmail = await db.Users.Where(u => u.Id == ticket.CreatedByUserId).Select(u => u.Email).FirstOrDefaultAsync(ct);
        var assigneeEmail = ticket.AssignedUserId.HasValue
            ? await db.Users.Where(u => u.Id == ticket.AssignedUserId.Value).Select(u => u.Email).FirstOrDefaultAsync(ct)
            : null;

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

        var extraLabel = !string.IsNullOrWhiteSpace(reason)
            ? "Reason"
            : !string.IsNullOrWhiteSpace(ticket.BlockingNote)
            ? "Blocking Note"
            : null;
        var extraValue = !string.IsNullOrWhiteSpace(reason) ? reason : ticket.BlockingNote;

        var body = EmailTemplateBuilder.BuildTicketEmail(
            heading,
            newStatus,
            badgeColor,
            intro,
            ticketDto,
            BuildTicketUrl(ticket.Id, isAdmin: false),
            "View Ticket",
            extraLabel,
            extraValue);
        await emailService.SendAsync(recipients, $"[{ticket.ReferenceCode}] Status Updated: {newStatus}", body, ct, isHtml: true);

        if (newStatus == TicketStatuses.Blocked && ticket.BlockingReason == BlockingReasons.WaitingForApproval)
        {
            var adminEmails = await db.Users
                .Where(u => u.IsActive && u.Role == Roles.Admin && u.Id != ticket.CreatedByUserId)
                .Select(u => u.Email)
                .ToListAsync(ct);
            var approvalBody = EmailTemplateBuilder.BuildTicketEmail(
                "Approval Required",
                "Waiting For Approval",
                "#7c3aed",
                "An Assignee has marked this ticket as Waiting for Approval. Please review and approve or reject it.",
                ticketDto,
                BuildTicketUrl(ticket.Id, isAdmin: true),
                "Review in Admin Console",
                !string.IsNullOrWhiteSpace(ticket.BlockingNote) ? "Blocking Note" : null,
                ticket.BlockingNote);
            await emailService.SendAsync(
                adminEmails,
                $"[{ticket.ReferenceCode}] Approval Required: {ticket.Title}",
                approvalBody,
                ct,
                isHtml: true);
        }
    }

    public async Task NotifyApprovalDecisionAsync(Ticket ticket, bool approved, string? decisionReason, CancellationToken ct)
    {
        var ticketDto = await queryService.GetAsync(ticket.Id, ticket.CreatedByUserId, true, ct);
        var requesterEmail = await db.Users.Where(u => u.Id == ticket.CreatedByUserId).Select(u => u.Email).FirstOrDefaultAsync(ct);
        var assigneeEmail = ticket.AssignedUserId.HasValue
            ? await db.Users.Where(u => u.Id == ticket.AssignedUserId.Value).Select(u => u.Email).FirstOrDefaultAsync(ct)
            : null;

        var recipients = new List<string>();
        if (requesterEmail is not null) recipients.Add(requesterEmail);
        if (assigneeEmail is not null) recipients.Add(assigneeEmail);

        var body = approved
            ? EmailTemplateBuilder.BuildTicketEmail(
                "Approval Granted — Ticket Unblocked",
                "Approved",
                "#059669",
                "An Admin has approved this ticket. It is now unblocked and back in In Progress.",
                ticketDto,
                BuildTicketUrl(ticket.Id, isAdmin: false),
                "View Ticket")
            : EmailTemplateBuilder.BuildTicketEmail(
                "Approval Rejected — Returned to In Progress",
                "Rejected",
                "#e11d48",
                "An Admin has rejected the approval request. The ticket has been returned to In Progress for follow-up.",
                ticketDto,
                BuildTicketUrl(ticket.Id, isAdmin: false),
                "View Ticket",
                "Rejection Reason",
                decisionReason);

        var subject = approved
            ? $"[{ticket.ReferenceCode}] Approval Granted: {ticket.Title}"
            : $"[{ticket.ReferenceCode}] Approval Rejected: {ticket.Title}";

        await emailService.SendAsync(recipients, subject, body, ct, isHtml: true);
    }
}
