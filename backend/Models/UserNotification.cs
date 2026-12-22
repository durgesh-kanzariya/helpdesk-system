namespace HelpDeskSystem.Models;

public sealed class UserNotification
{
    public long Id { get; set; }
    public int UserId { get; set; }
    public int? TicketId { get; set; }
    public string Title { get; set; } = "";
    public string Message { get; set; } = "";
    public string Type { get; set; } = "Info";
    public bool IsRead { get; set; }
    public DateTimeOffset CreatedAtUtc { get; set; }
    public User User { get; set; } = null!;
    public Ticket? Ticket { get; set; }
}
