namespace HelpDeskSystem.Contracts.Auth;

public sealed record AuthUserResponse(int Id, string Name, string Email, string Role);
