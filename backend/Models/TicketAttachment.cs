namespace HelpDeskSystem.Models;

public sealed class TicketAttachment
{
    public long Id { get; set; }
    public int TicketId { get; set; }
    public int UploadedByUserId { get; set; }
    public string OriginalFileName { get; set; } = "";
    public string StoredFileName { get; set; } = "";
    public string ContentType { get; set; } = "";
    public long SizeBytes { get; set; }
    public DateTimeOffset UploadedAtUtc { get; set; }
    public Ticket Ticket { get; set; } = null!;
    public User UploadedByUser { get; set; } = null!;
}
