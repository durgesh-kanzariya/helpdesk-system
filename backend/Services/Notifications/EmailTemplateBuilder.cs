using System.Net;
using System.Text;
using HelpDeskSystem.Contracts;

namespace HelpDeskSystem.Services;

public static class EmailTemplateBuilder
{
    private static string E(string? value) => WebUtility.HtmlEncode(value ?? "");

    public static string BuildTicketEmail(
        string heading,
        string badgeText,
        string badgeColorHex,
        string introText,
        TicketResponse ticket,
        string actionUrl,
        string actionLabel = "View Ticket",
        string? extraLabel = null,
        string? extraValue = null)
    {
        var rows = new StringBuilder();
        AddRow(rows, "Reference", ticket.ReferenceCode);
        AddRow(rows, "Title", ticket.Title);
        AddRow(rows, "Category", $"{ticket.CategoryName} › {ticket.SubCategoryName}");
        AddRow(rows, "Priority", ticket.Priority);
        AddRow(rows, "Status", ticket.Status);
        AddRow(rows, "Requester", ticket.CreatedByName);
        if (!string.IsNullOrWhiteSpace(ticket.AssignedUserName))
        {
            AddRow(rows, "Assigned To", ticket.AssignedUserName);
        }
        if (ticket.CustomFields is { Count: > 0 })
        {
            var location = string.Join(" | ", ticket.CustomFields.Select(kv => $"{kv.Key}: {kv.Value}"));
            AddRow(rows, "Details", location);
        }
        if (ticket.ScheduledVisitDateUtc.HasValue)
        {
            AddRow(rows, "Scheduled Visit", ticket.ScheduledVisitDateUtc.Value.ToString("yyyy-MM-dd HH:mm 'UTC'"));
        }
        AddRow(rows, "SLA Deadline", ticket.DueAtUtc.ToString("yyyy-MM-dd HH:mm 'UTC'"));
        if (!string.IsNullOrWhiteSpace(extraLabel) && !string.IsNullOrWhiteSpace(extraValue))
        {
            AddRow(rows, extraLabel, extraValue);
        }

        return $@"<!DOCTYPE html>
<html>
<body style=""margin:0;padding:24px;background-color:#f1f5f9;font-family:Segoe UI,Arial,sans-serif;color:#0f172a;"">
  <table role=""presentation"" width=""100%"" cellspacing=""0"" cellpadding=""0"" style=""max-width:600px;margin:0 auto;background:#ffffff;border-radius:12px;border:1px solid #e2e8f0;overflow:hidden;"">
    <tr>
      <td style=""background:#1e40af;padding:20px 24px;color:#ffffff;"">
        <div style=""font-size:12px;text-transform:uppercase;letter-spacing:1px;opacity:0.85;"">HelpDesk System</div>
        <h1 style=""margin:6px 0 0;font-size:20px;font-weight:700;"">{E(heading)}</h1>
      </td>
    </tr>
    <tr>
      <td style=""padding:24px;"">
        <span style=""display:inline-block;padding:4px 10px;border-radius:999px;background:{badgeColorHex};color:#ffffff;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.5px;"">{E(badgeText)}</span>
        <p style=""margin:14px 0 18px;font-size:14px;line-height:1.6;color:#334155;"">{E(introText)}</p>
        <table role=""presentation"" width=""100%"" cellspacing=""0"" cellpadding=""0"" style=""border-collapse:collapse;border:1px solid #e2e8f0;border-radius:8px;overflow:hidden;font-size:13px;"">
          {rows}
        </table>
        <div style=""margin-top:24px;text-align:center;"">
          <a href=""{E(actionUrl)}"" style=""display:inline-block;background:#2563eb;color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;padding:10px 22px;border-radius:8px;"">{E(actionLabel)}</a>
        </div>
      </td>
    </tr>
    <tr>
      <td style=""padding:14px 24px;background:#f8fafc;border-top:1px solid #e2e8f0;font-size:11px;color:#64748b;"">
        This is an automated notification from HelpDesk System.
      </td>
    </tr>
  </table>
</body>
</html>";
    }

    private static void AddRow(StringBuilder sb, string label, string value)
    {
        sb.Append($@"<tr>
  <td style=""padding:9px 12px;background:#f8fafc;border-bottom:1px solid #e2e8f0;font-weight:600;color:#475569;width:36%;"">{E(label)}</td>
  <td style=""padding:9px 12px;border-bottom:1px solid #e2e8f0;color:#0f172a;"">{E(value)}</td>
</tr>");
    }

    public static string BuildPasswordResetEmail(string recipientName, string resetUrl, int expiryMinutes)
    {
        return $@"<!DOCTYPE html>
<html>
<body style=""margin:0;padding:24px;background-color:#f1f5f9;font-family:Segoe UI,Arial,sans-serif;color:#0f172a;"">
  <table role=""presentation"" width=""100%"" cellspacing=""0"" cellpadding=""0"" style=""max-width:600px;margin:0 auto;background:#ffffff;border-radius:12px;border:1px solid #e2e8f0;overflow:hidden;"">
    <tr>
      <td style=""background:#1e40af;padding:20px 24px;color:#ffffff;"">
        <div style=""font-size:12px;text-transform:uppercase;letter-spacing:1px;opacity:0.85;"">HelpDesk System</div>
        <h1 style=""margin:6px 0 0;font-size:20px;font-weight:700;"">Reset Your Password</h1>
      </td>
    </tr>
    <tr>
      <td style=""padding:24px;"">
        <p style=""margin:0 0 14px;font-size:14px;line-height:1.6;color:#334155;"">Hi {E(recipientName)},</p>
        <p style=""margin:0 0 18px;font-size:14px;line-height:1.6;color:#334155;"">
          We received a request to reset your HelpDesk password. Click the button below to choose a new password.
          This link will expire in <strong>{expiryMinutes} minutes</strong> and can only be used once.
        </p>
        <div style=""margin:24px 0;text-align:center;"">
          <a href=""{E(resetUrl)}"" style=""display:inline-block;background:#2563eb;color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;padding:10px 22px;border-radius:8px;"">Reset Password</a>
        </div>
        <p style=""margin:0;font-size:12px;line-height:1.6;color:#64748b;"">
          If you did not request a password reset, you can safely ignore this email.
        </p>
      </td>
    </tr>
    <tr>
      <td style=""padding:14px 24px;background:#f8fafc;border-top:1px solid #e2e8f0;font-size:11px;color:#64748b;"">
        This is an automated security email from HelpDesk System.
      </td>
    </tr>
  </table>
</body>
</html>";
    }
}
