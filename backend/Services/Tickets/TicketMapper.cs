using System.Text.Json;
using HelpDeskSystem.Contracts;
using HelpDeskSystem.Data;
using HelpDeskSystem.Models;
using Microsoft.EntityFrameworkCore;

namespace HelpDeskSystem.Services;

internal static class TicketMapper
{
    internal static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    internal static async Task<Ticket> FindAsync(HelpDeskDbContext db, int id, CancellationToken ct) =>
        await db.Tickets.FirstOrDefaultAsync(t => t.Id == id, ct)
        ?? throw new ApiException(404, "Ticket not found.");

    internal static void EnsureActive(Ticket ticket)
    {
        if (ticket.ArchivedAtUtc is not null)
            throw new ApiException(409, "Archived tickets cannot be changed.");
    }

    internal static void EnsureCanWork(Ticket ticket, int actorId, bool admin)
    {
        if (!admin && ticket.AssignedUserId != actorId)
            throw new ApiException(403, "Only the assigned Assignee or an Admin can work on this ticket.");
    }

    internal static async Task RecordChangeAsync(
        HelpDeskDbContext db,
        Ticket ticket,
        int actorId,
        string eventType,
        object? oldValue,
        object? newValue,
        string? reason,
        CancellationToken ct)
    {
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        var now = DateTimeOffset.UtcNow;
        ticket.UpdatedAtUtc = now;
        AddHistory(db, ticket.Id, actorId, eventType, oldValue, newValue, reason, now);
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
    }

    internal static void AddHistory(
        HelpDeskDbContext db,
        int ticketId,
        int actorId,
        string eventType,
        object? oldValue,
        object? newValue,
        string? reason,
        DateTimeOffset now)
    {
        db.TicketHistory.Add(new TicketHistory
        {
            TicketId = ticketId,
            ActorUserId = actorId,
            EventType = eventType,
            PreviousValue = oldValue is null ? null : JsonSerializer.Serialize(oldValue, JsonOptions),
            NewValue = newValue is null ? null : JsonSerializer.Serialize(newValue, JsonOptions),
            Reason = reason,
            OccurredAtUtc = now
        });
    }

    internal static JsonElement? ParseJson(string? value) =>
        value is null ? null : JsonDocument.Parse(value).RootElement.Clone();

    internal static TicketResponse ToResponse(Ticket t)
    {
        var customFields = string.IsNullOrWhiteSpace(t.CustomFieldsJson)
            ? null
            : JsonSerializer.Deserialize<Dictionary<string, string>>(t.CustomFieldsJson, JsonOptions);
        var isOverdue = t.Status != TicketStatuses.Resolved
                        && t.ArchivedAtUtc is null
                        && DateTimeOffset.UtcNow > t.DueAtUtc;

        return new(
            t.Id, t.ReferenceCode, t.Title, t.Description, t.CreatedByUserId, t.CreatedByUser.Name,
            t.AssignedUserId, t.AssignedUser == null ? null : t.AssignedUser.Name,
            t.CategoryId, t.Category.Name, t.SubCategoryId, t.SubCategory.Name,
            t.Status, t.Priority, t.BlockingReason, t.BlockingNote, t.IsSafetyHazard,
            t.Category.SupportsScheduledVisit, customFields, t.ScheduledVisitDateUtc,
            t.DueAtUtc, isOverdue, t.CreatedAtUtc, t.UpdatedAtUtc, t.ArchivedAtUtc);
    }
}
