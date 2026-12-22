namespace HelpDeskSystem.Contracts.Auth;

public sealed record LoginResponse(
    string AccessToken,
    DateTime ExpiresAtUtc,
    AuthUserResponse User,
    string RefreshToken = "",
    DateTime? RefreshTokenExpiresAtUtc = null);

