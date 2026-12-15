namespace HelpDeskSystem.Models;

public static class Roles
{
    public const string Requester = "Requester";
    public const string Assignee = "Assignee";
    public const string Admin = "Admin";
    public static readonly string[] All = [Requester, Assignee, Admin];
}
