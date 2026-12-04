using System.ComponentModel.DataAnnotations;

namespace HelpDeskSystem.Contracts.Users;

public sealed class UpdateUserActiveRequest
{
    [Required]
    public bool? IsActive { get; init; }
}
