namespace HelpDeskSystem.Models;

public sealed class Category
{
    public int Id { get; set; }
    public string Name { get; set; } = "";
    public string NormalizedName { get; set; } = "";
    public string? Description { get; set; }
    public bool SupportsScheduledVisit { get; set; }
    public string? FieldSchemaJson { get; set; }
    public string? SlaHoursJson { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTimeOffset CreatedAtUtc { get; set; }
    public DateTimeOffset UpdatedAtUtc { get; set; }
    public ICollection<SubCategory> SubCategories { get; set; } = new List<SubCategory>();
    public ICollection<Ticket> Tickets { get; set; } = new List<Ticket>();
    public ICollection<AssigneeCategory> Assignees { get; set; } = new List<AssigneeCategory>();
}

public sealed class SubCategory
{
    public int Id { get; set; }
    public int CategoryId { get; set; }
    public string Name { get; set; } = "";
    public string NormalizedName { get; set; } = "";
    public string? Description { get; set; }
    public string DefaultPriority { get; set; } = Priorities.Medium;
    public bool IsActive { get; set; } = true;
    public DateTimeOffset CreatedAtUtc { get; set; }
    public DateTimeOffset UpdatedAtUtc { get; set; }
    public Category Category { get; set; } = null!;
    public ICollection<Ticket> Tickets { get; set; } = new List<Ticket>();
}

public static class Priorities
{
    public const string Critical = "Critical";
    public const string High = "High";
    public const string Medium = "Medium";
    public const string Low = "Low";
    public static readonly string[] All = [Critical, High, Medium, Low];
}
