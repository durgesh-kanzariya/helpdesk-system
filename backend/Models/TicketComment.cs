namespace HelpDeskSystem.Models;

public sealed class TicketComment
{
    public long Id { get; set; }
    public int TicketId { get; set; }
    public int AuthorUserId { get; set; }
    public string Body { get; set; } = "";
    public bool IsInternal { get; set; }
    public DateTimeOffset CreatedAtUtc { get; set; }
    public Ticket Ticket { get; set; } = null!;
    public User AuthorUser { get; set; } = null!;
}
