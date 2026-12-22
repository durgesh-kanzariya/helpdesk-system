using HelpDeskSystem.Contracts.Auth;

namespace HelpDeskSystem.Services;

public enum LoginOutcome
{
    Succeeded,
    InvalidCredentials,
    AccountLocked,
    AccountInactive
}

public sealed record LoginAttemptResult(
    LoginOutcome Outcome,
    LoginResponse? Response = null,
    string? Message = null);

public interface IAuthService
{
    Task<AuthUserResponse?> RegisterAsync(RegisterRequest request, CancellationToken cancellationToken = default);

    Task<LoginAttemptResult> LoginAsync(LoginRequest request, CancellationToken cancellationToken = default);

    Task<LoginAttemptResult> RefreshAsync(string refreshToken, CancellationToken cancellationToken = default);

    Task LogoutAsync(string? refreshToken, CancellationToken cancellationToken = default);

    Task<AuthUserResponse?> GetCurrentUserAsync(int userId, CancellationToken cancellationToken = default);

    Task<AuthUserResponse?> UpdateProfileAsync(int userId, UpdateProfileRequest request, CancellationToken cancellationToken = default);

    Task<bool> ChangePasswordAsync(int userId, ChangePasswordRequest request, CancellationToken cancellationToken = default);

    Task ForgotPasswordAsync(string email, CancellationToken cancellationToken = default);

    Task<bool> ResetPasswordAsync(ResetPasswordRequest request, CancellationToken cancellationToken = default);
}
