using System.ComponentModel.DataAnnotations;

namespace HelpDeskSystem.Contracts.Auth;

public sealed class RegisterRequest
{
    [Required, StringLength(120, MinimumLength = 1)]
    public string Name { get; init; } = "";

    [Required, EmailAddress, StringLength(320)]
    public string Email { get; init; } = "";

    [Required, MinLength(8), StringLength(128)]
    public string Password { get; init; } = "";
}
