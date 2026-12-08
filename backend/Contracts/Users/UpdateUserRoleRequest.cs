using System.ComponentModel.DataAnnotations;

namespace HelpDeskSystem.Contracts.Users;

public sealed class UpdateUserRoleRequest
{
    [Required, RegularExpression("^(Admin|Requester|Assignee)$")]
    public string Role { get; init; } = "";
}
