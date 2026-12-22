namespace HelpDeskSystem.Models;

public sealed class AdminAuditLog
{
    public long Id { get; set; }
    public int ActorUserId { get; set; }
    public int? TargetUserId { get; set; }
    public string Action { get; set; } = "";
    public string? DetailsJson { get; set; }
    public DateTimeOffset OccurredAtUtc { get; set; }
    public User ActorUser { get; set; } = null!;
    public User? TargetUser { get; set; }
}
