namespace HelpDeskSystem.Models;

public sealed class TicketHistory
{
    public long Id { get; set; }
    public int TicketId { get; set; }
    public int ActorUserId { get; set; }
    public string EventType { get; set; } = "";
    public string? PreviousValue { get; set; }
    public string? NewValue { get; set; }
    public string? Reason { get; set; }
    public DateTimeOffset OccurredAtUtc { get; set; }
    public Ticket Ticket { get; set; } = null!;
    public User ActorUser { get; set; } = null!;
}
