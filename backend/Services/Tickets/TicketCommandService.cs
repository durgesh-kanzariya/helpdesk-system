using System.Text.Json;
using HelpDeskSystem.Contracts;
using HelpDeskSystem.Data;
using HelpDeskSystem.Domain;
using HelpDeskSystem.Models;
using Microsoft.EntityFrameworkCore;

namespace HelpDeskSystem.Services;

public sealed class TicketCommandService(
    HelpDeskDbContext db,
    AutoAssignmentService autoAssignment,
    TicketQueryService queryService,
    TicketNotificationHelper notifications)
{
    private const string AssignmentLockSql = "SELECT pg_advisory_xact_lock(723461208)";

    public async Task<TicketResponse> CreateAsync(TicketCreateRequest request, int actorId, CancellationToken ct)
    {
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        await db.Database.ExecuteSqlRawAsync(AssignmentLockSql, ct);

        var sub = await db.SubCategories.Include(x => x.Category)
            .FirstOrDefaultAsync(x => x.Id == request.SubCategoryId && x.CategoryId == request.CategoryId, ct)
            ?? throw new ApiException(400, "The subcategory does not belong to the selected category.");
        if (!sub.IsActive || !sub.Category.IsActive)
            throw new ApiException(400, "Select an active category and subcategory.");

        var validatedCustomFields = CustomFieldValidator.ValidateAndNormalize(sub.Category.FieldSchemaJson, request.CustomFields);
        var now = DateTimeOffset.UtcNow;
        var (isSafetyHazard, effectivePriority, escalatedBySafetyRule) = SafetyHazardRules.EvaluateSafetyPriority(
            request.IsSafetyHazard, request.Title, request.Description, sub.DefaultPriority);
        var slaHours = SlaPolicy.ResolveSlaHours(sub.Category.SlaHoursJson, effectivePriority);
        var autoAssigneeId = await autoAssignment.FindBestAssigneeIdAsync(request.CategoryId, actorId, ct, request.SubCategoryId);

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
            CustomFieldsJson = validatedCustomFields is null
                ? null
                : JsonSerializer.Serialize(validatedCustomFields, TicketMapper.JsonOptions),
            DueAtUtc = now.AddHours(slaHours),
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        };

        db.Tickets.Add(ticket);
        await db.SaveChangesAsync(ct);

        ticket.ReferenceCode = $"HD-{now.UtcDateTime.Year}-{ticket.Id:D4}";
        TicketMapper.AddHistory(db, ticket.Id, actorId, "TicketCreated", null,
            new { ticket.Id, ticket.ReferenceCode, ticket.Title, ticket.CategoryId, ticket.SubCategoryId, ticket.Status, ticket.Priority, ticket.IsSafetyHazard, ticket.DueAtUtc },
            escalatedBySafetyRule ? "Safety hazard rule applied: priority escalated to High." : null, now);

        if (autoAssigneeId.HasValue)
        {
            var assigneeName = await db.Users.Where(u => u.Id == autoAssigneeId.Value).Select(u => u.Name).FirstOrDefaultAsync(ct);
            TicketMapper.AddHistory(db, ticket.Id, actorId, "TicketAssigned",
                new { assignedUserId = (int?)null, assigneeName = (string?)null },
                new { assignedUserId = autoAssigneeId, assigneeName },
                "Auto-assigned by category workload.", now);
        }

        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);

        var created = await queryService.GetAsync(ticket.Id, actorId, true, ct);
        await notifications.NotifyCreatedAsync(created, ct);
        return created;
    }

    public async Task UpdateDetailsAsync(int id, TicketDetailsRequest request, int actorId, bool admin, CancellationToken ct)
    {
        var ticket = await TicketMapper.FindAsync(db, id, ct);
        TicketMapper.EnsureActive(ticket);

        if (ticket.CreatedByUserId != actorId && ticket.AssignedUserId != actorId && !admin)
            throw new ApiException(404, "Ticket not found.");
        if (ticket.CreatedByUserId == actorId && !admin && ticket.AssignedUserId != actorId && ticket.Status != TicketStatuses.New)
            throw new ApiException(409, "Only new requests can be edited by their requester.");

        var old = new { ticket.Title, ticket.Description };
        if (request.Title is not null) ticket.Title = request.Title.Trim();
        if (request.Description is not null) ticket.Description = request.Description.Trim();

        await TicketMapper.RecordChangeAsync(db, ticket, actorId, "TicketDetailsUpdated", old,
            new { ticket.Title, ticket.Description }, null, ct);
    }

    public async Task ArchiveAsync(int id, int actorId, string? reason, bool restore, CancellationToken ct)
    {
        var ticket = await TicketMapper.FindAsync(db, id, ct);
        if (restore ? ticket.ArchivedAtUtc is null : ticket.ArchivedAtUtc is not null)
            throw new ApiException(409, restore ? "Ticket is not archived." : "Ticket is already archived.");

        await using var tx = await db.Database.BeginTransactionAsync(ct);
        var now = DateTimeOffset.UtcNow;
        var prior = ticket.ArchivedAtUtc;

        if (restore)
        {
            ticket.ArchivedAtUtc = null;
            ticket.ArchivedByUserId = null;
        }
        else
        {
            ticket.ArchivedAtUtc = now;
            ticket.ArchivedByUserId = actorId;
        }

        ticket.UpdatedAtUtc = now;
        TicketMapper.AddHistory(db, ticket.Id, actorId, restore ? "TicketRestored" : "TicketArchived",
            new { archivedAtUtc = prior }, new { archivedAtUtc = ticket.ArchivedAtUtc }, reason, now);

        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
    }
}
