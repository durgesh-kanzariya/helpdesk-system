using FluentValidation;
using HelpDeskSystem.Contracts;
using HelpDeskSystem.Contracts.Users;
using HelpDeskSystem.Models;

namespace HelpDeskSystem.Validators;

public sealed class CategoryWriteRequestValidator : AbstractValidator<CategoryWriteRequest>
{
    public CategoryWriteRequestValidator()
    {
        RuleFor(x => x.Name).NotEmpty().MaximumLength(120);
        RuleFor(x => x.Description).MaximumLength(1000).When(x => x.Description is not null);
    }
}

public sealed class SubCategoryWriteRequestValidator : AbstractValidator<SubCategoryWriteRequest>
{
    public SubCategoryWriteRequestValidator()
    {
        RuleFor(x => x.Name).NotEmpty().MaximumLength(120);
        RuleFor(x => x.Description).MaximumLength(1000).When(x => x.Description is not null);
        RuleFor(x => x.DefaultPriority)
            .Must(p => p is null || Priorities.All.Contains(p))
            .WithMessage("DefaultPriority must be one of: Critical, High, Medium, Low.");
    }
}

public sealed class UpdateUserRoleRequestValidator : AbstractValidator<UpdateUserRoleRequest>
{
    public UpdateUserRoleRequestValidator()
    {
        RuleFor(x => x.Role).NotEmpty().Must(r => Roles.All.Contains(r))
            .WithMessage("Role must be one of: Requester, Assignee, Admin.");
    }
}
