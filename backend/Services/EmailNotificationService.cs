using System.Net;
using System.Net.Mail;
using Microsoft.Extensions.Options;

namespace HelpDeskSystem.Services;

public sealed class EmailOptions
{
    public const string SectionName = "Email";
    public bool Enabled { get; set; }
    public string SmtpHost { get; set; } = "localhost";
    public int SmtpPort { get; set; } = 25;
    public bool UseSsl { get; set; }
    public string FromAddress { get; set; } = "helpdesk@local.test";
    public string FromName { get; set; } = "HelpDesk System";
    public string? Username { get; set; }
    public string? Password { get; set; }
    public string FrontendBaseUrl { get; set; } = "http://localhost:5173";
}

public interface IEmailNotificationService
{
    Task SendAsync(IEnumerable<string> recipients, string subject, string body, CancellationToken ct = default, bool isHtml = false);
}

public sealed class SmtpEmailNotificationService(
    IOptions<EmailOptions> options,
    ILogger<SmtpEmailNotificationService> logger) : IEmailNotificationService
{
    public async Task SendAsync(IEnumerable<string> recipients, string subject, string body, CancellationToken ct = default, bool isHtml = false)
    {
        var distinctRecipients = recipients
            .Where(r => !string.IsNullOrWhiteSpace(r))
            .Select(r => r.Trim())
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();

        if (distinctRecipients.Count == 0)
        {
            return;
        }

        var cfg = options.Value;
        if (!cfg.Enabled || string.IsNullOrWhiteSpace(cfg.SmtpHost))
        {
            logger.LogInformation(
                "Email notification (SMTP disabled): To={Recipients} Subject={Subject}",
                string.Join(", ", distinctRecipients),
                subject);
            return;
        }

        try
        {
            using var message = new MailMessage
            {
                From = new MailAddress(cfg.FromAddress, cfg.FromName),
                Subject = subject,
                Body = body,
                IsBodyHtml = isHtml
            };
            foreach (var recipient in distinctRecipients)
            {
                message.To.Add(recipient);
            }

            using var client = new SmtpClient(cfg.SmtpHost, cfg.SmtpPort)
            {
                DeliveryMethod = SmtpDeliveryMethod.Network,
                UseDefaultCredentials = false,
                EnableSsl = cfg.UseSsl,
                Timeout = 15000
            };
            if (!string.IsNullOrWhiteSpace(cfg.Username))
            {
                var password = cfg.Password?.Replace(" ", "");
                client.Credentials = new NetworkCredential(cfg.Username, password);
            }

            logger.LogInformation(
                "Sending email via {Host}:{Port} (SSL={Ssl}) to {Recipients}",
                cfg.SmtpHost, cfg.SmtpPort, cfg.UseSsl, string.Join(", ", distinctRecipients));

            await client.SendMailAsync(message, ct);
            logger.LogInformation(
                "Sent email notification to {Recipients} with subject {Subject}",
                string.Join(", ", distinctRecipients),
                subject);
        }
        catch (Exception ex)
        {
            // Email delivery must never break the main ticket workflow.
            logger.LogError(
                ex,
                "Failed to send email notification to {Recipients} with subject {Subject}",
                string.Join(", ", distinctRecipients),
                subject);
        }
    }
}
