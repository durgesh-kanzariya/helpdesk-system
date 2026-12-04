namespace HelpDeskSystem.Models;

public sealed class Ticket
{
    public int Id { get; set; }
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
    public DateTime CreatedAtUtc { get; set; }
    public DateTime UpdatedAtUtc { get; set; }
    public DateTime? ArchivedAtUtc { get; set; }
    public int? ArchivedByUserId { get; set; }
    public User CreatedByUser { get; set; } = null!;
    public User? AssignedUser { get; set; }
    public User? ArchivedByUser { get; set; }
    public Category Category { get; set; } = null!;
    public SubCategory SubCategory { get; set; } = null!;
    public ICollection<TicketHistory> History { get; set; } = new List<TicketHistory>();
}

public sealed class TicketHistory
{
    public long Id { get; set; }
    public int TicketId { get; set; }
    public int ActorUserId { get; set; }
    public string EventType { get; set; } = "";
    public string? PreviousValue { get; set; }
    public string? NewValue { get; set; }
    public string? Reason { get; set; }
    public DateTime OccurredAtUtc { get; set; }
    public Ticket Ticket { get; set; } = null!;
    public User ActorUser { get; set; } = null!;
}

public static class TicketStatuses
{
    public const string New = "New";
    public const string InProgress = "InProgress";
    public const string Blocked = "Blocked";
    public const string Resolved = "Resolved";
    public const string Reopened = "Reopened";
    public static readonly string[] All = [New, InProgress, Blocked, Resolved, Reopened];
}

public static class BlockingReasons
{
    public const string WaitingForApproval = "WaitingForApproval";
    public const string WaitingForInformation = "WaitingForInformation";
    public const string WaitingForThirdParty = "WaitingForThirdParty";
    public static readonly string[] All = [WaitingForApproval, WaitingForInformation, WaitingForThirdParty];
}
