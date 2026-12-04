namespace HelpDeskSystem.Contracts.Users;

public sealed record AdminUserResponse(int Id, string Name, string Email, string Role, bool IsActive, int ActiveAssignments);
