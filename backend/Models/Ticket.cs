namespace HelpDeskSystem.Models;

public sealed class Ticket
{
    public int Id { get; set; }
    public string ReferenceCode { get; set; } = "";
    public string Title { get; set; } = "";
    public string Description { get; set; } = "";
    public int CreatedByUserId { get; set; }
    public int? AssignedUserId { get; set; }
    public int CategoryId { get; set; }
    public int SubCategoryId { get; set; }
    public string Status { get; set; } = TicketStatuses.New;
    public string Priority { get; set; } = Priorities.Medium;
    public string? BlockingReason { get; set; }
    public string? BlockingNote { get; set; }
    public bool IsSafetyHazard { get; set; }
    public string? CustomFieldsJson { get; set; }
    public DateTimeOffset? ScheduledVisitDateUtc { get; set; }
    public DateTimeOffset DueAtUtc { get; set; }
    public DateTimeOffset CreatedAtUtc { get; set; }
    public DateTimeOffset UpdatedAtUtc { get; set; }
    public DateTimeOffset? ArchivedAtUtc { get; set; }
    public int? ArchivedByUserId { get; set; }
    public User CreatedByUser { get; set; } = null!;
    public User? AssignedUser { get; set; }
    public User? ArchivedByUser { get; set; }
    public Category Category { get; set; } = null!;
    public SubCategory SubCategory { get; set; } = null!;
    public ICollection<TicketHistory> History { get; set; } = new List<TicketHistory>();
    public ICollection<TicketComment> Comments { get; set; } = new List<TicketComment>();
    public ICollection<TicketAttachment> Attachments { get; set; } = new List<TicketAttachment>();
}
