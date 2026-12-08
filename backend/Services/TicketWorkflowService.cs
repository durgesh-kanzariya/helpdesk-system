using System.Text.Json;
using HelpDeskSystem.Contracts;
using HelpDeskSystem.Data;
using HelpDeskSystem.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace HelpDeskSystem.Services;

public sealed class TicketWorkflowService(
    HelpDeskDbContext db,
    AutoAssignmentService autoAssignment,
    IEmailNotificationService emailService,
    IOptions<EmailOptions> emailOptions,
    IHostEnvironment hostEnvironment,
    IConfiguration configuration)
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);
    private const string AssignmentLockSql = "SELECT pg_advisory_xact_lock(723461208)";
    private const long MaxAttachmentBytes = 5 * 1024 * 1024;
    private static readonly HashSet<string> AllowedExtensions = new(StringComparer.OrdinalIgnoreCase)
    {
        ".png", ".jpg", ".jpeg", ".webp", ".pdf", ".txt", ".docx", ".xlsx"
    };

    public async Task<PageResponse<TicketResponse>> ListAsync(int actorId, bool admin, string? view, int page, int pageSize,
        string? status, string? priority, int? categoryId, int? subCategoryId, int? assigneeId, DateTimeOffset? fromUtc, DateTimeOffset? toUtc, bool archived, CancellationToken ct)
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
        await db.Database.ExecuteSqlRawAsync(AssignmentLockSql, ct);
        var sub = await db.SubCategories.Include(x => x.Category).FirstOrDefaultAsync(x => x.Id == request.SubCategoryId && x.CategoryId == request.CategoryId, ct)
            ?? throw new ApiException(400, "The subcategory does not belong to the selected category.");
        if (!sub.IsActive || !sub.Category.IsActive) throw new ApiException(400, "Select an active category and subcategory.");

        var validatedCustomFields = ValidateAndNormalizeCustomFields(sub.Category.FieldSchemaJson, request.CustomFields);
        var now = DateTimeOffset.UtcNow;
        var (isSafetyHazard, effectivePriority, escalatedBySafetyRule) = EvaluateSafetyPriority(
            request.IsSafetyHazard, request.Title, request.Description, sub.DefaultPriority);
        var slaHours = ResolveSlaHours(sub.Category.SlaHoursJson, effectivePriority);
        var autoAssigneeId = await autoAssignment.FindBestAssigneeIdAsync(request.CategoryId, actorId, ct);

        var ticket = new Ticket
        {
            ReferenceCode = $"TMP-{Guid.NewGuid():N}"[..20],
            Title = request.Title.Trim(),
            Description = request.Description.Trim(),
            CreatedByUserId = actorId,
            AssignedUserId = autoAssigneeId,
            CategoryId = request.CategoryId,
            SubCategoryId = request.SubCategoryId,
            Priority = effectivePriority,
            Status = TicketStatuses.New,
            IsSafetyHazard = isSafetyHazard,
            CustomFieldsJson = validatedCustomFields is null ? null : JsonSerializer.Serialize(validatedCustomFields, JsonOptions),
            DueAtUtc = now.AddHours(slaHours),
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        };
        db.Tickets.Add(ticket);
        await db.SaveChangesAsync(ct);

        ticket.ReferenceCode = $"HD-{now.UtcDateTime.Year}-{ticket.Id:D4}";
        AddHistory(ticket.Id, actorId, "TicketCreated", null,
            new { ticket.Id, ticket.ReferenceCode, ticket.Title, ticket.CategoryId, ticket.SubCategoryId, ticket.Status, ticket.Priority, ticket.IsSafetyHazard, ticket.DueAtUtc },
            escalatedBySafetyRule ? "Safety hazard rule applied: priority escalated to High." : null, now);
        if (autoAssigneeId.HasValue)
        {
            var assigneeName = await db.Users.Where(u => u.Id == autoAssigneeId.Value).Select(u => u.Name).FirstOrDefaultAsync(ct);
            AddHistory(ticket.Id, actorId, "TicketAssigned", new { assignedUserId = (int?)null, assigneeName = (string?)null },
                new { assignedUserId = autoAssigneeId, assigneeName }, "Auto-assigned by category workload.", now);
        }
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);

        var created = await GetAsync(ticket.Id, actorId, true, ct);
        await NotifyCreatedAsync(created, ct);
        return created;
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
            target = await db.Users.FirstOrDefaultAsync(u => u.Id == assigneeId && u.IsActive && u.Role == Roles.Assignee, ct)
                ?? throw new ApiException(400, "Only active Assignees can be assigned.");
            var belongsToCategory = await db.AssigneeCategories.AnyAsync(
                ac => ac.UserId == assigneeId.Value && ac.CategoryId == t.CategoryId, ct);
            if (!belongsToCategory)
                throw new ApiException(400, "The selected Assignee is not assigned to this ticket's category.");
        }
        if (assigneeId == actorId) throw new ApiException(400, "Admins cannot assign tickets to themselves.");
        if (assigneeId == t.CreatedByUserId) throw new ApiException(400, "A user cannot be assigned to their own ticket.");
        var old = t.AssignedUserId;
        var oldName = old.HasValue ? await db.Users.Where(u => u.Id == old.Value).Select(u => u.Name).FirstOrDefaultAsync(ct) : null;
        t.AssignedUserId = assigneeId;
        var now = DateTimeOffset.UtcNow;
        t.UpdatedAtUtc = now;
        AddHistory(t.Id, actorId, old is null ? "TicketAssigned" : "TicketReassigned",
            new { assignedUserId = old, assigneeName = oldName }, new { assignedUserId = assigneeId, assigneeName = target?.Name }, null, now);
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);

        if (target is not null)
        {
            var ticketDto = await GetAsync(t.Id, actorId, true, ct);
            var body = EmailTemplateBuilder.BuildTicketEmail(
                "Ticket Assigned to You",
                "Assigned",
                "#7c3aed",
                "A support ticket has been assigned to you. Please review the details below and start work.",
                ticketDto,
                BuildTicketUrl(t.Id, isAdmin: false),
                "Open Assigned Ticket");
            await emailService.SendAsync([target.Email], $"[{t.ReferenceCode}] Ticket Assigned: {t.Title}", body, ct, isHtml: true);
        }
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
            var slaHoursJson = await db.Categories.Where(c => c.Id == t.CategoryId).Select(c => c.SlaHoursJson).FirstOrDefaultAsync(ct);
            var previous = t.Status;
            var reopenNow = DateTimeOffset.UtcNow;
            t.Status = TicketStatuses.Reopened;
            t.DueAtUtc = reopenNow.AddHours(ResolveSlaHours(slaHoursJson, t.Priority));
            t.UpdatedAtUtc = reopenNow;
            AddHistory(t.Id, actorId, "TicketReopened", new { status = previous }, new { status = TicketStatuses.Reopened, dueAtUtc = t.DueAtUtc }, request.Reason.Trim(), reopenNow);
            await db.SaveChangesAsync(ct); await reopenTx.CommitAsync(ct);
            await NotifyStatusChangeAsync(t, TicketStatuses.Reopened, request.Reason.Trim(), ct);
            return;
        }
        EnsureCanWork(t, actorId, admin);
        var valid = (t.Status, request.Status) switch
        {
            (TicketStatuses.New, TicketStatuses.InProgress) => true,
            (TicketStatuses.InProgress, TicketStatuses.Blocked or TicketStatuses.Resolved) => true,
            (TicketStatuses.Reopened, TicketStatuses.InProgress) => true,
            (TicketStatuses.Blocked, TicketStatuses.InProgress) => true,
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
        var now = DateTimeOffset.UtcNow; t.UpdatedAtUtc = now;
        if (request.Status == TicketStatuses.Blocked) AddHistory(t.Id, actorId, "TicketBlocked", new { status = oldStatus }, new { status = t.Status, reason = t.BlockingReason, note = t.BlockingNote }, null, now);
        else if (wasBlocked) AddHistory(t.Id, actorId, "TicketUnblocked", new { status = oldStatus, reason = oldReason, note = oldNote }, new { status = t.Status }, null, now);
        else AddHistory(t.Id, actorId, "StatusChanged", new { status = oldStatus }, new { status = t.Status }, request.Reason, now);
        await db.SaveChangesAsync(ct); await tx.CommitAsync(ct);
        await NotifyStatusChangeAsync(t, t.Status, request.Reason, ct);
    }

    public async Task ChangePriorityAsync(int id, TicketPriorityRequest request, int actorId, bool admin, CancellationToken ct)
    {
        var t = await FindAsync(id, ct); EnsureActive(t); EnsureCanWork(t, actorId, admin);
        if (!Priorities.All.Contains(request.Priority)) throw new ApiException(400, "Invalid priority.");
        if (t.Priority == request.Priority) return;
        var slaHoursJson = await db.Categories.Where(c => c.Id == t.CategoryId).Select(c => c.SlaHoursJson).FirstOrDefaultAsync(ct);
        var old = t.Priority;
        t.Priority = request.Priority;
        t.DueAtUtc = DateTimeOffset.UtcNow.AddHours(ResolveSlaHours(slaHoursJson, t.Priority));
        await ChangeAsync(t, actorId, "PriorityChanged", new { priority = old }, new { priority = t.Priority, dueAtUtc = t.DueAtUtc }, request.Reason.Trim(), ct);
    }

    public async Task ChangeCategoryAsync(int id, TicketCategoryRequest request, int actorId, bool admin, CancellationToken ct)
    {
        var t = await FindAsync(id, ct); EnsureActive(t);
        if (!admin && t.AssignedUserId != actorId) throw new ApiException(403, "Only the assigned Assignee or an Admin can change ticket category.");
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        await db.Database.ExecuteSqlRawAsync(AssignmentLockSql, ct);
        var sub = await db.SubCategories.Include(x => x.Category).FirstOrDefaultAsync(x => x.Id == request.SubCategoryId && x.CategoryId == request.CategoryId, ct)
            ?? throw new ApiException(400, "The subcategory does not belong to the selected category.");
        if (!sub.IsActive || !sub.Category.IsActive) throw new ApiException(400, "Select an active category and subcategory.");
        var oldCat = t.CategoryId; var oldSub = t.SubCategoryId; var oldPriority = t.Priority;
        var now = DateTimeOffset.UtcNow;
        t.CategoryId = request.CategoryId; t.SubCategoryId = request.SubCategoryId; t.Priority = sub.DefaultPriority;
        t.DueAtUtc = now.AddHours(ResolveSlaHours(sub.Category.SlaHoursJson, t.Priority));
        t.UpdatedAtUtc = now;
        AddHistory(t.Id, actorId, "CategoryChanged", new { categoryId = oldCat }, new { categoryId = t.CategoryId }, null, now);
        AddHistory(t.Id, actorId, "SubCategoryChanged", new { subCategoryId = oldSub }, new { subCategoryId = t.SubCategoryId }, null, now);
        if (oldPriority != t.Priority) AddHistory(t.Id, actorId, "PriorityChanged", new { priority = oldPriority }, new { priority = t.Priority }, "Subcategory default priority applied.", now);

        int? newlyAssignedId = null;
        bool becameUnassigned = false;
        if (t.AssignedUserId.HasValue)
        {
            var staysEligible = await db.AssigneeCategories.AnyAsync(ac =>
                ac.UserId == t.AssignedUserId.Value &&
                ac.CategoryId == request.CategoryId &&
                ac.User.IsActive &&
                ac.User.Role == Roles.Assignee, ct);
            if (!staysEligible)
            {
                var prevAssigneeId = t.AssignedUserId;
                var prevName = await db.Users.Where(u => u.Id == prevAssigneeId.Value).Select(u => u.Name).FirstOrDefaultAsync(ct);
                var nextAssigneeId = await autoAssignment.FindBestAssigneeIdAsync(request.CategoryId, t.CreatedByUserId, ct);
                t.AssignedUserId = nextAssigneeId;
                if (nextAssigneeId.HasValue)
                {
                    newlyAssignedId = nextAssigneeId;
                    var nextName = await db.Users.Where(u => u.Id == nextAssigneeId.Value).Select(u => u.Name).FirstOrDefaultAsync(ct);
                    AddHistory(t.Id, actorId, "TicketReassigned",
                        new { assignedUserId = prevAssigneeId, assigneeName = prevName },
                        new { assignedUserId = nextAssigneeId, assigneeName = nextName },
                        "Reassigned automatically after category change.", now);
                }
                else
                {
                    becameUnassigned = true;
                    if (t.Status == TicketStatuses.InProgress) t.Status = TicketStatuses.New;
                    AddHistory(t.Id, actorId, "TicketUnassigned",
                        new { assignedUserId = prevAssigneeId, assigneeName = prevName },
                        new { assignedUserId = (int?)null, assigneeName = (string?)null },
                        "Unassigned after category change; no assignee available in target category.", now);
                }
            }
        }

        await db.SaveChangesAsync(ct); await tx.CommitAsync(ct);

        if (newlyAssignedId.HasValue)
        {
            var email = await db.Users.Where(u => u.Id == newlyAssignedId.Value).Select(u => u.Email).FirstOrDefaultAsync(ct);
            if (email is not null)
            {
                var ticketDto = await GetAsync(t.Id, actorId, true, ct);
                var body = EmailTemplateBuilder.BuildTicketEmail(
                    "Ticket Reassigned After Category Change",
                    "Reassigned",
                    "#7c3aed",
                    "This ticket was moved to your category and automatically assigned to you.",
                    ticketDto,
                    BuildTicketUrl(t.Id, isAdmin: false),
                    "Open Assigned Ticket");
                await emailService.SendAsync([email], $"[{t.ReferenceCode}] Ticket Reassigned: {t.Title}", body, ct, isHtml: true);
            }
        }
        else if (becameUnassigned)
        {
            var adminEmails = await db.Users.Where(u => u.IsActive && u.Role == Roles.Admin).Select(u => u.Email).ToListAsync(ct);
            var ticketDto = await GetAsync(t.Id, actorId, true, ct);
            var body = EmailTemplateBuilder.BuildTicketEmail(
                "Unassigned Ticket Needs Attention",
                "Unassigned",
                "#d97706",
                "This ticket changed category and no active Assignee is available in the target category. Please assign it manually.",
                ticketDto,
                BuildTicketUrl(t.Id, isAdmin: true),
                "Assign in Admin Console");
            await emailService.SendAsync(adminEmails, $"[{t.ReferenceCode}] Unassigned Ticket Needs Attention", body, ct, isHtml: true);
        }
    }

    public async Task ApproveAsync(int id, int actorId, CancellationToken ct)
    {
        var t = await FindAsync(id, ct); EnsureActive(t);
        if (t.CreatedByUserId == actorId) throw new ApiException(403, "You cannot approve your own request.");
        if (t.Status != TicketStatuses.Blocked || t.BlockingReason != BlockingReasons.WaitingForApproval) throw new ApiException(409, "Ticket is not waiting for approval.");
        var reason = t.BlockingReason; var note = t.BlockingNote;
        await using var tx = await db.Database.BeginTransactionAsync(ct); var now = DateTimeOffset.UtcNow;
        t.Status = TicketStatuses.InProgress; t.BlockingReason = null; t.BlockingNote = null; t.UpdatedAtUtc = now;
        AddHistory(t.Id, actorId, "ApprovalGranted", new { blockingReason = reason }, new { approved = true }, null, now);
        AddHistory(t.Id, actorId, "TicketUnblocked", new { status = TicketStatuses.Blocked, reason, note }, new { status = TicketStatuses.InProgress }, null, now);
        await db.SaveChangesAsync(ct); await tx.CommitAsync(ct);

        await NotifyApprovalDecisionAsync(t, approved: true, decisionReason: null, ct);
    }

    public async Task RejectApprovalAsync(int id, int actorId, string rejectionReason, CancellationToken ct)
    {
        var t = await FindAsync(id, ct); EnsureActive(t);
        if (t.CreatedByUserId == actorId) throw new ApiException(403, "You cannot reject your own request.");
        if (t.Status != TicketStatuses.Blocked || t.BlockingReason != BlockingReasons.WaitingForApproval) throw new ApiException(409, "Ticket is not waiting for approval.");
        var trimmedReason = rejectionReason.Trim();
        if (trimmedReason.Length == 0) throw new ApiException(400, "A rejection reason is required.");
        var reason = t.BlockingReason; var note = t.BlockingNote;
        await using var tx = await db.Database.BeginTransactionAsync(ct); var now = DateTimeOffset.UtcNow;
        t.Status = TicketStatuses.InProgress; t.BlockingReason = null; t.BlockingNote = null; t.UpdatedAtUtc = now;
        AddHistory(t.Id, actorId, "ApprovalRejected", new { blockingReason = reason }, new { approved = false }, trimmedReason, now);
        AddHistory(t.Id, actorId, "TicketUnblocked", new { status = TicketStatuses.Blocked, reason, note }, new { status = TicketStatuses.InProgress }, trimmedReason, now);
        await db.SaveChangesAsync(ct); await tx.CommitAsync(ct);

        await NotifyApprovalDecisionAsync(t, approved: false, decisionReason: trimmedReason, ct);
    }

    public async Task SetScheduledVisitAsync(int id, DateTimeOffset? scheduledVisitDateUtc, int actorId, bool admin, CancellationToken ct)
    {
        var t = await FindAsync(id, ct); EnsureActive(t); EnsureCanWork(t, actorId, admin);
        var supportsVisit = await db.Categories.Where(c => c.Id == t.CategoryId).Select(c => c.SupportsScheduledVisit).FirstOrDefaultAsync(ct);
        if (!supportsVisit) throw new ApiException(400, "Scheduled visit date is not supported for this category.");
        var previous = t.ScheduledVisitDateUtc;
        t.ScheduledVisitDateUtc = scheduledVisitDateUtc;
        await ChangeAsync(t, actorId, "ScheduledVisitUpdated", new { scheduledVisitDateUtc = previous }, new { scheduledVisitDateUtc = t.ScheduledVisitDateUtc }, null, ct);
    }

    public async Task ArchiveAsync(int id, int actorId, string? reason, bool restore, CancellationToken ct)
    {
        var t = await FindAsync(id, ct);
        if (restore ? t.ArchivedAtUtc is null : t.ArchivedAtUtc is not null) throw new ApiException(409, restore ? "Ticket is not archived." : "Ticket is already archived.");
        await using var tx = await db.Database.BeginTransactionAsync(ct); var now = DateTimeOffset.UtcNow;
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
            .Select(h => new { h.Id, h.TicketId, h.ActorUserId, ActorName = h.ActorUser.Name, ActorEmail = h.ActorUser.Email, ActorRole = h.ActorUser.Role, h.EventType, h.PreviousValue, h.NewValue, h.Reason, h.OccurredAtUtc }).ToListAsync(ct);
        return rows.Select(h => new HistoryResponse(h.Id, h.TicketId, h.ActorUserId, h.ActorName, h.ActorEmail, h.ActorRole, h.EventType,
            ParseJson(h.PreviousValue), ParseJson(h.NewValue), h.Reason, h.OccurredAtUtc)).ToList();
    }

    public async Task<IReadOnlyList<CommentResponse>> ListCommentsAsync(int ticketId, int actorId, bool admin, CancellationToken ct)
    {
        var ticket = await db.Tickets.AsNoTracking()
            .Where(t => t.Id == ticketId && (admin || (t.ArchivedAtUtc == null && (t.CreatedByUserId == actorId || t.AssignedUserId == actorId))))
            .Select(t => new { t.Id, t.AssignedUserId })
            .FirstOrDefaultAsync(ct) ?? throw new ApiException(404, "Ticket not found.");

        var canSeeInternal = admin || ticket.AssignedUserId == actorId;
        return await db.TicketComments.AsNoTracking()
            .Where(c => c.TicketId == ticketId && (canSeeInternal || !c.IsInternal))
            .OrderBy(c => c.CreatedAtUtc).ThenBy(c => c.Id)
            .Select(c => new CommentResponse(c.Id, c.TicketId, c.AuthorUserId, c.AuthorUser.Name, c.AuthorUser.Email, c.AuthorUser.Role, c.Body, c.IsInternal, c.CreatedAtUtc))
            .ToListAsync(ct);
    }

    public async Task<CommentResponse> AddCommentAsync(int ticketId, CreateCommentRequest request, int actorId, bool admin, CancellationToken ct)
    {
        var ticket = await db.Tickets.FirstOrDefaultAsync(t => t.Id == ticketId && (admin || t.CreatedByUserId == actorId || t.AssignedUserId == actorId), ct)
            ?? throw new ApiException(404, "Ticket not found.");
        EnsureActive(ticket);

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

        return await db.TicketComments.AsNoTracking()
            .Where(c => c.Id == comment.Id)
            .Select(c => new CommentResponse(c.Id, c.TicketId, c.AuthorUserId, c.AuthorUser.Name, c.AuthorUser.Email, c.AuthorUser.Role, c.Body, c.IsInternal, c.CreatedAtUtc))
            .FirstAsync(ct);
    }

    public async Task<IReadOnlyList<AttachmentResponse>> ListAttachmentsAsync(int ticketId, int actorId, bool admin, CancellationToken ct)
    {
        var allowed = await db.Tickets.AnyAsync(t => t.Id == ticketId && (admin || (t.ArchivedAtUtc == null && (t.CreatedByUserId == actorId || t.AssignedUserId == actorId))), ct);
        if (!allowed) throw new ApiException(404, "Ticket not found.");

        return await db.TicketAttachments.AsNoTracking()
            .Where(a => a.TicketId == ticketId)
            .OrderByDescending(a => a.UploadedAtUtc)
            .Select(a => new AttachmentResponse(a.Id, a.TicketId, a.UploadedByUserId, a.UploadedByUser.Name, a.OriginalFileName, a.ContentType, a.SizeBytes, a.UploadedAtUtc))
            .ToListAsync(ct);
    }

    public async Task<AttachmentResponse> AddAttachmentAsync(int ticketId, IFormFile file, int actorId, bool admin, CancellationToken ct)
    {
        var ticket = await db.Tickets.FirstOrDefaultAsync(t => t.Id == ticketId && (admin || t.CreatedByUserId == actorId || t.AssignedUserId == actorId), ct)
            ?? throw new ApiException(404, "Ticket not found.");
        EnsureActive(ticket);

        if (file is null || file.Length == 0) throw new ApiException(400, "A non-empty file is required.");
        if (file.Length > MaxAttachmentBytes) throw new ApiException(400, "File size cannot exceed 5 MB.");

        var ext = Path.GetExtension(file.FileName);
        if (string.IsNullOrWhiteSpace(ext) || !AllowedExtensions.Contains(ext))
            throw new ApiException(400, "Unsupported file type. Allowed: .png, .jpg, .jpeg, .webp, .pdf, .txt, .docx, .xlsx.");

        var root = GetAttachmentRootPath();
        Directory.CreateDirectory(root);
        var storedName = $"{Guid.NewGuid():N}{ext.ToLowerInvariant()}";
        var fullPath = Path.Combine(root, storedName);

        await using (var stream = File.Create(fullPath))
        {
            await file.CopyToAsync(stream, ct);
        }

        var now = DateTimeOffset.UtcNow;
        var entity = new TicketAttachment
        {
            TicketId = ticketId,
            UploadedByUserId = actorId,
            OriginalFileName = Path.GetFileName(file.FileName),
            StoredFileName = storedName,
            ContentType = string.IsNullOrWhiteSpace(file.ContentType) ? "application/octet-stream" : file.ContentType,
            SizeBytes = file.Length,
            UploadedAtUtc = now
        };
        db.TicketAttachments.Add(entity);
        ticket.UpdatedAtUtc = now;
        await db.SaveChangesAsync(ct);

        return await db.TicketAttachments.AsNoTracking()
            .Where(a => a.Id == entity.Id)
            .Select(a => new AttachmentResponse(a.Id, a.TicketId, a.UploadedByUserId, a.UploadedByUser.Name, a.OriginalFileName, a.ContentType, a.SizeBytes, a.UploadedAtUtc))
            .FirstAsync(ct);
    }

    public async Task<(string FilePath, string ContentType, string DownloadName)> GetAttachmentFileAsync(int ticketId, long attachmentId, int actorId, bool admin, CancellationToken ct)
    {
        var allowed = await db.Tickets.AnyAsync(t => t.Id == ticketId && (admin || (t.ArchivedAtUtc == null && (t.CreatedByUserId == actorId || t.AssignedUserId == actorId))), ct);
        if (!allowed) throw new ApiException(404, "Ticket not found.");

        var attachment = await db.TicketAttachments.AsNoTracking()
            .FirstOrDefaultAsync(a => a.Id == attachmentId && a.TicketId == ticketId, ct)
            ?? throw new ApiException(404, "Attachment not found.");

        var fullPath = Path.Combine(GetAttachmentRootPath(), attachment.StoredFileName);
        if (!File.Exists(fullPath)) throw new ApiException(404, "Attachment file is missing from storage.");
        return (fullPath, attachment.ContentType, attachment.OriginalFileName);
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

    private string GetAttachmentRootPath()
    {
        var configured = configuration["Storage:AttachmentsPath"];
        return !string.IsNullOrWhiteSpace(configured)
            ? Path.GetFullPath(configured)
            : Path.Combine(hostEnvironment.ContentRootPath, "App_Data", "attachments");
    }

    private string BuildTicketUrl(int ticketId, bool isAdmin)
    {
        var baseUrl = (emailOptions.Value.FrontendBaseUrl ?? "http://localhost:5173").TrimEnd('/');
        return isAdmin ? $"{baseUrl}/admin/tickets/{ticketId}" : $"{baseUrl}/requests/{ticketId}";
    }

    private async Task NotifyApprovalDecisionAsync(Ticket ticket, bool approved, string? decisionReason, CancellationToken ct)
    {
        var ticketDto = await GetAsync(ticket.Id, ticket.CreatedByUserId, true, ct);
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

    private async Task NotifyCreatedAsync(TicketResponse ticket, CancellationToken ct)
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

    private async Task NotifyStatusChangeAsync(Ticket ticket, string newStatus, string? reason, CancellationToken ct)
    {
        var ticketDto = await GetAsync(ticket.Id, ticket.CreatedByUserId, true, ct);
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

    private async Task<Ticket> FindAsync(int id, CancellationToken ct) => await db.Tickets.FirstOrDefaultAsync(t => t.Id == id, ct) ?? throw new ApiException(404, "Ticket not found.");
    private static void EnsureActive(Ticket t) { if (t.ArchivedAtUtc is not null) throw new ApiException(409, "Archived tickets cannot be changed."); }
    private static void EnsureCanWork(Ticket t, int actorId, bool admin) { if (!admin && t.AssignedUserId != actorId) throw new ApiException(403, "Only the assigned Assignee or an Admin can work on this ticket."); }

    private async Task ChangeAsync(Ticket t, int actorId, string eventType, object? oldValue, object? newValue, string? reason, CancellationToken ct)
    {
        await using var tx = await db.Database.BeginTransactionAsync(ct); var now = DateTimeOffset.UtcNow;
        t.UpdatedAtUtc = now; AddHistory(t.Id, actorId, eventType, oldValue, newValue, reason, now);
        await db.SaveChangesAsync(ct); await tx.CommitAsync(ct);
    }

    private void AddHistory(int ticketId, int actorId, string eventType, object? oldValue, object? newValue, string? reason, DateTimeOffset now) =>
        db.TicketHistory.Add(new TicketHistory { TicketId = ticketId, ActorUserId = actorId, EventType = eventType,
            PreviousValue = oldValue is null ? null : JsonSerializer.Serialize(oldValue, JsonOptions),
            NewValue = newValue is null ? null : JsonSerializer.Serialize(newValue, JsonOptions), Reason = reason, OccurredAtUtc = now });

    private static JsonElement? ParseJson(string? value) => value is null ? null : JsonDocument.Parse(value).RootElement.Clone();

    private static Dictionary<string, string>? ValidateAndNormalizeCustomFields(string? fieldSchemaJson, Dictionary<string, string>? supplied)
    {
        if (string.IsNullOrWhiteSpace(fieldSchemaJson)) return null;
        var schema = JsonSerializer.Deserialize<CategoryFieldDefinition[]>(fieldSchemaJson, JsonOptions) ?? [];
        if (schema.Length == 0) return null;

        var result = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        foreach (var field in schema)
        {
            string? value = null;
            if (supplied is not null)
            {
                var match = supplied.FirstOrDefault(kv => string.Equals(kv.Key, field.Key, StringComparison.OrdinalIgnoreCase));
                value = match.Value?.Trim();
            }
            if (field.Required && string.IsNullOrWhiteSpace(value))
                throw new ApiException(400, $"Field '{field.Label}' is required for this category.");
            if (!string.IsNullOrWhiteSpace(value))
                result[field.Key] = value;
        }
        return result.Count == 0 ? null : result;
    }

    private static int ResolveSlaHours(string? slaHoursJson, string priority)
    {
        if (!string.IsNullOrWhiteSpace(slaHoursJson))
        {
            var overrides = JsonSerializer.Deserialize<Dictionary<string, int>>(slaHoursJson, JsonOptions);
            if (overrides is not null && overrides.TryGetValue(priority, out var customHours) && customHours > 0)
                return customHours;
        }
        return priority switch
        {
            Priorities.Critical => 4,
            Priorities.High => 24,
            Priorities.Medium => 72,
            Priorities.Low => 120,
            _ => 72
        };
    }

    public static (bool IsSafetyHazard, string EffectivePriority, bool Escalated) EvaluateSafetyPriority(
        bool explicitSafetyHazard, string title, string description, string defaultPriority)
    {
        var isSafetyHazard = explicitSafetyHazard || DetectSafetyHazard(title, description);
        var effectivePriority = isSafetyHazard && defaultPriority is Priorities.Low or Priorities.Medium
            ? Priorities.High
            : defaultPriority;
        return (isSafetyHazard, effectivePriority, isSafetyHazard && effectivePriority != defaultPriority);
    }

    public static bool DetectSafetyHazard(string title, string description)
    {
        var combined = $"{title} {description}";
        string[] keywords =
        [
            "safety hazard",
            "exposed wire",
            "short circuit",
            "electric shock",
            "water leak near electrical",
            "gas leak",
            "spark",
            "fire hazard"
        ];
        return keywords.Any(k => combined.Contains(k, StringComparison.OrdinalIgnoreCase));
    }

    private static TicketResponse ToResponse(Ticket t)
    {
        var customFields = string.IsNullOrWhiteSpace(t.CustomFieldsJson)
            ? null
            : JsonSerializer.Deserialize<Dictionary<string, string>>(t.CustomFieldsJson, JsonOptions);
        var isOverdue = t.Status != TicketStatuses.Resolved && t.ArchivedAtUtc is null && DateTimeOffset.UtcNow > t.DueAtUtc;
        return new(
            t.Id, t.ReferenceCode, t.Title, t.Description, t.CreatedByUserId, t.CreatedByUser.Name,
            t.AssignedUserId, t.AssignedUser == null ? null : t.AssignedUser.Name,
            t.CategoryId, t.Category.Name, t.SubCategoryId, t.SubCategory.Name,
            t.Status, t.Priority, t.BlockingReason, t.BlockingNote, t.IsSafetyHazard,
            t.Category.SupportsScheduledVisit, customFields, t.ScheduledVisitDateUtc,
            t.DueAtUtc, isOverdue, t.CreatedAtUtc, t.UpdatedAtUtc, t.ArchivedAtUtc);
    }
}
