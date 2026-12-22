using System.Net;
using System.Net.Mail;
using System.Text;
using System.Text.Json;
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
    public string? BrevoApiKey { get; set; }
    public string FrontendBaseUrl { get; set; } = "http://localhost:5173";
}

public interface IEmailNotificationService
{
    Task SendAsync(IEnumerable<string> recipients, string subject, string body, CancellationToken ct = default, bool isHtml = false);
}

public sealed class SmtpEmailNotificationService(
    IOptions<EmailOptions> options,
    ILogger<SmtpEmailNotificationService> logger,
    IHttpClientFactory? httpClientFactory = null) : IEmailNotificationService
{
    private static readonly string[] NonRoutableSuffixes = [".demo", ".test", ".local", ".example", ".invalid"];

    private static bool IsNonRoutableDemoAddress(string email) =>
        NonRoutableSuffixes.Any(suffix => email.EndsWith(suffix, StringComparison.OrdinalIgnoreCase));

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
        var hasBrevo = !string.IsNullOrWhiteSpace(cfg.BrevoApiKey) && httpClientFactory is not null;
        if (!cfg.Enabled || (!hasBrevo && string.IsNullOrWhiteSpace(cfg.SmtpHost)))
        {
            logger.LogInformation(
                "Email notification (SMTP disabled): To={Recipients} Subject={Subject}",
                string.Join(", ", distinctRecipients),
                subject);
            return;
        }

        var routableRecipients = distinctRecipients
            .Where(r => !IsNonRoutableDemoAddress(r))
            .ToList();

        if (routableRecipients.Count == 0)
        {
            logger.LogInformation(
                "Email notification skipped for demo/non-routable recipients: To={Recipients} Subject={Subject}",
                string.Join(", ", distinctRecipients),
                subject);
            return;
        }

        _ = Task.Run(async () =>
        {
            try
            {
                if (hasBrevo)
                {
                    await SendViaBrevoAsync(cfg, routableRecipients, subject, body, isHtml);
                    return;
                }

                await SendViaSmtpAsync(cfg, routableRecipients, subject, body, isHtml);
            }
            catch (Exception ex)
            {
                // Email delivery must never break or delay the main ticket workflow.
                logger.LogError(
                    ex,
                    "Failed to send email notification to {Recipients} with subject {Subject}",
                    string.Join(", ", routableRecipients),
                    subject);
            }
        });
        await Task.CompletedTask;
    }

    private async Task SendViaBrevoAsync(
        EmailOptions cfg,
        List<string> recipients,
        string subject,
        string body,
        bool isHtml)
    {
        using var timeoutCts = new CancellationTokenSource(TimeSpan.FromSeconds(10));
        var client = httpClientFactory!.CreateClient();
        using var req = new HttpRequestMessage(HttpMethod.Post, "https://api.brevo.com/v3/smtp/email");
        req.Headers.TryAddWithoutValidation("api-key", cfg.BrevoApiKey!.Trim());
        req.Headers.TryAddWithoutValidation("Accept", "application/json");

        var payload = isHtml
            ? new
            {
                sender = new { name = cfg.FromName, email = cfg.FromAddress },
                to = recipients.Select(email => new { email }).ToArray(),
                subject,
                htmlContent = body
            }
            : (object)new
            {
                sender = new { name = cfg.FromName, email = cfg.FromAddress },
                to = recipients.Select(email => new { email }).ToArray(),
                subject,
                textContent = body
            };

        req.Content = new StringContent(JsonSerializer.Serialize(payload), Encoding.UTF8, "application/json");
        using var res = await client.SendAsync(req, timeoutCts.Token);
        if (!res.IsSuccessStatusCode)
        {
            var err = await res.Content.ReadAsStringAsync(timeoutCts.Token);
            logger.LogError(
                "Brevo API returned HTTP {StatusCode} for {Recipients}: {Body}",
                (int)res.StatusCode, string.Join(", ", recipients), err);
            return;
        }

        logger.LogInformation(
            "Sent email notification via Brevo to {Recipients} with subject {Subject}",
            string.Join(", ", recipients),
            subject);
    }

    private async Task SendViaSmtpAsync(
        EmailOptions cfg,
        List<string> recipients,
        string subject,
        string body,
        bool isHtml)
    {
        using var timeoutCts = new CancellationTokenSource(TimeSpan.FromSeconds(5));
        using var message = new MailMessage
        {
            From = new MailAddress(cfg.FromAddress, cfg.FromName),
            Subject = subject,
            Body = body,
            IsBodyHtml = isHtml
        };
        foreach (var recipient in recipients)
        {
            message.To.Add(recipient);
        }

        using var client = new SmtpClient(cfg.SmtpHost, cfg.SmtpPort)
        {
            DeliveryMethod = SmtpDeliveryMethod.Network,
            UseDefaultCredentials = false,
            EnableSsl = cfg.UseSsl,
            Timeout = 5000
        };
        if (!string.IsNullOrWhiteSpace(cfg.Username))
        {
            var password = cfg.Password?.Replace(" ", "");
            client.Credentials = new NetworkCredential(cfg.Username, password);
        }

        logger.LogInformation(
            "Sending email via {Host}:{Port} (SSL={Ssl}) to {Recipients}",
            cfg.SmtpHost, cfg.SmtpPort, cfg.UseSsl, string.Join(", ", recipients));

        await client.SendMailAsync(message, timeoutCts.Token);
        logger.LogInformation(
            "Sent email notification to {Recipients} with subject {Subject}",
            string.Join(", ", recipients),
            subject);
    }
}
