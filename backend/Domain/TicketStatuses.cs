namespace HelpDeskSystem.Models;

public static class TicketStatuses
{
    public const string New = "New";
    public const string InProgress = "InProgress";
    public const string Blocked = "Blocked";
    public const string Resolved = "Resolved";
    public const string Reopened = "Reopened";
    public static readonly string[] All = [New, InProgress, Blocked, Resolved, Reopened];
}
