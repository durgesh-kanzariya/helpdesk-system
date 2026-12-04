namespace HelpDeskSystem.Services;

public sealed class JwtOptions
{
    public const string SectionName = "Jwt";

    public string Issuer { get; init; } = "";

    public string Audience { get; init; } = "";

    public string SigningKey { get; init; } = "";
}
