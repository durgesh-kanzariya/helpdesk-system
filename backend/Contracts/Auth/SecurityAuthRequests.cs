using System.ComponentModel.DataAnnotations;

namespace HelpDeskSystem.Contracts.Auth;

public sealed record ChangePasswordRequest(
    [Required] string CurrentPassword,
    [Required, StringLength(128, MinimumLength = 8)] string NewPassword);

public sealed record ForgotPasswordRequest(
    [Required, EmailAddress, StringLength(320)] string Email);

public sealed record ResetPasswordRequest(
    [Required] string Token,
    [Required, StringLength(128, MinimumLength = 8)] string NewPassword);

public sealed record RefreshTokenRequest(
    [Required] string RefreshToken);

public sealed record LogoutRequest(string? RefreshToken = null);
