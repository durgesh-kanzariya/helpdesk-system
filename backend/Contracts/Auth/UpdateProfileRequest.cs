namespace HelpDeskSystem.Contracts.Auth;

public sealed record UpdateProfileRequest
{
    public string Name { get; init; } = "";
}
