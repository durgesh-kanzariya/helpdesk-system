namespace HelpDeskSystem.Models;

public sealed class User
{
    public int Id { get; set; }
    public string Name { get; set; } = "";
    public string Email { get; set; } = "";
    public string NormalizedEmail { get; set; } = "";
    public string PasswordHash { get; set; } = "";
    public string Role { get; set; } = Roles.Requester;
    public bool IsActive { get; set; } = true;
    public int FailedLoginAttempts { get; set; }
    public DateTimeOffset? LockoutEndUtc { get; set; }
    public int? ReportingManagerId { get; set; }
    public DateTimeOffset CreatedAtUtc { get; set; }
    public DateTimeOffset UpdatedAtUtc { get; set; }
    public User? ReportingManager { get; set; }
    public ICollection<User> DirectReports { get; set; } = new List<User>();
    public ICollection<AssigneeCategory> AssignedCategories { get; set; } = new List<AssigneeCategory>();
    public ICollection<Ticket> CreatedTickets { get; set; } = new List<Ticket>();
    public ICollection<Ticket> AssignedTickets { get; set; } = new List<Ticket>();
    public ICollection<TicketHistory> HistoryEntries { get; set; } = new List<TicketHistory>();
}

public sealed class AssigneeCategory
{
    public int UserId { get; set; }
    public int CategoryId { get; set; }
    public User User { get; set; } = null!;
    public Category Category { get; set; } = null!;
}

public static class Roles
{
    public const string Requester = "Requester";
    public const string Assignee = "Assignee";
    public const string Admin = "Admin";
    public static readonly string[] All = [Requester, Assignee, Admin];
}
