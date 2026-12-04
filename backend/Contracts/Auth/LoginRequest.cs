using System.ComponentModel.DataAnnotations;

namespace HelpDeskSystem.Contracts.Auth;

public sealed class LoginRequest
{
    [Required, EmailAddress, StringLength(320)]
    public string Email { get; init; } = "";

    [Required, StringLength(128)]
    public string Password { get; init; } = "";
}
