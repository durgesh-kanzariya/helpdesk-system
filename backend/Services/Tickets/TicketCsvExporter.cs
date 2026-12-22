using System.Text;
using HelpDeskSystem.Models;

namespace HelpDeskSystem.Services;

internal static class TicketCsvExporter
{
    internal static string BuildCsv(IEnumerable<Ticket> rows)
    {
        var sb = new StringBuilder();
        sb.AppendLine("ReferenceCode,Title,Status,Priority,SafetyHazard,Category,SubCategory,Requester,Assignee,DueAtUtc,Overdue,CreatedAtUtc,UpdatedAtUtc");
        var now = DateTimeOffset.UtcNow;

        foreach (var t in rows)
        {
            var isOverdue = t.Status != TicketStatuses.Resolved && t.DueAtUtc < now;
            sb.Append(Escape(t.ReferenceCode)).Append(',')
              .Append(Escape(t.Title)).Append(',')
              .Append(Escape(t.Status)).Append(',')
              .Append(Escape(t.Priority)).Append(',')
              .Append(t.IsSafetyHazard ? "Yes" : "No").Append(',')
              .Append(Escape(t.Category.Name)).Append(',')
              .Append(Escape(t.SubCategory.Name)).Append(',')
              .Append(Escape(t.CreatedByUser.Name)).Append(',')
              .Append(Escape(t.AssignedUser?.Name ?? "Unassigned")).Append(',')
              .Append(Escape(t.DueAtUtc.ToString("O"))).Append(',')
              .Append(isOverdue ? "Yes" : "No").Append(',')
              .Append(Escape(t.CreatedAtUtc.ToString("O"))).Append(',')
              .Append(Escape(t.UpdatedAtUtc.ToString("O")))
              .AppendLine();
        }

        return sb.ToString();
    }

    private static string Escape(string? value)
    {
        var raw = value ?? "";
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
}
